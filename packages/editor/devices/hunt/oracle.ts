import {appendFileSync, mkdirSync} from 'node:fs'
import type {Run} from 'thumbjar'
import {safeStringify} from '../../src/internal-utils/safe-json.ts'
import {isObservation, type Observation} from './observation.ts'

export type CheckKind =
  | 'model-dom-text'
  | 'model-dom-caret'
  | 'page-exception'
  | 'undo-redo-roundtrip'
  | 'untouched-content'
  | 'intent-vs-effect'
  | 'metamorphic-text'
  | 'candidate-parity'

export type Finding = {
  kind: CheckKind
  detail: string
  evidence: Record<string, unknown>
}

export type Skip = {check: CheckKind; reason: string}

export type CheckResult = {
  ran: Array<CheckKind>
  findings: Array<Finding>
  skips: Array<Skip>
}

type LedgerRecord = {
  label: string
  ran: Array<CheckKind>
  findings: Array<Finding>
  skips: Array<Skip>
}

type PageEvent = Run['steps'][number]['events'][number]

export type ObservedStep = {
  type: string
  events: ReadonlyArray<PageEvent>
  state: Observation | null
}

export type Observed = {
  steps: Array<ObservedStep>
  /** Why the chain rejected instead of returning a run. Anything else is rethrown. */
  failure: null | {
    kind: 'page-exception' | 'candidate-missing'
    message: string
  }
}

/**
 * Awaits a chain's `run()` and keeps what the oracle reads. A rejection from a page exception or a
 * conversion candidate the keyboard did not offer is an observation; any other rejection is a
 * problem with the case or the device, so it is rethrown.
 */
export async function observe(pending: Promise<Run>): Promise<Observed> {
  try {
    const run = await pending
    return {
      steps: run.steps.map((step) => ({
        type: step.type,
        events: step.events,
        state: isObservation(step.stateAfter) ? step.stateAfter : null,
      })),
      failure: null,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (error instanceof Error && error.name === 'PageExceptionError') {
      return {steps: [], failure: {kind: 'page-exception', message}}
    }
    if (message.includes('did not offer the candidate')) {
      return {steps: [], failure: {kind: 'candidate-missing', message}}
    }
    throw error
  }
}

/**
 * The checks that need one run: page exceptions, model against DOM, undo and redo round trip,
 * untouched content and intent against effect.
 */
export function examine(observed: Observed): CheckResult {
  const result: CheckResult = {ran: [], findings: [], skips: []}

  checkPageException(observed, result)

  if (observed.failure !== null) {
    const reason = `the run ended with ${observed.failure.kind}: ${observed.failure.message}`
    for (const check of [
      'model-dom-text',
      'model-dom-caret',
      'undo-redo-roundtrip',
      'untouched-content',
      'intent-vs-effect',
    ] as const) {
      result.skips.push({check, reason})
    }
    return result
  }

  checkModelAgainstDom(observed, result)
  checkUndoRedo(observed, result)
  checkUntouched(observed, result)
  checkIntent(observed, result)

  return result
}

/**
 * The checks that need two runs of the same steps, one of them with something extra: a decoration or
 * a mark-only remote patch. The text must not change, and a conversion candidate offered without
 * the extra must still be offered with it.
 */
export function compare(baseline: Observed, variant: Observed): CheckResult {
  const result: CheckResult = {ran: [], findings: [], skips: []}

  if (baseline.failure !== null) {
    const reason = `the baseline run ended with ${baseline.failure.kind}`
    result.skips.push({check: 'metamorphic-text', reason})
    result.skips.push({check: 'candidate-parity', reason})
    return result
  }

  result.ran.push('candidate-parity')
  if (variant.failure?.kind === 'candidate-missing') {
    result.findings.push({
      kind: 'candidate-parity',
      detail: 'the baseline offered the candidate and the variant did not',
      evidence: {message: variant.failure.message},
    })
  }

  if (variant.failure !== null) {
    result.skips.push({
      check: 'metamorphic-text',
      reason: `the variant run ended with ${variant.failure.kind}`,
    })
    return result
  }

  const baselineFinal = settledStates(baseline).at(-1)
  const variantFinal = settledStates(variant).at(-1)
  if (baselineFinal === undefined || variantFinal === undefined) {
    result.skips.push({
      check: 'metamorphic-text',
      reason: 'a run has no settled boundary',
    })
    return result
  }

  result.ran.push('metamorphic-text')
  const baselineText = textOf(baselineFinal)
  const variantText = textOf(variantFinal)
  if (baselineText !== variantText) {
    result.findings.push({
      kind: 'metamorphic-text',
      detail: 'the text differs from the same steps without the extra',
      evidence: {baselineText, variantText},
    })
  }
  const baselineDom = domTextOf(baselineFinal)
  const variantDom = domTextOf(variantFinal)
  if (baselineDom !== variantDom) {
    result.findings.push({
      kind: 'metamorphic-text',
      detail: 'the DOM text differs from the same steps without the extra',
      evidence: {baselineDom, variantDom},
    })
  }

  return result
}

/**
 * For a probe that records whether a conversion was offered rather than judging it.
 */
export function describeConversion(observed: Observed): {
  outcome: 'offered' | 'not-offered'
  message: string | null
} {
  if (observed.failure?.kind === 'candidate-missing') {
    return {outcome: 'not-offered', message: observed.failure.message}
  }
  return {outcome: 'offered', message: null}
}

function checkPageException(observed: Observed, result: CheckResult) {
  result.ran.push('page-exception')
  if (observed.failure?.kind === 'page-exception') {
    result.findings.push({
      kind: 'page-exception',
      detail: 'the page threw while the keyboard typed',
      evidence: {message: observed.failure.message},
    })
  }
  const errors = observed.steps.flatMap((step) => step.state?.errors ?? [])
  const first = errors.at(0)
  if (first !== undefined) {
    result.findings.push({
      kind: 'page-exception',
      detail: 'the page recorded an uncaught error',
      evidence: {errors: [...new Set(errors)]},
    })
  }
}

function checkModelAgainstDom(observed: Observed, result: CheckResult) {
  const states = observed.steps.flatMap((step) =>
    step.type === 'page' && step.state?.lastAction === 'settle'
      ? [step.state]
      : [],
  )
  if (states.length === 0) {
    result.skips.push({check: 'model-dom-text', reason: 'no settle step'})
    result.skips.push({check: 'model-dom-caret', reason: 'no settle step'})
    return
  }

  let textRan = false
  let caretRan = false
  for (const [index, state] of states.entries()) {
    if (state.model === null) {
      continue
    }
    if (!state.settled) {
      result.skips.push({
        check: 'model-dom-text',
        reason: `settle ${index} did not reach a quiet page before its deadline`,
      })
      continue
    }
    textRan = true
    const modelBlocks = state.model.blocks.map((block) => block.text)
    const domBlocks = state.dom.blocks.map((block) => block.text)
    const equal =
      modelBlocks.length === domBlocks.length &&
      modelBlocks.every((text, blockIndex) =>
        sameBlockText(text, domBlocks[blockIndex] ?? null),
      )
    if (!equal) {
      result.findings.push({
        kind: 'model-dom-text',
        detail: `the model and the DOM disagree after settle ${index}`,
        evidence: {modelBlocks, domBlocks},
      })
    }

    if (state.model.selection === null || state.dom.selection === null) {
      result.skips.push({
        check: 'model-dom-caret',
        reason: `settle ${index} has no ${state.model.selection === null ? 'model' : 'DOM'} selection`,
      })
      continue
    }
    caretRan = true
    if (
      safeStringify(state.model.selection) !==
      safeStringify(state.dom.selection)
    ) {
      result.findings.push({
        kind: 'model-dom-caret',
        detail: `the model and the DOM caret disagree after settle ${index}`,
        evidence: {
          model: state.model.selection,
          dom: state.dom.selection,
        },
      })
    }
  }

  if (textRan) {
    result.ran.push('model-dom-text')
  } else if (!result.skips.some((skip) => skip.check === 'model-dom-text')) {
    result.skips.push({
      check: 'model-dom-text',
      reason: 'the mount has no model',
    })
  }
  if (caretRan) {
    result.ran.push('model-dom-caret')
  } else if (!result.skips.some((skip) => skip.check === 'model-dom-caret')) {
    result.skips.push({
      check: 'model-dom-caret',
      reason: 'the mount has no model',
    })
  }
}

function checkUndoRedo(observed: Observed, result: CheckResult) {
  const steps = observed.steps
  const undoIndex = steps.findIndex(
    (step) => step.type === 'page' && step.state?.lastAction === 'undo',
  )
  if (undoIndex === -1) {
    result.skips.push({check: 'undo-redo-roundtrip', reason: 'no undo step'})
    return
  }
  const initial = firstSettled(steps)
  const beforeUndo = lastSettledBefore(steps, undoIndex)
  const afterUndo = firstSettledAfter(steps, undoIndex)
  if (initial === null || beforeUndo === null || afterUndo === null) {
    result.skips.push({
      check: 'undo-redo-roundtrip',
      reason: 'undo has no settled boundary around it',
    })
    return
  }

  result.ran.push('undo-redo-roundtrip')
  if (textOf(afterUndo) !== textOf(initial)) {
    result.findings.push({
      kind: 'undo-redo-roundtrip',
      detail: 'Undo did not return to the text before the edits',
      evidence: {before: textOf(initial), afterUndo: textOf(afterUndo)},
    })
  }

  const redoIndex = steps.findIndex(
    (step, index) =>
      index > undoIndex &&
      step.type === 'page' &&
      step.state?.lastAction === 'redo',
  )
  if (redoIndex === -1) {
    return
  }
  const afterRedo = firstSettledAfter(steps, redoIndex)
  if (afterRedo !== null && textOf(afterRedo) !== textOf(beforeUndo)) {
    result.findings.push({
      kind: 'undo-redo-roundtrip',
      detail: 'Redo did not return to the text before Undo',
      evidence: {beforeUndo: textOf(beforeUndo), afterRedo: textOf(afterRedo)},
    })
  }
}

function checkUntouched(observed: Observed, result: CheckResult) {
  const settled = settledStates(observed)
  const initial = settled.at(0)
  const final = settled.at(-1)
  if (initial === undefined || final === undefined || initial === final) {
    result.skips.push({
      check: 'untouched-content',
      reason: 'fewer than two settled boundaries',
    })
    return
  }
  if (textOf(initial) === '') {
    result.skips.push({
      check: 'untouched-content',
      reason: 'there was no content before the steps',
    })
    return
  }
  if (
    observed.steps.some(
      (step) => step.type === 'backspace' || step.type === 'enter',
    )
  ) {
    result.skips.push({
      check: 'untouched-content',
      reason: 'the steps delete or split content on purpose',
    })
    return
  }
  result.ran.push('untouched-content')
  if (!textOf(final).includes(textOf(initial))) {
    result.findings.push({
      kind: 'untouched-content',
      detail: 'text that was there before the steps is gone',
      evidence: {before: textOf(initial), after: textOf(final)},
    })
  }
}

function checkIntent(observed: Observed, result: CheckResult) {
  const steps = observed.steps
  const enterIndexes = steps.flatMap((step, index) =>
    step.type === 'enter' ? [index] : [],
  )
  if (enterIndexes.length === 0) {
    result.skips.push({check: 'intent-vs-effect', reason: 'no Enter step'})
    return
  }

  for (const index of enterIndexes) {
    const step = steps[index]
    const before = steps[index - 1]?.state ?? null
    const after = firstSettledAfter(steps, index) ?? step?.state ?? null
    if (step === undefined || before === null || after === null) {
      result.skips.push({
        check: 'intent-vs-effect',
        reason: `Enter step ${index} has no state before or after it`,
      })
      continue
    }
    const insertParagraph = step.events.some(
      (event) =>
        event.type === 'beforeinput' && event.inputType === 'insertParagraph',
    )
    if (!insertParagraph) {
      result.skips.push({
        check: 'intent-vs-effect',
        reason: `Enter step ${index} did not fire beforeinput insertParagraph`,
      })
      continue
    }
    const shiftKeydown = step.events.some(
      (event) => event.type === 'keydown' && event.key === 'Shift',
    )
    if (shiftKeydown) {
      result.skips.push({
        check: 'intent-vs-effect',
        reason: `Enter step ${index} came with a Shift keydown, so a soft break is allowed`,
      })
      continue
    }

    result.ran.push('intent-vs-effect')
    const blocksBefore = blocksOf(before).length
    const blocksAfter = blocksOf(after).length
    if (blocksAfter !== blocksBefore + 1) {
      result.findings.push({
        kind: 'intent-vs-effect',
        detail:
          'insertParagraph without a Shift keydown did not add exactly one block',
        evidence: {
          blocksBefore,
          blocksAfter,
          softBreaksBefore: softBreaksOf(before),
          softBreaksAfter: softBreaksOf(after),
          keydownShiftKey: step.events.find((event) => event.type === 'keydown')
            ?.shiftKey,
        },
      })
    }
  }
}

function settledStates(observed: Observed): Array<Observation> {
  return observed.steps.flatMap((step) =>
    step.type === 'page' && step.state?.settled === true ? [step.state] : [],
  )
}

function firstSettled(steps: ReadonlyArray<ObservedStep>) {
  return firstSettledAfter(steps, -1)
}

function firstSettledAfter(steps: ReadonlyArray<ObservedStep>, index: number) {
  for (const step of steps.slice(index + 1)) {
    if (step.type === 'page' && step.state?.settled === true) {
      return step.state
    }
  }
  return null
}

function lastSettledBefore(steps: ReadonlyArray<ObservedStep>, index: number) {
  for (const step of steps.slice(0, index).reverse()) {
    if (step.type === 'page' && step.state?.settled === true) {
      return step.state
    }
  }
  return null
}

function blocksOf(state: Observation) {
  return (state.model ?? state.dom).blocks
}

function softBreaksOf(state: Observation) {
  return state.dom.blocks.reduce((total, block) => total + block.softBreaks, 0)
}

function textOf(state: Observation) {
  return blocksOf(state)
    .map((block) => block.text)
    .join('\n')
}

function domTextOf(state: Observation) {
  return state.dom.blocks.map((block) => block.text).join('\n')
}

/**
 * The editor renders one extra `\n` after a block that ends in a line break, so the browser does
 * not collapse it.
 */
function sameBlockText(modelText: string, domText: string | null) {
  if (domText === null) {
    return false
  }
  return (
    modelText === domText ||
    (modelText.endsWith('\n') && domText === `${modelText}\n`)
  )
}

/**
 * One line per case in `out/hunt-ledger/<name>.jsonl`, which the workflow uploads, and on the
 * console: the checks that ran, the findings and the checks that were skipped and why.
 */
export function createLedger(name: string) {
  const directory = 'out/hunt-ledger'
  mkdirSync(directory, {recursive: true})
  const file = `${directory}/${name}.jsonl`

  function write(line: Record<string, unknown>) {
    const text = safeStringify(line)
    appendFileSync(file, `${text}\n`)
    console.warn(`hunt-ledger ${text}`)
  }

  return {
    record(label: string, ...results: Array<CheckResult>): LedgerRecord {
      const record: LedgerRecord = {
        label,
        ran: [...new Set(results.flatMap((result) => result.ran))],
        findings: results.flatMap((result) => result.findings),
        skips: results.flatMap((result) => result.skips),
      }
      write({...record})
      return record
    },
    note(label: string, data: Record<string, unknown>) {
      write({label, note: data})
    },
  }
}

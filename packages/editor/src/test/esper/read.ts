import {isDeepStrictEqual} from 'node:util'
import {safeParse, safeStringify} from '../../internal-utils/safe-json.ts'

type Row = Record<string, unknown>
type Case = {
  id: string
  project: string
  module: string
  name: string
  state: string
  retry: number | null
  repeat: number | null
  errors: readonly Row[]
  windows: readonly Window[] | null
  foreign: boolean
}
type Window = {
  retry: number | null
  repeat: number | null
  closed: boolean
  unsupported: boolean
  editors: readonly Observation[]
}
type Observation = {
  name: string
  helper: string
  seed: Row | null
  final: Row | null
  changes: readonly Row[]
  dropped: number
  problems: readonly string[]
}
type Checkout = {
  head: string | null
  files: Record<string, string>
  problems: readonly string[]
}
type Cycle = {
  ref: string
  cases: Case[]
  gaps: string[]
  start: Checkout
  end?: Checkout
  reason?: string
  errors: Row[]
}

export function read(ref: string, text: string): Cycle {
  const lines = text.split('\n')
  const tail = lines.pop()
  const start = safeParse(lines.shift() ?? 'null')
  if (
    !row(start) ||
    start['type'] !== 'start' ||
    start['ref'] !== ref ||
    !checkout(start['checkout']) ||
    !Array.isArray(start['modules']) ||
    !start['modules'].every(pair)
  ) {
    throw new Error(`${ref}: missing or invalid cycle start`)
  }
  const cycle: Cycle = {
    ref,
    cases: [],
    gaps: [],
    start: start['checkout'],
    errors: [],
  }
  for (const [index, line] of lines.entries()) {
    const record = safeParse(line)
    if (cycle.end || !row(record)) {
      throw new Error(`${ref}: invalid record at line ${index + 2}`)
    }
    if (record['type'] === 'case' && validCase(record)) {
      cycle.cases.push(record)
      continue
    }
    const results = record['results']
    const modules = record['modules']
    const reason = record['reason']
    if (
      record['type'] !== 'end' ||
      !checkout(record['checkout']) ||
      !errors(record['errors']) ||
      !Array.isArray(results) ||
      !results.every(pair) ||
      !Array.isArray(modules) ||
      typeof reason !== 'string' ||
      !['passed', 'failed', 'interrupted'].includes(reason)
    ) {
      throw new Error(`${ref}: malformed case or end at line ${index + 2}`)
    }
    cycle.reason = reason
    cycle.end = record['checkout']
    cycle.errors = record['errors']
    const finished = []
    for (const module of modules) {
      if (
        !row(module) ||
        typeof module['project'] !== 'string' ||
        typeof module['module'] !== 'string' ||
        typeof module['state'] !== 'string' ||
        !errors(module['errors'])
      ) {
        throw new Error(`${ref}: malformed module`)
      }
      finished.push([module['project'], module['module']])
      if (module['errors'].length || module['state'] === 'failed') {
        cycle.errors.push(module)
      }
    }
    if (!isDeepStrictEqual(start['modules'].sort(), finished.sort())) {
      cycle.gaps.push('selected modules disagree with run end')
    }
    const saved = cycle.cases.map((test) => [test.id, test.state])
    if (
      !isDeepStrictEqual(saved.sort(), results.sort()) ||
      new Set(saved.map(([id]) => id)).size !== saved.length
    ) {
      cycle.gaps.push('duplicate ID or case results disagree with run end')
    }
    if (!isDeepStrictEqual(cycle.start, cycle.end)) {
      cycle.gaps.push('checkout changed during cycle')
    }
  }
  if (tail) {
    cycle.gaps.push('unfinished last record')
  }
  if (!cycle.end || cycle.reason === 'interrupted') {
    cycle.gaps.push('interrupted or unfinished cycle')
  }
  if (!cycle.cases.length) {
    cycle.gaps.push('no cases recorded')
  }
  cycle.gaps.push(
    ...new Set([...cycle.start.problems, ...(cycle.end?.problems ?? [])]),
  )
  return cycle
}

export function show(cycle: Cycle, filter?: string) {
  const matches = cycle.cases.filter(
    (test) => !filter || test.name.includes(filter),
  )
  if (filter && !matches.length) {
    throw new Error('no matching case')
  }
  const lines = [summary(cycle)]
  for (const test of matches) {
    const status = evidence(test)
    lines.push(
      `${test.state} ${title(test)} ${status.gap ? '! ' : ''}${status.text}`,
    )
    if (filter) {
      lines.push(safeStringify(test, 2))
    } else if (test.errors.length) {
      lines.push(safeStringify(test.errors, 2))
    }
  }
  lines.push(`checkout (not loaded code): ${safeStringify(cycle.start)}`)
  if (cycle.end && !isDeepStrictEqual(cycle.start, cycle.end)) {
    lines.push(`end: ${safeStringify(cycle.end)}`)
  }
  return lines.join('\n')
}

export function compare(before: Cycle, after: Cycle) {
  const left = Map.groupBy(before.cases, title)
  const right = Map.groupBy(after.cases, title)
  const changes: string[] = []
  const gaps: string[] = []
  let unchanged = 0
  let quiet = 0
  let withheld = 0
  for (const name of new Set([...left.keys(), ...right.keys()])) {
    const previous = left.get(name) ?? []
    const next = right.get(name) ?? []
    if (previous.length !== 1 || next.length !== 1) {
      gaps.push(
        `! ${name}: missing or ambiguous (${previous.length} → ${next.length})`,
      )
      continue
    }
    const first = previous[0]!
    const second = next[0]!
    const differences: string[] = []
    for (const field of ['retry', 'repeat', 'errors'] as const) {
      difference(differences, field, first[field], second[field])
    }
    const from = evidence(first)
    const to = evidence(second)
    if (from.gap || to.gap) {
      gaps.push(`! ${name}: ${from.text} → ${to.text}`)
    }
    if (
      first.windows &&
      second.windows &&
      !first.foreign &&
      !second.foreign &&
      first.state !== 'skipped' &&
      second.state !== 'skipped'
    ) {
      compareWindows(differences, first.windows, second.windows)
    }
    if (differences.length || first.state !== second.state) {
      changes.push(
        [`${name} (${first.state} → ${second.state})`, ...differences].join(
          '\n',
        ),
      )
    } else if (!from.gap && !to.gap) {
      if (before.gaps.length || after.gaps.length) {
        withheld++
      } else {
        unchanged++
        if (
          first.windows?.every((window) =>
            window.editors.every((editor) => !editor.changes.length),
          )
        ) {
          quiet++
        }
      }
    }
  }
  if (unchanged) {
    changes.push(
      `Unchanged cases (equal as JSON): ${unchanged} (zero changes: ${quiet})`,
    )
  }
  if (withheld) {
    changes.push(
      `Cases without differences, not counted as unchanged because of gaps below: ${withheld}`,
    )
  }
  const lines = [...changes, ...gaps, summary(before), summary(after)]
  const files: string[] = []
  difference(files, 'HEAD', before.start.head, after.start.head)
  for (const path of new Set([
    ...Object.keys(before.start.files),
    ...Object.keys(after.start.files),
  ])) {
    difference(
      files,
      safeStringify(path),
      before.start.files[path],
      after.start.files[path],
    )
  }
  if (files.length) {
    lines.push('checkout at start (not loaded code):', ...files)
  }
  return lines.join('\n')
}

function compareWindows(
  lines: string[],
  before: readonly Window[],
  after: readonly Window[],
) {
  difference(lines, 'windows', before.length, after.length)
  for (const [index, previous] of before.entries()) {
    const next = after[index]
    if (
      !next ||
      previous.unsupported ||
      next.unsupported ||
      !previous.editors.length ||
      !next.editors.length
    ) {
      continue
    }
    const label = `window ${index + 1}`
    for (const field of ['retry', 'repeat'] as const) {
      difference(lines, `${label} ${field}`, previous[field], next[field])
    }
    difference(
      lines,
      `${label} editors`,
      previous.editors.length,
      next.editors.length,
    )
    for (const [position, editor] of previous.editors.entries()) {
      const other = next.editors[position]
      if (!other) {
        continue
      }
      const prefix = `${label} #${position + 1} ${editor.name}`
      for (const field of ['helper', 'name'] as const) {
        difference(lines, `${prefix} ${field}`, editor[field], other[field])
      }
      for (const boundary of ['seed', 'final'] as const) {
        for (const field of ['value', 'selection']) {
          difference(
            lines,
            `${prefix} ${boundary} ${field}`,
            editor[boundary]?.[field],
            other[boundary]?.[field],
          )
        }
      }
      const offset = firstDifference(editor.changes, other.changes)
      if (offset !== -1) {
        difference(
          lines,
          `${prefix} first different change ${offset + 1} (${editor.changes.length} → ${other.changes.length})`,
          editor.changes[offset],
          other.changes[offset],
        )
      }
    }
  }
}

function firstDifference(before: readonly Row[], after: readonly Row[]) {
  for (let index = 0; index < Math.max(before.length, after.length); index++) {
    if (!isDeepStrictEqual(before[index], after[index])) {
      return index
    }
  }
  return -1
}

function difference(
  lines: string[],
  label: string,
  before: unknown,
  after: unknown,
) {
  if (!isDeepStrictEqual(before, after)) {
    lines.push(
      `  ${label}: ${before === undefined ? 'absent' : safeStringify(before)} → ${after === undefined ? 'absent' : safeStringify(after)}`,
    )
  }
}

function summary(cycle: Cycle) {
  return [
    `${cycle.ref}: ${cycle.reason ?? 'unfinished'} (${cycle.cases.length} ${cycle.cases.length === 1 ? 'case' : 'cases'})`,
    ...cycle.gaps.map((gap) => `! ${gap}`),
    ...cycle.errors.map((error) => safeStringify(error)),
  ].join('\n')
}

function title(test: Case) {
  return safeStringify([test.project, test.module, test.name])
}

function evidence(test: Case) {
  if (test.state === 'skipped' || test.state === 'pending') {
    return {gap: true, text: test.state}
  }
  if (test.foreign) {
    return {gap: true, text: 'foreign session'}
  }
  if (!test.windows?.length) {
    return {gap: true, text: 'unobserved'}
  }
  const details: string[] = []
  let gap =
    test.retry === null ||
    test.repeat === null ||
    test.windows.length !== 1 + test.retry + test.repeat
  if (gap) {
    details.push('check retry/repeat coverage')
  }
  for (const [index, window] of test.windows.entries()) {
    const label = `window ${index + 1}`
    if (!window.closed) {
      gap = true
      details.push(`${label}: open`)
    }
    if (window.unsupported || !window.editors.length) {
      gap = true
      details.push(
        `${label}: ${window.unsupported ? 'unsupported attribution' : 'no editor'}`,
      )
      continue
    }
    for (const editor of window.editors) {
      const partial =
        !editor.seed ||
        !editor.final ||
        editor.dropped ||
        editor.problems.length
      if (partial) {
        gap = true
      }
      details.push(
        `${label} ${editor.name}: ${partial ? `partial (${editor.dropped} dropped)` : `${editor.changes.length} ${editor.changes.length === 1 ? 'change' : 'changes'}`}`,
      )
    }
  }
  return {gap, text: details.join('; ')}
}

function row(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function count(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function pair(value: unknown) {
  return strings(value) && value.length === 2
}

function errors(value: unknown): value is Row[] {
  return (
    Array.isArray(value) &&
    value.every(
      (error) =>
        row(error) &&
        typeof error['message'] === 'string' &&
        (error['name'] === null || typeof error['name'] === 'string') &&
        (error['diff'] === null || typeof error['diff'] === 'string') &&
        strings(error['frames']),
    )
  )
}

function checkout(value: unknown): value is Checkout {
  return (
    row(value) &&
    strings(value['problems']) &&
    (value['head'] === null
      ? value['problems'].length > 0
      : typeof value['head'] === 'string' &&
        /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value['head'])) &&
    row(value['files']) &&
    Object.values(value['files']).every(
      (hash) =>
        typeof hash === 'string' &&
        (hash === 'missing' || /^[a-f0-9]{64}$/.test(hash)),
    )
  )
}

function validCase(value: Row): value is Case {
  return (
    strings([value['project'], value['module'], value['name'], value['id']]) &&
    typeof value['state'] === 'string' &&
    ['passed', 'failed', 'skipped', 'pending'].includes(value['state']) &&
    errors(value['errors']) &&
    typeof value['foreign'] === 'boolean' &&
    (value['retry'] === null || count(value['retry'])) &&
    (value['repeat'] === null || count(value['repeat'])) &&
    (value['windows'] === null ||
      (Array.isArray(value['windows']) &&
        value['windows'].every(
          (window) =>
            row(window) &&
            typeof window['closed'] === 'boolean' &&
            typeof window['unsupported'] === 'boolean' &&
            (window['retry'] === null || count(window['retry'])) &&
            (window['repeat'] === null || count(window['repeat'])) &&
            Array.isArray(window['editors']) &&
            window['editors'].every(validEditor),
        )))
  )
}

function validEditor(value: unknown) {
  return (
    row(value) &&
    typeof value['name'] === 'string' &&
    typeof value['helper'] === 'string' &&
    count(value['dropped']) &&
    strings(value['problems']) &&
    [value['seed'], value['final']].every(
      (snapshot) =>
        snapshot === null ||
        (row(snapshot) &&
          (snapshot['value'] === null || Array.isArray(snapshot['value'])) &&
          validSelection(snapshot['selection'])),
    ) &&
    Array.isArray(value['changes']) &&
    value['changes'].every(
      (change) =>
        row(change) &&
        Array.isArray(change['operations']) &&
        change['operations'].length > 0 &&
        change['operations'].every(typed) &&
        (change['origin'] === 'remote'
          ? !('patches' in change)
          : change['origin'] === 'local' &&
            Array.isArray(change['patches']) &&
            change['patches'].every(typed)),
    )
  )
}

function typed(value: unknown) {
  return row(value) && typeof value['type'] === 'string'
}

function validSelection(value: unknown) {
  return (
    value === null ||
    (row(value) &&
      (!('backward' in value) || typeof value['backward'] === 'boolean') &&
      [value['anchor'], value['focus']].every(
        (point) =>
          row(point) && Array.isArray(point['path']) && count(point['offset']),
      ))
  )
}

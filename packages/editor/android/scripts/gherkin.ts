import {compileSchema, isTypedObject} from '@portabletext/schema'
import {toTextspec} from '@portabletext/test'
import {After, Before, Given, Then, When} from 'racejar'
import type {Run, Step} from 'thumbjar'
import {jar} from 'thumbjar/vitest'
import {afterAll, expect} from 'vitest'
import type {TestContext} from 'vitest'
import {safeStringify} from '../../src/internal-utils/safe-json.ts'
import {gherkinSchemaDefinition} from '../../src/test/gherkin-schema.ts'
import {
  getSelectionAfterText,
  getSelectionBeforeText,
} from '../../test-utils/text-selection.ts'

type Assertion = {
  boundary: number
  text: string
  expected: string
  kind: 'state' | 'before' | 'after'
}
type Collection = {
  steps: Step[]
  assertions: Assertion[]
  unsupported: string[]
}
type Context = TestContext & {
  collection: Collection
  task: TestContext['task'] & {result?: {pending?: boolean}}
}

type KnownDifference = {scenario: string; boundary: number; actual: string}

/** Drives `steps` on the device and returns one record per step, in order. */
type RunSteps = (context: TestContext, steps: Step[]) => Promise<Run>

export function deviceDefinitions(
  run: RunSteps = runOnGherkinPage,
  differences: KnownDifference[] = [],
) {
  const unexpected: unknown[] = []
  if (differences.length) {
    afterAll(() => {
      if (unexpected.length) {
        throw new AggregateError(
          unexpected,
          'Unexpected device boundary failures',
        )
      }
    })
  }
  return {
    hooks: [
      Before((context: Context) => {
        context.collection = {steps: [], assertions: [], unsupported: []}
      }),
      After(async (context: Context) => {
        if (context.task.result?.state === 'fail') {
          return
        }
        if (context.collection.unsupported.length) {
          context.skip(
            `Not drivable: ${context.collection.unsupported.join('; ')}`,
          )
        }
        const listed = differences.filter(
          (difference) => difference.scenario === context.task.name,
        )
        const failures: unknown[] = []
        const invalid = new Set<number>()
        try {
          const result = await run(context, context.collection.steps)
          if (!listed.length) {
            assertBoundaries(context.collection, result)
            return
          }
          for (
            let boundary = 0;
            boundary < context.collection.steps.length;
            boundary++
          ) {
            try {
              const actual = toDeviceTextspec(
                result.steps[boundary]?.stateAfter,
              )
              const difference = listed.find(
                (entry) => entry.boundary === boundary + 1,
              )
              if (difference && actual !== difference.actual) {
                unexpected.push(
                  new Error(
                    `Boundary ${boundary + 1}: expected recorded state ${safeStringify(difference.actual)}, received ${safeStringify(actual)}`,
                  ),
                )
              }
            } catch (error) {
              invalid.add(boundary)
              unexpected.push(
                new Error(`Boundary ${boundary + 1}: ${String(error)}`),
              )
            }
          }
          for (const assertion of context.collection.assertions) {
            if (invalid.has(assertion.boundary)) {
              continue
            }
            try {
              assertBoundaries(
                {...context.collection, assertions: [assertion]},
                result,
              )
            } catch (error) {
              if (
                !listed.some(
                  (difference) =>
                    difference.boundary === assertion.boundary + 1,
                )
              ) {
                unexpected.push(error)
              }
              failures.push(error)
            }
          }
        } catch (error) {
          if (listed.length && !context.task.result?.pending) {
            unexpected.push(error)
          }
          throw error
        }
        if (failures.length || invalid.size) {
          throw new AggregateError(
            failures,
            'Device boundary assertions failed',
          )
        }
      }),
    ],
    stepDefinitions: [
      Given('{}', (context: Context, text: string, doc?: string) =>
        collect(context.collection, 'Context', text, doc),
      ),
      When('{}', (context: Context, text: string, doc?: string) =>
        collect(context.collection, 'Action', text, doc),
      ),
      Then('{}', (context: Context, text: string, doc?: string) =>
        collect(context.collection, 'Outcome', text, doc),
      ),
    ],
  }
}

async function runOnGherkinPage(
  context: TestContext,
  steps: Step[],
): Promise<Run> {
  const run = await jar(context).page('mount', 'gherkin').steps(steps).run()
  // The `mount` step is not one of the feature's steps, so the boundaries keep their numbers.
  return {...run, steps: run.steps.slice(1)}
}

export function collect(
  collection: Collection,
  type: string,
  text: string,
  doc?: string,
): void {
  const quoted = /^"((?:[^"\\]|\\.)*)" (.*)$/.exec(text)
  const value = quoted?.[1]?.replace(/\\(["\\])/g, '$1')
  const tail = quoted?.[2]
  const state = /^the editor state is(?: "((?:[^"\\]|\\.)*)")?$/.exec(text)
  if (state) {
    const expected = normalize(
      state[1]?.replace(/\\(["\\])/g, '$1') ?? doc ?? '',
    )
    if (type === 'Context') {
      collection.steps.push({type: 'page', name: 'state', args: expected})
    } else {
      collection.assertions.push({
        boundary: collection.steps.length - 1,
        text,
        expected,
        kind: 'state',
      })
    }
    return
  }
  if (type === 'Context' && text === 'one editor') {
    return
  }
  if (text === 'the editor is focused') {
    collection.steps.push({type: 'page', name: 'focus'})
    return
  }
  const caret = /^the caret is (put )?(before|after) "((?:[^"\\]|\\.)*)"$/.exec(
    text,
  )
  if (caret) {
    const expected = caret[3]!.replace(/\\(["\\])/g, '$1')
    const kind = caret[2] === 'before' ? 'before' : 'after'
    if (caret[1]) {
      collection.steps.push({type: 'page', name: kind, args: expected})
    } else {
      collection.assertions.push({
        boundary: collection.steps.length - 1,
        text,
        expected,
        kind,
      })
    }
    return
  }
  const selection = /^the selection is(?: "((?:[^"\\]|\\.)*)")?$/.exec(text)
  if (selection) {
    collection.steps.push({
      type: 'page',
      name: 'selection',
      args: normalize(selection[1]?.replace(/\\(["\\])/g, '$1') ?? doc ?? ''),
    })
    return
  }
  if (
    text === 'everything is selected' ||
    text === 'everything is selected backwards'
  ) {
    collection.steps.push({
      type: 'page',
      name: 'all',
      args: text.endsWith('backwards') ? 'backwards' : 'forwards',
    })
    return
  }
  if (value !== undefined && tail === 'is selected') {
    collection.steps.push({type: 'page', name: 'select', args: value})
    return
  }
  if (value !== undefined && tail === 'is inserted') {
    collection.steps.push({type: 'page', name: 'insert', args: value})
    return
  }
  if (value !== undefined && tail === 'is typed' && /^[a-z -]*$/.test(value)) {
    collection.steps.push({type: 'type', text: value})
    return
  }
  const pressed = /^is pressed(?: (\d+) times)?$/.exec(tail ?? '')
  if (pressed && (value === '{Enter}' || value === '{Backspace}')) {
    const times = Number(pressed[1] ?? 1)
    if (value === '{Backspace}') {
      collection.steps.push({type: 'backspace', times})
    } else {
      for (let press = 0; press < times; press++) {
        collection.steps.push({type: 'enter'})
      }
    }
    return
  }
  if (text === 'undo is performed' || text === 'redo is performed') {
    collection.steps.push({
      type: 'page',
      name: text.startsWith('undo') ? 'undo' : 'redo',
    })
    return
  }
  collection.unsupported.push(text)
}

export function assertBoundaries(collection: Collection, result: Run): void {
  for (const assertion of collection.assertions) {
    const stateAfter = result.steps[assertion.boundary]?.stateAfter
    expect(
      typeof stateAfter,
      `Then ${assertion.text} (boundary ${assertion.boundary + 1}) has no textspec`,
    ).toEqual('object')
    const state = toDeviceTextspec(stateAfter)
    if (assertion.kind === 'state') {
      const actual = /(?<!\\)[|^]/.test(assertion.expected)
        ? state
        : state.replace(/(?<!\\)[|^]/g, '')
      expect(
        actual,
        `Then ${assertion.text} (boundary ${assertion.boundary + 1})`,
      ).toEqual(assertion.expected)
    } else {
      const editorState = parseDeviceState(stateAfter)
      const context = {
        schema: compileSchema(gherkinSchemaDefinition),
        value: editorState.value,
        containers: new Map(),
      }
      const selection =
        assertion.kind === 'before'
          ? getSelectionBeforeText(context, assertion.expected)
          : getSelectionAfterText(context, assertion.expected)
      expect(
        editorState.selection
          ? {
              ...editorState.selection,
              backward: editorState.selection.backward ?? false,
            }
          : null,
        `Then ${assertion.text} (boundary ${assertion.boundary + 1}): ${state}`,
      ).toEqual(selection)
    }
  }
}

function normalize(text: string): string {
  return text.replace(/\\n/g, '\n').replace(/;;/g, '\n')
}

/** Validates `value` as an array of typed objects and each `block`'s `children` as an array of typed objects. Containers remain opaque. */
function parseDeviceState(state: unknown) {
  if (
    !state ||
    typeof state !== 'object' ||
    !('value' in state) ||
    !('selection' in state)
  ) {
    throw new Error('malformed editor state: missing value or selection')
  }
  if (!Array.isArray(state.value) || !state.value.every(isTypedObject)) {
    throw new Error(
      'malformed editor state: value must be an array of typed objects',
    )
  }
  for (const block of state.value) {
    if (block._type === 'block') {
      if (
        !Array.isArray(block.children) ||
        !block.children.every(isTypedObject)
      ) {
        throw new Error(
          'malformed editor state: block children must be an array of typed objects',
        )
      }
    }
  }
  return state as Pick<Parameters<typeof toTextspec>[0], 'value' | 'selection'>
}

export function toDeviceTextspec(state: unknown): string {
  const editorState = parseDeviceState(state)
  return toTextspec({
    schema: compileSchema(gherkinSchemaDefinition),
    ...editorState,
  })
}

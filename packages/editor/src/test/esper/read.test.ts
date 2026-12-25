import {expect, test} from 'vitest'
import {createRelay} from '../../editor/relay'
import {safeParse, safeStringify} from '../../internal-utils/safe-json'
import {createRecorder} from './fixture'
import {compare, read, show} from './read'

const checkout = {head: 'a'.repeat(40), files: {}, problems: []}
const start = {
  type: 'start',
  ref: 'run/1',
  modules: [['browser', 'foo.ts']],
  checkout,
}
const snapshot = {value: [], selection: null}
const editor = {
  helper: 'createTestEditor',
  name: 'editor',
  seed: snapshot,
  final: snapshot,
  changes: [],
  dropped: 0,
  problems: [],
}
const attempt = {
  closed: true,
  retry: 0,
  repeat: 0,
  unsupported: false,
  editors: [editor],
}
const result = {
  type: 'case',
  id: '1',
  project: 'browser',
  module: 'foo.ts',
  name: 'foo',
  state: 'passed',
  retry: 0,
  repeat: 0,
  errors: [],
  foreign: false,
  windows: [attempt],
}
const end = {
  type: 'end',
  reason: 'passed',
  results: [['1', 'passed']],
  modules: [
    {module: 'foo.ts', project: 'browser', state: 'passed', errors: []},
  ],
  errors: [],
  checkout,
}

test('recorded missing fields survive JSON and differ from empty arrays', ({
  task,
  signal,
}) => {
  const recorder = createRecorder('test')
  const relay = createRelay()
  relay.start()
  const close = recorder.open(task, signal)
  recorder.enter(
    'createTestEditor',
    'editor',
  )?.({
    getSnapshot: () => ({context: {value: undefined, selection: null}}),
    on: relay.on,
  })
  close()
  const missing = read(
    'run/1',
    lines(start, {...result, windows: task.meta.esper?.windows}, end),
  )
  const empty = read('run/1', lines(start, result, end))
  const field = {value: null, selection: null}
  expect(
    safeParse(show(missing, 'foo').split('\n').slice(2, -1).join('\n')),
  ).toEqual({
    ...result,
    windows: [{...attempt, editors: [{...editor, seed: field, final: field}]}],
  })
  expect(compare(missing, empty))
    .toEqual(`["browser","foo.ts","foo"] (passed → passed)
  window 1 #1 editor seed value: null → []
  window 1 #1 editor final value: null → []
run/1: passed (1 case)
run/1: passed (1 case)`)
})

test('an omitted value is not an observed missing field', () => {
  const incomplete = {...editor, seed: {selection: null}}
  expect(() =>
    read(
      'run/1',
      lines(
        start,
        {...result, windows: [{...attempt, editors: [incomplete]}]},
        end,
      ),
    ),
  ).toThrow('malformed case')
})

test('compares grouping and actual selection even when both cases pass', () => {
  const operation = {type: 'insert.text', path: [], text: 'foo', offset: 0}
  const local = {origin: 'local', operations: [operation], patches: []}
  const selection = {
    anchor: {path: [], offset: 0},
    focus: {path: [], offset: 3},
    backward: true,
  }
  const before = {...editor, changes: [local, local]}
  const after = {
    ...editor,
    final: {value: [], selection},
    changes: [{...local, operations: [operation, operation]}],
  }
  const left = read(
    'run/1',
    lines(start, {...result, windows: [{...attempt, editors: [before]}]}, end),
  )
  const right = read(
    'run/1',
    lines(start, {...result, windows: [{...attempt, editors: [after]}]}, end),
  )
  expect(compare(left, right))
    .toEqual(`["browser","foo.ts","foo"] (passed → passed)
  window 1 #1 editor final selection: null → {"anchor":{"path":[],"offset":0},"focus":{"path":[],"offset":3},"backward":true}
  window 1 #1 editor first different change 1 (2 → 1): {"origin":"local","operations":[{"type":"insert.text","path":[],"text":"foo","offset":0}],"patches":[]} → {"origin":"local","operations":[{"type":"insert.text","path":[],"text":"foo","offset":0},{"type":"insert.text","path":[],"text":"foo","offset":0}],"patches":[]}
run/1: passed (1 case)
run/1: passed (1 case)`)
})

test.each([
  [{windows: null}, 'unobserved'],
  [{foreign: true, windows: null}, 'foreign session'],
  [{windows: [{...attempt, editors: []}]}, 'window 1: no editor'],
  [
    {windows: [{...attempt, unsupported: true, editors: []}]},
    'window 1: unsupported attribution',
  ],
  [
    {windows: [{...attempt, editors: [{...editor, dropped: 1}]}]},
    'window 1 editor: partial (1 dropped)',
  ],
] as const)(
  'distinguishes %o from a subscribed editor with no changes',
  (gap, description) => {
    const left = read('run/1', lines(start, {...result, ...gap}, end))
    const right = read('run/1', lines(start, result, end))
    expect(compare(left, right))
      .toEqual(`! ["browser","foo.ts","foo"]: ${description} → window 1 editor: 0 changes
run/1: passed (1 case)
run/1: passed (1 case)`)
  },
)

test('a retry without its second window is a gap even in identical green runs', () => {
  const missing = read('run/1', lines(start, {...result, retry: 1}, end))
  expect(compare(missing, missing))
    .toEqual(`! ["browser","foo.ts","foo"]: check retry/repeat coverage; window 1 editor: 0 changes → check retry/repeat coverage; window 1 editor: 0 changes
run/1: passed (1 case)
run/1: passed (1 case)`)
})

test('reports skipped cases on both sides', () => {
  const skipped = read(
    'run/1',
    lines(
      start,
      {...result, state: 'skipped', windows: null},
      {...end, results: [['1', 'skipped']]},
    ),
  )
  expect(compare(skipped, skipped))
    .toEqual(`! ["browser","foo.ts","foo"]: skipped → skipped
run/1: passed (1 case)
run/1: passed (1 case)`)
})

test('counts a fully observed quiet case apart from missing observations', () => {
  const quiet = read('run/1', lines(start, result, end))
  expect(compare(quiet, quiet))
    .toEqual(`Unchanged cases (equal as JSON): 1 (zero changes: 1)
run/1: passed (1 case)
run/1: passed (1 case)`)
})

test('keeps complete cases before a torn write and refuses ambiguous identities', () => {
  const interrupted = read(
    'run/1',
    `${lines(start, result, {...result, id: '2'})}{"type":`,
  )
  const complete = read('run/1', lines(start, result, end))
  expect(compare(interrupted, complete))
    .toEqual(`! ["browser","foo.ts","foo"]: missing or ambiguous (2 → 1)
run/1: unfinished (2 cases)
! unfinished last record
! interrupted or unfinished cycle
run/1: passed (1 case)`)
  expect(() => show(complete, 'bar')).toThrow('no matching case')
})

test('reports inconsistent results and a changing checkout', () => {
  const changed = {...checkout, files: {'tests/foo.ts': 'b'.repeat(64)}}
  expect(
    read(
      'run/1',
      lines(start, result, {...end, results: [], checkout: changed}),
    ).gaps,
  ).toEqual([
    'duplicate ID or case results disagree with run end',
    'checkout changed during cycle',
  ])
})

test('a missing patch list is not a local change with zero patches', () => {
  const incomplete = {
    ...editor,
    changes: [{origin: 'local', operations: [{type: 'unset', path: []}]}],
  }
  expect(() =>
    read(
      'run/1',
      lines(
        start,
        {...result, windows: [{...attempt, editors: [incomplete]}]},
        end,
      ),
    ),
  ).toThrow('malformed case')
})

test('reports a missing module even when the surviving cases agree', () => {
  const selected = {
    ...start,
    modules: [...start.modules, ['browser', 'bar.ts']],
  }
  expect(read('run/1', lines(selected, result, end)).gaps).toEqual([
    'selected modules disagree with run end',
  ])
})

test('a malformed selection cannot look like complete editor evidence', () => {
  const incomplete = {...editor, final: {value: [], selection: {}}}
  expect(() =>
    read(
      'run/1',
      lines(
        start,
        {...result, windows: [{...attempt, editors: [incomplete]}]},
        end,
      ),
    ),
  ).toThrow('malformed case')
})

test('compares retained errors and editor counts even when both cases pass', () => {
  const error = {name: 'Error', message: 'foo', diff: null, frames: []}
  const left = read('run/1', lines(start, result, end))
  const right = read(
    'run/1',
    lines(
      start,
      {
        ...result,
        errors: [error],
        windows: [{...attempt, editors: [editor, {...editor, name: 'other'}]}],
      },
      end,
    ),
  )
  expect(compare(left, right))
    .toEqual(`["browser","foo.ts","foo"] (passed → passed)
  errors: [] → [{"name":"Error","message":"foo","diff":null,"frames":[]}]
  window 1 editors: 1 → 2
run/1: passed (1 case)
run/1: passed (1 case)`)
})

test('accounts for cases without differences when either cycle has a gap', () => {
  const second = {...result, id: '2', name: 'bar'}
  const complete = {
    ...end,
    results: [
      ['1', 'passed'],
      ['2', 'passed'],
    ],
  }
  const stable = read('run/1', lines(start, result, second, complete))
  const unstable = read(
    'run/1',
    lines(start, result, second, {
      ...complete,
      checkout: {...checkout, files: {'tests/foo.ts': 'b'.repeat(64)}},
    }),
  )
  expect(compare(unstable, stable))
    .toEqual(`Cases without differences, not counted as unchanged because of gaps below: 2
run/1: passed (2 cases)
! checkout changed during cycle
run/1: passed (2 cases)`)
  expect(compare(stable, unstable))
    .toEqual(`Cases without differences, not counted as unchanged because of gaps below: 2
run/1: passed (2 cases)
run/1: passed (2 cases)
! checkout changed during cycle`)
})

test('equal as JSON is not equal as recorded values', () => {
  const operation = {type: 'set', path: ['a']}
  const withUndefined = {
    ...editor,
    changes: [
      {
        origin: 'local',
        operations: [{...operation, value: {key: undefined}}],
        patches: [{type: 'set', path: [], value: [undefined, Number.NaN]}],
      },
    ],
  }
  const asJson = {
    ...editor,
    changes: [
      {
        origin: 'local',
        operations: [{...operation, value: {}}],
        patches: [{type: 'set', path: [], value: [null, null]}],
      },
    ],
  }
  const [left, right] = [withUndefined, asJson].map((observed) =>
    read(
      'run/1',
      lines(
        start,
        {...result, windows: [{...attempt, editors: [observed]}]},
        end,
      ),
    ),
  )
  expect(compare(left!, right!))
    .toEqual(`Unchanged cases (equal as JSON): 1 (zero changes: 0)
run/1: passed (1 case)
run/1: passed (1 case)`)
})

function lines(...records: readonly object[]) {
  return records.map((record) => `${safeStringify(record)}\n`).join('')
}

import {expect, test, vi} from 'vitest'
import {createRelay, type ChangeEvent} from '../../editor/relay'
import {createRecorder} from './fixture'

const snapshot = {context: {value: [], selection: null}}

test('a failed final snapshot still disposes the subscription before retry', ({
  task,
  signal,
}) => {
  const recorder = createRecorder('test')
  const relay = createRelay()
  relay.start()
  const close = recorder.open(task, signal)
  const getSnapshot = vi
    .fn(() => snapshot)
    .mockReturnValueOnce(snapshot)
    .mockImplementationOnce(() => {
      throw new Error('disposed')
    })
  const on = vi.spyOn(relay, 'on')
  recorder.enter('createTestEditor', 'editor')?.({getSnapshot, on: relay.on})
  const unsubscribe = vi.spyOn(on.mock.results[0]!.value, 'unsubscribe')
  close()
  expect(unsubscribe).toHaveBeenCalledTimes(1)
  const finish = recorder.open(task, signal)
  recorder.enter('createTestEditor', 'editor')?.({getSnapshot, on: relay.on})
  const change: ChangeEvent = {
    type: 'change',
    origin: 'remote',
    operations: [{type: 'insert.text', path: [], offset: 0, text: 'foo'}],
  }
  relay.send(change)
  finish()
  relay.send(change)
  expect(task.meta.esper?.windows[0]?.editors).toEqual([
    {
      helper: 'createTestEditor',
      name: 'editor',
      seed: snapshot.context,
      final: null,
      changes: [],
      dropped: 0,
      problems: ['final snapshot unavailable'],
    },
  ])
  expect(task.meta.esper?.windows[1]?.editors).toEqual([
    {
      helper: 'createTestEditor',
      name: 'editor',
      seed: snapshot.context,
      final: snapshot.context,
      changes: [{origin: 'remote', operations: change.operations}],
      dropped: 0,
      problems: [],
    },
  ])
})

test('keeps editor boundaries and copies each local batch before the next delivery', ({
  task,
  signal,
}) => {
  const recorder = createRecorder('test')
  const close = recorder.open(task, signal)
  const relay = createRelay()
  relay.start()
  const point = {path: [], offset: 0}
  const selection = {anchor: point, focus: point}
  recorder.enter(
    'createTestEditors',
    'editor A',
  )?.({getSnapshot: () => ({context: {value: [], selection}}), on: relay.on})
  recorder.enter(
    'createTestEditors',
    'editor B',
  )?.({getSnapshot: () => snapshot, on: createRelay().on})
  const event: ChangeEvent = {
    type: 'change',
    origin: 'local',
    operations: [{type: 'insert.text', path: [], offset: 0, text: 'foo'}],
    patches: [{type: 'set', path: [], value: 'foo'}],
  }
  relay.send(event)
  event.operations.length = 0
  event.patches.length = 0
  point.offset = 3
  close()
  point.offset = 4
  expect(task.meta.esper?.windows[0]?.editors).toEqual([
    {
      helper: 'createTestEditors',
      name: 'editor A',
      seed: {
        value: [],
        selection: {
          anchor: {path: [], offset: 0},
          focus: {path: [], offset: 0},
        },
      },
      final: {
        value: [],
        selection: {
          anchor: {path: [], offset: 3},
          focus: {path: [], offset: 3},
        },
      },
      changes: [
        {
          origin: 'local',
          operations: [{type: 'insert.text', path: [], offset: 0, text: 'foo'}],
          patches: [{type: 'set', path: [], value: 'foo'}],
        },
      ],
      dropped: 0,
      problems: [],
    },
    {
      helper: 'createTestEditors',
      name: 'editor B',
      seed: snapshot.context,
      final: snapshot.context,
      changes: [],
      dropped: 0,
      problems: [],
    },
  ])
})

test('marks both overlapping attempts unsupported and refuses late subscriptions', ({
  task,
  signal,
}) => {
  const recorder = createRecorder('test')
  const first = recorder.open(task, signal)
  const late = recorder.enter('createTestEditor', 'editor')
  const second = recorder.open(task, signal)
  first()
  const relay = createRelay()
  const on = vi.spyOn(relay, 'on')
  late?.({getSnapshot: () => snapshot, on: relay.on})
  expect(recorder.enter('createTestEditor', 'editor')).toEqual(undefined)
  second()
  expect(on).toHaveBeenCalledTimes(0)
  expect(task.meta.esper?.windows[0]?.unsupported).toEqual(true)
  expect(task.meta.esper?.windows[1]?.unsupported).toEqual(true)
})

test('counts changes beyond the capture limit', ({task, signal}) => {
  const recorder = createRecorder('test')
  const close = recorder.open(task, signal)
  const relay = createRelay()
  relay.start()
  recorder.enter(
    'createTestEditor',
    'editor',
  )?.({getSnapshot: () => snapshot, on: relay.on})
  for (let offset = 0; offset < 1002; offset++) {
    relay.send({
      type: 'change',
      origin: 'remote',
      operations: [{type: 'insert.text', path: [], offset, text: 'foo'}],
    })
  }
  close()
  expect(task.meta.esper?.windows[0]?.editors[0]?.changes.length).toEqual(1000)
  expect(task.meta.esper?.windows[0]?.editors[0]?.dropped).toEqual(2)
})

test('a timeout makes its window and the retry unsupported', ({task}) => {
  const recorder = createRecorder('test')
  const timeout = new AbortController()
  const first = recorder.open(task, timeout.signal)
  recorder.enter('createTestEditor', 'attempt 1')
  timeout.abort()
  first()
  const retry = recorder.open(task, timeout.signal)
  expect(recorder.enter('createTestEditor', 'attempt 2')).toEqual(undefined)
  retry()
  expect(
    task.meta.esper?.windows.map((window) => [
      window.unsupported,
      window.editors.map((editor) => editor.name),
    ]),
  ).toEqual([
    [true, ['attempt 1']],
    [true, []],
  ])
})

test('a failed attempt without a timeout leaves both retry windows observed', ({
  task,
}) => {
  const recorder = createRecorder('test')
  const signal = new AbortController().signal
  const failed = recorder.open(task, signal)
  recorder.enter('createTestEditor', 'attempt 1')
  failed()
  const clean = recorder.open(task, signal)
  recorder.enter('createTestEditor', 'attempt 2')
  clean()
  expect(
    task.meta.esper?.windows.map((window) => [
      window.unsupported,
      window.editors.map((editor) => editor.name),
    ]),
  ).toEqual([
    [false, ['attempt 1']],
    [false, ['attempt 2']],
  ])
})

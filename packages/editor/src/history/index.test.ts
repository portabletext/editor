import type {Patch} from '@portabletext/patches'
import {
  compileSchema,
  defineSchema,
  type PortableTextBlock,
} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import type {EditorActor} from '../editor/editor-machine'
import {setupRemotePatches} from '../editor/remote-patches'
import {subscribeHistory} from '../editor/subscriber.history'
import {inTestChange} from '../engine/core/change.test-utils'
import {subscribeToOperations} from '../engine/core/operation-channel'
import {createEditor} from '../engine/create-editor'
import {buildIndexMaps} from '../internal-utils/build-index-maps'
import {IndexMap} from '../internal-utils/index-map'
import {historyRedoOperationImplementation} from '../operations/operation.history.redo'
import {historyUndoOperationImplementation} from '../operations/operation.history.undo'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import {
  createHistory,
  record,
  redo,
  undo,
  UNDO_STEP_LIMIT,
  type History,
  type HistoryEntry,
} from './index'

describe(createHistory.name, () => {
  test('returns empty undos and redos stacks', () => {
    expect(createHistory()).toEqual({undos: [], redos: []})
  })
})

describe(record.name, () => {
  test('pushes a new entry onto undos in place when merge is false', () => {
    const history = createHistory()
    const entry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
    }

    record(history, entry, {merge: false})

    expect(history).toEqual({
      undos: [entry],
      redos: [],
    })
  })

  test('pushes operations onto the last undo entry in place when merge is true, keeping its timestamp and array identity', () => {
    const firstTimestamp = new Date('2026-01-01T00:00:00.000Z')
    const secondTimestamp = new Date('2026-01-01T00:00:05.000Z')
    const firstEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
      timestamp: firstTimestamp,
    }
    const operationsRef = firstEntry.operations
    const history: History = {
      undos: [firstEntry],
      redos: [],
    }
    const nextEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 3,
          text: 'bar',
        },
      ],
      timestamp: secondTimestamp,
    }

    record(history, nextEntry, {merge: true})

    expect(history.undos[0]).toBe(firstEntry)
    expect(history.undos[0]?.operations).toBe(operationsRef)
    expect(history).toEqual({
      undos: [
        {
          operations: [
            {
              type: 'insert.text',
              path: [{_key: 'b0'}, 'children', {_key: 's0'}],
              offset: 0,
              text: 'foo',
            },
            {
              type: 'insert.text',
              path: [{_key: 'b0'}, 'children', {_key: 's0'}],
              offset: 3,
              text: 'bar',
            },
          ],
          timestamp: firstTimestamp,
        },
      ],
      redos: [],
    })
  })

  test('pushes as a new entry when merge is true on an empty undo stack', () => {
    const history = createHistory()
    const entry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
    }

    record(history, entry, {merge: true})

    expect(history).toEqual({
      undos: [entry],
      redos: [],
    })
  })

  test('clears redos when the recorded entry contains a non-selection operation', () => {
    const undoneEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'bar',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:01.000Z'),
    }
    const history: History = {
      undos: [],
      redos: [undoneEntry],
    }
    const newEntry: HistoryEntry = {
      operations: [
        {
          type: 'set.selection',
          properties: {
            anchor: {
              path: [{_key: 'b0'}, 'children', {_key: 's0'}],
              offset: 0,
            },
            focus: {
              path: [{_key: 'b0'}, 'children', {_key: 's0'}],
              offset: 0,
            },
          },
          newProperties: {
            anchor: {
              path: [{_key: 'b0'}, 'children', {_key: 's0'}],
              offset: 0,
            },
            focus: {
              path: [{_key: 'b0'}, 'children', {_key: 's0'}],
              offset: 0,
            },
          },
        },
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:02.000Z'),
    }

    record(history, newEntry, {merge: false})

    expect(history).toEqual({
      undos: [newEntry],
      redos: [],
    })
  })

  test('preserves redos when the recorded entry holds only set.selection operations', () => {
    const existingUndo: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
    }
    const undoneEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 3,
          text: 'bar',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:01.000Z'),
    }
    const history: History = {
      undos: [existingUndo],
      redos: [undoneEntry],
    }
    const selectionOp = {
      type: 'set.selection' as const,
      properties: {
        anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 3},
        focus: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 3},
      },
      newProperties: {
        anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 0},
        focus: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 0},
      },
    }
    const selectionEntry: HistoryEntry = {
      operations: [selectionOp],
      timestamp: new Date('2026-01-01T00:00:02.000Z'),
    }

    record(history, selectionEntry, {merge: true})

    expect(history).toEqual({
      undos: [
        {
          operations: [
            {
              type: 'insert.text',
              path: [{_key: 'b0'}, 'children', {_key: 's0'}],
              offset: 0,
              text: 'foo',
            },
            selectionOp,
          ],
          timestamp: existingUndo.timestamp,
        },
      ],
      redos: [undoneEntry],
    })
  })

  test('drops the oldest undo entry once undos exceeds 1000 entries', () => {
    const history = createHistory()
    for (let index = 0; index < UNDO_STEP_LIMIT + 2; index++) {
      record(
        history,
        {
          operations: [
            {
              type: 'insert.text',
              path: [{_key: 'b0'}, 'children', {_key: 's0'}],
              offset: index,
              text: `${index}`,
            },
          ],
          timestamp: new Date(index),
        },
        {merge: false},
      )
    }

    expect(history.undos).toHaveLength(1000)
    expect(history.undos[0]).toEqual({
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 2,
          text: '2',
        },
      ],
      timestamp: new Date(2),
    })
    expect(history.undos[999]).toEqual({
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 1001,
          text: '1001',
        },
      ],
      timestamp: new Date(1001),
    })
  })
})

describe(undo.name, () => {
  test('does nothing when undos is empty', () => {
    const history = createHistory()
    const apply = vi.fn()

    undo(() => history, apply)

    expect(apply).not.toHaveBeenCalled()
    expect(history).toEqual({undos: [], redos: []})
  })

  test('does nothing when the top undo entry has no operations', () => {
    const emptyEntry: HistoryEntry = {
      operations: [],
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
    }
    const history: History = {
      undos: [emptyEntry],
      redos: [],
    }
    const apply = vi.fn()

    undo(() => history, apply)

    expect(apply).not.toHaveBeenCalled()
    expect(history).toEqual({undos: [emptyEntry], redos: []})
  })

  test('calls apply with the top undo entry before moving it to redos', () => {
    const firstEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
    }
    const secondEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 3,
          text: 'bar',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:01.000Z'),
    }
    const history: History = {
      undos: [firstEntry, secondEntry],
      redos: [],
    }
    const seenDuringApply: Array<{
      entry: HistoryEntry
      undoLength: number
      redoLength: number
    }> = []

    undo(
      () => history,
      (entry) => {
        seenDuringApply.push({
          entry,
          undoLength: history.undos.length,
          redoLength: history.redos.length,
        })
      },
    )

    expect(seenDuringApply).toEqual([
      {
        entry: secondEntry,
        undoLength: 2,
        redoLength: 0,
      },
    ])
    expect(history).toEqual({
      undos: [firstEntry],
      redos: [secondEntry],
    })
  })

  test('retains operations merged into the top undo entry during apply when moving it to redos', () => {
    const entry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
    }
    const history: History = {
      undos: [entry],
      redos: [],
    }

    undo(
      () => history,
      () => {
        record(
          history,
          {
            operations: [
              {
                type: 'insert.text',
                path: [{_key: 'b0'}, 'children', {_key: 's0'}],
                offset: 0,
                text: 'bar',
              },
            ],
            timestamp: new Date('2026-01-01T00:00:01.000Z'),
          },
          {merge: true},
        )
      },
    )

    expect(history).toEqual({
      undos: [],
      redos: [
        {
          operations: [
            {
              type: 'insert.text',
              path: [{_key: 'b0'}, 'children', {_key: 's0'}],
              offset: 0,
              text: 'foo',
            },
            {
              type: 'insert.text',
              path: [{_key: 'b0'}, 'children', {_key: 's0'}],
              offset: 0,
              text: 'bar',
            },
          ],
          timestamp: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
    })
  })

  test('leaves both stacks unchanged when apply returns false', () => {
    const entry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
    }
    const history: History = {
      undos: [entry],
      redos: [],
    }

    undo(
      () => history,
      () => false,
    )

    expect(history).toEqual({
      undos: [entry],
      redos: [],
    })
  })

  test('propagates errors from apply without moving the entry to redos', () => {
    const entry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
    }
    const history: History = {
      undos: [entry],
      redos: [],
    }

    expect(() =>
      undo(
        () => history,
        () => {
          throw new Error('boom')
        },
      ),
    ).toThrow('boom')
    expect(history).toEqual({undos: [entry], redos: []})
  })
})

describe(redo.name, () => {
  test('does nothing when redos is empty', () => {
    const history = createHistory()
    const apply = vi.fn()

    redo(() => history, apply)

    expect(apply).not.toHaveBeenCalled()
    expect(history).toEqual({undos: [], redos: []})
  })

  test('does nothing when the top redo entry has no operations', () => {
    const emptyEntry: HistoryEntry = {
      operations: [],
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
    }
    const history: History = {
      undos: [],
      redos: [emptyEntry],
    }
    const apply = vi.fn()

    redo(() => history, apply)

    expect(apply).not.toHaveBeenCalled()
    expect(history).toEqual({undos: [], redos: [emptyEntry]})
  })

  test('calls apply with the top redo entry before moving it to undos', () => {
    const firstEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
    }
    const secondEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 3,
          text: 'bar',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:01.000Z'),
    }
    const history: History = {
      undos: [firstEntry],
      redos: [secondEntry],
    }
    const seenDuringApply: Array<{
      entry: HistoryEntry
      undoLength: number
      redoLength: number
    }> = []

    redo(
      () => history,
      (entry) => {
        seenDuringApply.push({
          entry,
          undoLength: history.undos.length,
          redoLength: history.redos.length,
        })
      },
    )

    expect(seenDuringApply).toEqual([
      {
        entry: secondEntry,
        undoLength: 1,
        redoLength: 1,
      },
    ])
    expect(history).toEqual({
      undos: [firstEntry, secondEntry],
      redos: [],
    })
  })

  test('preserves entries recorded onto undos during apply before pushing the replayed entry', () => {
    const replayedEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
    }
    const repairEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 3,
          text: 'bar',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:01.000Z'),
    }
    const history: History = {
      undos: [],
      redos: [replayedEntry],
    }

    redo(
      () => history,
      () => {
        record(history, repairEntry, {merge: false})
      },
    )

    expect(history).toEqual({
      undos: [repairEntry, replayedEntry],
      redos: [],
    })
  })

  test('leaves both stacks unchanged when apply returns false', () => {
    const entry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
    }
    const history: History = {
      redos: [entry],
      undos: [],
    }

    redo(
      () => history,
      () => false,
    )

    expect(history).toEqual({
      undos: [],
      redos: [entry],
    })
  })

  test('propagates errors from apply without moving the entry to undos', () => {
    const entry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
      timestamp: new Date('2026-01-01T00:00:00.000Z'),
    }
    const history: History = {
      undos: [],
      redos: [entry],
    }

    expect(() =>
      redo(
        () => history,
        () => {
          throw new Error('boom')
        },
      ),
    ).toThrow('boom')
    expect(history).toEqual({undos: [], redos: [entry]})
  })
})

describe('normalization during replay', () => {
  test('Scenario: normalization during redo records a repair undo entry ahead of the replayed entry', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:01.000Z'))
    try {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const editor = createHistoryTestEditor(
        [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: spanKey, text: '', marks: []}],
          },
        ],
        keyGenerator,
      )
      editor.history = {
        undos: [],
        redos: [
          {
            operations: [
              {
                type: 'insert.text',
                path: [{_key: blockKey}, 'children', {_key: spanKey}],
                offset: 0,
                text: 'foo',
              },
            ],
            timestamp: new Date('2026-01-01T00:00:00.000Z'),
          },
        ],
      }

      let repaired = false
      editor.normalizeNode = () => {
        if (repaired) {
          return
        }
        repaired = true
        editor.apply({
          type: 'insert.text',
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
          text: 'bar',
        })
      }

      inTestChange(editor, () => {
        historyRedoOperationImplementation({
          operation: {editor, type: 'history.redo'},
          snapshot: editor.snapshot,
        })
      })

      expect(editor.snapshot.context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: spanKey, text: 'foobar', marks: []}],
        },
      ])
      expect(editor.history).toEqual({
        undos: [
          {
            operations: [
              {
                type: 'insert.text',
                path: [{_key: blockKey}, 'children', {_key: spanKey}],
                offset: 3,
                text: 'bar',
              },
            ],
            timestamp: new Date('2026-01-01T00:00:01.000Z'),
          },
          {
            operations: [
              {
                type: 'insert.text',
                path: [{_key: blockKey}, 'children', {_key: spanKey}],
                offset: 0,
                text: 'foo',
              },
            ],
            timestamp: new Date('2026-01-01T00:00:00.000Z'),
          },
        ],
        redos: [],
      })
    } finally {
      vi.useRealTimers()
    }
  })

  test('Scenario: normalization during undo merges the repair into the undone entry moved to redos', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:01.000Z'))
    try {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const editor = createHistoryTestEditor(
        [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          },
        ],
        keyGenerator,
      )
      editor.history = {
        undos: [
          {
            operations: [
              {
                type: 'insert.text',
                path: [{_key: blockKey}, 'children', {_key: spanKey}],
                offset: 0,
                text: 'foo',
              },
            ],
            timestamp: new Date('2026-01-01T00:00:00.000Z'),
          },
        ],
        redos: [],
      }

      let repaired = false
      editor.normalizeNode = () => {
        if (repaired) {
          return
        }
        repaired = true
        editor.apply({
          type: 'insert.text',
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
          text: 'bar',
        })
      }

      inTestChange(editor, () => {
        historyUndoOperationImplementation({
          operation: {editor, type: 'history.undo'},
          snapshot: editor.snapshot,
        })
      })

      expect(editor.snapshot.context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: spanKey, text: 'bar', marks: []}],
        },
      ])
      expect(editor.history).toEqual({
        undos: [],
        redos: [
          {
            operations: [
              {
                type: 'insert.text',
                path: [{_key: blockKey}, 'children', {_key: spanKey}],
                offset: 0,
                text: 'foo',
              },
              {
                type: 'insert.text',
                path: [{_key: blockKey}, 'children', {_key: spanKey}],
                offset: 0,
                text: 'bar',
              },
            ],
            timestamp: new Date('2026-01-01T00:00:00.000Z'),
          },
        ],
      })
    } finally {
      vi.useRealTimers()
    }
  })
})

test('Scenario: remote unset during undo preserves baseline stacks', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const editor = createHistoryTestEditor(
    [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      },
    ],
    keyGenerator,
  )
  const entry: HistoryEntry = {
    operations: [
      {
        type: 'insert.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
        text: 'foo',
      },
    ],
    timestamp: new Date(0),
  }
  editor.history = {undos: [entry], redos: []}
  const subscriptions: Array<() => () => void> = []
  let deliver: (event: {patches: Array<Patch>}) => void = () => {
    throw new Error('not subscribed')
  }
  setupRemotePatches({
    editor,
    subscriptions,
    editorActor: {
      getSnapshot: () => ({context: editor.snapshot.context}),
      on: (_type: string, listener: typeof deliver) => {
        deliver = listener
        return {unsubscribe() {}}
      },
    } as unknown as EditorActor,
  })
  subscriptions[0]!()
  editor.normalizeNode = () => {}
  let delivered = false
  subscribeToOperations(editor, () => {
    if (!delivered) {
      delivered = true
      deliver({patches: [{type: 'unset', path: []}]})
    }
  })
  inTestChange(editor, () => {
    historyUndoOperationImplementation({
      operation: {editor, type: 'history.undo'},
      snapshot: editor.snapshot,
    })
  })
  expect(editor.snapshot.context.value).toEqual([])
  expect(editor.history).toEqual({undos: [], redos: [entry]})
})

test('Scenario: remote unset during redo preserves baseline stacks', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const editor = createHistoryTestEditor(
    [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      },
    ],
    keyGenerator,
  )
  const entry: HistoryEntry = {
    operations: [
      {
        type: 'insert.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
        text: 'foo',
      },
    ],
    timestamp: new Date(0),
  }
  editor.history = {undos: [], redos: [entry]}
  const subscriptions: Array<() => () => void> = []
  let deliver: (event: {patches: Array<Patch>}) => void = () => {
    throw new Error('not subscribed')
  }
  setupRemotePatches({
    editor,
    subscriptions,
    editorActor: {
      getSnapshot: () => ({context: editor.snapshot.context}),
      on: (_type: string, listener: typeof deliver) => {
        deliver = listener
        return {unsubscribe() {}}
      },
    } as unknown as EditorActor,
  })
  subscriptions[0]!()
  editor.normalizeNode = () => {}
  let delivered = false
  subscribeToOperations(editor, () => {
    if (!delivered) {
      delivered = true
      deliver({patches: [{type: 'unset', path: []}]})
    }
  })
  inTestChange(editor, () => {
    historyRedoOperationImplementation({
      operation: {editor, type: 'history.redo'},
      snapshot: editor.snapshot,
    })
  })
  expect(editor.snapshot.context.value).toEqual([])
  expect(editor.history).toEqual({undos: [entry], redos: []})
})

test('Scenario: remote unset after undo preserves baseline stacks', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const editor = createHistoryTestEditor(
    [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      },
    ],
    keyGenerator,
  )
  const entry: HistoryEntry = {
    operations: [
      {
        type: 'insert.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
        text: 'foo',
      },
    ],
    timestamp: new Date(0),
  }
  editor.history = {undos: [entry], redos: []}
  const subscriptions: Array<() => () => void> = []
  let deliver: (event: {patches: Array<Patch>}) => void = () => {
    throw new Error('not subscribed')
  }
  setupRemotePatches({
    editor,
    subscriptions,
    editorActor: {
      getSnapshot: () => ({context: editor.snapshot.context}),
      on: (_type: string, listener: typeof deliver) => {
        deliver = listener
        return {unsubscribe() {}}
      },
    } as unknown as EditorActor,
  })
  subscriptions[0]!()
  editor.normalizeNode = () => {}
  inTestChange(editor, () => {
    historyUndoOperationImplementation({
      operation: {editor, type: 'history.undo'},
      snapshot: editor.snapshot,
    })
  })
  deliver({patches: [{type: 'unset', path: []}]})
  expect(editor.snapshot.context.value).toEqual([])
  expect(editor.history).toEqual({undos: [], redos: []})
})

test('Scenario: preparation errors propagate without resetting history', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const editor = createHistoryTestEditor([], keyGenerator)
  const entry: HistoryEntry = {
    operations: [{type: 'unset', path: [{_key: blockKey}]}],
    timestamp: new Date(0),
  }
  editor.history = {undos: [entry], redos: []}
  editor.onChange = vi.fn()
  expect(() =>
    historyUndoOperationImplementation({
      operation: {editor, type: 'history.undo'},
      snapshot: editor.snapshot,
    }),
  ).toThrow()
  expect(editor.history).toEqual({undos: [entry], redos: []})
  expect(editor.onChange).toHaveBeenCalledTimes(0)
})

function createHistoryTestEditor(
  value: Array<PortableTextBlock>,
  keyGenerator: () => string,
): PortableTextEditorEngine {
  const editor = createEditor() as PortableTextEditorEngine
  editor.indexMap = new IndexMap()
  editor.containers = new Map()
  editor.verifiedUniqueChildGroups = new Set()
  editor.snapshot = {
    indexMap: editor.indexMap,
    decoratorState: {},
    context: {
      containers: new Map(),
      converters: [],
      keyGenerator,
      readOnly: false,
      schema: compileSchema(defineSchema({})),
      selection: null,
      value,
    },
  } as PortableTextEditorEngine['snapshot']
  buildIndexMaps(editor.snapshot.context, {indexMap: editor.indexMap})
  editor.withHistory = true
  editor.remotePatches = []
  editor.history = createHistory()
  subscribeHistory({
    editor,
    editorActor: {
      getSnapshot: () => ({matches: () => false}),
    } as unknown as EditorActor,
  })
  return editor
}

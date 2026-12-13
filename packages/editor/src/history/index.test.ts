import {diffMatchPatch, type Patch} from '@portabletext/patches'
import {
  compileSchema,
  defineSchema,
  type PortableTextBlock,
} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import type {EditorActor} from '../editor/editor-machine'
import type {EditorSnapshot} from '../editor/editor-snapshot'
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
  rebase,
  record,
  redo,
  undo,
  UNDO_STEP_LIMIT,
  type History,
  type HistoryEntry,
  type HistoryOperation,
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
    }

    record(history, entry, {merge: false})

    expect(history).toEqual({
      undos: [entry],
      redos: [],
    })
  })

  test('pushes operations onto the last undo entry in place when merge is true, keeping its array identity', () => {
    const firstEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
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

  test('calls apply with the operations of the top undo entry before moving it to redos', () => {
    const firstEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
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
    }
    const history: History = {
      undos: [firstEntry, secondEntry],
      redos: [],
    }
    const seenDuringApply: Array<{
      operations: ReadonlyArray<HistoryOperation>
      undoLength: number
      redoLength: number
    }> = []

    undo(
      () => history,
      (operations) => {
        seenDuringApply.push({
          operations,
          undoLength: history.undos.length,
          redoLength: history.redos.length,
        })
      },
    )

    expect(seenDuringApply).toEqual([
      {
        operations: [
          {
            type: 'insert.text',
            path: [{_key: 'b0'}, 'children', {_key: 's0'}],
            offset: 3,
            text: 'bar',
          },
        ],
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

  test('calls apply with the operations of the top redo entry before moving it to undos', () => {
    const firstEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
          text: 'foo',
        },
      ],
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
    }
    const history: History = {
      undos: [firstEntry],
      redos: [secondEntry],
    }
    const seenDuringApply: Array<{
      operations: ReadonlyArray<HistoryOperation>
      undoLength: number
      redoLength: number
    }> = []

    redo(
      () => history,
      (operations) => {
        seenDuringApply.push({
          operations,
          undoLength: history.undos.length,
          redoLength: history.redos.length,
        })
      },
    )

    expect(seenDuringApply).toEqual([
      {
        operations: [
          {
            type: 'insert.text',
            path: [{_key: 'b0'}, 'children', {_key: 's0'}],
            offset: 3,
            text: 'bar',
          },
        ],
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
          },
        ],
      })
    } finally {
      vi.useRealTimers()
    }
  })
})

test('Scenario: remote set of the whole value during undo drops the step', () => {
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
  deliver({
    patches: [
      {
        type: 'set',
        path: [],
        value: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: spanKey, text: 'bar', marks: []}],
          },
        ],
      },
    ],
  })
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
  expect(editor.history).toEqual({undos: [], redos: []})
})

test('Scenario: remote set of the whole value during redo drops the step', () => {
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
  const entry: HistoryEntry = {
    operations: [
      {
        type: 'insert.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 0,
        text: 'foo',
      },
    ],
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
  deliver({
    patches: [
      {
        type: 'set',
        path: [],
        value: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: spanKey, text: 'bar', marks: []}],
          },
        ],
      },
    ],
  })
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
      children: [{_type: 'span', _key: spanKey, text: 'bar', marks: []}],
    },
  ])
  expect(editor.history).toEqual({undos: [], redos: []})
})

test('Scenario: remote set of the whole value keeps a step recorded after it undoable', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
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
    deliver({
      patches: [
        {
          type: 'set',
          path: [],
          value: [
            {
              _type: 'block',
              _key: blockKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: spanKey, text: 'bar', marks: []},
              ],
            },
          ],
        },
      ],
    })

    vi.setSystemTime(new Date('2026-01-01T00:00:01.000Z'))

    inTestChange(editor, () => {
      editor.apply({
        type: 'insert.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 3,
        text: 'baz',
      })
    })

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'barbaz', marks: []}],
      },
    ])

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
    expect(editor.history.undos).toEqual([])
  } finally {
    vi.useRealTimers()
  }
})

test('Scenario: remote set of the whole value keeps a step recorded in the same millisecond undoable', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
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
    deliver({
      patches: [
        {
          type: 'set',
          path: [],
          value: [
            {
              _type: 'block',
              _key: blockKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: spanKey, text: 'bar', marks: []},
              ],
            },
          ],
        },
      ],
    })

    inTestChange(editor, () => {
      editor.apply({
        type: 'insert.text',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        offset: 3,
        text: 'baz',
      })
    })

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'barbaz', marks: []}],
      },
    ])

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
    expect(editor.history.undos).toEqual([])
  } finally {
    vi.useRealTimers()
  }
})

test('Scenario: remote unset during undo drops the replayed step and keeps the unrelated one', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const unrelatedBlockKey = keyGenerator()
  const unrelatedSpanKey = keyGenerator()
  const editor = createHistoryTestEditor(
    [
      {
        _type: 'block',
        _key: unrelatedBlockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: unrelatedSpanKey, text: 'bar', marks: []},
        ],
      },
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
            path: [
              {_key: unrelatedBlockKey},
              'children',
              {_key: unrelatedSpanKey},
            ],
            offset: 0,
            text: 'bar',
          },
        ],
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
      },
    ],
    redos: [],
  }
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
      deliver({patches: [{type: 'unset', path: [{_key: blockKey}]}]})
    }
  })

  inTestChange(editor, () => {
    historyUndoOperationImplementation({
      operation: {editor, type: 'history.undo'},
      snapshot: editor.snapshot,
    })
  })

  expect(editor.snapshot.context.value).toEqual([
    {
      _type: 'block',
      _key: unrelatedBlockKey,
      style: 'normal',
      markDefs: [],
      children: [
        {_type: 'span', _key: unrelatedSpanKey, text: 'bar', marks: []},
      ],
    },
  ])
  expect(editor.history).toEqual({
    undos: [
      {
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: unrelatedBlockKey},
              'children',
              {_key: unrelatedSpanKey},
            ],
            offset: 0,
            text: 'bar',
          },
        ],
      },
    ],
    redos: [],
  })
})

test('Scenario: remote unset during redo drops the replayed step and keeps the unrelated one', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const unrelatedBlockKey = keyGenerator()
  const unrelatedSpanKey = keyGenerator()
  const editor = createHistoryTestEditor(
    [
      {
        _type: 'block',
        _key: unrelatedBlockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: unrelatedSpanKey, text: 'bar', marks: []},
        ],
      },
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
            path: [
              {_key: unrelatedBlockKey},
              'children',
              {_key: unrelatedSpanKey},
            ],
            offset: 0,
            text: 'bar',
          },
        ],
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
      },
    ],
  }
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
      deliver({patches: [{type: 'unset', path: [{_key: blockKey}]}]})
    }
  })

  inTestChange(editor, () => {
    historyRedoOperationImplementation({
      operation: {editor, type: 'history.redo'},
      snapshot: editor.snapshot,
    })
  })

  expect(editor.snapshot.context.value).toEqual([
    {
      _type: 'block',
      _key: unrelatedBlockKey,
      style: 'normal',
      markDefs: [],
      children: [
        {_type: 'span', _key: unrelatedSpanKey, text: 'bar', marks: []},
      ],
    },
  ])
  expect(editor.history).toEqual({
    undos: [],
    redos: [
      {
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: unrelatedBlockKey},
              'children',
              {_key: unrelatedSpanKey},
            ],
            offset: 0,
            text: 'bar',
          },
        ],
      },
    ],
  })
})

test('Scenario: remote unset after undo drops the undone step from redos', () => {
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

  inTestChange(editor, () => {
    historyRedoOperationImplementation({
      operation: {editor, type: 'history.redo'},
      snapshot: editor.snapshot,
    })
  })

  expect(editor.snapshot.context.value).toEqual([])
  expect(editor.history).toEqual({undos: [], redos: []})
})

test('Scenario: preparation errors propagate without resetting history', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const editor = createHistoryTestEditor([], keyGenerator)
  const entry: HistoryEntry = {
    operations: [{type: 'unset', path: [{_key: blockKey}]}],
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
  editor.history = createHistory()
  subscribeHistory({
    editor,
    editorActor: {
      getSnapshot: () => ({matches: () => false}),
    } as unknown as EditorActor,
  })
  return editor
}

describe(rebase.name, () => {
  test('removes an undo entry the patch leaves with no operations', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const survivingBlockKey = keyGenerator()
    const survivingSpanKey = keyGenerator()
    const droppedEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
          text: 'foo',
        },
      ],
    }
    const survivingEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [
            {_key: survivingBlockKey},
            'children',
            {_key: survivingSpanKey},
          ],
          offset: 0,
          text: 'bar',
        },
      ],
    }
    const history: History = {
      undos: [droppedEntry, survivingEntry],
      redos: [],
    }

    rebase(
      history,
      {type: 'unset', path: [{_key: blockKey}]},
      createRebaseSnapshot(),
    )

    expect(history).toEqual({
      undos: [
        {
          operations: [
            {
              type: 'insert.text',
              path: [
                {_key: survivingBlockKey},
                'children',
                {_key: survivingSpanKey},
              ],
              offset: 0,
              text: 'bar',
            },
          ],
        },
      ],
      redos: [],
    })
  })

  test('removes a redo entry the patch leaves with no operations', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const survivingBlockKey = keyGenerator()
    const survivingSpanKey = keyGenerator()
    const droppedEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
          text: 'foo',
        },
      ],
    }
    const survivingEntry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [
            {_key: survivingBlockKey},
            'children',
            {_key: survivingSpanKey},
          ],
          offset: 0,
          text: 'bar',
        },
      ],
    }
    const history: History = {
      undos: [],
      redos: [survivingEntry, droppedEntry],
    }

    rebase(
      history,
      {type: 'unset', path: [{_key: blockKey}]},
      createRebaseSnapshot(),
    )

    expect(history).toEqual({
      undos: [],
      redos: [
        {
          operations: [
            {
              type: 'insert.text',
              path: [
                {_key: survivingBlockKey},
                'children',
                {_key: survivingSpanKey},
              ],
              offset: 0,
              text: 'bar',
            },
          ],
        },
      ],
    })
  })

  test('keeps the operations of a partially affected entry', () => {
    const keyGenerator = createTestKeyGenerator()
    const replacedBlockKey = keyGenerator()
    const replacedSpanKey = keyGenerator()
    const otherBlockKey = keyGenerator()
    const otherSpanKey = keyGenerator()
    const entry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: replacedBlockKey}, 'children', {_key: replacedSpanKey}],
          offset: 0,
          text: 'foo',
        },
        {
          type: 'insert.text',
          path: [{_key: otherBlockKey}, 'children', {_key: otherSpanKey}],
          offset: 0,
          text: 'bar',
        },
      ],
    }
    const history: History = {
      undos: [entry],
      redos: [],
    }

    rebase(
      history,
      {type: 'unset', path: [{_key: replacedBlockKey}]},
      createRebaseSnapshot(),
    )

    expect(history).toEqual({
      undos: [
        {
          operations: [
            {
              type: 'insert.text',
              path: [{_key: otherBlockKey}, 'children', {_key: otherSpanKey}],
              offset: 0,
              text: 'bar',
            },
          ],
        },
      ],
      redos: [],
    })
  })

  test('removes an entry whose span text a remote set replaced', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const history: History = {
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
        },
      ],
      redos: [],
    }

    rebase(
      history,
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
        value: 'bar',
      },
      createRebaseSnapshot(),
    )

    expect(history).toEqual({undos: [], redos: []})
  })

  test('removes an entry whose span text a remote unset removed', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const history: History = {
      undos: [],
      redos: [
        {
          operations: [
            {
              type: 'remove.text',
              path: [{_key: blockKey}, 'children', {_key: spanKey}],
              offset: 0,
              text: 'foo',
            },
          ],
        },
      ],
    }

    rebase(
      history,
      {
        type: 'unset',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
      },
      createRebaseSnapshot(),
    )

    expect(history).toEqual({undos: [], redos: []})
  })

  test('keeps an entry whose span marks a remote set replaced', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const history: History = {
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
        },
      ],
      redos: [],
    }

    rebase(
      history,
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', {_key: spanKey}, 'marks'],
        value: ['strong'],
      },
      createRebaseSnapshot(),
    )

    expect(history).toEqual({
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
        },
      ],
      redos: [],
    })
  })

  test('removes an entry the patch leaves with only its selection', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const entry: HistoryEntry = {
      operations: [
        {
          type: 'set.selection',
          properties: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: spanKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: spanKey}],
              offset: 0,
            },
          },
          newProperties: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: spanKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: spanKey}],
              offset: 0,
            },
          },
        },
        {
          type: 'insert.text',
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
          text: 'foo',
        },
      ],
    }
    const history: History = {
      undos: [entry],
      redos: [],
    }

    rebase(
      history,
      {type: 'unset', path: [{_key: blockKey}]},
      createRebaseSnapshot(),
    )

    expect(history).toEqual({undos: [], redos: []})
  })

  test('removes an entry a patch arriving during undo leaves with only its selection', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const history: History = {
      undos: [
        {
          operations: [
            {
              type: 'set.selection',
              properties: {
                anchor: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 0,
                },
                focus: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 0,
                },
              },
              newProperties: {
                anchor: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 0,
                },
                focus: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 0,
                },
              },
            },
            {
              type: 'insert.text',
              path: [{_key: blockKey}, 'children', {_key: spanKey}],
              offset: 0,
              text: 'foo',
            },
          ],
        },
      ],
      redos: [],
    }

    undo(
      () => history,
      () => {
        rebase(
          history,
          {type: 'unset', path: [{_key: blockKey}]},
          createRebaseSnapshot(),
        )
      },
    )

    expect(history).toEqual({undos: [], redos: []})
  })

  test('removes an entry a patch arriving during redo leaves with only its selection', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const history: History = {
      undos: [],
      redos: [
        {
          operations: [
            {
              type: 'set.selection',
              properties: {
                anchor: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 0,
                },
                focus: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 0,
                },
              },
              newProperties: {
                anchor: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 0,
                },
                focus: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 0,
                },
              },
            },
            {
              type: 'insert.text',
              path: [{_key: blockKey}, 'children', {_key: spanKey}],
              offset: 0,
              text: 'foo',
            },
          ],
        },
      ],
    }

    redo(
      () => history,
      () => {
        rebase(
          history,
          {type: 'unset', path: [{_key: blockKey}]},
          createRebaseSnapshot(),
        )
      },
    )

    expect(history).toEqual({undos: [], redos: []})
  })

  test('removes a selection-only entry a remote set of the whole value empties', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const history: History = {
      undos: [
        {
          operations: [
            {
              type: 'set.selection',
              properties: {
                anchor: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 0,
                },
                focus: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 0,
                },
              },
              newProperties: {
                anchor: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 3,
                },
                focus: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 3,
                },
              },
            },
          ],
        },
      ],
      redos: [{operations: []}],
    }

    rebase(history, {type: 'set', path: [], value: []}, createRebaseSnapshot())

    expect(history).toEqual({undos: [], redos: []})
  })

  test('keeps an entry that held only its selection before the patch', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const otherBlockKey = keyGenerator()
    const entry: HistoryEntry = {
      operations: [
        {
          type: 'set.selection',
          properties: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: spanKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: spanKey}],
              offset: 0,
            },
          },
          newProperties: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: spanKey}],
              offset: 3,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: spanKey}],
              offset: 3,
            },
          },
        },
      ],
    }
    const history: History = {
      undos: [entry],
      redos: [],
    }

    rebase(
      history,
      {type: 'unset', path: [{_key: otherBlockKey}]},
      createRebaseSnapshot(),
    )

    expect(history).toEqual({
      undos: [
        {
          operations: [
            {
              type: 'set.selection',
              properties: {
                anchor: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 0,
                },
                focus: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 0,
                },
              },
              newProperties: {
                anchor: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 3,
                },
                focus: {
                  path: [{_key: blockKey}, 'children', {_key: spanKey}],
                  offset: 3,
                },
              },
            },
          ],
        },
      ],
      redos: [],
    })
  })

  test('shifts the offsets of an entry a diffMatchPatch in the same span precedes', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const entry: HistoryEntry = {
      operations: [
        {
          type: 'insert.text',
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 6,
          text: 'baz',
        },
      ],
    }
    const history: History = {
      undos: [entry],
      redos: [],
    }

    rebase(
      history,
      diffMatchPatch('foo bar', 'fooX bar', [
        {_key: blockKey},
        'children',
        {_key: spanKey},
        'text',
      ]),
      createRebaseSnapshot({blockKey, spanKey, text: 'fooX bar'}),
    )

    expect(history).toEqual({
      undos: [
        {
          operations: [
            {
              type: 'insert.text',
              path: [{_key: blockKey}, 'children', {_key: spanKey}],
              offset: 7,
              text: 'baz',
            },
          ],
        },
      ],
      redos: [],
    })
  })

  test('leaves undo with nothing to apply when the patch empties every entry', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const otherBlockKey = keyGenerator()
    const otherSpanKey = keyGenerator()
    const history: History = {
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
        },
        {
          operations: [
            {
              type: 'insert.text',
              path: [{_key: otherBlockKey}, 'children', {_key: otherSpanKey}],
              offset: 0,
              text: 'bar',
            },
          ],
        },
      ],
      redos: [],
    }
    const apply = vi.fn()

    rebase(history, {type: 'unset', path: []}, createRebaseSnapshot())
    undo(() => history, apply)

    expect(apply.mock.calls).toEqual([])
    expect(history).toEqual({undos: [], redos: []})
  })

  test('leaves redo with nothing to apply when the patch empties every entry', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const otherBlockKey = keyGenerator()
    const otherSpanKey = keyGenerator()
    const history: History = {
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
        },
        {
          operations: [
            {
              type: 'insert.text',
              path: [{_key: otherBlockKey}, 'children', {_key: otherSpanKey}],
              offset: 0,
              text: 'bar',
            },
          ],
        },
      ],
    }
    const apply = vi.fn()

    rebase(history, {type: 'unset', path: []}, createRebaseSnapshot())
    redo(() => history, apply)

    expect(apply.mock.calls).toEqual([])
    expect(history).toEqual({undos: [], redos: []})
  })

  test('replays the entry below on one undo press when the patch empties the newest one', () => {
    const keyGenerator = createTestKeyGenerator()
    const survivingBlockKey = keyGenerator()
    const survivingSpanKey = keyGenerator()
    const droppedBlockKey = keyGenerator()
    const droppedSpanKey = keyGenerator()
    const history: History = {
      undos: [
        {
          operations: [
            {
              type: 'insert.text',
              path: [
                {_key: survivingBlockKey},
                'children',
                {_key: survivingSpanKey},
              ],
              offset: 0,
              text: 'bar',
            },
          ],
        },
        {
          operations: [
            {
              type: 'insert.text',
              path: [
                {_key: droppedBlockKey},
                'children',
                {_key: droppedSpanKey},
              ],
              offset: 0,
              text: 'foo',
            },
          ],
        },
      ],
      redos: [],
    }
    const apply = vi.fn()

    rebase(
      history,
      {type: 'unset', path: [{_key: droppedBlockKey}]},
      createRebaseSnapshot(),
    )
    undo(() => history, apply)

    expect(apply.mock.calls).toEqual([
      [
        [
          {
            type: 'insert.text',
            path: [
              {_key: survivingBlockKey},
              'children',
              {_key: survivingSpanKey},
            ],
            offset: 0,
            text: 'bar',
          },
        ],
      ],
    ])
    expect(history).toEqual({
      undos: [],
      redos: [
        {
          operations: [
            {
              type: 'insert.text',
              path: [
                {_key: survivingBlockKey},
                'children',
                {_key: survivingSpanKey},
              ],
              offset: 0,
              text: 'bar',
            },
          ],
        },
      ],
    })
  })

  test('replays the entry below on one redo press when the patch empties the newest one', () => {
    const keyGenerator = createTestKeyGenerator()
    const survivingBlockKey = keyGenerator()
    const survivingSpanKey = keyGenerator()
    const droppedBlockKey = keyGenerator()
    const droppedSpanKey = keyGenerator()
    const history: History = {
      undos: [],
      redos: [
        {
          operations: [
            {
              type: 'insert.text',
              path: [
                {_key: survivingBlockKey},
                'children',
                {_key: survivingSpanKey},
              ],
              offset: 0,
              text: 'bar',
            },
          ],
        },
        {
          operations: [
            {
              type: 'insert.text',
              path: [
                {_key: droppedBlockKey},
                'children',
                {_key: droppedSpanKey},
              ],
              offset: 0,
              text: 'foo',
            },
          ],
        },
      ],
    }
    const apply = vi.fn()

    rebase(
      history,
      {type: 'unset', path: [{_key: droppedBlockKey}]},
      createRebaseSnapshot(),
    )
    redo(() => history, apply)

    expect(apply.mock.calls).toEqual([
      [
        [
          {
            type: 'insert.text',
            path: [
              {_key: survivingBlockKey},
              'children',
              {_key: survivingSpanKey},
            ],
            offset: 0,
            text: 'bar',
          },
        ],
      ],
    ])
    expect(history).toEqual({
      undos: [
        {
          operations: [
            {
              type: 'insert.text',
              path: [
                {_key: survivingBlockKey},
                'children',
                {_key: survivingSpanKey},
              ],
              offset: 0,
              text: 'bar',
            },
          ],
        },
      ],
      redos: [],
    })
  })
})

function createRebaseSnapshot(
  block:
    | {blockKey: string; spanKey: string; text: string}
    | undefined = undefined,
): EditorSnapshot {
  return {
    context: {
      containers: new Map(),
      converters: [],
      keyGenerator: createTestKeyGenerator(),
      readOnly: false,
      schema: compileSchema(defineSchema({})),
      selection: null,
      value: block
        ? [
            {
              _type: 'block',
              _key: block.blockKey,
              style: 'normal',
              markDefs: [],
              children: [
                {
                  _type: 'span',
                  _key: block.spanKey,
                  text: block.text,
                  marks: [],
                },
              ],
            },
          ]
        : [],
    },
  } as unknown as EditorSnapshot
}

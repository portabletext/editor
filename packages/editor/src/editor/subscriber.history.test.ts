import {describe, expect, test} from 'vitest'
import type {OperationEvent} from '../engine/core/operation-channel'
import type {EngineOperation} from '../engine/interfaces/operation'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import type {EditorActor} from './editor-machine'
import {subscribeHistory} from './subscriber.history'

const spanPath = [{_key: 'b'}, 'children', {_key: 's'}]

function setup() {
  const editor = {
    undoStepId: undefined,
    androidComposition: null,
    composing: false,
    history: {undos: [], redos: []},
    operationListeners: {before: [], after: []},
  } as unknown as PortableTextEditorEngine
  const editorActor = {
    getSnapshot: () => ({matches: () => false}),
  } as unknown as EditorActor
  subscribeHistory({editor, editorActor})

  function apply(operation: EngineOperation, undoStepId?: string) {
    for (const listener of editor.operationListeners.after) {
      listener({
        operation,
        undoStepId,
        origin: 'local',
        context: [],
        withHistory: true,
        operationsInProgress: false,
        beforeSelection: null,
      } as unknown as OperationEvent)
    }
  }

  function startComposition() {
    editor.androidComposition = {elements: [], paths: [], applying: false}
    editor.composing = true
  }

  function endComposition() {
    editor.androidComposition = null
    editor.composing = false
  }

  function steps() {
    return editor.history.undos.map((step) =>
      step.operations.map((operation) =>
        operation.type === 'insert.text' || operation.type === 'remove.text'
          ? `${operation.type} ${operation.text}@${operation.offset}`
          : operation.type,
      ),
    )
  }

  return {editor, apply, startComposition, endComposition, steps}
}

describe(subscribeHistory.name, () => {
  test('Scenario: The updates of one Android composition land in one undo step', () => {
    const {apply, startComposition, steps} = setup()

    apply({type: 'insert.text', path: spanPath, offset: 0, text: 'foo'})
    startComposition()
    apply({type: 'insert.text', path: spanPath, offset: 4, text: 'k'}, 'u1')
    apply({type: 'remove.text', path: spanPath, offset: 4, text: 'k'}, 'u2')
    apply({type: 'insert.text', path: spanPath, offset: 4, text: 'ky'}, 'u2')

    expect(steps()).toEqual([
      ['insert.text foo@0'],
      ['insert.text k@4', 'remove.text k@4', 'insert.text ky@4'],
    ])
  })

  test('Scenario: A selection at the start of an Android composition does not join it to the edit before', () => {
    const {apply, startComposition, steps} = setup()
    const caret = {path: spanPath, offset: 3}
    const target = {path: spanPath, offset: 0}

    apply({type: 'insert.text', path: spanPath, offset: 0, text: 'foo'})
    startComposition()
    apply({
      type: 'set.selection',
      properties: {anchor: caret, focus: caret},
      newProperties: {anchor: target, focus: target},
    })
    apply({type: 'insert.text', path: spanPath, offset: 0, text: 'bar'}, 'u1')

    expect(steps()).toEqual([
      ['insert.text foo@0', 'set.selection'],
      ['insert.text bar@0'],
    ])
  })

  test('Scenario: A second Android composition elsewhere in the span does not join the first', () => {
    const {apply, startComposition, endComposition, steps} = setup()

    startComposition()
    apply({type: 'insert.text', path: spanPath, offset: 0, text: 'foo'}, 'u1')
    endComposition()
    startComposition()
    apply({type: 'insert.text', path: spanPath, offset: 0, text: 'bar'}, 'u2')

    expect(steps()).toEqual([['insert.text foo@0'], ['insert.text bar@0']])
  })

  test('Scenario: An update of an Android composition clears the redo steps', () => {
    const {editor, apply, startComposition} = setup()
    const redo = {
      operations: [
        {type: 'insert.text', path: spanPath, offset: 0, text: 'bar'},
      ],
      timestamp: new Date(),
    } as (typeof editor.history.redos)[number]

    startComposition()
    apply({type: 'insert.text', path: spanPath, offset: 0, text: 'k'}, 'u1')
    editor.history.redos = [redo]
    apply({type: 'insert.text', path: spanPath, offset: 1, text: 'y'}, 'u2')

    expect(editor.history.redos).toEqual([])
  })
})

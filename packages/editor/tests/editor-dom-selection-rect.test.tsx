import {createTestKeyGenerator} from '@portabletext/test'
import {createRef} from 'react'
import {describe, expect, test, vi} from 'vitest'
import {defineSchema, type EditorSnapshot} from '../src'
import {InternalEditorEngineRefPlugin} from '../src/plugins/plugin.internal.editor-engine-ref'
import {NodePlugin} from '../src/plugins/plugin.node'
import {createTestEditor} from '../src/test/vitest'
import type {PortableTextEditorEngine} from '../src/types/editor-engine'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../test-utils/text-block-depths'

const initialValue = [
  {
    _type: 'block',
    _key: 'b1',
    style: 'normal',
    markDefs: [],
    children: [{_type: 'span', _key: 's1', text: 'line one', marks: []}],
  },
  {
    _type: 'block',
    _key: 'b2',
    style: 'normal',
    markDefs: [],
    children: [{_type: 'span', _key: 's2', text: 'line two', marks: []}],
  },
]

function withCaret(
  snapshot: EditorSnapshot,
  blockKey: string,
  spanKey: string,
): EditorSnapshot {
  const point = {
    path: [{_key: blockKey}, 'children', {_key: spanKey}],
    offset: 0,
  }
  return {
    ...snapshot,
    context: {...snapshot.context, selection: {anchor: point, focus: point}},
  }
}

describe('editor.dom.getSelectionRect', () => {
  test("Scenario: `getSelectionRect` returns a rect for the snapshot's selection, lower for a lower block", async () => {
    const {editor} = await createTestEditor({
      schemaDefinition: defineSchema({}),
      initialValue,
    })
    const snapshot = editor.getSnapshot()

    const rectTop = editor.dom.getSelectionRect(withCaret(snapshot, 'b1', 's1'))
    const rectBottom = editor.dom.getSelectionRect(
      withCaret(snapshot, 'b2', 's2'),
    )

    expect(rectTop).not.toBeNull()
    expect(rectBottom).not.toBeNull()
    expect(Number.isFinite(rectTop!.top)).toBe(true)
    // b2 sits below b1, so its caret rect is lower on the page.
    expect(rectBottom!.top).toBeGreaterThan(rectTop!.top)
  })

  test('Scenario: `getSelectionRect` returns null when the snapshot has no selection', async () => {
    const {editor} = await createTestEditor({
      schemaDefinition: defineSchema({}),
      initialValue,
    })
    const snapshot = editor.getSnapshot()

    expect(
      editor.dom.getSelectionRect({
        ...snapshot,
        context: {...snapshot.context, selection: null},
      }),
    ).toBeNull()
  })

  test('Scenario: `getSelectionRect` returns null when the selection does not resolve', async () => {
    const {editor} = await createTestEditor({
      schemaDefinition: defineSchema({}),
      initialValue,
    })

    expect(
      editor.dom.getSelectionRect(
        withCaret(editor.getSnapshot(), 'does-not-exist', 'x'),
      ),
    ).toBeNull()
  })

  test('Scenario: `getSelectionRect` returns a rect for a root field-point selection on an empty root', async () => {
    const keyGenerator = createTestKeyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: textBlockDepthsSchemaDefinition,
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    const editorEngine = editorEngineRef.current!
    editorEngine.snapshot.context.value = []
    editorEngine.snapshot.context.selection = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    }
    editorEngine.forceRender?.()
    await vi.waitFor(() => {
      expect(editorEngine.domElement?.innerHTML).toEqual('')
    })

    const rect = editor.dom.getSelectionRect(editor.getSnapshot())

    expect(rect).not.toBeNull()
    expect(Number.isFinite(rect!.top)).toBe(true)
  })

  test('Scenario: `getSelectionRect` returns a rect for a container field-point selection on an empty container field', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [{_type: 'callout', _key: calloutKey, content: []}],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    const editorEngine = editorEngineRef.current!
    editorEngine.snapshot.context.value = [
      {_type: 'callout', _key: calloutKey, content: []},
    ]
    editorEngine.snapshot.context.selection = {
      anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
      focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
      backward: false,
    }
    editorEngine.forceRender?.()
    await vi.waitFor(() => {
      const el = editorEngine.domElement?.querySelector(
        `[data-pt-path="[_key==\\"${calloutKey}\\"]"]`,
      )
      expect(el?.innerHTML).toEqual('')
    })

    const rect = editor.dom.getSelectionRect(editor.getSnapshot())

    expect(rect).not.toBeNull()
    expect(Number.isFinite(rect!.top)).toBe(true)
  })
})

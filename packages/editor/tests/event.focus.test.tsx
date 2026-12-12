import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {createRef} from 'react'
import {describe, expect, test, vi} from 'vitest'
import {page, userEvent, type Locator} from 'vitest/browser'
import {useEditor, type Editor} from '../src'
import {InternalEditorEngineRefPlugin} from '../src/plugins/plugin.internal.editor-engine-ref'
import {NodePlugin} from '../src/plugins/plugin.node'
import {createTestEditor} from '../src/test/vitest'
import type {PortableTextEditorEngine} from '../src/types/editor-engine'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../test-utils/text-block-depths'
import {getTextSelection} from '../test-utils/text-selection'

describe('event.focus', () => {
  test('Scenario: Immediate focus after decorator toggle', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {_type: 'span', _key: spanKey, text: 'hello world', marks: []},
        ],
      },
    ]

    // Given an editor with an immediate toolbar button
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue,
      children: <ToolbarBoldButton />,
    })

    // When "world" is selected in the DOM
    await performDomSelection(
      {editor, locator},
      {anchor: 6, focus: 11},
      'world',
    )

    // And the toolbar button is clicked
    const toolbarButton = page.getByTestId('toolbar-bold')
    await userEvent.click(toolbarButton)

    // Then the text is "hello ,world"
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: hello [strong:^world|]',
      )
    })

    // And "world" is selected
    await vi.waitFor(() => {
      const worldSelection = getTextSelection(
        editor.getSnapshot().context,
        'world',
      )
      expect(editor.getSnapshot().context.selection).toEqual(worldSelection)
    })

    // And "world" is selected in the DOM
    await vi.waitFor(() => {
      expect(document.getSelection()?.toString()).toBe('world')
    })
  })

  test('Scenario: Delayed focus after decorator toggle', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {_type: 'span', _key: spanKey, text: 'hello world', marks: []},
        ],
      },
    ]

    // Given an editor with a delayed toolbar button
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue,
      children: <ToolbarBoldButtonDelayed />,
    })

    // When "world" is selected in the DOM
    await performDomSelection(
      {editor, locator},
      {anchor: 6, focus: 11},
      'world',
    )

    // And the toolbar button is clicked
    const toolbarButton = page.getByTestId('toolbar-bold-delayed')
    await userEvent.click(toolbarButton)

    // Then the text is "hello ,world"
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: hello [strong:^world|]',
      )
    })

    // And "world" is selected
    await vi.waitFor(() => {
      const worldSelection = getTextSelection(
        editor.getSnapshot().context,
        'world',
      )
      expect(editor.getSnapshot().context.selection).toEqual(worldSelection)
    })

    // And "world" is selected in the DOM
    await vi.waitFor(() => {
      expect(document.getSelection()?.toString()).toBe('world')
    })
  })

  test('Scenario: Focusing an empty root with no selection places the caret at the root field point', async () => {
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
    editorEngine.snapshot.context.selection = null
    editorEngine.forceRender?.()
    await vi.waitFor(() => {
      expect(editorEngine.domElement?.innerHTML).toEqual('')
    })

    editor.send({type: 'focus'})

    await vi.waitFor(() => {
      expect(editorEngine.focused).toEqual(true)
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [], offset: 0},
        focus: {path: [], offset: 0},
        backward: false,
      })
    })
  })

  test('Scenario: Focusing an empty root with a root field-point selection keeps it', async () => {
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

    editor.send({type: 'focus'})

    await vi.waitFor(() => {
      expect(editorEngine.focused).toEqual(true)
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [], offset: 0},
        focus: {path: [], offset: 0},
        backward: false,
      })
    })
  })

  test('Scenario: Focusing an empty container with a container field-point selection keeps it', async () => {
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

    editor.send({type: 'focus'})

    await vi.waitFor(() => {
      expect(editorEngine.focused).toEqual(true)
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
        focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
        backward: false,
      })
    })
  })
})

function ToolbarBoldButton() {
  const editor = useEditor()

  return (
    <button
      type="button"
      data-testid="toolbar-bold"
      onClick={() => {
        editor.send({
          type: 'decorator.toggle',
          decorator: 'strong',
        })
        editor.send({type: 'focus'})
      }}
    >
      Bold
    </button>
  )
}

function ToolbarBoldButtonDelayed() {
  const editor = useEditor()

  return (
    <button
      type="button"
      data-testid="toolbar-bold-delayed"
      onClick={() => {
        editor.send({
          type: 'decorator.toggle',
          decorator: 'strong',
        })
        setTimeout(() => {
          editor.send({type: 'focus'})
        }, 150)
      }}
    >
      Bold
    </button>
  )
}

async function performDomSelection(
  context: {
    editor: Editor
    locator: Locator
  },
  offsets: {anchor: number; focus: number},
  text: string,
) {
  const editorEl = context.locator.element() as HTMLElement
  const textNode = editorEl.querySelector('[data-pt-text]')?.childNodes[0]

  if (!textNode) {
    throw new Error('Could not find text node in editor')
  }

  editorEl.focus()

  document
    .getSelection()!
    .setBaseAndExtent(textNode, offsets.anchor, textNode, offsets.focus)

  await vi.waitFor(() => {
    const selection = getTextSelection(
      context.editor.getSnapshot().context,
      text,
    )
    expect(context.editor.getSnapshot().context.selection).toEqual(selection)
  })
}

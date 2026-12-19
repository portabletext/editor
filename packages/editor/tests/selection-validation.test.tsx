import {insert} from '@portabletext/patches'
import {createTestKeyGenerator} from '@portabletext/test'
import {createRef} from 'react'
import {describe, expect, onTestFinished, test, vi} from 'vitest'
import {render} from 'vitest-browser-react'
import {page, userEvent} from 'vitest/browser'
import {
  defineContainer,
  defineSchema,
  EditorProvider,
  PortableTextEditable,
  type Editor,
} from '../src'
import {execute} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import {inTestChange} from '../src/engine/core/change.test-utils'
import {DOMEditor} from '../src/engine/dom/plugin/dom-editor'
import {selectOperationImplementation} from '../src/operations/operation.select'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {EditorRefPlugin} from '../src/plugins/plugin.editor-ref'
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
    children: [{_type: 'span', _key: 's1', text: 'foo', marks: []}],
  },
]

const anchor = {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 0}
const focus = {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 3}

function findTextNode(root: Node, text: string): Node | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    if (walker.currentNode.textContent === text) {
      return walker.currentNode
    }
  }
  return null
}

/**
 * The MutationObserver driving selection validation fires on childList
 * mutations. Its callback is queued as a microtask before this function's
 * continuation, so awaiting once lets the validation pass run first.
 */
async function triggerSelectionValidation(editorElement: Element) {
  editorElement.appendChild(document.createComment('mutation'))
  await Promise.resolve()
}

describe('selection validation', () => {
  test('Scenario: An equivalent DOM selection representation is left alone', async () => {
    const {editor, locator} = await createTestEditor({
      schemaDefinition: defineSchema({}),
      initialValue,
    })
    await userEvent.click(locator)
    editor.send({type: 'select', at: {anchor, focus}})
    expect(editor.getSnapshot().context.selection?.focus).toEqual(focus)

    const editorElement = locator.element()
    const textNode = findTextNode(editorElement, 'foo')
    const parent = textNode?.parentNode
    expect(parent).not.toBeNull()
    const index = Array.prototype.indexOf.call(parent!.childNodes, textNode)

    // The same selection ("foo", offsets 0..3) expressed with element-level
    // endpoints, the way browsers represent a selection swept across table
    // cells.
    window.getSelection()?.setBaseAndExtent(parent!, index, parent!, index + 1)

    await triggerSelectionValidation(editorElement)

    const domSelection = window.getSelection()
    expect(domSelection?.anchorNode).toBe(parent)
    expect(domSelection?.anchorOffset).toBe(index)
    expect(domSelection?.focusNode).toBe(parent)
    expect(domSelection?.focusOffset).toBe(index + 1)
    expect(editor.getSnapshot().context.selection?.focus).toEqual(focus)
  })

  test('Scenario: A DOM selection that means something else is rewritten', async () => {
    const {editor, locator} = await createTestEditor({
      schemaDefinition: defineSchema({}),
      initialValue,
    })
    await userEvent.click(locator)
    editor.send({type: 'select', at: {anchor, focus}})
    expect(editor.getSnapshot().context.selection?.focus).toEqual(focus)

    const editorElement = locator.element()
    const textNode = findTextNode(editorElement, 'foo')
    const parent = textNode?.parentNode
    expect(parent).not.toBeNull()

    // A collapsed selection at the block start disagrees with the model's
    // 0..3 range.
    window.getSelection()?.setBaseAndExtent(parent!, 0, parent!, 0)

    await triggerSelectionValidation(editorElement)

    const domSelection = window.getSelection()
    expect(domSelection?.focusNode).toBe(textNode)
    expect(domSelection?.focusOffset).toBe(3)
  })

  test('Scenario: An action set that swaps a block keeps selection on the new block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const imageKey = keyGenerator()
    const newBlockKey = 'newBlock'
    const newSpanKey = 'newSpan'

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'src', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: spanKey, _type: 'span', text: 'foo'}],
        },
        {
          _key: imageKey,
          _type: 'image',
          src: 'https://example.com/image.jpg',
        },
      ],
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'custom.swap-image',
              actions: [
                () => [
                  execute({
                    type: 'insert.block',
                    block: {
                      _key: newBlockKey,
                      _type: 'block',
                      children: [
                        {_key: newSpanKey, _type: 'span', text: '', marks: []},
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                    placement: 'after',
                    select: 'start',
                  }),
                  execute({
                    type: 'delete.block',
                    at: [{_key: imageKey}],
                  }),
                ],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {path: [{_key: imageKey}], offset: 0},
        focus: {path: [{_key: imageKey}], offset: 0},
      },
    })

    expect(editor.getSnapshot().context.selection?.anchor.path).toEqual([
      {_key: imageKey},
    ])

    editor.send({type: 'custom.swap-image'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _key: blockKey,
        _type: 'block',
        children: [{_key: spanKey, _type: 'span', text: 'foo'}],
      },
      {
        _key: newBlockKey,
        _type: 'block',
        children: [{_key: newSpanKey, _type: 'span', text: '', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: newBlockKey}, 'children', {_key: newSpanKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: newBlockKey}, 'children', {_key: newSpanKey}],
        offset: 0,
      },
      backward: false,
    })
  })

  test('Scenario: Unmounting the editable disconnects its mutation observer', async () => {
    const observe = vi.spyOn(MutationObserver.prototype, 'observe')
    const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect')
    onTestFinished(() => {
      observe.mockRestore()
      disconnect.mockRestore()
    })

    const renderResult = await render(
      <EditorProvider
        initialConfig={{
          keyGenerator: createTestKeyGenerator(),
          schemaDefinition: defineSchema({}),
        }}
      >
        <PortableTextEditable data-testid="editable" />
      </EditorProvider>,
    )
    await expect.element(page.getByTestId('editable')).toBeInTheDocument()
    const editorElement = page.getByTestId('editable').element()

    const editorObservers = observe.mock.contexts.filter(
      (_observer, index) => observe.mock.calls[index]?.[0] === editorElement,
    )
    expect(
      editorObservers.filter(
        (observer) => !disconnect.mock.contexts.includes(observer),
      ),
    ).toHaveLength(1)

    await renderResult.unmount()

    expect(
      editorObservers.filter(
        (observer) => !disconnect.mock.contexts.includes(observer),
      ),
    ).toEqual([])
  })

  test('Scenario: Unmounting the editable clears the ref passed to it', async () => {
    const editableRef = createRef<HTMLDivElement>()

    const renderResult = await render(
      <EditorProvider
        initialConfig={{
          keyGenerator: createTestKeyGenerator(),
          schemaDefinition: defineSchema({}),
        }}
      >
        <PortableTextEditable ref={editableRef} data-testid="editable" />
      </EditorProvider>,
    )
    await expect.element(page.getByTestId('editable')).toBeInTheDocument()
    expect(editableRef.current).toBe(page.getByTestId('editable').element())

    await renderResult.unmount()

    expect(editableRef.current).toEqual(null)
  })

  test('Scenario: A callback ref passed to the editable receives `null` when the element detaches', async () => {
    const events: Array<[string, HTMLDivElement | null]> = []
    const firstRef = (node: HTMLDivElement | null) => {
      events.push(['first', node])
    }
    const secondRef = (node: HTMLDivElement | null) => {
      events.push(['second', node])
    }
    const initialConfig = {
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: defineSchema({}),
    }

    const renderResult = await render(
      <EditorProvider initialConfig={initialConfig}>
        <PortableTextEditable ref={firstRef} data-testid="editable" />
      </EditorProvider>,
    )
    await expect.element(page.getByTestId('editable')).toBeInTheDocument()
    const editorElement = page.getByTestId('editable').element()

    expect(events).toEqual([
      ['first', editorElement],
      ['first', null],
      ['first', editorElement],
    ])

    await renderResult.rerender(
      <EditorProvider initialConfig={initialConfig}>
        <PortableTextEditable ref={secondRef} data-testid="editable" />
      </EditorProvider>,
    )

    expect(events).toEqual([
      ['first', editorElement],
      ['first', null],
      ['first', editorElement],
      ['first', null],
      ['second', editorElement],
    ])

    await renderResult.unmount()

    expect(events).toEqual([
      ['first', editorElement],
      ['first', null],
      ['first', editorElement],
      ['first', null],
      ['second', editorElement],
      ['second', null],
    ])
  })

  test('Scenario: A callback ref passed to the editable has its returned cleanup run when the element detaches', async () => {
    const events: Array<[string, HTMLDivElement | null]> = []
    const firstRef = (node: HTMLDivElement | null) => {
      events.push(['first', node])
      return () => {
        events.push(['first cleanup', node])
      }
    }
    const secondRef = (node: HTMLDivElement | null) => {
      events.push(['second', node])
      return () => {
        events.push(['second cleanup', node])
      }
    }
    const initialConfig = {
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: defineSchema({}),
    }

    const renderResult = await render(
      <EditorProvider initialConfig={initialConfig}>
        <PortableTextEditable ref={firstRef} data-testid="editable" />
      </EditorProvider>,
    )
    await expect.element(page.getByTestId('editable')).toBeInTheDocument()
    const editorElement = page.getByTestId('editable').element()

    expect(events).toEqual([
      ['first', editorElement],
      ['first cleanup', editorElement],
      ['first', editorElement],
    ])

    await renderResult.rerender(
      <EditorProvider initialConfig={initialConfig}>
        <PortableTextEditable ref={secondRef} data-testid="editable" />
      </EditorProvider>,
    )

    expect(events).toEqual([
      ['first', editorElement],
      ['first cleanup', editorElement],
      ['first', editorElement],
      ['first cleanup', editorElement],
      ['second', editorElement],
    ])

    await renderResult.unmount()

    expect(events).toEqual([
      ['first', editorElement],
      ['first cleanup', editorElement],
      ['first', editorElement],
      ['first cleanup', editorElement],
      ['second', editorElement],
      ['second cleanup', editorElement],
    ])
  })

  test('Scenario: A root field point on an empty root is accepted by `DOMEditor.hasRange` and kept across rerender', async () => {
    const keyGenerator = createTestKeyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    const {locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: textBlockDepthsSchemaDefinition,
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    await userEvent.click(locator)
    const editorEngine = editorEngineRef.current!
    await vi.waitFor(() => {
      expect(editorEngine.focused).toEqual(true)
    })

    const rootRange = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
    }

    expect(DOMEditor.hasRange(editorEngine, rootRange)).toEqual(false)

    editorEngine.snapshot.context.value = []
    inTestChange(editorEngine, () =>
      selectOperationImplementation({
        snapshot: editorEngine.snapshot,
        operation: {
          type: 'select',
          editor: editorEngine,
          at: rootRange,
        },
      }),
    )

    expect(DOMEditor.hasRange(editorEngine, rootRange)).toEqual(true)
    expect(
      DOMEditor.hasRange(editorEngine, {
        anchor: {path: [], offset: 1},
        focus: {path: [], offset: 1},
      }),
    ).toEqual(false)

    await vi.waitFor(() => {
      const domSelection = window.getSelection()
      expect(domSelection?.anchorNode).toBe(editorEngine.domElement)
      expect(domSelection?.anchorOffset).toEqual(0)
    })

    const toEditorSelection = vi.spyOn(DOMEditor, 'toEditorSelection')
    onTestFinished(() => {
      toEditorSelection.mockRestore()
    })
    const callsBeforeRender = toEditorSelection.mock.calls.length

    editorEngine.forceRender?.()

    await vi.waitFor(() => {
      expect(toEditorSelection.mock.calls.length).toBeGreaterThan(
        callsBeforeRender,
      )
    })

    expect(editorEngine.snapshot.context.selection).toEqual({
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    })
    const domSelection = window.getSelection()
    expect(domSelection?.anchorNode).toBe(editorEngine.domElement)
    expect(domSelection?.anchorOffset).toEqual(0)
  })

  test('Scenario: A container field point on an empty container field is accepted by `DOMEditor.hasRange`', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    await createTestEditor({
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

    expect(
      DOMEditor.hasRange(editorEngine, {
        anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
        focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
      }),
    ).toEqual(true)
  })

  test('Scenario: `DOMEditor.toDOMPoint` maps a root field point to the editor element', async () => {
    const keyGenerator = createTestKeyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    await createTestEditor({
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
    editorEngine.forceRender?.()
    await vi.waitFor(() => {
      expect(editorEngine.domElement?.innerHTML).toEqual('')
    })

    const [node, offset] = DOMEditor.toDOMPoint(editorEngine, {
      path: [],
      offset: 0,
    })
    expect(node).toBe(editorEngine.domElement)
    expect(offset).toEqual(0)

    const range = DOMEditor.toDOMRange(editorEngine, {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
    })
    expect(range.startContainer).toBe(editorEngine.domElement)
    expect(range.startOffset).toEqual(0)
    expect(range.endContainer).toBe(editorEngine.domElement)
    expect(range.endOffset).toEqual(0)
  })

  test('Scenario: `DOMEditor.toSelectionPoint` maps a DOM position inside an empty root to the root field point', async () => {
    const keyGenerator = createTestKeyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    await createTestEditor({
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
    editorEngine.forceRender?.()
    await vi.waitFor(() => {
      expect(editorEngine.domElement?.innerHTML).toEqual('')
    })

    const editorEl = editorEngine.domElement!

    expect(
      DOMEditor.toSelectionPoint(editorEngine, [editorEl, 0], {
        exactMatch: true,
        suppressThrow: true,
      }),
    ).toEqual({path: [], offset: 0})

    expect(
      DOMEditor.toSelectionPoint(editorEngine, [editorEl, 0], {
        exactMatch: false,
        suppressThrow: false,
      }),
    ).toEqual({path: [], offset: 0})
  })

  test('Scenario: `DOMEditor.toSelectionPoint` maps a DOM position inside an empty container field to the container field point', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    await createTestEditor({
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
    editorEngine.forceRender?.()
    const containerEl = await vi.waitFor(() => {
      const el = editorEngine.domElement?.querySelector(
        `[data-pt-path="[_key==\\"${calloutKey}\\"]"]`,
      )
      expect(el?.innerHTML).toEqual('')
      return el!
    })

    expect(
      DOMEditor.toSelectionPoint(editorEngine, [containerEl, 0], {
        exactMatch: true,
        suppressThrow: true,
      }),
    ).toEqual({path: [{_key: calloutKey}, 'content'], offset: 0})

    expect(
      DOMEditor.toSelectionPoint(editorEngine, [containerEl, 0], {
        exactMatch: false,
        suppressThrow: false,
      }),
    ).toEqual({path: [{_key: calloutKey}, 'content'], offset: 0})
  })

  test('Scenario: A `beforeinput` at the root field point moves the caret into the first paragraph', async () => {
    const keyGenerator = createTestKeyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: textBlockDepthsSchemaDefinition,
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    await userEvent.click(locator)
    const editorEngine = editorEngineRef.current!
    await vi.waitFor(() => {
      expect(editorEngine.focused).toEqual(true)
    })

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

    const pageErrors: Array<string> = []
    const onError = (event: ErrorEvent) => pageErrors.push(event.message)
    window.addEventListener('error', onError)
    onTestFinished(() => {
      window.removeEventListener('error', onError)
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    })
    await userEvent.keyboard('f')

    await vi.waitFor(() => {
      expect(pageErrors).toEqual([])
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k4',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k5', text: 'f', marks: []}],
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k4'}, 'children', {_key: 'k5'}], offset: 1},
        focus: {path: [{_key: 'k4'}, 'children', {_key: 'k5'}], offset: 1},
        backward: false,
      })
    })
  })

  test('Scenario: Clicking an empty root places the selection at the root field point', async () => {
    const keyGenerator = createTestKeyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    const {editor, locator} = await createTestEditor({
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

    await userEvent.click(locator)

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [], offset: 0},
        focus: {path: [], offset: 0},
        backward: false,
      })
    })
  })

  test('Scenario: `DOMEditor.toDOMPoint` maps a container field point to the container element', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    await createTestEditor({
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
    editorEngine.forceRender?.()
    const containerEl = await vi.waitFor(() => {
      const el = editorEngine.domElement?.querySelector(
        `[data-pt-path="[_key==\\"${calloutKey}\\"]"]`,
      )
      expect(el?.innerHTML).toEqual('')
      return el
    })

    const [node, offset] = DOMEditor.toDOMPoint(editorEngine, {
      path: [{_key: calloutKey}, 'content'],
      offset: 0,
    })
    expect(node).toBe(containerEl)
    expect(offset).toEqual(0)

    const range = DOMEditor.toDOMRange(editorEngine, {
      anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
      focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
    })
    expect(range.startContainer).toBe(containerEl)
    expect(range.startOffset).toEqual(0)
  })

  test('Scenario: A remote insert into an empty root invalidates the root field point on rerender', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: textBlockDepthsSchemaDefinition,
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    await userEvent.click(locator)
    const editorEngine = editorEngineRef.current!
    await vi.waitFor(() => {
      expect(editorEngine.focused).toEqual(true)
    })

    editorEngine.snapshot.context.value = []
    inTestChange(editorEngine, () =>
      selectOperationImplementation({
        snapshot: editorEngine.snapshot,
        operation: {
          type: 'select',
          editor: editorEngine,
          at: {
            anchor: {path: [], offset: 0},
            focus: {path: [], offset: 0},
          },
        },
      }),
    )

    expect(editorEngine.snapshot.context.selection).toEqual({
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    })

    editor.send({
      type: 'apply',
      patches: [
        insert(
          [
            {
              _type: 'block',
              _key: blockKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
            },
          ],
          'before',
          [0],
        ),
      ],
    })

    await expect.element(locator.getByText('foo')).toBeVisible()

    expect(
      DOMEditor.hasRange(editorEngine, {
        anchor: {path: [], offset: 0},
        focus: {path: [], offset: 0},
      }),
    ).toEqual(false)
    await vi.waitFor(() => {
      expect(editorEngine.snapshot.context.selection).toEqual({
        anchor: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 0,
        },
        focus: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 0,
        },
        backward: false,
      })
    })
  })

  test('Scenario: A remote insert into an empty container field invalidates the container field point on rerender', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    const {editor, locator} = await createTestEditor({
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

    await userEvent.click(locator)
    const editorEngine = editorEngineRef.current!
    await vi.waitFor(() => {
      expect(editorEngine.focused).toEqual(true)
    })

    editorEngine.snapshot.context.value = [
      {_type: 'callout', _key: calloutKey, content: []},
    ]
    inTestChange(editorEngine, () =>
      selectOperationImplementation({
        snapshot: editorEngine.snapshot,
        operation: {
          type: 'select',
          editor: editorEngine,
          at: {
            anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
            focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
          },
        },
      }),
    )

    expect(editorEngine.snapshot.context.selection).toEqual({
      anchor: {path: [{_key: 'k0'}, 'content'], offset: 0},
      focus: {path: [{_key: 'k0'}, 'content'], offset: 0},
      backward: false,
    })

    editor.send({
      type: 'apply',
      patches: [
        insert(
          [
            {
              _type: 'block',
              _key: blockKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
            },
          ],
          'before',
          [{_key: calloutKey}, 'content', 0],
        ),
      ],
    })

    await expect.element(locator.getByText('foo')).toBeVisible()

    expect(
      DOMEditor.hasRange(editorEngine, {
        anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
        focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
      }),
    ).toEqual(false)
    await vi.waitFor(() => {
      expect(editorEngine.snapshot.context.selection).toEqual({
        anchor: {
          path: [
            {_key: 'k0'},
            'content',
            {_key: 'k1'},
            'children',
            {_key: 'k2'},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: 'k0'},
            'content',
            {_key: 'k1'},
            'children',
            {_key: 'k2'},
          ],
          offset: 0,
        },
        backward: false,
      })
    })
  })

  test('Scenario: `DOMEditor.toSelectionPoint` maps a DOM position inside a positional-only nested container to its field point', async () => {
    const keyGenerator = createTestKeyGenerator()
    const tableKey = keyGenerator()
    const cellKey = keyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {
            name: 'table',
            fields: [
              {
                name: 'rows',
                type: 'array',
                of: [
                  {
                    type: 'object',
                    name: 'cell',
                    fields: [
                      {name: 'content', type: 'array', of: [{type: 'block'}]},
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'table',
          _key: tableKey,
          rows: [{_type: 'cell', _key: cellKey, content: []}],
        },
      ],
      children: (
        <>
          <NodePlugin
            nodes={[
              defineContainer({
                type: 'table',
                arrayField: 'rows',
                of: [defineContainer({type: 'cell', arrayField: 'content'})],
              }),
            ]}
          />
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    const editorEngine = editorEngineRef.current!
    editorEngine.snapshot.context.value = [
      {
        _type: 'table',
        _key: tableKey,
        rows: [{_type: 'cell', _key: cellKey, content: []}],
      },
    ]
    editorEngine.forceRender?.()
    const cellEl = await vi.waitFor(() => {
      const el = editorEngine.domElement?.querySelector(
        `[data-pt-path="[_key==\\"${tableKey}\\"].rows[_key==\\"${cellKey}\\"]"]`,
      )
      expect(el?.innerHTML).toEqual('')
      return el!
    })

    expect(
      DOMEditor.toSelectionPoint(editorEngine, [cellEl, 0], {
        exactMatch: true,
        suppressThrow: true,
      }),
    ).toEqual({
      path: [{_key: tableKey}, 'rows', {_key: cellKey}, 'content'],
      offset: 0,
    })
  })

  test('Scenario: `DOMEditor.toSelectionPoint` picks the positional field when the same container type has different fields per position', async () => {
    const keyGenerator = createTestKeyGenerator()
    const outerKey = keyGenerator()
    const boxKey = keyGenerator()
    const editorEngineRef = createRef<PortableTextEditorEngine>()
    await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {
            name: 'box',
            fields: [
              {name: 'primary', type: 'array', of: [{type: 'block'}]},
              {name: 'secondary', type: 'array', of: [{type: 'block'}]},
            ],
          },
          {
            name: 'outer',
            fields: [
              {
                name: 'items',
                type: 'array',
                of: [
                  {
                    type: 'object',
                    name: 'box',
                    fields: [
                      {name: 'primary', type: 'array', of: [{type: 'block'}]},
                      {name: 'secondary', type: 'array', of: [{type: 'block'}]},
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'outer',
          _key: outerKey,
          items: [{_type: 'box', _key: boxKey, primary: [], secondary: []}],
        },
      ],
      children: (
        <>
          <NodePlugin
            nodes={[
              defineContainer({type: 'box', arrayField: 'primary'}),
              defineContainer({
                type: 'outer',
                arrayField: 'items',
                of: [defineContainer({type: 'box', arrayField: 'secondary'})],
              }),
            ]}
          />
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    const editorEngine = editorEngineRef.current!
    editorEngine.snapshot.context.value = [
      {
        _type: 'outer',
        _key: outerKey,
        items: [{_type: 'box', _key: boxKey, primary: [], secondary: []}],
      },
    ]
    editorEngine.forceRender?.()
    const boxEl = await vi.waitFor(() => {
      const el = editorEngine.domElement?.querySelector(
        `[data-pt-path="[_key==\\"${outerKey}\\"].items[_key==\\"${boxKey}\\"]"]`,
      )
      expect(el?.innerHTML).toEqual('')
      return el!
    })

    expect(
      DOMEditor.toSelectionPoint(editorEngine, [boxEl, 0], {
        exactMatch: true,
        suppressThrow: true,
      }),
    ).toEqual({
      path: [{_key: outerKey}, 'items', {_key: boxKey}, 'secondary'],
      offset: 0,
    })
  })

  test('Scenario: `DOMEditor.toSelectionPoint` returns `null` for an element in another editor', async () => {
    const keyGeneratorA = createTestKeyGenerator('ea-')
    const keyGeneratorB = createTestKeyGenerator('eb-')
    const editorEngineRefA = createRef<PortableTextEditorEngine>()
    const editorEngineRefB = createRef<PortableTextEditorEngine>()
    await render(
      <>
        <EditorProvider
          initialConfig={{
            keyGenerator: keyGeneratorA,
            schemaDefinition: textBlockDepthsSchemaDefinition,
          }}
        >
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRefA} />
          <PortableTextEditable data-testid="editor-a" />
        </EditorProvider>
        <EditorProvider
          initialConfig={{
            keyGenerator: keyGeneratorB,
            schemaDefinition: textBlockDepthsSchemaDefinition,
          }}
        >
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRefB} />
          <PortableTextEditable data-testid="editor-b" />
        </EditorProvider>
      </>,
    )
    await expect.element(page.getByTestId('editor-a')).toBeInTheDocument()
    await expect.element(page.getByTestId('editor-b')).toBeInTheDocument()

    const editorEngineA = editorEngineRefA.current!
    const editorEngineB = editorEngineRefB.current!
    editorEngineA.snapshot.context.value = []
    editorEngineA.forceRender?.()
    editorEngineB.snapshot.context.value = []
    editorEngineB.forceRender?.()
    await vi.waitFor(() => {
      expect(editorEngineA.domElement?.innerHTML).toEqual('')
      expect(editorEngineB.domElement?.innerHTML).toEqual('')
    })

    const editorElB = editorEngineB.domElement!

    expect(
      DOMEditor.toSelectionPoint(editorEngineA, [editorElB, 0], {
        exactMatch: true,
        suppressThrow: true,
      }),
    ).toEqual(null)
    expect(
      DOMEditor.toSelectionPoint(editorEngineA, [editorElB, 0], {
        exactMatch: false,
        suppressThrow: true,
      }),
    ).toEqual(null)
  })

  test('Scenario: `editor.dom.getPointAtCoordinates` returns `null` for coordinates over another editor', async () => {
    const keyGeneratorA = createTestKeyGenerator('ea-')
    const keyGeneratorB = createTestKeyGenerator('eb-')
    const editorRefA = createRef<Editor>()
    const editorEngineRefA = createRef<PortableTextEditorEngine>()
    const editorEngineRefB = createRef<PortableTextEditorEngine>()
    await render(
      <>
        <EditorProvider
          initialConfig={{
            keyGenerator: keyGeneratorA,
            schemaDefinition: textBlockDepthsSchemaDefinition,
          }}
        >
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRefA} />
          <EditorRefPlugin ref={editorRefA} />
          <PortableTextEditable data-testid="editor-a" />
        </EditorProvider>
        <EditorProvider
          initialConfig={{
            keyGenerator: keyGeneratorB,
            schemaDefinition: textBlockDepthsSchemaDefinition,
          }}
        >
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRefB} />
          <PortableTextEditable data-testid="editor-b" />
        </EditorProvider>
      </>,
    )
    await expect.element(page.getByTestId('editor-a')).toBeInTheDocument()
    await expect.element(page.getByTestId('editor-b')).toBeInTheDocument()

    const editorEngineA = editorEngineRefA.current!
    const editorEngineB = editorEngineRefB.current!
    editorEngineA.snapshot.context.value = []
    editorEngineA.forceRender?.()
    editorEngineB.snapshot.context.value = []
    editorEngineB.forceRender?.()
    await vi.waitFor(() => {
      expect(editorEngineA.domElement?.innerHTML).toEqual('')
      expect(editorEngineB.domElement?.innerHTML).toEqual('')
    })

    const editorElB = editorEngineB.domElement!
    const rect = editorElB.getBoundingClientRect()

    expect(
      editorRefA.current!.dom.getPointAtCoordinates({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      }),
    ).toEqual(null)
  })
})

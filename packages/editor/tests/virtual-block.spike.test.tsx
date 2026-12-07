import {
  applyAll,
  insert,
  set,
  setIfMissing,
  unset,
  type Patch,
} from '@portabletext/patches'
import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import React from 'react'
import {describe, expect, test, vi} from 'vitest'
import {cdp, server, userEvent} from 'vitest/browser'
import {raise} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import {safeStringify} from '../src/internal-utils/safe-json'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {EventListenerPlugin} from '../src/plugins/plugin.event-listener'
import {InternalEditorEngineRefPlugin} from '../src/plugins/plugin.internal.editor-engine-ref'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer} from '../src/renderers/renderer.types'
import {getFocusBlock} from '../src/selectors/selector.get-focus-block'
import {getFocusTextBlock} from '../src/selectors/selector.get-focus-text-block'
import {createTestEditor} from '../src/test/vitest'
import {getNode} from '../src/traversal/get-node'
import type {PortableTextEditorEngine} from '../src/types/editor-engine'

const isChromium = server.browser === 'chromium'

function log(label: string, value: unknown) {
  console.warn(`[vblock] ${label}: ${safeStringify(value)}`)
}

/**
 * Copied from `tests/composition.test.ts`. CDP's `Input.imeSetComposition`
 * fires no keydown, and the editor detects composition by keyCode 229.
 */
function enableCompositionKeyEvents() {
  const listener = () => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'Unidentified',
        keyCode: 229,
      }),
    )
  }
  window.addEventListener('compositionstart', listener, true)
  return () => window.removeEventListener('compositionstart', listener, true)
}

/**
 * Copied from `tests/composition.test.ts`: lets the editor process each CDP
 * composition step the way the existing IME suite does.
 */
function delay(ms = 50): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

const codeSchema = defineSchema({
  blockObjects: [
    {
      name: 'code-block',
      fields: [{name: 'lines', type: 'array', of: [{type: 'block'}]}],
    },
  ],
})

const codeBlockContainer = defineContainer({
  type: 'code-block',
  arrayField: 'lines',
  render: ({attributes, children}) => (
    <pre data-testid="code-block" {...attributes}>
      {children}
    </pre>
  ),
})

function PatchCollector(props: {patches: Array<Patch>}) {
  return (
    <EventListenerPlugin
      on={(event) => {
        if (event.type === 'change' && event.origin === 'local') {
          for (const changePatch of event.patches) {
            const {origin: _, ...patch} = changePatch
            props.patches.push(patch)
          }
        }
      }}
    />
  )
}

function renderedEmptyFields(element: Element) {
  return Array.from(element.querySelectorAll('[data-pt-empty-field]')).map(
    (field) => field.getAttribute('data-pt-empty-field'),
  )
}

function domBlockPaths(element: Element) {
  return Array.from(element.querySelectorAll('[data-pt-block]')).map((block) =>
    block.getAttribute('data-pt-path'),
  )
}

/**
 * The text node the browser is composing into, and the `data-pt-path` of the
 * span element around it.
 */
function composingTextNode() {
  const node = window.getSelection()?.anchorNode ?? null
  const spanElement =
    node instanceof Text
      ? node.parentElement?.closest('[data-pt-inline="span"]')
      : null
  return {node, path: spanElement?.getAttribute('data-pt-path') ?? null}
}

async function composeKyou() {
  const session = cdp()
  const steps = [
    {text: 'k', caret: 1},
    {text: 'き', caret: 1},
    {text: 'きょ', caret: 2},
    {text: 'きょう', caret: 3},
    {text: '今日', caret: 2},
  ]
  const nodes: Array<{
    text: string
    sameNodeAsFirst: boolean
    nodeText: string | null
    path: string | null
  }> = []
  let firstNode: Node | null = null
  for (const step of steps) {
    await session.send('Input.imeSetComposition', {
      text: step.text,
      selectionStart: step.caret,
      selectionEnd: step.caret,
    })
    await delay()
    const current = composingTextNode()
    if (firstNode === null) {
      firstNode = current.node
    }
    nodes.push({
      text: step.text,
      sameNodeAsFirst: current.node === firstNode,
      nodeText: current.node?.textContent ?? null,
      path: current.path,
    })
  }
  await session.send('Input.insertText', {text: '今日'})
  return {firstNode, nodes}
}

const rootFieldPoint = {
  anchor: {path: [], offset: 0},
  focus: {path: [], offset: 0},
  backward: false,
}

const codeFieldPoint = {
  anchor: {path: [{_key: 'code'}, 'lines'], offset: 0},
  focus: {path: [{_key: 'code'}, 'lines'], offset: 0},
  backward: false,
}

describe.skipIf(!isChromium)('Empty field spike', () => {
  describe('Q1: IME composition into an empty field', () => {
    test('Scenario: Japanese composition into the empty root field', async () => {
      const keyGenerator = createTestKeyGenerator()
      const engineRef = React.createRef<PortableTextEditorEngine>()
      const patches: Array<Patch> = []
      const {editor, locator} = await createTestEditor({
        keyGenerator,
        children: (
          <>
            <InternalEditorEngineRefPlugin ref={engineRef} />
            <PatchCollector patches={patches} />
          </>
        ),
      })
      const engine = engineRef.current!

      expect(editor.getSnapshot().context.value).toEqual([])
      log(
        'Q1 root: rendered empty fields',
        renderedEmptyFields(locator.element()),
      )

      await userEvent.click(locator)
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
      )
      log(
        'Q1 root: selection after click',
        editor.getSnapshot().context.selection,
      )
      expect(editor.getSnapshot().context.value).toEqual([])

      const disable = enableCompositionKeyEvents()
      const {firstNode, nodes} = await composeKyou()
      disable()

      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: 'k0',
            children: [{_type: 'span', _key: 'k1', text: '今日', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ]),
      )
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
        backward: false,
      })

      const afterNode = composingTextNode()
      log('Q1 root: composing text nodes per step', nodes)
      log('Q1 root: text node after commit', {
        sameNodeAsFirst: afterNode.node === firstNode,
        firstNodeConnected: firstNode?.isConnected ?? null,
        nodeText: afterNode.node?.textContent ?? null,
        path: afterNode.path,
      })
      log('Q1 root: value after', editor.getSnapshot().context.value)
      log('Q1 root: DOM block paths', domBlockPaths(locator.element()))
      log('Q1 root: local patches', patches)
      log(
        'Q1 root: undo stack operation types',
        engine.history.undos.map((item) =>
          item.operations.map((operation) => operation.type),
        ),
      )

      await vi.waitFor(() =>
        expect(locator.element().textContent).toEqual('今日'),
      )
      await vi.waitFor(() =>
        expect(domBlockPaths(locator.element())).toEqual(['[_key=="k0"]']),
      )
    })

    test('Scenario: Japanese composition into the empty field of a code block', async () => {
      const keyGenerator = createTestKeyGenerator()
      const {editor, locator} = await createTestEditor({
        keyGenerator,
        schemaDefinition: codeSchema,
        initialValue: [{_type: 'code-block', _key: 'code', lines: []}],
        children: <NodePlugin nodes={[codeBlockContainer]} />,
      })

      await vi.waitFor(() =>
        expect(renderedEmptyFields(locator.element())).toEqual([
          '[_key=="code"].lines',
        ]),
      )
      expect(editor.getSnapshot().context.value).toEqual([
        {_type: 'code-block', _key: 'code', lines: []},
      ])

      await userEvent.click(locator)
      editor.send({type: 'select', at: codeFieldPoint})
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.selection).toEqual(codeFieldPoint),
      )
      await vi.waitFor(() =>
        expect(
          window
            .getSelection()
            ?.anchorNode?.parentElement?.closest('[data-pt-empty-field]')
            ?.getAttribute('data-pt-empty-field'),
        ).toEqual('[_key=="code"].lines'),
      )

      const disable = enableCompositionKeyEvents()
      const {firstNode, nodes} = await composeKyou()
      disable()

      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'code-block',
            _key: 'code',
            lines: [
              {
                _type: 'block',
                _key: 'k0',
                children: [
                  {_type: 'span', _key: 'k1', text: '今日', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ]),
      )
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [
            {_key: 'code'},
            'lines',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
        },
        focus: {
          path: [
            {_key: 'code'},
            'lines',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
        },
        backward: false,
      })

      const afterNode = composingTextNode()
      log('Q1 code: composing text nodes per step', nodes)
      log('Q1 code: text node after commit', {
        sameNodeAsFirst: afterNode.node === firstNode,
        firstNodeConnected: firstNode?.isConnected ?? null,
        nodeText: afterNode.node?.textContent ?? null,
        path: afterNode.path,
      })
      log('Q1 code: value after', editor.getSnapshot().context.value)
      log('Q1 code: DOM block paths', domBlockPaths(locator.element()))
      await vi.waitFor(() =>
        expect(locator.element().textContent).toEqual('今日'),
      )
      await vi.waitFor(() =>
        expect(renderedEmptyFields(locator.element())).toEqual([]),
      )
    })
  })

  describe('Q2: remote patches and a caret in an empty field', () => {
    test('Scenario: A remote patch fills the field while the caret is at the field point', async () => {
      const keyGenerator = createTestKeyGenerator()
      const {editor, locator} = await createTestEditor({keyGenerator})

      await userEvent.click(locator)
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
      )

      const remoteBlock = {
        _type: 'block',
        _key: 'r0',
        children: [{_type: 'span', _key: 'r1', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      }
      editor.send({
        type: 'apply',
        patches: [{...set([remoteBlock], []), origin: 'remote'}],
      })

      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.value).toEqual([remoteBlock]),
      )
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {path: [{_key: 'r0'}, 'children', {_key: 'r1'}], offset: 3},
          focus: {path: [{_key: 'r0'}, 'children', {_key: 'r1'}], offset: 3},
          backward: false,
        }),
      )
      log('Q2 fill: value', editor.getSnapshot().context.value)
      log('Q2 fill: selection', editor.getSnapshot().context.selection)
      await vi.waitFor(() =>
        expect(locator.element().textContent).toEqual('foo'),
      )
      log('Q2 fill: DOM block paths', domBlockPaths(locator.element()))
      await vi.waitFor(() =>
        expect(domBlockPaths(locator.element())).toEqual(['[_key=="r0"]']),
      )
    })

    test('Scenario: A remote patch that leaves the field empty changes nothing', async () => {
      const keyGenerator = createTestKeyGenerator()
      const engineRef = React.createRef<PortableTextEditorEngine>()
      const {editor, locator} = await createTestEditor({
        keyGenerator,
        children: <InternalEditorEngineRefPlugin ref={engineRef} />,
      })
      const engine = engineRef.current!

      await userEvent.click(locator)
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
      )
      const historyBefore = {
        undos: engine.history.undos.length,
        redos: engine.history.redos.length,
      }
      const operations: Array<unknown> = []
      const {subscribeToOperations} =
        await import('../src/engine/core/operation-channel')
      const unsubscribe = subscribeToOperations(engine, (event) => {
        operations.push(event.operation)
      })

      editor.send({
        type: 'apply',
        patches: [
          {...set([], []), origin: 'remote'},
          {...unset([]), origin: 'remote'},
        ],
      })
      editor.send({type: 'focus'})
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
      )
      unsubscribe()

      const historyAfter = {
        undos: engine.history.undos.length,
        redos: engine.history.redos.length,
      }
      log('Q2 empty: operations', operations)
      log('Q2 empty: history before/after', {
        before: historyBefore,
        after: historyAfter,
      })
      log('Q2 empty: selection', editor.getSnapshot().context.selection)
      expect(editor.getSnapshot().context.value).toEqual([])
      expect(historyAfter).toEqual(historyBefore)
      expect(operations).toEqual([])
      await vi.waitFor(() =>
        expect(renderedEmptyFields(locator.element())).toEqual(['']),
      )
    })
  })

  describe('Q3: Behaviors at a field point', () => {
    test('Scenario: A Behavior on insert.text reads the selection and selectors', async () => {
      const keyGenerator = createTestKeyGenerator()
      const observed: Array<unknown> = []
      const {editor, locator} = await createTestEditor({
        keyGenerator,
        children: (
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot, event}) => {
                  const selection = snapshot.context.selection
                  observed.push({
                    text: event.text,
                    value: snapshot.context.value,
                    selection,
                    focusTextBlock: getFocusTextBlock(snapshot) ?? null,
                    focusBlock: getFocusBlock(snapshot) ?? null,
                    getNodeAtFocus: selection
                      ? (getNode(snapshot, selection.focus.path) ?? null)
                      : null,
                  })
                  return false
                },
                actions: [],
              }),
            ]}
          />
        ),
      })

      await userEvent.click(locator)
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
      )
      await userEvent.type(locator, 'x')

      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: 'k0',
            children: [{_type: 'span', _key: 'k1', text: 'x', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ]),
      )
      log('Q3 root: guard observations', observed)
      expect(observed).toEqual([
        {
          text: 'x',
          value: [],
          selection: rootFieldPoint,
          focusTextBlock: null,
          focusBlock: null,
          getNodeAtFocus: null,
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
        backward: false,
      })
    })

    test('Scenario: A Behavior raises insert.block at a caret in an empty code block field', async () => {
      const keyGenerator = createTestKeyGenerator()
      const observed: Array<unknown> = []
      const {editor, locator} = await createTestEditor({
        keyGenerator,
        schemaDefinition: codeSchema,
        initialValue: [{_type: 'code-block', _key: 'code', lines: []}],
        children: (
          <>
            <NodePlugin nodes={[codeBlockContainer]} />
            <BehaviorPlugin
              behaviors={[
                defineBehavior({
                  on: 'insert.text',
                  guard: ({snapshot, event}) => {
                    const selection = snapshot.context.selection
                    observed.push({
                      text: event.text,
                      selection,
                      focusTextBlock: getFocusTextBlock(snapshot) ?? null,
                      focusBlock: getFocusBlock(snapshot) ?? null,
                      getNodeAtFocus: selection
                        ? (getNode(snapshot, selection.focus.path) ?? null)
                        : null,
                    })
                    return event.text === 'x'
                  },
                  actions: [
                    () => [
                      raise({
                        type: 'insert.block',
                        block: {
                          _type: 'block',
                          children: [{_type: 'span', text: 'foo'}],
                        },
                        placement: 'auto',
                        select: 'end',
                      }),
                    ],
                  ],
                }),
              ]}
            />
          </>
        ),
      })

      await userEvent.click(locator)
      editor.send({type: 'select', at: codeFieldPoint})
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.selection).toEqual(codeFieldPoint),
      )
      editor.send({type: 'insert.text', text: 'x'})

      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'code-block',
            _key: 'code',
            lines: [
              {
                _type: 'block',
                _key: 'k0',
                children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ]),
      )
      log('Q3 code: guard observations', observed)
      log('Q3 code: value after', editor.getSnapshot().context.value)
      log('Q3 code: selection after', editor.getSnapshot().context.selection)
      expect(observed).toEqual([
        {
          text: 'x',
          selection: codeFieldPoint,
          focusTextBlock: null,
          focusBlock: {
            node: {_type: 'code-block', _key: 'code', lines: []},
            path: [{_key: 'code'}],
          },
          getNodeAtFocus: {
            node: {_type: 'code-block', _key: 'code', lines: []},
            path: [{_key: 'code'}],
          },
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [
            {_key: 'code'},
            'lines',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: 'code'},
            'lines',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 3,
        },
        backward: false,
      })
      await vi.waitFor(() =>
        expect(locator.element().textContent).toEqual('foo'),
      )
    })
  })

  describe('Q4: spike 1 regressions', () => {
    test('Scenario: Pasting into an empty root field', async () => {
      const keyGenerator = createTestKeyGenerator()
      const patches: Array<Patch> = []
      const {editor, locator} = await createTestEditor({
        keyGenerator,
        children: <PatchCollector patches={patches} />,
      })

      await userEvent.click(locator)
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
      )

      const dataTransfer = new DataTransfer()
      dataTransfer.setData('text/plain', 'foo')
      editor.send({
        type: 'clipboard.paste',
        originEvent: {dataTransfer},
        position: {selection: rootFieldPoint},
      })

      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: 'k0',
            children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ]),
      )
      log('Q4 paste: value', editor.getSnapshot().context.value)
      log('Q4 paste: selection', editor.getSnapshot().context.selection)
      log('Q4 paste: patches', patches)
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
        backward: false,
      })
      expect(applyAll(undefined, patches)).toEqual(
        editor.getSnapshot().context.value,
      )
      await vi.waitFor(() =>
        expect(locator.element().textContent).toEqual('foo'),
      )
    })

    test('Scenario: A remote insert after index -1 into an empty value', async () => {
      const keyGenerator = createTestKeyGenerator()
      const {editor, locator} = await createTestEditor({keyGenerator})
      const fooBlock = {
        _type: 'block',
        _key: 'r0',
        children: [{_type: 'span', _key: 'r1', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      }
      const barBlock = {
        _type: 'block',
        _key: 'r2',
        children: [{_type: 'span', _key: 'r3', text: 'bar', marks: []}],
        markDefs: [],
        style: 'normal',
      }

      editor.send({
        type: 'apply',
        patches: [
          {...insert([fooBlock, barBlock], 'after', [-1]), origin: 'remote'},
        ],
      })

      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.value).toEqual([
          fooBlock,
          barBlock,
        ]),
      )
      log('Q4 remote insert: value', editor.getSnapshot().context.value)
      expect(editor.getSnapshot().context.selection).toEqual(null)
      await vi.waitFor(() =>
        expect(domBlockPaths(locator.element())).toEqual([
          '[_key=="r0"]',
          '[_key=="r2"]',
        ]),
      )
    })

    test('Scenario: Undoing the first edit in an empty root field', async () => {
      const keyGenerator = createTestKeyGenerator()
      const patches: Array<Patch> = []
      const {editor, locator} = await createTestEditor({
        keyGenerator,
        children: <PatchCollector patches={patches} />,
      })

      await userEvent.click(locator)
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
      )
      await userEvent.type(locator, 'f')
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: 'k0',
            children: [{_type: 'span', _key: 'k1', text: 'f', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ]),
      )

      editor.send({type: 'history.undo'})

      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.value).toEqual([]),
      )
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
      )
      log('Q4 undo: selection after', editor.getSnapshot().context.selection)
      log('Q4 undo: DOM block paths', domBlockPaths(locator.element()))
      log('Q4 undo: patches', patches)
      await vi.waitFor(() =>
        expect(domBlockPaths(locator.element())).toEqual(['']),
      )
      await vi.waitFor(() =>
        expect(renderedEmptyFields(locator.element())).toEqual(['']),
      )
      expect(applyAll(undefined, patches)).toEqual(undefined)

      await userEvent.type(locator, 'b')
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: 'k2',
            children: [{_type: 'span', _key: 'k3', text: 'b', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ]),
      )
      log(
        'Q4 undo: value after typing again',
        editor.getSnapshot().context.value,
      )
      await vi.waitFor(() => expect(locator.element().textContent).toEqual('b'))
    })
  })

  describe('Back to empty', () => {
    test('Scenario: Deleting a lonely block object and typing', async () => {
      const keyGenerator = createTestKeyGenerator()
      const imageKey = keyGenerator()
      const patches: Array<Patch> = []
      const {editor, locator} = await createTestEditor({
        keyGenerator,
        initialValue: [{_type: 'image', _key: imageKey}],
        schemaDefinition: defineSchema({blockObjects: [{name: 'image'}]}),
        children: <PatchCollector patches={patches} />,
      })

      await userEvent.click(locator)
      await userEvent.keyboard('{Backspace}')

      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.value).toEqual([]),
      )
      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.selection).toEqual(rootFieldPoint),
      )
      log(
        'back to empty: selection after delete',
        editor.getSnapshot().context.selection,
      )
      await vi.waitFor(() =>
        expect(renderedEmptyFields(locator.element())).toEqual(['']),
      )

      await userEvent.type(locator, 'f')

      await vi.waitFor(() =>
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: 'k1',
            children: [{_type: 'span', _key: 'k2', text: 'f', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ]),
      )
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k1'}, 'children', {_key: 'k2'}], offset: 1},
        focus: {path: [{_key: 'k1'}, 'children', {_key: 'k2'}], offset: 1},
        backward: false,
      })
      log('back to empty: patches', patches)
      expect(applyAll([{_type: 'image', _key: imageKey}], patches)).toEqual(
        editor.getSnapshot().context.value,
      )
      await vi.waitFor(() => expect(locator.element().textContent).toEqual('f'))
    })
  })

  describe('Two editors', () => {
    test('Scenario: Two editors type into the same empty field and get distinct keys', async () => {
      const keyGeneratorA = createTestKeyGenerator('ea-')
      const keyGeneratorB = createTestKeyGenerator('eb-')
      const patchesA: Array<Patch> = []
      const patchesB: Array<Patch> = []
      const editorA = await createTestEditor({
        keyGenerator: keyGeneratorA,
        children: <PatchCollector patches={patchesA} />,
      })
      const editorB = await createTestEditor({
        keyGenerator: keyGeneratorB,
        children: <PatchCollector patches={patchesB} />,
      })

      await userEvent.click(editorA.locator)
      await userEvent.type(editorA.locator, 'a')
      await userEvent.click(editorB.locator)
      await userEvent.type(editorB.locator, 'b')
      await vi.waitFor(() => {
        expect(editorA.editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: 'ea-k0',
            children: [{_type: 'span', _key: 'ea-k1', text: 'a', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ])
        expect(editorB.editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: 'eb-k0',
            children: [{_type: 'span', _key: 'eb-k1', text: 'b', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ])
      })

      const store = applyAll(applyAll(undefined, patchesA), patchesB)
      log('two editors: patches A', patchesA)
      log('two editors: patches B', patchesB)
      log('two editors: store', store)
      expect(patchesA.slice(0, 1)).toEqual([setIfMissing([], [])])
      expect(store).toEqual([
        {
          _type: 'block',
          _key: 'eb-k0',
          children: [{_type: 'span', _key: 'eb-k1', text: 'b', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'ea-k0',
          children: [{_type: 'span', _key: 'ea-k1', text: 'a', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })
})

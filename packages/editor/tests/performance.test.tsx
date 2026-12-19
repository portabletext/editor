import React from 'react'
import {describe, expect, test, vi} from 'vitest'
import {defineSchema} from '../src'
import {InternalEditorEngineRefPlugin} from '../src/plugins/plugin.internal.editor-engine-ref'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'
import type {PortableTextEditorEngine} from '../src/types/editor-engine'

// Rendering 1000 blocks takes several seconds on WebKit in CI, so the
// render wait gets a budget that reflects the real cost.
const RENDER_TIMEOUT = 15_000

// Each timed test prints its duration with `console.warn` as feedback for
// whoever works on the editor. The print is what the test is for, so keep it,
// and keep durations out of the asserts, since CI runner speed varies.
describe('Performance', () => {
  describe('Baseline', () => {
    test('Inserting 1000 blocks in an empty editor', async () => {
      const {editor, locator} = await createTestEditor()

      const start = performance.now()

      editor.send({
        type: 'insert.blocks',
        blocks: Array.from({length: 1000}, (_, i) => ({
          _type: 'block',
          children: [{_type: 'span', text: `b${i}`, marks: []}],
          markDefs: [],
          style: 'normal',
        })),
        placement: 'auto',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value.length).toBe(1000)

        expect(locator.getByText('b999')).toBeInTheDocument()
      }, RENDER_TIMEOUT)

      const duration = performance.now() - start

      console.warn(`Inserted 1000 blocks in ${duration.toFixed(2)}ms`)
    }, 30_000)

    test('Toggling a decorator at the end of a 1000-block document', async () => {
      const {editor, locator} = await createTestEditor({
        schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      })

      editor.send({
        type: 'insert.blocks',
        blocks: Array.from({length: 1000}, (_, i) => ({
          _type: 'block',
          _key: `b${i}`,
          children: [
            {_type: 'span', _key: `s${i}`, text: `block ${i}`, marks: []},
          ],
          markDefs: [],
          style: 'normal',
        })),
        placement: 'auto',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value.length).toBe(1000)

        expect(locator.getByText('block 999')).toBeInTheDocument()
      })

      editor.send({type: 'focus'})
      editor.send({
        type: 'select',
        at: {
          anchor: {
            path: [{_key: 'b999'}, 'children', {_key: 's999'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'b999'}, 'children', {_key: 's999'}],
            offset: 5,
          },
        },
      })

      const start = performance.now()

      for (let toggleIndex = 0; toggleIndex < 10; toggleIndex++) {
        editor.send({type: 'decorator.toggle', decorator: 'strong'})
        await new Promise((resolve) => queueMicrotask(() => resolve(null)))
      }

      const duration = performance.now() - start

      console.warn(
        `Toggled a decorator 10 times at the end of a 1000-block document in ${duration.toFixed(2)}ms`,
      )
    })

    test('Inserting 1000 blocks before an existing block', async () => {
      const {editor, locator} = await createTestEditor()

      const start = performance.now()

      editor.send({
        type: 'insert.blocks',
        blocks: Array.from({length: 1000}, (_, i) => ({
          _type: 'block',
          children: [{_type: 'span', text: `b${i}`, marks: []}],
          markDefs: [],
          style: 'normal',
        })),
        placement: 'before',
        at: {
          anchor: {path: [{_key: 'b0'}], offset: 0},
          focus: {path: [{_key: 'b0'}], offset: 0},
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value.length).toBe(1001)

        expect(locator.getByText('b999')).toBeInTheDocument()
      }, RENDER_TIMEOUT)

      const duration = performance.now() - start

      console.warn(
        `Inserted 1000 blocks before an existing block in ${duration.toFixed(2)}ms`,
      )
    }, 30_000)

    test('Inserting 1000 blocks after an existing block', async () => {
      const {editor, locator} = await createTestEditor()

      const start = performance.now()

      editor.send({
        type: 'insert.blocks',
        blocks: Array.from({length: 1000}, (_, i) => ({
          _type: 'block',
          children: [{_type: 'span', text: `b${i}`, marks: []}],
          markDefs: [],
          style: 'normal',
        })),
        placement: 'after',
        at: {
          anchor: {path: [{_key: 'b0'}], offset: 0},
          focus: {path: [{_key: 'b0'}], offset: 0},
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value.length).toBe(1001)

        expect(locator.getByText('b999')).toBeInTheDocument()
      }, RENDER_TIMEOUT)

      const duration = performance.now() - start

      console.warn(
        `Inserted 1000 blocks after an existing block in ${duration.toFixed(2)}ms`,
      )
    }, 30_000)
  })

  describe('Deleting', () => {
    test('Removing 1000 blocks via select all and delete', async () => {
      const {editor, locator} = await createTestEditor()

      editor.send({
        type: 'insert.blocks',
        blocks: Array.from({length: 1000}, (_, i) => ({
          _type: 'block',
          _key: `b${i}`,
          children: [{_type: 'span', _key: `s${i}`, text: `b${i}`, marks: []}],
          markDefs: [],
          style: 'normal',
        })),
        placement: 'auto',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value.length).toBe(1000)

        expect(locator.getByText('b999')).toBeInTheDocument()
      })

      editor.send({
        type: 'select',
        at: {
          anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 0},
          focus: {
            path: [{_key: 'b999'}, 'children', {_key: 's999'}],
            offset: 'b999'.length,
          },
        },
      })

      const start = performance.now()

      editor.send({type: 'delete'})

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value.length).toBe(1)
      })

      const duration = performance.now() - start

      console.warn(`Removed 1000 blocks in ${duration.toFixed(2)}ms`)
    })

    test('Backspacing through 20 empty blocks in a 1000-block document', async () => {
      const {editor, locator} = await createTestEditor()

      editor.send({
        type: 'insert.blocks',
        blocks: Array.from({length: 1000}, (_, i) => ({
          _type: 'block',
          _key: `b${i}`,
          children: [{_type: 'span', _key: `s${i}`, text: `b${i}`, marks: []}],
          markDefs: [],
          style: 'normal',
        })),
        placement: 'auto',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value.length).toBe(1000)

        expect(locator.getByText('b999')).toBeInTheDocument()
      })

      editor.send({
        type: 'select',
        at: {
          anchor: {
            path: [{_key: 'b500'}, 'children', {_key: 's500'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'b500'}, 'children', {_key: 's500'}],
            offset: 0,
          },
        },
      })

      // Splitting a collapsed selection repeatedly leaves a run of
      // empty blocks. Backspacing through them merges each one back,
      // which discards the empty span the selection sits in and
      // exercises the `unset` selection fallback on every merge.
      for (let breakIndex = 0; breakIndex < 20; breakIndex++) {
        editor.send({type: 'insert.break'})
        await new Promise((resolve) => queueMicrotask(() => resolve(null)))
      }

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value.length).toBe(1020)
      })

      const start = performance.now()

      for (let backspaceIndex = 0; backspaceIndex < 20; backspaceIndex++) {
        editor.send({type: 'delete.backward', unit: 'character'})
        await new Promise((resolve) => queueMicrotask(() => resolve(null)))
      }

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value.length).toBe(1000)
      })

      const duration = performance.now() - start

      console.warn(
        `Backspaced through 20 empty blocks in ${duration.toFixed(2)}ms`,
      )
    })
  })

  describe('Containers', () => {
    const schemaDefinition = defineSchema({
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
                  name: 'row',
                  fields: [
                    {
                      name: 'cells',
                      type: 'array',
                      of: [
                        {
                          type: 'object',
                          name: 'cell',
                          fields: [
                            {
                              name: 'content',
                              type: 'array',
                              of: [{type: 'block'}],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    })
    const tableContainer = defineContainer({
      type: 'table',
      arrayField: 'rows',
      render: ({children, node}) => (
        <table data-testid={node._key}>
          <tbody>{children}</tbody>
        </table>
      ),
    })
    const rowContainer = defineContainer({
      type: 'row',
      arrayField: 'cells',
      render: ({children}) => <tr>{children}</tr>,
    })
    const cellContainer = defineContainer({
      type: 'cell',
      arrayField: 'content',
      render: ({children}) => <td>{children}</td>,
    })

    test('Inserting 1000 tables in an empty editor', async () => {
      const {editor, locator} = await createTestEditor({
        schemaDefinition,
        children: (
          <NodePlugin nodes={[tableContainer, rowContainer, cellContainer]} />
        ),
      })

      const start = performance.now()

      editor.send({
        type: 'insert.blocks',
        blocks: Array.from({length: 1000}, (_, i) => ({
          _type: 'table',
          _key: `t${i}`,
        })),
        placement: 'auto',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value.length).toBe(1000)

        expect(locator.getByTestId('t999')).toBeInTheDocument()
      })

      const duration = performance.now() - start

      console.warn(`Inserted 1000 tables in ${duration.toFixed(2)}ms`)
    }, 30_000)

    test('Inserting 1000 tables before an existing block', async () => {
      const {editor, locator} = await createTestEditor({
        schemaDefinition,
        children: (
          <NodePlugin nodes={[tableContainer, rowContainer, cellContainer]} />
        ),
      })

      const start = performance.now()

      editor.send({
        type: 'insert.blocks',
        blocks: Array.from({length: 1000}, (_, i) => ({
          _type: 'table',
          _key: `t${i}`,
        })),
        placement: 'before',
        at: {
          anchor: {path: [{_key: 'b0'}], offset: 0},
          focus: {path: [{_key: 'b0'}], offset: 0},
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value.length).toBe(1001)

        expect(locator.getByTestId('t999')).toBeInTheDocument()
      })

      const duration = performance.now() - start

      console.warn(
        `Inserted 1000 tables before an existing block in ${duration.toFixed(2)}ms`,
      )
    }, 30_000)

    test('Inserting 1000 tables after an existing block', async () => {
      const {editor, locator} = await createTestEditor({
        schemaDefinition,
        children: (
          <NodePlugin nodes={[tableContainer, rowContainer, cellContainer]} />
        ),
      })

      const start = performance.now()

      editor.send({
        type: 'insert.blocks',
        blocks: Array.from({length: 1000}, (_, i) => ({
          _type: 'table',
          _key: `t${i}`,
        })),
        placement: 'after',
        at: {
          anchor: {path: [{_key: 'b0'}], offset: 0},
          focus: {path: [{_key: 'b0'}], offset: 0},
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value.length).toBe(1001)

        expect(locator.getByTestId('t999')).toBeInTheDocument()
      })

      const duration = performance.now() - start

      console.warn(
        `Inserted 1000 tables after an existing block in ${duration.toFixed(2)}ms`,
      )
    }, 30_000)
  })

  describe('Deep nested containers', () => {
    // Recursive list schema: a list contains list-items, each list-item's
    // content can hold more lists. This matches the structured-lists shape
    // that surfaced the O(D^2) cost in the wild (holding Tab in a nested
    // list grows path depth by 2 per indent).
    const schemaDefinition = defineSchema({
      blockObjects: [
        {
          name: 'list',
          fields: [
            {
              name: 'items',
              type: 'array',
              of: [
                {
                  type: 'object',
                  name: 'list-item',
                  fields: [
                    {
                      name: 'content',
                      type: 'array',
                      of: [{type: 'block'}, {type: 'list'}],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    })
    const listContainer = defineContainer({
      type: 'list',
      arrayField: 'items',
      render: ({children, node}) => (
        <ul data-testid={`list-${node._key}`}>{children}</ul>
      ),
    })
    const listItemContainer = defineContainer({
      type: 'list-item',
      arrayField: 'content',
      render: ({children, node}) => (
        <li data-testid={`li-${node._key}`}>{children}</li>
      ),
    })

    // Build a recursive list value of `depth` levels, ending in a single
    // text block at the deepest list-item.
    function buildNestedList(depth: number): Record<string, unknown> {
      let inner: Record<string, unknown> = {
        _type: 'block',
        _key: 'b0',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 's0', text: 'leaf', marks: []}],
      }
      for (let level = depth - 1; level >= 0; level--) {
        inner = {
          _type: 'list',
          _key: `l${level}`,
          items: [
            {
              _type: 'list-item',
              _key: `li${level}`,
              content: [inner],
            },
          ],
        }
      }
      return inner
    }

    // Drive N synthetic `set` events that replace the focused container's
    // content with a progressively deeper recursive-list value. The work
    // per iteration exercises the engine's set+normalize+render cost on
    // increasingly deep paths, which is the workload the O(D^2) -> O(D)
    // traversal fixes target. This is NOT a model of keyboard-driven tab
    // behavior - real tab moves one node per keystroke through plugin
    // behaviors. Use this scenario as a regression guard on set-on-deep-
    // paths, not as a predictor for keystroke-driven workloads.
    test('Setting progressively deeper nested list values', async () => {
      const INDENTS = 30

      // Build a starting value with two sibling list-items at top level,
      // so the second one can be sunk into the first.
      const initialValue = [
        {
          _type: 'list',
          _key: 'root',
          items: [
            {
              _type: 'list-item',
              _key: 'sink',
              content: [
                {
                  _type: 'block',
                  _key: 'sink-text',
                  style: 'normal',
                  markDefs: [],
                  children: [
                    {_type: 'span', _key: 'sink-span', text: 'sink', marks: []},
                  ],
                },
              ],
            },
            {
              _type: 'list-item',
              _key: 'item',
              content: [
                {
                  _type: 'block',
                  _key: 'item-text',
                  style: 'normal',
                  markDefs: [],
                  children: [
                    {_type: 'span', _key: 'item-span', text: 'item', marks: []},
                  ],
                },
              ],
            },
          ],
        },
      ]

      const {editor, locator} = await createTestEditor({
        schemaDefinition,
        initialValue: initialValue as never,
        children: <NodePlugin nodes={[listContainer, listItemContainer]} />,
      })
      await vi.waitFor(() =>
        expect(locator.getByTestId('li-item')).toBeInTheDocument(),
      )

      // Per-indent duration. We measure from editor.send through to the
      // DOM showing the new nesting depth, so React commit + selectors
      // are included.
      const durations: Array<number> = []

      for (let i = 0; i < INDENTS; i++) {
        const t0 = performance.now()

        // Each iteration replaces the sink list-item's content with a
        // fresh recursive list value one level deeper than the last,
        // via a single `set` event. The engine path exercised is:
        // operation apply on a deep path + normalize + React commit.
        const nestedItemContent = buildNestedList(i + 1)
        editor.send({
          type: 'set',
          at: [{_key: 'root'}, 'items', {_key: 'sink'}, 'content'],
          value: [nestedItemContent],
        } as never)

        await vi.waitFor(() =>
          expect(locator.getByTestId(`list-l${i}`)).toBeInTheDocument(),
        )
        durations.push(performance.now() - t0)
      }

      const total = durations.reduce((a, b) => a + b, 0)
      const max = Math.max(...durations)
      const last5 = durations.slice(-5)
      const last5Avg = last5.reduce((a, b) => a + b, 0) / last5.length

      console.warn(
        `Set deepening nested list ${INDENTS}x: total ${total.toFixed(0)}ms, max ${max.toFixed(0)}ms, last-5 avg ${last5Avg.toFixed(0)}ms`,
      )
    }, 60_000)
  })

  describe('Typing', () => {
    test('Typing 200 characters at the end of a 1000-block document', async () => {
      const {editor, locator} = await createTestEditor({
        schemaDefinition: defineSchema({
          decorators: [{name: 'strong'}, {name: 'em'}],
        }),
        initialValue: Array.from({length: 1000}, (_, blockIndex) => ({
          _type: 'block',
          _key: `b${blockIndex}`,
          children: [
            {
              _type: 'span',
              _key: `s${blockIndex}`,
              text: `block ${blockIndex}`,
              marks: [],
            },
          ],
          markDefs: [],
          style: 'normal',
        })),
      })

      await vi.waitFor(() => {
        expect(locator.getByText('block 999')).toBeInTheDocument()
      }, RENDER_TIMEOUT)

      const caret = {
        path: [{_key: 'b999'}, 'children', {_key: 's999'}],
        offset: 'block 999'.length,
      }

      editor.send({type: 'focus'})
      editor.send({type: 'select', at: {anchor: caret, focus: caret}})

      // Only the synchronous `send` is timed: Behavior lookup, guards and the
      // operation. Rendering happens after `send` returns and is not counted.
      let duration = 0

      for (let index = 0; index < 200; index++) {
        const start = performance.now()
        editor.send({type: 'insert.text', text: 'x'})
        duration += performance.now() - start
        await new Promise((resolve) => requestAnimationFrame(resolve))
      }

      await expect
        .element(
          locator.getByText(`block 999${'x'.repeat(200)}`, {exact: true}),
          {timeout: RENDER_TIMEOUT},
        )
        .toBeVisible()

      console.warn(
        `Sent 200 insert.text events at the end of a 1000-block document in ${duration.toFixed(2)}ms`,
      )
    }, 30_000)
  })

  describe('Pasting', () => {
    test('Pasting 1000 HTML paragraphs with links in an empty editor', async () => {
      const {editor} = await createTestEditor({
        initialValue: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: '', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
        schemaDefinition: defineSchema({
          decorators: [{name: 'strong'}, {name: 'em'}],
          annotations: [
            {name: 'link', fields: [{name: 'href', type: 'string'}]},
          ],
        }),
      })

      const html = Array.from(
        {length: 1000},
        (_, i) =>
          `<p><strong>Paragraph ${i}</strong> with <a href="https://example.com/${i}">a link</a> and <em>some emphasis</em>.</p>`,
      ).join('')

      const selection = {
        anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 0},
        focus: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 0},
      }

      editor.send({type: 'focus'})
      editor.send({type: 'select', at: selection})

      const dataTransfer = new DataTransfer()
      dataTransfer.setData('text/html', html)

      const start = performance.now()

      editor.send({
        type: 'clipboard.paste',
        originEvent: {dataTransfer},
        position: {selection},
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value.length).toBe(1000)
      }, RENDER_TIMEOUT)

      const duration = performance.now() - start

      console.warn(
        `Pasted 1000 HTML paragraphs with links in ${duration.toFixed(2)}ms`,
      )
    }, 30_000)
  })

  test('Scenario: Inserting 10 blocks in one event batches the `onChange` calls', async () => {
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()
    let onChangeCount = 0

    const {editor} = await createTestEditor({
      children: <InternalEditorEngineRefPlugin ref={editorEngineRef} />,
    })

    const originalOnChange = editorEngineRef.current!.onChange

    editorEngineRef.current!.onChange = () => {
      onChangeCount++

      originalOnChange()
    }

    editor.send({
      type: 'insert.blocks',
      blocks: Array.from({length: 10}, (_, i) => ({
        _key: `k${i}`,
        _type: 'block',
        children: [
          {_key: `s${i}`, _type: 'span', text: `Block ${i}`, marks: []},
        ],
        markDefs: [],
        style: 'normal',
      })),
      placement: 'auto',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value.length).toBe(10)
    })

    // We expect 2 calls:
    // 1. From performEvent (our batched call at the end of top-level event processing)
    // 2. From the engine React layer's internal change detection
    expect(onChangeCount).toBe(2)
  })
})

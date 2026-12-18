import {defineSchema, type PortableTextBlock} from '@portabletext/schema'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {createRef} from 'react'
import {describe, expect, onTestFinished, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {
  defineBehavior,
  effect,
  execute,
  forward,
  type BehaviorEvent,
} from '../src/behaviors'
import {serializePath} from '../src/paths/serialize-path'
import {BehaviorPlugin} from '../src/plugins'
import {InternalEditorEngineRefPlugin} from '../src/plugins/plugin.internal.editor-engine-ref'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'
import type {EditorSelection} from '../src/types/editor'
import type {PortableTextEditorEngine} from '../src/types/editor-engine'
import type {Path} from '../src/types/paths'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../test-utils/text-block-depths'
import {
  getSelectionAfterText,
  getSelectionBeforeText,
} from '../test-utils/text-selection'

describe('event.delete', () => {
  describe('backwards selection starting on a block object', () => {
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const fooBlock = {
      _key: fooBlockKey,
      _type: 'block',
      children: [{_key: fooSpanKey, _type: 'span', text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const barBlock = {
      _key: barBlockKey,
      _type: 'block',
      children: [{_key: barSpanKey, _type: 'span', text: 'bar', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const image = {
      _key: imageKey,
      _type: 'image',
    }
    const bazBlock = {
      _key: bazBlockKey,
      _type: 'block',
      children: [{_key: bazSpanKey, _type: 'span', text: 'baz', marks: []}],
      markDefs: [],
      style: 'normal',
    }

    describe('with trailing text block', () => {
      test('Scenario: Deleting the selection leaves the caret in an empty text block', async () => {
        const {locator, editor} = await createTestEditor({
          keyGenerator,
          schemaDefinition: defineSchema({
            blockObjects: [{name: 'image'}],
          }),
          initialValue: [fooBlock, barBlock, image, bazBlock],
        })

        const selection = {
          anchor: {
            path: [{_key: imageKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: fooBlockKey}],
            offset: 0,
          },
          backward: true,
        }

        await userEvent.click(locator)

        editor.send({
          type: 'select',
          at: selection,
        })
        editor.send({
          type: 'delete',
        })

        await vi.waitFor(() => {
          expect(toTextspec(editor.getSnapshot().context)).toEqual(
            ['B: |', 'B: baz'].join('\n'),
          )
          expect(editor.getSnapshot().context.selection).toEqual({
            anchor: {
              path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
              offset: 0,
            },
            backward: false,
          })
        })
      })
    })
  })

  test('Scenario: Deleting collapsed selection with unit block deletes the block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockAKey,
          children: [
            {_type: 'span', _key: spanAKey, text: 'Block A', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: blockBKey,
          children: [
            {_type: 'span', _key: spanBKey, text: 'Block B', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    editor.send({
      type: 'delete',
      at: {
        anchor: {
          path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
          offset: 7,
        },
        focus: {
          path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
          offset: 7,
        },
      },
      unit: 'block',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockAKey,
          children: [
            {_type: 'span', _key: spanAKey, text: 'Block A', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: Deleting all blocks with unit block leaves a placeholder block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockAKey,
          children: [
            {_type: 'span', _key: spanAKey, text: 'Block A', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: blockBKey,
          children: [
            {_type: 'span', _key: spanBKey, text: 'Block B', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    editor.send({
      type: 'delete',
      at: {
        anchor: {
          path: [{_key: blockAKey}, 'children', {_key: spanAKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
          offset: 7,
        },
      },
      unit: 'block',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k6',
          children: [{_type: 'span', _key: 'k7', text: '', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: Deleting a range spanning two blocks leaves the remainder in a single block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockAKey,
          children: [
            {_type: 'span', _key: spanAKey, text: 'Block A', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: blockBKey,
          children: [
            {_type: 'span', _key: spanBKey, text: 'Block B', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    editor.send({
      type: 'delete',
      at: {
        anchor: {
          path: [{_key: blockAKey}, 'children', {_key: spanAKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
          offset: 5,
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockBKey,
          children: [{_type: 'span', _key: spanBKey, text: ' B', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: Deleting before selection', async () => {
    const {editor, locator} = await createTestEditor({
      initialValue: [
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'foo bar baz'}],
        },
      ],
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: getSelectionBeforeText(editor.getSnapshot().context, 'baz'),
    })

    editor.send({
      type: 'delete',
      at: {
        anchor: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 4,
        },
        focus: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 8,
        },
      },
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo |baz')
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 4,
        },
        focus: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 4,
        },
        backward: false,
      })
    })
  })

  test('Scenario: Deleting after selection', async () => {
    const {editor, locator} = await createTestEditor({
      initialValue: [
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'foo bar baz'}],
        },
      ],
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: getSelectionAfterText(editor.getSnapshot().context, 'foo'),
    })

    editor.send({
      type: 'delete',
      at: {
        anchor: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 4,
        },
        focus: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 8,
        },
      },
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo| baz')
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 3,
        },
        focus: {
          path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
          offset: 3,
        },
        backward: false,
      })
    })
  })

  describe('unit: child', () => {
    describe('text block children', () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const fooKey = keyGenerator()
      const stockTickerKey = keyGenerator()
      const barKey = keyGenerator()
      const initialValue = [
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {_type: 'span', _key: fooKey, text: 'foo'},
            {_type: 'stock-ticker', _key: stockTickerKey},
            {_type: 'span', _key: barKey, text: 'bar'},
          ],
          markDefs: [],
          style: 'normal',
        },
      ]

      test('Scenario: Deleting an inline object selection removes the inline object', async () => {
        const {editor} = await createTestEditor({
          keyGenerator,
          schemaDefinition: defineSchema({
            inlineObjects: [{name: 'stock-ticker'}],
          }),
          initialValue,
        })

        editor.send({
          type: 'delete',
          at: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: stockTickerKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: stockTickerKey}],
              offset: 0,
            },
          },
          unit: 'child',
        })

        await vi.waitFor(() => {
          expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foobar')
        })
      })
    })

    test('Scenario: Deleting a partial range with unit child removes the whole span, leaving a placeholder span', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockAKey = keyGenerator()
      const spanAKey = keyGenerator()
      const blockBKey = keyGenerator()
      const spanBKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: [
          {
            _type: 'block',
            _key: blockAKey,
            children: [
              {_type: 'span', _key: spanAKey, text: 'Block A', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: blockBKey,
            children: [
              {_type: 'span', _key: spanBKey, text: 'Block B', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'delete',
        at: {
          anchor: {
            path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
            offset: 5,
          },
          focus: {
            path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
            offset: 7,
          },
        },
        unit: 'child',
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: blockAKey,
            children: [
              {_type: 'span', _key: spanAKey, text: 'Block A', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: blockBKey,
            children: [{_type: 'span', _key: 'k6', text: '', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ])
      })
    })
  })

  test('Scenario: Deleting lonely block object', async () => {
    const behaviorEvents: Array<BehaviorEvent> = []
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    // Given a lonely block object
    const initialValue = [
      {
        _type: 'image',
        _key: imageKey,
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'image'}],
      }),
      initialValue,
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: '*',
              actions: [
                ({event}) => [
                  effect(() => {
                    behaviorEvents.push(event)
                  }),
                  forward(event),
                ],
              ],
            }),
          ]}
        />
      ),
    })

    // When the object is deleted
    editor.send({
      type: 'delete',
      at: {
        anchor: {path: [{_key: imageKey}], offset: 0},
        focus: {path: [{_key: imageKey}], offset: 0},
      },
    })

    await vi.waitFor(() => {
      // Then a placeholder block is silently inserted
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
      expect(behaviorEvents).toEqual([
        {
          type: 'delete',
          at: {
            anchor: {path: [{_key: imageKey}], offset: 0},
            focus: {path: [{_key: imageKey}], offset: 0},
          },
        },
      ])
    })
  })

  test('Scenario: Deleting with unit block at an annotation path removes the text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const linkKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      }),
      initialValue: [
        {
          _type: 'block',
          _key: fooKey,
          children: [
            {_type: 'span', _key: fooSpanKey, text: 'foo', marks: [linkKey]},
          ],
          markDefs: [{_type: 'link', _key: linkKey, href: 'https://a'}],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: barKey,
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    editor.send({
      type: 'delete',
      at: {
        anchor: {path: [0, 'markDefs', 0], offset: 0},
        focus: {path: [0, 'markDefs', 0], offset: 0},
      },
      unit: 'block',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: barKey,
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: Deleting with unit block at an annotation path inside a container removes the text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const linkKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: fooKey,
              children: [
                {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: barKey,
              children: [
                {
                  _type: 'span',
                  _key: barSpanKey,
                  text: 'bar',
                  marks: [linkKey],
                },
              ],
              markDefs: [{_type: 'link', _key: linkKey, href: 'https://a'}],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'callout',
              arrayField: 'content',
              render: ({attributes, children}) => (
                <aside {...attributes}>{children}</aside>
              ),
            }),
          ]}
        />
      ),
    })

    editor.send({
      type: 'delete',
      at: {
        anchor: {path: [0, 'content', 1, 'markDefs', 0], offset: 0},
        focus: {path: [0, 'content', 1, 'markDefs', 0], offset: 0},
      },
      unit: 'block',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: fooKey,
              children: [
                {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Deleting with unit block at a path into a container whose child field is missing leaves the container', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => consoleError.mockRestore())
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: fooKey,
              children: [
                {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin
            nodes={[
              defineContainer({
                type: 'callout',
                arrayField: 'content',
                render: ({attributes, children}) => (
                  <aside {...attributes}>{children}</aside>
                ),
              }),
            ]}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.delete in missing content',
                actions: [
                  () => [
                    execute({
                      type: 'block.unset',
                      at: [{_key: calloutKey}],
                      props: ['content'],
                    }),
                    execute({
                      type: 'delete',
                      at: {
                        anchor: {path: [0, 'content', 0], offset: 0},
                        focus: {path: [0, 'content', 0], offset: 0},
                      },
                      unit: 'block',
                    }),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })

    editor.send({type: 'custom.delete in missing content'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: 'k5',
              children: [{_type: 'span', _key: 'k6', text: '', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })

    expect(consoleError.mock.calls).toEqual([
      [
        new Error(
          'Performing "delete" failed due to: Unable to delete without a selection',
        ),
      ],
    ])
  })
})

describe('event.delete at a field point', () => {
  test('Scenario: Deleting backward and forward on an empty root changes nothing', async () => {
    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })
    const {editor} = await createFieldPointEditor({
      value: [],
      selection: {
        anchor: {path: [], offset: 0},
        focus: {path: [], offset: 0},
        backward: false,
      },
      renderedFieldPath: [],
    })

    editor.send({type: 'delete.backward', unit: 'character'})
    editor.send({type: 'delete.forward', unit: 'character'})
    editor.send({type: 'delete.backward', unit: 'word'})
    editor.send({type: 'delete.forward', unit: 'word'})
    editor.send({type: 'delete.backward', unit: 'line'})
    editor.send({type: 'delete.forward', unit: 'line'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [], offset: 0},
        focus: {path: [], offset: 0},
        backward: false,
      })
    })
    expect(consoleError.mock.calls).toEqual([])
  })

  test('Scenario: Pressing Backspace and Delete on an empty root changes nothing', async () => {
    const {editor, editorEngine} = await createFieldPointEditor({
      value: [],
      selection: {
        anchor: {path: [], offset: 0},
        focus: {path: [], offset: 0},
        backward: false,
      },
      renderedFieldPath: [],
    })

    editor.send({type: 'focus'})
    await vi.waitFor(() => {
      expect(editorEngine.focused).toEqual(true)
    })

    const pageErrors: Array<string> = []
    const onError = (event: ErrorEvent) => pageErrors.push(event.message)
    window.addEventListener('error', onError)
    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      window.removeEventListener('error', onError)
      consoleError.mockRestore()
    })

    await userEvent.keyboard('{Backspace}')
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(pageErrors).toEqual([])
      expect(editor.getSnapshot().context.value).toEqual([])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [], offset: 0},
        focus: {path: [], offset: 0},
        backward: false,
      })
    })
    expect(consoleError.mock.calls).toEqual([])
  })

  test('Scenario: Deleting forward from an empty container field keeps the next block', async () => {
    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createFieldPointEditor({
      keyGenerator,
      value: [
        {
          _type: 'block',
          _key: fooBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
        },
        {_type: 'callout', _key: calloutKey, content: []},
        {
          _type: 'block',
          _key: barBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
        },
      ],
      selection: {
        anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
        focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
        backward: false,
      },
      renderedFieldPath: [{_key: calloutKey}],
    })

    editor.send({type: 'delete.forward', unit: 'character'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
        },
        {_type: 'callout', _key: 'k2', content: []},
        {
          _type: 'block',
          _key: 'k3',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k2'}, 'content'], offset: 0},
        focus: {path: [{_key: 'k2'}, 'content'], offset: 0},
        backward: false,
      })
    })
    expect(consoleError.mock.calls).toEqual([])
  })

  test('Scenario: Deleting backward from an empty container field keeps the previous block', async () => {
    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createFieldPointEditor({
      keyGenerator,
      value: [
        {
          _type: 'block',
          _key: fooBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
        },
        {_type: 'callout', _key: calloutKey, content: []},
        {
          _type: 'block',
          _key: barBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
        },
      ],
      selection: {
        anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
        focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
        backward: false,
      },
      renderedFieldPath: [{_key: calloutKey}],
    })

    editor.send({type: 'delete.backward', unit: 'character'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
        },
        {_type: 'callout', _key: 'k2', content: []},
        {
          _type: 'block',
          _key: 'k3',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k2'}, 'content'], offset: 0},
        focus: {path: [{_key: 'k2'}, 'content'], offset: 0},
        backward: false,
      })
    })
    expect(consoleError.mock.calls).toEqual([])
  })

  test('Scenario: Pressing Backspace and Delete in an empty container field keeps both siblings', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor, editorEngine} = await createFieldPointEditor({
      keyGenerator,
      value: [
        {
          _type: 'block',
          _key: fooBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
        },
        {_type: 'callout', _key: calloutKey, content: []},
        {
          _type: 'block',
          _key: barBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
        },
      ],
      selection: {
        anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
        focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
        backward: false,
      },
      renderedFieldPath: [{_key: calloutKey}],
    })

    editor.send({type: 'focus'})
    await vi.waitFor(() => {
      expect(editorEngine.focused).toEqual(true)
    })

    const pageErrors: Array<string> = []
    const onError = (event: ErrorEvent) => pageErrors.push(event.message)
    window.addEventListener('error', onError)
    onTestFinished(() => {
      window.removeEventListener('error', onError)
    })

    await userEvent.keyboard('{Backspace}')
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(pageErrors).toEqual([])
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
        },
        {_type: 'callout', _key: 'k2', content: []},
        {
          _type: 'block',
          _key: 'k3',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
        },
      ])
    })
  })

  test('Scenario: Deleting a range from an empty container field into the next block trims that block', async () => {
    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createFieldPointEditor({
      keyGenerator,
      value: [
        {
          _type: 'block',
          _key: fooBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
        },
        {_type: 'callout', _key: calloutKey, content: []},
        {
          _type: 'block',
          _key: barBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
        },
      ],
      selection: {
        anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
        focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
        backward: false,
      },
      renderedFieldPath: [{_key: calloutKey}],
    })

    editor.send({
      type: 'delete',
      at: {
        anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
        focus: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 2,
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
        },
        {_type: 'callout', _key: 'k2', content: []},
        {
          _type: 'block',
          _key: 'k3',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k4', text: 'r', marks: []}],
        },
      ])
    })
    expect(consoleError.mock.calls).toEqual([])
  })

  test('Scenario: Deleting a range from an empty container field to the container itself changes nothing', async () => {
    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createFieldPointEditor({
      keyGenerator,
      value: [
        {
          _type: 'block',
          _key: fooBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
        },
        {_type: 'callout', _key: calloutKey, content: []},
        {
          _type: 'block',
          _key: barBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
        },
      ],
      selection: {
        anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
        focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
        backward: false,
      },
      renderedFieldPath: [{_key: calloutKey}],
    })

    editor.send({
      type: 'delete',
      at: {
        anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
        focus: {path: [{_key: calloutKey}], offset: 0},
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
        },
        {_type: 'callout', _key: 'k2', content: []},
        {
          _type: 'block',
          _key: 'k3',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k2'}, 'content'], offset: 0},
        focus: {path: [{_key: 'k2'}, 'content'], offset: 0},
        backward: false,
      })
    })
    expect(consoleError.mock.calls).toEqual([])
  })

  test('Scenario: Deleting a range from a container to its own empty field changes nothing', async () => {
    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createFieldPointEditor({
      keyGenerator,
      value: [
        {
          _type: 'block',
          _key: fooBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
        },
        {_type: 'callout', _key: calloutKey, content: []},
        {
          _type: 'block',
          _key: barBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
        },
      ],
      selection: {
        anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
        focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
        backward: false,
      },
      renderedFieldPath: [{_key: calloutKey}],
    })

    editor.send({
      type: 'delete',
      at: {
        anchor: {path: [{_key: calloutKey}], offset: 0},
        focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
        },
        {_type: 'callout', _key: 'k2', content: []},
        {
          _type: 'block',
          _key: 'k3',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k2'}, 'content'], offset: 0},
        focus: {path: [{_key: 'k2'}, 'content'], offset: 0},
        backward: false,
      })
    })
    expect(consoleError.mock.calls).toEqual([])
  })

  test('Scenario: Deleting forward from a nested empty container field keeps both callouts', async () => {
    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })
    const keyGenerator = createTestKeyGenerator()
    const outerCalloutKey = keyGenerator()
    const innerCalloutKey = keyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const {editor} = await createFieldPointEditor({
      keyGenerator,
      value: [
        {
          _type: 'callout',
          _key: outerCalloutKey,
          content: [{_type: 'callout', _key: innerCalloutKey, content: []}],
        },
        {
          _type: 'block',
          _key: fooBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
        },
      ],
      selection: {
        anchor: {
          path: [
            {_key: outerCalloutKey},
            'content',
            {_key: innerCalloutKey},
            'content',
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: outerCalloutKey},
            'content',
            {_key: innerCalloutKey},
            'content',
          ],
          offset: 0,
        },
        backward: false,
      },
      renderedFieldPath: [
        {_key: outerCalloutKey},
        'content',
        {_key: innerCalloutKey},
      ],
    })

    editor.send({type: 'delete.forward', unit: 'character'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [{_type: 'callout', _key: 'k1', content: []}],
        },
        {
          _type: 'block',
          _key: 'k2',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k3', text: 'foo', marks: []}],
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: 'k0'}, 'content', {_key: 'k1'}, 'content'],
          offset: 0,
        },
        focus: {
          path: [{_key: 'k0'}, 'content', {_key: 'k1'}, 'content'],
          offset: 0,
        },
        backward: false,
      })
    })
    expect(consoleError.mock.calls).toEqual([])
  })

  test('Scenario: Deleting backward from a nested empty container field keeps both callouts', async () => {
    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const outerCalloutKey = keyGenerator()
    const innerCalloutKey = keyGenerator()
    const {editor} = await createFieldPointEditor({
      keyGenerator,
      value: [
        {
          _type: 'block',
          _key: fooBlockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
        },
        {
          _type: 'callout',
          _key: outerCalloutKey,
          content: [{_type: 'callout', _key: innerCalloutKey, content: []}],
        },
      ],
      selection: {
        anchor: {
          path: [
            {_key: outerCalloutKey},
            'content',
            {_key: innerCalloutKey},
            'content',
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: outerCalloutKey},
            'content',
            {_key: innerCalloutKey},
            'content',
          ],
          offset: 0,
        },
        backward: false,
      },
      renderedFieldPath: [
        {_key: outerCalloutKey},
        'content',
        {_key: innerCalloutKey},
      ],
    })

    editor.send({type: 'delete.backward', unit: 'character'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
        },
        {
          _type: 'callout',
          _key: 'k2',
          content: [{_type: 'callout', _key: 'k3', content: []}],
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: 'k2'}, 'content', {_key: 'k3'}, 'content'],
          offset: 0,
        },
        focus: {
          path: [{_key: 'k2'}, 'content', {_key: 'k3'}, 'content'],
          offset: 0,
        },
        backward: false,
      })
    })
    expect(consoleError.mock.calls).toEqual([])
  })

  test('Scenario: Deleting forward from an empty container field into a sibling container keeps that container', async () => {
    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })
    const keyGenerator = createTestKeyGenerator()
    const outerCalloutKey = keyGenerator()
    const emptyCalloutKey = keyGenerator()
    const siblingCalloutKey = keyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const {editor} = await createFieldPointEditor({
      keyGenerator,
      value: [
        {
          _type: 'callout',
          _key: outerCalloutKey,
          content: [
            {_type: 'callout', _key: emptyCalloutKey, content: []},
            {
              _type: 'callout',
              _key: siblingCalloutKey,
              content: [
                {
                  _type: 'block',
                  _key: fooBlockKey,
                  style: 'normal',
                  markDefs: [],
                  children: [
                    {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
                  ],
                },
              ],
            },
          ],
        },
      ],
      selection: {
        anchor: {
          path: [
            {_key: outerCalloutKey},
            'content',
            {_key: emptyCalloutKey},
            'content',
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: outerCalloutKey},
            'content',
            {_key: emptyCalloutKey},
            'content',
          ],
          offset: 0,
        },
        backward: false,
      },
      renderedFieldPath: [
        {_key: outerCalloutKey},
        'content',
        {_key: emptyCalloutKey},
      ],
    })

    editor.send({type: 'delete.forward', unit: 'character'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {_type: 'callout', _key: 'k1', content: []},
            {
              _type: 'callout',
              _key: 'k2',
              content: [
                {
                  _type: 'block',
                  _key: 'k3',
                  style: 'normal',
                  markDefs: [],
                  children: [
                    {_type: 'span', _key: 'k4', text: 'foo', marks: []},
                  ],
                },
              ],
            },
          ],
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: 'k0'}, 'content', {_key: 'k1'}, 'content'],
          offset: 0,
        },
        focus: {
          path: [{_key: 'k0'}, 'content', {_key: 'k1'}, 'content'],
          offset: 0,
        },
        backward: false,
      })
    })
    expect(consoleError.mock.calls).toEqual([])
  })

  test('Scenario: Deleting a backward range from a sibling container back to an empty container field keeps that container', async () => {
    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })
    const keyGenerator = createTestKeyGenerator()
    const outerCalloutKey = keyGenerator()
    const emptyCalloutKey = keyGenerator()
    const siblingCalloutKey = keyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const {editor} = await createFieldPointEditor({
      keyGenerator,
      value: [
        {
          _type: 'callout',
          _key: outerCalloutKey,
          content: [
            {_type: 'callout', _key: emptyCalloutKey, content: []},
            {
              _type: 'callout',
              _key: siblingCalloutKey,
              content: [
                {
                  _type: 'block',
                  _key: fooBlockKey,
                  style: 'normal',
                  markDefs: [],
                  children: [
                    {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
                  ],
                },
              ],
            },
          ],
        },
      ],
      selection: {
        anchor: {
          path: [
            {_key: outerCalloutKey},
            'content',
            {_key: emptyCalloutKey},
            'content',
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: outerCalloutKey},
            'content',
            {_key: emptyCalloutKey},
            'content',
          ],
          offset: 0,
        },
        backward: false,
      },
      renderedFieldPath: [
        {_key: outerCalloutKey},
        'content',
        {_key: emptyCalloutKey},
      ],
    })

    editor.send({
      type: 'delete',
      at: {
        anchor: {
          path: [
            {_key: outerCalloutKey},
            'content',
            {_key: siblingCalloutKey},
            'content',
            {_key: fooBlockKey},
            'children',
            {_key: fooSpanKey},
          ],
          offset: 2,
        },
        focus: {
          path: [
            {_key: outerCalloutKey},
            'content',
            {_key: emptyCalloutKey},
            'content',
          ],
          offset: 0,
        },
        backward: true,
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {_type: 'callout', _key: 'k1', content: []},
            {
              _type: 'callout',
              _key: 'k2',
              content: [
                {
                  _type: 'block',
                  _key: 'k3',
                  style: 'normal',
                  markDefs: [],
                  children: [{_type: 'span', _key: 'k4', text: 'o', marks: []}],
                },
              ],
            },
          ],
        },
      ])
    })
    expect(consoleError.mock.calls).toEqual([])
  })

  test('Scenario: Deleting backward from an empty container field out of a sibling container keeps that container', async () => {
    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })
    const keyGenerator = createTestKeyGenerator()
    const outerCalloutKey = keyGenerator()
    const siblingCalloutKey = keyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const emptyCalloutKey = keyGenerator()
    const {editor} = await createFieldPointEditor({
      keyGenerator,
      value: [
        {
          _type: 'callout',
          _key: outerCalloutKey,
          content: [
            {
              _type: 'callout',
              _key: siblingCalloutKey,
              content: [
                {
                  _type: 'block',
                  _key: fooBlockKey,
                  style: 'normal',
                  markDefs: [],
                  children: [
                    {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
                  ],
                },
              ],
            },
            {_type: 'callout', _key: emptyCalloutKey, content: []},
          ],
        },
      ],
      selection: {
        anchor: {
          path: [
            {_key: outerCalloutKey},
            'content',
            {_key: emptyCalloutKey},
            'content',
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: outerCalloutKey},
            'content',
            {_key: emptyCalloutKey},
            'content',
          ],
          offset: 0,
        },
        backward: false,
      },
      renderedFieldPath: [
        {_key: outerCalloutKey},
        'content',
        {_key: emptyCalloutKey},
      ],
    })

    editor.send({type: 'delete.backward', unit: 'character'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: 'k0',
          content: [
            {
              _type: 'callout',
              _key: 'k1',
              content: [
                {
                  _type: 'block',
                  _key: 'k2',
                  style: 'normal',
                  markDefs: [],
                  children: [
                    {_type: 'span', _key: 'k3', text: 'foo', marks: []},
                  ],
                },
              ],
            },
            {_type: 'callout', _key: 'k4', content: []},
          ],
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: 'k0'}, 'content', {_key: 'k4'}, 'content'],
          offset: 0,
        },
        focus: {
          path: [{_key: 'k0'}, 'content', {_key: 'k4'}, 'content'],
          offset: 0,
        },
        backward: false,
      })
    })
    expect(consoleError.mock.calls).toEqual([])
  })
})

/**
 * Mount an editor whose value holds an empty array field and put the caret
 * at that field's field point.
 *
 * `initialValue` goes through normalization, which fills an empty field with
 * a placeholder text block, so the value and the selection are written onto
 * the engine's snapshot afterwards instead. `renderedFieldPath` is the node
 * owning the field: the wait anchors on its element rendering empty, which
 * is what tells us the placeholder is gone from the DOM too.
 */
async function createFieldPointEditor(options: {
  keyGenerator?: () => string
  value: Array<PortableTextBlock>
  selection: EditorSelection
  renderedFieldPath: Path
}) {
  const editorEngineRef = createRef<PortableTextEditorEngine>()
  const {editor} = await createTestEditor({
    keyGenerator: options.keyGenerator ?? createTestKeyGenerator(),
    schemaDefinition: textBlockDepthsSchemaDefinition,
    initialValue: structuredClone(options.value),
    children: (
      <>
        <NodePlugin nodes={textBlockDepthsContainers} />
        <InternalEditorEngineRefPlugin ref={editorEngineRef} />
      </>
    ),
  })

  const editorEngine = editorEngineRef.current!
  editorEngine.snapshot.context.value = structuredClone(options.value)
  editorEngine.snapshot.context.selection = options.selection
  editorEngine.forceRender?.()
  await vi.waitFor(() => {
    const fieldOwnerElement =
      options.renderedFieldPath.length === 0
        ? editorEngine.domElement
        : editorEngine.domElement?.querySelector(
            `[data-pt-path="${CSS.escape(serializePath(options.renderedFieldPath))}"]`,
          )
    expect(fieldOwnerElement?.innerHTML).toEqual('')
  })

  return {editor, editorEngine}
}

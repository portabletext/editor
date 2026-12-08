import {
  applyAll,
  insert,
  set,
  setIfMissing,
  unset,
  type Patch,
} from '@portabletext/patches'
import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {server, userEvent} from 'vitest/browser'
import {defineInlineObject} from '../src'
import {effect, forward} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import type {BehaviorEvent} from '../src/behaviors/behavior.types.event'
import {EventListenerPlugin, NodePlugin} from '../src/plugins'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {defineContainer} from '../src/renderers/renderer.types'
import {createTestEditor, syncDOMCaret} from '../src/test/vitest'
import {getSelectionAfterText} from '../test-utils/text-selection'

describe('event.delete.forward', () => {
  test('Scenario: Deleting lonely block object', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    let foreignValue = [
      {
        _type: 'image',
        _key: imageKey,
      },
    ]
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue: foreignValue,
      schemaDefinition: defineSchema({
        block: {fields: [{name: 'foo', type: 'string'}]},
        blockObjects: [{name: 'image'}],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                const {origin: _, ...patch} = changePatch
                patches.push(patch)
                foreignValue = applyAll(foreignValue, [patch])
              }
            }
          }}
        />
      ),
    })

    await userEvent.click(locator)
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k3',
          children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
      expect(foreignValue).toEqual(undefined)

      expect(patches).toEqual([unset([{_key: imageKey}]), unset([])])
    })

    editor.send({
      type: 'block.set',
      at: [{_key: 'k3'}],
      props: {
        foo: 'bar',
      },
    })

    const expectedValue = [
      {
        _type: 'block',
        _key: 'k3',
        children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
        markDefs: [],
        style: 'normal',
        foo: 'bar',
      },
    ]

    expect(editor.getSnapshot().context.value).toEqual(expectedValue)
    expect(foreignValue).toEqual(expectedValue)
    expect(patches.slice(2)).toEqual([
      setIfMissing([], []),
      insert(
        [
          {
            _type: 'block',
            _key: 'k3',
            children: [{_type: 'span', _key: 'k4', text: '', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
        'before',
        [0],
      ),
      set('bar', [{_key: 'k3'}, 'foo']),
    ])
  })

  test('Scenario: Merging two text blocks', async () => {
    const keyGenerator = createTestKeyGenerator()
    const block1Key = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const block2Key = keyGenerator()
    const bazSpanKey = keyGenerator()
    const linkKey = keyGenerator()

    const behaviorEvents: Array<BehaviorEvent> = []

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}],
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      }),
      initialValue: [
        {
          _key: block1Key,
          _type: 'block',
          children: [{_key: fooSpanKey, _type: 'span', text: 'foo'}],
        },
        {
          _key: block2Key,
          _type: 'block',
          children: [
            {_key: barSpanKey, _type: 'span', text: 'bar', marks: ['strong']},
            {_key: bazSpanKey, _type: 'span', text: 'baz', marks: [linkKey]},
          ],
          markDefs: [
            {
              _type: 'link',
              _key: linkKey,
              href: 'https://example.com',
            },
          ],
        },
      ],
      children: (
        <>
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
        </>
      ),
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: getSelectionAfterText(editor.getSnapshot().context, 'foo'),
    })

    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: block1Key,
          _type: 'block',
          children: [
            {_key: fooSpanKey, _type: 'span', text: 'foo', marks: []},
            {_key: barSpanKey, _type: 'span', text: 'bar', marks: ['strong']},
            {_key: bazSpanKey, _type: 'span', text: 'baz', marks: [linkKey]},
          ],
          style: 'normal',
          markDefs: [
            {
              _type: 'link',
              _key: linkKey,
              href: 'https://example.com',
            },
          ],
        },
      ])
    })

    await vi.waitFor(() => {
      expect(
        behaviorEvents.some(
          (behaviorEvent) => behaviorEvent.type === 'delete.block',
        ),
      ).toBe(true)
      expect(
        behaviorEvents.some((behaviorEvent) => behaviorEvent.type === 'insert'),
      ).toBe(true)
    })
  })

  test('Scenario: forward-deleting an Indic conjunct cluster', async () => {
    // GB9c treats KA VIRAMA TA (\u0915\u094d\u0924) as a single grapheme
    // cluster, so one forward delete at the cluster's start removes all
    // three code points instead of stopping after KA VIRAMA.
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const conjunct = '\u0915\u094d\u0924'

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: spanKey, _type: 'span', text: `a${conjunct}b`}],
        },
      ],
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 1,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 1,
        },
      },
    })

    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: spanKey, _type: 'span', text: 'ab', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  describe('expanded selection covering empty blocks', () => {
    // Field report: pressing Enter a few times creates empty lines, the
    // user highlights them and presses Delete, and the lines remain. Pins
    // the collapsed-selection requirement on the forward-delete
    // empty-block hop in `behavior.abstract.delete.ts`: without it, the
    // hop intercepts an expanded selection ending at an empty block and
    // replaces the range-delete with a single block hop.
    function block(key: string, text: string) {
      return {
        _type: 'block',
        _key: key,
        children: [{_type: 'span', _key: `${key}-s`, text, marks: []}],
        markDefs: [],
        style: 'normal',
      }
    }

    test('Scenario: gesture-deleting a selection that covers empty blocks', async () => {
      const {editor, locator} = await createTestEditor({
        keyGenerator: createTestKeyGenerator(),
        initialValue: [
          block('b1', 'before'),
          block('e1', ''),
          block('e2', ''),
          block('e3', ''),
          block('b2', 'after'),
        ],
      })

      await userEvent.click(locator)
      editor.send({
        type: 'select',
        at: {
          anchor: {
            path: [{_key: 'b1'}, 'children', {_key: 'b1-s'}],
            offset: 6,
          },
          focus: {path: [{_key: 'b1'}, 'children', {_key: 'b1-s'}], offset: 6},
        },
      })
      await userEvent.keyboard(
        '{Shift>}{ArrowDown}{ArrowDown}{ArrowDown}{/Shift}',
      )

      // The keyboard selection reaches the last empty line before Delete.
      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.selection?.focus.path).toEqual([
          {_key: 'e3'},
          'children',
          {_key: 'e3-s'},
        ])
      })
      await userEvent.keyboard('{Delete}')

      // Deleting the range from the end of "before" to the start of the
      // last empty line merges the endpoints: every covered empty block is
      // gone.
      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          block('b1', 'before'),
          block('b2', 'after'),
        ])
      })
    })

    test("Scenario: synthetic `delete` with `direction: 'forward'` over the same range", async () => {
      // The editable's expanded-selection branch sends exactly this event
      // for the Delete key. Before the fix, the forward empty-block hop
      // behavior matched on the focus block alone and replaced the
      // range-delete.
      const {editor} = await createTestEditor({
        keyGenerator: createTestKeyGenerator(),
        initialValue: [
          block('b1', 'before'),
          block('e1', ''),
          block('e2', ''),
          block('e3', ''),
          block('b2', 'after'),
        ],
      })

      editor.send({
        type: 'select',
        at: {
          anchor: {
            path: [{_key: 'b1'}, 'children', {_key: 'b1-s'}],
            offset: 6,
          },
          focus: {path: [{_key: 'e3'}, 'children', {_key: 'e3-s'}], offset: 0},
        },
      })
      editor.send({type: 'delete', direction: 'forward'})

      expect(editor.getSnapshot().context.value).toEqual([
        block('b1', 'before'),
        block('b2', 'after'),
      ])
    })

    test('Scenario: the same gesture over non-empty lines deletes the range', async () => {
      const {editor, locator} = await createTestEditor({
        keyGenerator: createTestKeyGenerator(),
        initialValue: [
          block('b1', 'before'),
          block('t1', 'one'),
          block('t2', 'two'),
          block('t3', 'three'),
          block('b2', 'after'),
        ],
      })

      await userEvent.click(locator)
      editor.send({
        type: 'select',
        at: {
          anchor: {
            path: [{_key: 'b1'}, 'children', {_key: 'b1-s'}],
            offset: 6,
          },
          focus: {path: [{_key: 'b1'}, 'children', {_key: 'b1-s'}], offset: 6},
        },
      })
      await userEvent.keyboard(
        '{Shift>}{ArrowDown}{ArrowDown}{ArrowDown}{/Shift}',
      )

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.selection?.focus.path).toEqual([
          {_key: 't3'},
          'children',
          {_key: 't3-s'},
        ])
      })
      await userEvent.keyboard('{Delete}')

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          block('b1', 'before'),
          block('b2', 'after'),
        ])
      })
    })
  })
  describe('Deleting line', () => {
    test('Scenario: Deleting a line forward from a selection removes the text after the caret', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const {editor, locator} = await createTestEditor({
        keyGenerator,
        initialValue: [
          {
            _key: blockKey,
            _type: 'block',
            children: [{_key: spanKey, _type: 'span', text: 'foo bar baz'}],
          },
        ],
      })

      await userEvent.click(locator)

      const selection = getSelectionAfterText(
        editor.getSnapshot().context,
        'foo bar',
      )

      editor.send({
        type: 'select',
        at: selection,
      })

      expect(editor.getSnapshot().context.selection).toEqual(selection)

      editor.send({
        type: 'delete',
        direction: 'forward',
        unit: 'line',
      })

      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo bar|')
    })

    test('Scenario: Deleting a line forward in a wrapped block removes the text up to the end of the visual line', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: [
          {
            _key: blockKey,
            _type: 'block',
            children: [{_key: spanKey, _type: 'span', text: 'foobarbaz'}],
          },
        ],
        editableProps: {
          style: {
            width: '4ch',
            fontFamily: 'monospace',
            wordBreak: 'break-all',
          },
        },
      })

      editor.send({
        type: 'delete',
        direction: 'forward',
        unit: 'line',
        at: {
          anchor: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 5,
          },
          focus: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 5,
          },
        },
      })

      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foobaz')
    })

    test('Scenario: Deleting a line forward at a soft wrap removes the text on the line after the wrap', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: [
          {
            _key: blockKey,
            _type: 'block',
            children: [{_key: spanKey, _type: 'span', text: 'foobarbaz'}],
          },
        ],
        editableProps: {
          style: {
            width: '4ch',
            fontFamily: 'monospace',
            wordBreak: 'break-all',
          },
        },
      })

      editor.send({
        type: 'delete',
        direction: 'forward',
        unit: 'line',
        at: {
          anchor: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 4,
          },
          focus: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 4,
          },
        },
      })

      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foobz')
    })

    test('Scenario: Deleting a line forward at the end of a span before a soft wrap removes the next span up to the end of the visual line', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const fooKey = keyGenerator()
      const barKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
        initialValue: [
          {
            _key: blockKey,
            _type: 'block',
            children: [
              {_key: fooKey, _type: 'span', text: 'foob', marks: ['strong']},
              {_key: barKey, _type: 'span', text: 'arbaz', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
        editableProps: {
          style: {
            width: '4ch',
            fontFamily: 'monospace',
            wordBreak: 'break-all',
          },
        },
      })

      editor.send({
        type: 'delete',
        direction: 'forward',
        unit: 'line',
        at: {
          anchor: {
            path: [{_key: blockKey}, 'children', {_key: fooKey}],
            offset: 4,
          },
          focus: {
            path: [{_key: blockKey}, 'children', {_key: fooKey}],
            offset: 4,
          },
        },
      })

      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: [strong:foob]z',
      )
    })

    test('Scenario: Deleting a line forward at the start of a span after a soft wrap removes the span up to the end of the visual line', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const fooKey = keyGenerator()
      const barKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
        initialValue: [
          {
            _key: blockKey,
            _type: 'block',
            children: [
              {_key: fooKey, _type: 'span', text: 'foob', marks: ['strong']},
              {_key: barKey, _type: 'span', text: 'arbaz', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
        editableProps: {
          style: {
            width: '4ch',
            fontFamily: 'monospace',
            wordBreak: 'break-all',
          },
        },
      })

      editor.send({
        type: 'delete',
        direction: 'forward',
        unit: 'line',
        at: {
          anchor: {
            path: [{_key: blockKey}, 'children', {_key: barKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: blockKey}, 'children', {_key: barKey}],
            offset: 0,
          },
        },
      })

      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: [strong:foob]z',
      )
    })

    // Known limitation in WebKit: two characters share a line only when
    // each one's vertical middle falls inside the other's rect, and WebKit
    // places an inline object at the end of a wrapped line so that it fails
    // that check against the text before it. The delete stops before the
    // object and leaves it behind.
    const testUnlessWebKit = server.browser === 'webkit' ? test.fails : test

    testUnlessWebKit(
      'Scenario: Deleting a line forward in a wrapped block removes the inline object that ends the visual line',
      async () => {
        const keyGenerator = createTestKeyGenerator()
        const blockKey = keyGenerator()
        const fooKey = keyGenerator()
        const stockTickerKey = keyGenerator()
        const barKey = keyGenerator()
        const stockTicker = defineInlineObject({
          type: 'stock-ticker',
          render: ({attributes, children}) => (
            <span {...attributes}>
              {children}
              <span
                contentEditable={false}
                style={{display: 'inline-block', width: '1ch', height: '1em'}}
              />
            </span>
          ),
        })
        const {editor} = await createTestEditor({
          keyGenerator,
          schemaDefinition: defineSchema({
            inlineObjects: [{name: 'stock-ticker'}],
          }),
          initialValue: [
            {
              _key: blockKey,
              _type: 'block',
              children: [
                {_key: fooKey, _type: 'span', text: 'foo', marks: []},
                {_key: stockTickerKey, _type: 'stock-ticker'},
                {_key: barKey, _type: 'span', text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
          editableProps: {
            style: {
              width: '4ch',
              fontFamily: 'monospace',
              wordBreak: 'break-all',
            },
          },
          children: <NodePlugin nodes={[stockTicker]} />,
        })

        editor.send({
          type: 'delete',
          direction: 'forward',
          unit: 'line',
          at: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: fooKey}],
              offset: 1,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: fooKey}],
              offset: 1,
            },
          },
        })

        expect(toTextspec(editor.getSnapshot().context)).toEqual('B: fbar')
      },
    )

    // Known limitation: two characters share a line only when each one's
    // vertical middle falls inside the other's rect. An inline object taller
    // than the text fails that check against the text beside it, so a forward
    // line delete stops before the object and leaves it behind.
    test.fails('Scenario: Deleting a line forward removes an inline object taller than the text at the end of the line', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const fooKey = keyGenerator()
      const stockTickerKey = keyGenerator()
      const barKey = keyGenerator()
      const stockTicker = defineInlineObject({
        type: 'stock-ticker',
        render: ({attributes, children}) => (
          <span {...attributes}>
            {children}
            <span
              contentEditable={false}
              style={{display: 'inline-block', width: '1ch', height: '3em'}}
            />
          </span>
        ),
      })
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          inlineObjects: [{name: 'stock-ticker'}],
        }),
        initialValue: [
          {
            _key: blockKey,
            _type: 'block',
            children: [
              {_key: fooKey, _type: 'span', text: 'foo', marks: []},
              {_key: stockTickerKey, _type: 'stock-ticker'},
              {_key: barKey, _type: 'span', text: '', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
        children: <NodePlugin nodes={[stockTicker]} />,
      })

      editor.send({
        type: 'delete',
        direction: 'forward',
        unit: 'line',
        at: {
          anchor: {
            path: [{_key: blockKey}, 'children', {_key: fooKey}],
            offset: 1,
          },
          focus: {
            path: [{_key: blockKey}, 'children', {_key: fooKey}],
            offset: 1,
          },
        },
      })

      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: f')
    })
  })

  test('Scenario: Delete-merging keeps undeclared span, inline object and referenced markDef fields the schema does not declare', async () => {
    const keyGenerator = createTestKeyGenerator()
    const destBlockKey = keyGenerator()
    const destSpanKey = keyGenerator()
    const sourceBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const mentionKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const linkKey = keyGenerator()

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [{name: 'mention'}],
        annotations: [{name: 'link'}],
      }),
      initialValue: [
        {
          _key: destBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            {_key: destSpanKey, _type: 'span', text: 'dest', marks: []},
          ],
        },
        {
          _key: sourceBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [
            {
              _key: linkKey,
              _type: 'link',
              extra: 'x',
            },
          ],
          children: [
            {
              _key: fooSpanKey,
              _type: 'span',
              text: 'foo',
              marks: [],
              extra: 'x',
            },
            {
              _key: barSpanKey,
              _type: 'span',
              text: 'bar',
              marks: [linkKey],
              extra: 'x',
            },
            {
              _key: mentionKey,
              _type: 'mention',
              extra: 'x',
            },
            {
              _key: bazSpanKey,
              _type: 'span',
              text: 'baz',
              marks: [],
              extra: 'x',
            },
          ],
        },
      ],
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: destBlockKey}, 'children', {_key: destSpanKey}],
          offset: 4,
        },
        focus: {
          path: [{_key: destBlockKey}, 'children', {_key: destSpanKey}],
          offset: 4,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: destBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [
            {
              _key: linkKey,
              _type: 'link',
              extra: 'x',
            },
          ],
          children: [
            {
              _key: destSpanKey,
              _type: 'span',
              text: 'dest',
              marks: [],
            },
            {
              _key: fooSpanKey,
              _type: 'span',
              text: 'foo',
              marks: [],
              extra: 'x',
            },
            {
              _key: barSpanKey,
              _type: 'span',
              text: 'bar',
              marks: [linkKey],
              extra: 'x',
            },
            {
              _key: mentionKey,
              _type: 'mention',
              extra: 'x',
            },
            {
              _key: bazSpanKey,
              _type: 'span',
              text: 'baz',
              marks: [],
              extra: 'x',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Delete-merging keeps an undeclared decorator, an undeclared annotation type and an undeclared inline object type', async () => {
    const keyGenerator = createTestKeyGenerator()
    const destBlockKey = keyGenerator()
    const destSpanKey = keyGenerator()
    const sourceBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const markedSpanKey = keyGenerator()
    const alienInlineKey = keyGenerator()
    const trailingSpanKey = keyGenerator()
    const alienAnnotationKey = keyGenerator()

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({}),
      initialValue: [
        {
          _key: destBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            {_key: destSpanKey, _type: 'span', text: 'dest', marks: []},
          ],
        },
        {
          _key: sourceBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [
            {
              _key: alienAnnotationKey,
              _type: 'alien',
              extra: 'x',
            },
          ],
          children: [
            {
              _key: fooSpanKey,
              _type: 'span',
              text: 'foo',
              marks: [],
            },
            {
              _key: markedSpanKey,
              _type: 'span',
              text: 'bar',
              marks: ['alien', alienAnnotationKey],
            },
            {
              _key: alienInlineKey,
              _type: 'alien',
              extra: 'x',
            },
            {
              _key: trailingSpanKey,
              _type: 'span',
              text: 'end',
              marks: [],
            },
          ],
        },
      ],
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: destBlockKey}, 'children', {_key: destSpanKey}],
          offset: 4,
        },
        focus: {
          path: [{_key: destBlockKey}, 'children', {_key: destSpanKey}],
          offset: 4,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: destBlockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [
            {
              _key: alienAnnotationKey,
              _type: 'alien',
              extra: 'x',
            },
          ],
          children: [
            {
              _key: destSpanKey,
              _type: 'span',
              text: 'destfoo',
              marks: [],
            },
            {
              _key: markedSpanKey,
              _type: 'span',
              text: 'bar',
              marks: ['alien', alienAnnotationKey],
            },
            {
              _key: alienInlineKey,
              _type: 'alien',
              extra: 'x',
            },
            {
              _key: trailingSpanKey,
              _type: 'span',
              text: 'end',
              marks: [],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Delete in an empty list item keeps undeclared span, inline object and referenced markDef fields from the merged text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const listBlockKey = keyGenerator()
    const listSpanKey = keyGenerator()
    const sourceBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const mentionKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const linkKey = keyGenerator()

    const initialValue = [
      {
        _key: listBlockKey,
        _type: 'block',
        style: 'normal',
        listItem: 'bullet',
        level: 1,
        markDefs: [],
        children: [{_key: listSpanKey, _type: 'span', text: '', marks: []}],
      },
      {
        _key: sourceBlockKey,
        _type: 'block',
        style: 'normal',
        markDefs: [
          {
            _key: linkKey,
            _type: 'link',
            extra: 'x',
          },
        ],
        children: [
          {
            _key: fooSpanKey,
            _type: 'span',
            text: 'foo',
            marks: ['strong'],
            extra: 'x',
          },
          {
            _key: barSpanKey,
            _type: 'span',
            text: 'bar',
            marks: [linkKey],
            extra: 'x',
          },
          {
            _key: mentionKey,
            _type: 'mention',
            extra: 'x',
          },
          {
            _key: bazSpanKey,
            _type: 'span',
            text: 'baz',
            marks: [],
            extra: 'x',
          },
        ],
      },
    ]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}],
        inlineObjects: [{name: 'mention'}],
        annotations: [{name: 'link'}],
        lists: [{name: 'bullet'}],
      }),
      initialValue,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: listBlockKey}, 'children', {_key: listSpanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: listBlockKey}, 'children', {_key: listSpanKey}],
          offset: 0,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: sourceBlockKey,
          _type: 'block',
          style: 'normal',
          listItem: 'bullet',
          level: 1,
          markDefs: [
            {
              _key: linkKey,
              _type: 'link',
              extra: 'x',
            },
          ],
          children: [
            {
              _key: fooSpanKey,
              _type: 'span',
              text: 'foo',
              marks: ['strong'],
              extra: 'x',
            },
            {
              _key: barSpanKey,
              _type: 'span',
              text: 'bar',
              marks: [linkKey],
              extra: 'x',
            },
            {
              _key: mentionKey,
              _type: 'mention',
              extra: 'x',
            },
            {
              _key: bazSpanKey,
              _type: 'span',
              text: 'baz',
              marks: [],
              extra: 'x',
            },
          ],
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: sourceBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: sourceBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 0,
        },
        backward: false,
      })
    })

    editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })
  })

  test('Scenario: Delete in an empty list item inside a container keeps undeclared fields from the merged text block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const listBlockKey = keyGenerator()
    const listSpanKey = keyGenerator()
    const sourceBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const mentionKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const linkKey = keyGenerator()

    const initialValue = [
      {
        _key: containerKey,
        _type: 'callout',
        content: [
          {
            _key: listBlockKey,
            _type: 'block',
            style: 'normal',
            listItem: 'bullet',
            level: 1,
            markDefs: [],
            children: [{_key: listSpanKey, _type: 'span', text: '', marks: []}],
          },
          {
            _key: sourceBlockKey,
            _type: 'block',
            style: 'normal',
            markDefs: [
              {
                _key: linkKey,
                _type: 'link',
                extra: 'x',
              },
            ],
            children: [
              {
                _key: fooSpanKey,
                _type: 'span',
                text: 'foo',
                marks: ['strong'],
                extra: 'x',
              },
              {
                _key: barSpanKey,
                _type: 'span',
                text: 'bar',
                marks: [linkKey],
                extra: 'x',
              },
              {
                _key: mentionKey,
                _type: 'mention',
                extra: 'x',
              },
              {
                _key: bazSpanKey,
                _type: 'span',
                text: 'baz',
                marks: [],
                extra: 'x',
              },
            ],
          },
        ],
      },
    ]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}],
        inlineObjects: [{name: 'mention'}],
        annotations: [{name: 'link'}],
        lists: [{name: 'bullet'}],
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
      initialValue,
      children: (
        <NodePlugin
          nodes={[defineContainer({type: 'callout', arrayField: 'content'})]}
        />
      ),
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: listBlockKey},
            'children',
            {_key: listSpanKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: listBlockKey},
            'children',
            {_key: listSpanKey},
          ],
          offset: 0,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: containerKey,
          _type: 'callout',
          content: [
            {
              _key: sourceBlockKey,
              _type: 'block',
              style: 'normal',
              listItem: 'bullet',
              level: 1,
              markDefs: [
                {
                  _key: linkKey,
                  _type: 'link',
                  extra: 'x',
                },
              ],
              children: [
                {
                  _key: fooSpanKey,
                  _type: 'span',
                  text: 'foo',
                  marks: ['strong'],
                  extra: 'x',
                },
                {
                  _key: barSpanKey,
                  _type: 'span',
                  text: 'bar',
                  marks: [linkKey],
                  extra: 'x',
                },
                {
                  _key: mentionKey,
                  _type: 'mention',
                  extra: 'x',
                },
                {
                  _key: bazSpanKey,
                  _type: 'span',
                  text: 'baz',
                  marks: [],
                  extra: 'x',
                },
              ],
            },
          ],
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: sourceBlockKey},
            'children',
            {_key: fooSpanKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: sourceBlockKey},
            'children',
            {_key: fooSpanKey},
          ],
          offset: 0,
        },
        backward: false,
      })
    })

    editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })
  })

  test('Scenario: Delete in an empty list item styled h1 next to a text block with no style produces the default style', async () => {
    const keyGenerator = createTestKeyGenerator()
    const listBlockKey = keyGenerator()
    const listSpanKey = keyGenerator()
    const sourceBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const initialValue = [
      {
        _key: listBlockKey,
        _type: 'block',
        style: 'h1',
        listItem: 'bullet',
        level: 1,
        markDefs: [],
        children: [{_key: listSpanKey, _type: 'span', text: '', marks: []}],
      },
      {
        _key: sourceBlockKey,
        _type: 'block',
        markDefs: [],
        children: [{_key: fooSpanKey, _type: 'span', text: 'foo', marks: []}],
      },
    ]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
        lists: [{name: 'bullet'}],
      }),
      initialValue,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: listBlockKey}, 'children', {_key: listSpanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: listBlockKey}, 'children', {_key: listSpanKey}],
          offset: 0,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: sourceBlockKey,
          _type: 'block',
          style: 'normal',
          listItem: 'bullet',
          level: 1,
          markDefs: [],
          children: [{_key: fooSpanKey, _type: 'span', text: 'foo', marks: []}],
        },
      ])
    })
  })

  test('Scenario: Delete in an empty bullet list item keeps the next numbered-level-2 list item intact', async () => {
    const keyGenerator = createTestKeyGenerator()
    const emptyBulletKey = keyGenerator()
    const emptyBulletSpanKey = keyGenerator()
    const numberedBlockKey = keyGenerator()
    const numberedSpanKey = keyGenerator()

    const initialValue = [
      {
        _key: emptyBulletKey,
        _type: 'block',
        style: 'normal',
        listItem: 'bullet',
        level: 1,
        markDefs: [],
        children: [
          {_key: emptyBulletSpanKey, _type: 'span', text: '', marks: []},
        ],
      },
      {
        _key: numberedBlockKey,
        _type: 'block',
        style: 'normal',
        listItem: 'number',
        level: 2,
        markDefs: [],
        children: [
          {_key: numberedSpanKey, _type: 'span', text: 'foo', marks: []},
        ],
      },
    ]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        lists: [{name: 'bullet'}, {name: 'number'}],
      }),
      initialValue,
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: emptyBulletKey},
            'children',
            {_key: emptyBulletSpanKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: emptyBulletKey},
            'children',
            {_key: emptyBulletSpanKey},
          ],
          offset: 0,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: numberedBlockKey,
          _type: 'block',
          style: 'normal',
          listItem: 'number',
          level: 2,
          markDefs: [],
          children: [
            {_key: numberedSpanKey, _type: 'span', text: 'foo', marks: []},
          ],
        },
      ])
    })
  })

  test('Scenario: Delete-merging inside a container keeps undeclared span, inline object and referenced markDef fields', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const destBlockKey = keyGenerator()
    const destSpanKey = keyGenerator()
    const sourceBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const mentionKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const linkKey = keyGenerator()

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [{name: 'mention'}],
        annotations: [{name: 'link'}],
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
      initialValue: [
        {
          _key: containerKey,
          _type: 'callout',
          content: [
            {
              _key: destBlockKey,
              _type: 'block',
              style: 'normal',
              markDefs: [],
              children: [
                {_key: destSpanKey, _type: 'span', text: 'dest', marks: []},
              ],
            },
            {
              _key: sourceBlockKey,
              _type: 'block',
              style: 'normal',
              markDefs: [
                {
                  _key: linkKey,
                  _type: 'link',
                  extra: 'x',
                },
              ],
              children: [
                {
                  _key: fooSpanKey,
                  _type: 'span',
                  text: 'foo',
                  marks: [],
                  extra: 'x',
                },
                {
                  _key: barSpanKey,
                  _type: 'span',
                  text: 'bar',
                  marks: [linkKey],
                  extra: 'x',
                },
                {
                  _key: mentionKey,
                  _type: 'mention',
                  extra: 'x',
                },
                {
                  _key: bazSpanKey,
                  _type: 'span',
                  text: 'baz',
                  marks: [],
                  extra: 'x',
                },
              ],
            },
          ],
        },
      ],
      children: (
        <NodePlugin
          nodes={[defineContainer({type: 'callout', arrayField: 'content'})]}
        />
      ),
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: containerKey},
            'content',
            {_key: destBlockKey},
            'children',
            {_key: destSpanKey},
          ],
          offset: 4,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: destBlockKey},
            'children',
            {_key: destSpanKey},
          ],
          offset: 4,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Delete}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: containerKey,
          _type: 'callout',
          content: [
            {
              _key: destBlockKey,
              _type: 'block',
              style: 'normal',
              markDefs: [
                {
                  _key: linkKey,
                  _type: 'link',
                  extra: 'x',
                },
              ],
              children: [
                {
                  _key: destSpanKey,
                  _type: 'span',
                  text: 'dest',
                  marks: [],
                },
                {
                  _key: fooSpanKey,
                  _type: 'span',
                  text: 'foo',
                  marks: [],
                  extra: 'x',
                },
                {
                  _key: barSpanKey,
                  _type: 'span',
                  text: 'bar',
                  marks: [linkKey],
                  extra: 'x',
                },
                {
                  _key: mentionKey,
                  _type: 'mention',
                  extra: 'x',
                },
                {
                  _key: bazSpanKey,
                  _type: 'span',
                  text: 'baz',
                  marks: [],
                  extra: 'x',
                },
              ],
            },
          ],
        },
      ])
    })
  })
})

import {
  applyAll,
  insert,
  set,
  setIfMissing,
  unset,
  type Patch,
} from '@portabletext/patches'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {defineSchema} from '../src'
import {effect, execute, forward} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import type {BehaviorEvent} from '../src/behaviors/behavior.types.event'
import {EventListenerPlugin} from '../src/plugins'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer} from '../src/renderers/renderer.types'
import {createTestEditor, syncDOMCaret} from '../src/test/vitest'
import {
  getSelectionAfterText,
  getSelectionBeforeText,
  getTextSelection,
} from '../test-utils/text-selection'

describe('event.delete.backward', () => {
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
    await userEvent.keyboard('{Backspace}')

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

    await vi.waitFor(() => {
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
  })

  test('Scenario: Executing delete.backward', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'delete.backward',
              actions: [({event}) => [execute(event)]],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'foo')

    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      return expect(toTextspec(editor.getSnapshot().context)).toEqual('B: fo|')
    })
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
      at: getSelectionBeforeText(editor.getSnapshot().context, 'bar'),
    })

    await userEvent.keyboard('{Backspace}')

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

  test('Scenario: backspacing a ZWJ emoji removes the whole cluster', async () => {
    // Unlike Indic conjunct clusters, emoji are not in the compound-script
    // set that `applyDelete` reinserts into, so one backspace removes the
    // entire ZWJ sequence, matching native inputs.
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: spanKey, _type: 'span', text: `a${family}b`}],
        },
      ],
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 1 + family.length,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 1 + family.length,
        },
      },
    })

    await userEvent.keyboard('{Backspace}')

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

  test('Scenario: backspacing an Indic conjunct cluster removes one code unit at a time', async () => {
    // GB9c treats KA VIRAMA TA (\u0915\u094d\u0924) as a single grapheme
    // cluster, so backward character delete removes the whole cluster in
    // one step. `applyDelete`'s compound-script reinsert keeps the visible
    // result at one code unit per backspace, matching the pre-GB9c
    // behavior where KA VIRAMA (\u0915\u094d) was already one cluster.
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
          children: [{_key: spanKey, _type: 'span', text: `${conjunct}b`}],
        },
      ],
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      },
    })

    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {_key: spanKey, _type: 'span', text: '\u0915\u094db', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })

    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {_key: spanKey, _type: 'span', text: '\u0915b', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: backspacing a Gujarati conjunct cluster removes one code unit at a time', async () => {
    // Gujarati is outside `COMPOUND_SCRIPT_REGEX`'s script ranges; the
    // reinsert triggers on its conjunct linker (\u0ACD) instead. Pins that
    // GB9c's whole-cluster delete still steps back one code unit per press.
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const conjunct = '\u0A95\u0ACD\u0AA4'

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: spanKey, _type: 'span', text: `${conjunct}b`}],
        },
      ],
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      },
    })

    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {_key: spanKey, _type: 'span', text: '\u0A95\u0ACDb', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: backspacing at the start of a span after an Indic conjunct cluster keeps the remaining code units in the span they came from', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooKey = keyGenerator()
    const barKey = keyGenerator()

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {
              _key: fooKey,
              _type: 'span',
              text: 'f\u0915\u094d\u0924',
              marks: ['strong'],
            },
            {_key: barKey, _type: 'span', text: 'b', marks: []},
          ],
        },
      ],
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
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

    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {
              _key: fooKey,
              _type: 'span',
              text: 'f\u0915\u094d',
              marks: ['strong'],
            },
            {_key: barKey, _type: 'span', text: 'b', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: barKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: barKey}],
          offset: 0,
        },
        backward: false,
      })
    })
  })

  describe('Deleting word', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const initialValue = [
      {
        _key: blockKey,
        _type: 'block',
        children: [{_key: spanKey, _type: 'span', text: 'foo bar baz'}],
      },
    ]

    describe('with selection', () => {
      test('Scenario: Deleting a word backward from a collapsed selection removes the word before the caret', async () => {
        const {editor, locator} = await createTestEditor({
          initialValue,
        })

        await userEvent.click(locator)

        const selection = getSelectionAfterText(
          editor.getSnapshot().context,
          'bar',
        )

        editor.send({
          type: 'select',
          at: selection,
        })

        await vi.waitFor(() => {
          expect(editor.getSnapshot().context.selection).toEqual(selection)
        })

        editor.send({
          type: 'delete',
          direction: 'backward',
          unit: 'word',
        })

        await vi.waitFor(() => {
          expect(toTextspec(editor.getSnapshot().context)).toEqual(
            'B: foo | baz',
          )
        })
      })

      test('Scenario: Deleting a word backward with an expanded selection removes only the selected text', async () => {
        const {editor, locator} = await createTestEditor({
          initialValue,
        })

        await userEvent.click(locator)

        const selection = getTextSelection(editor.getSnapshot().context, 'ar')

        editor.send({
          type: 'select',
          at: selection,
        })

        await vi.waitFor(() => {
          expect(editor.getSnapshot().context.selection).toEqual(selection)
        })

        editor.send({
          type: 'delete',
          direction: 'backward',
          unit: 'word',
        })

        await vi.waitFor(() => {
          expect(toTextspec(editor.getSnapshot().context)).toEqual(
            'B: foo b| baz',
          )
        })
      })
    })
  })

  describe('Deleting line', () => {
    test('Scenario: Deleting a line backward from a selection removes the text before the caret', async () => {
      const {editor, locator} = await createTestEditor({
        initialValue: [
          {
            _key: 'k0',
            _type: 'block',
            children: [{_key: 'k1', _type: 'span', text: 'foo bar baz'}],
          },
        ],
      })

      await userEvent.click(locator)

      const selection = getSelectionBeforeText(
        editor.getSnapshot().context,
        'bar',
      )

      editor.send({
        type: 'select',
        at: selection,
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.selection).toEqual(selection)
      })

      editor.send({
        type: 'delete',
        direction: 'backward',
        unit: 'line',
      })

      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |bar baz')
      })
    })
  })

  test('Scenario: Backspace-merging keeps undeclared span, inline object and referenced markDef fields the schema does not declare', async () => {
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
          path: [{_key: sourceBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: sourceBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 0,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Backspace}')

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

  test('Scenario: Backspace-merging keeps an undeclared decorator, an undeclared annotation type and an undeclared inline object type', async () => {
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
          path: [{_key: sourceBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: sourceBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 0,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Backspace}')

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

  test('Scenario: Backspace below an empty list item keeps undeclared span, inline object and referenced markDef fields from the merged text block', async () => {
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
          path: [{_key: sourceBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: sourceBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 0,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Backspace}')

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

  test('Scenario: Backspace below an empty list item inside a container keeps undeclared fields from the merged text block', async () => {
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
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Backspace}')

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

  test('Scenario: Backspace below an empty list item styled h1 next to a text block with no style produces the default style', async () => {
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
          path: [{_key: sourceBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: sourceBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 0,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Backspace}')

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

  test('Scenario: Backspace-merging inside a container keeps undeclared span, inline object and referenced markDef fields', async () => {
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
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Backspace}')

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

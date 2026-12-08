import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer} from '../src/renderers/renderer.types'
import {createTestEditor, syncDOMCaret} from '../src/test/vitest'
import {getSelectionText} from '../test-utils/selection-text'
import {getSelectionAfterText} from '../test-utils/text-selection'

describe('event.split', () => {
  test('Scenario: Splitting mid-block before inline object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [{name: 'stock-ticker'}],
      }),
      initialValue: [
        {
          _key: keyGenerator(),
          _type: 'block',
          children: [
            {
              _key: keyGenerator(),
              _type: 'span',
              text: 'foo',
              marks: [],
            },
            {
              _key: keyGenerator(),
              _type: 'stock-ticker',
              value: 'AAPL',
            },
            {
              _key: keyGenerator(),
              _type: 'span',
              text: '',
              marks: [],
            },
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    editor.send({
      type: 'select',
      at: getSelectionAfterText(editor.getSnapshot().context, 'foo'),
    })

    editor.send({
      type: 'split',
    })

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      ['B: foo', 'B: |{stock-ticker value="AAPL"}'].join('\n'),
    )
  })

  test('Scenario: Splitting text block with custom properties', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({}),
      initialValue: [
        {
          _key: keyGenerator(),
          _type: 'block',
          children: [
            {_key: keyGenerator(), _type: 'span', text: 'foo bar baz'},
          ],
          _foo: 'bar',
          baz: 42,
        },
      ],
    })

    editor.send({
      type: 'select',
      at: getSelectionAfterText(editor.getSnapshot().context, 'foo'),
    })

    editor.send({
      type: 'split',
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _key: 'k0',
        _type: 'block',
        children: [{_key: 'k1', _type: 'span', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
        _foo: 'bar',
        baz: 42,
      },
      {
        _key: 'k4',
        _type: 'block',
        children: [{_key: 'k1', _type: 'span', text: ' bar baz', marks: []}],
        markDefs: [],
        style: 'normal',
        _foo: 'bar',
        baz: 42,
      },
    ])
  })

  test('Scenario: Splitting inline object is a noop', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooKey = keyGenerator()
    const stockTickerKey = keyGenerator()

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [{name: 'stock-ticker'}],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {
              _key: fooKey,
              _type: 'span',
              text: 'foo',
              marks: [],
            },
            {
              _key: stockTickerKey,
              _type: 'stock-ticker',
              value: 'AAPL',
            },
            {
              _key: keyGenerator(),
              _type: 'span',
              text: '',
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
          offset: 0,
          path: [{_key: blockKey}, 'children', {_key: stockTickerKey}],
        },
        focus: {
          offset: 0,
          path: [{_key: blockKey}, 'children', {_key: stockTickerKey}],
        },
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        offset: 0,
        path: [{_key: blockKey}, 'children', {_key: stockTickerKey}],
      },
      focus: {
        offset: 0,
        path: [{_key: blockKey}, 'children', {_key: stockTickerKey}],
      },
      backward: false,
    })

    editor.send({type: 'split'})

    await userEvent.keyboard('{ArrowRight}')

    await userEvent.type(locator, 'bar')

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      'B: foo{stock-ticker value="AAPL"}bar|',
    )
  })

  test('Scenario: Splitting block object is a noop', async () => {
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'image'}],
      }),
      initialValue: [
        {
          _key: imageKey,
          _type: 'image',
        },
        {
          _key: keyGenerator(),
          _type: 'block',
          children: [{_key: keyGenerator(), _type: 'span', text: 'bar'}],
        },
      ],
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          offset: 0,
          path: [{_key: imageKey}],
        },
        focus: {
          offset: 0,
          path: [{_key: imageKey}],
        },
      },
    })

    expect(getSelectionText(editor.getSnapshot().context)).toEqual(['{image}'])

    editor.send({type: 'split'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      '^{IMAGE}|\nB: bar',
    )
  })

  test('Scenario: Splitting with an expanded selection starting on a block object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const barKey = keyGenerator()
    const imageKey = keyGenerator()

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'image'}],
      }),
      initialValue: [
        {
          _key: keyGenerator(),
          _type: 'block',
          children: [{_key: keyGenerator(), _type: 'span', text: 'foo'}],
        },
        {
          _key: imageKey,
          _type: 'image',
        },
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: barKey, _type: 'span', text: 'bar'}],
        },
      ],
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          offset: 0,
          path: [{_key: imageKey}],
        },
        focus: {
          offset: 1,
          path: [{_key: blockKey}, 'children', {_key: barKey}],
        },
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        offset: 0,
        path: [{_key: imageKey}],
      },
      focus: {
        offset: 1,
        path: [{_key: blockKey}, 'children', {_key: barKey}],
      },
      backward: false,
    })

    editor.send({type: 'split'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      ['B: foo', 'B: |ar'].join('\n'),
    )

    await userEvent.type(locator, 'baz')

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      ['B: foo', 'B: baz|ar'].join('\n'),
    )

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      ['B: foo', 'B: |ar'].join('\n'),
    )

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      ['B: foo', '^{IMAGE}', 'B: b|ar'].join('\n'),
    )
  })

  test('Scenario: Splitting with an expanded selection ending on a block object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooKey = keyGenerator()
    const imageKey = keyGenerator()

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'image'}],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: fooKey, _type: 'span', text: 'foo'}],
        },
        {
          _key: imageKey,
          _type: 'image',
        },
        {
          _key: keyGenerator(),
          _type: 'block',
          children: [{_key: keyGenerator(), _type: 'span', text: 'bar'}],
        },
      ],
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          offset: 1,
          path: [{_key: blockKey}, 'children', {_key: fooKey}],
        },
        focus: {
          offset: 0,
          path: [{_key: imageKey}],
        },
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        offset: 1,
        path: [{_key: blockKey}, 'children', {_key: fooKey}],
      },
      focus: {
        offset: 0,
        path: [{_key: imageKey}],
      },
      backward: false,
    })

    editor.send({type: 'split'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      ['B: f|', 'B: bar'].join('\n'),
    )

    await userEvent.type(locator, 'baz')

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      ['B: fbaz|', 'B: bar'].join('\n'),
    )
  })

  test('Scenario: Splitting mid-span keeps undeclared style, listItem, block and span fields in the right-hand block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({}),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          style: 'alien',
          listItem: 'alien',
          extra: 'x',
          markDefs: [],
          children: [
            {
              _key: spanKey,
              _type: 'span',
              text: 'foobar',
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
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          style: 'alien',
          listItem: 'alien',
          extra: 'x',
          markDefs: [],
          children: [
            {
              _key: spanKey,
              _type: 'span',
              text: 'foo',
              marks: [],
              extra: 'x',
            },
          ],
        },
        {
          _key: 'k4',
          _type: 'block',
          style: 'alien',
          listItem: 'alien',
          extra: 'x',
          markDefs: [],
          children: [
            {
              _key: spanKey,
              _type: 'span',
              text: 'bar',
              marks: [],
              extra: 'x',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Splitting mid-span keeps undeclared inline object and referenced markDef fields in the right-hand block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const linkedSpanKey = keyGenerator()
    const mentionKey = keyGenerator()
    const trailingSpanKey = keyGenerator()
    const linkKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [{name: 'mention'}],
        annotations: [{name: 'link'}],
      }),
      initialValue: [
        {
          _key: blockKey,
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
              _key: spanKey,
              _type: 'span',
              text: 'foobar',
              marks: [],
            },
            {
              _key: linkedSpanKey,
              _type: 'span',
              text: 'link',
              marks: [linkKey],
            },
            {
              _key: mentionKey,
              _type: 'mention',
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
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            {
              _key: spanKey,
              _type: 'span',
              text: 'foo',
              marks: [],
            },
          ],
        },
        {
          _key: 'k8',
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
              _key: spanKey,
              _type: 'span',
              text: 'bar',
              marks: [],
            },
            {
              _key: linkedSpanKey,
              _type: 'span',
              text: 'link',
              marks: [linkKey],
            },
            {
              _key: mentionKey,
              _type: 'mention',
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

  test('Scenario: Splitting mid-span keeps an undeclared decorator, an undeclared annotation type and an undeclared inline object type in the right-hand block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const markedSpanKey = keyGenerator()
    const alienInlineKey = keyGenerator()
    const trailingSpanKey = keyGenerator()
    const alienAnnotationKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({}),
      initialValue: [
        {
          _key: blockKey,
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
              _key: spanKey,
              _type: 'span',
              text: 'foobar',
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
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            {
              _key: spanKey,
              _type: 'span',
              text: 'foo',
              marks: [],
            },
          ],
        },
        {
          _key: 'k8',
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
              _key: spanKey,
              _type: 'span',
              text: 'bar',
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

  test('Scenario: Splitting mid-span inside a container keeps undeclared style, listItem, block and span fields in the right-hand block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const containerKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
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
          _key: containerKey,
          _type: 'callout',
          content: [
            {
              _key: blockKey,
              _type: 'block',
              style: 'alien',
              listItem: 'alien',
              extra: 'x',
              markDefs: [],
              children: [
                {
                  _key: spanKey,
                  _type: 'span',
                  text: 'foobar',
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
            {_key: blockKey},
            'children',
            {_key: spanKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: containerKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: spanKey},
          ],
          offset: 3,
        },
      },
    })
    await syncDOMCaret(editor)
    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: containerKey,
          _type: 'callout',
          content: [
            {
              _key: blockKey,
              _type: 'block',
              style: 'alien',
              listItem: 'alien',
              extra: 'x',
              markDefs: [],
              children: [
                {
                  _key: spanKey,
                  _type: 'span',
                  text: 'foo',
                  marks: [],
                  extra: 'x',
                },
              ],
            },
            {
              _key: 'k5',
              _type: 'block',
              style: 'alien',
              listItem: 'alien',
              extra: 'x',
              markDefs: [],
              children: [
                {
                  _key: spanKey,
                  _type: 'span',
                  text: 'bar',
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

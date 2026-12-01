import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {defineSchema, type Operation, type Patch} from '../src'
import {EventListenerPlugin} from '../src/plugins'
import {createTestEditor} from '../src/test/vitest'

describe('event.child.set', () => {
  test('Scenario: Setting properties on inline object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const imageKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {
            _type: 'span',
            _key: keyGenerator(),
            text: '',
            marks: [],
          },
          {
            _type: 'image',
            _key: imageKey,
            url: 'https://www.sanity.io/logo.svg',
          },
          {
            _type: 'span',
            _key: keyGenerator(),
            text: '',
            marks: [],
          },
        ],
        style: 'normal',
        markDefs: [],
      },
    ]

    const {editor} = await createTestEditor({
      initialValue,
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [
          {
            name: 'image',
            fields: [
              {name: 'alt', type: 'string'},
              {name: 'url', type: 'string'},
            ],
          },
        ],
      }),
    })

    await vi.waitFor(() => {
      return expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: {image url="https://www.sanity.io/logo.svg"}',
      )
    })

    const newImageKey = keyGenerator()

    editor.send({
      type: 'child.set',
      at: [{_key: blockKey}, 'children', {_key: imageKey}],
      props: {
        _type: 'image2',
        _key: newImageKey,
        alt: 'Sanity Logo',
        caption: 'Unknown field',
      },
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        {
          ...initialValue[0],
          children: [
            ...initialValue[0]!.children.slice(0, 1),
            {
              _type: 'image',
              _key: newImageKey,
              url: 'https://www.sanity.io/logo.svg',
              alt: 'Sanity Logo',
            },
            ...initialValue[0]!.children.slice(2),
          ],
        },
      ])
    })
  })

  test('Scenario: Patches when setting properties on inline object', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const cellKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {
            _type: 'span',
            _key: keyGenerator(),
            text: '',
            marks: [],
          },
          {
            _type: 'cell',
            _key: cellKey,
            alive: false,
            abilities: {
              fly: true,
              swim: false,
            },
          },
          {
            _type: 'span',
            _key: keyGenerator(),
            text: '',
            marks: [],
          },
        ],
        style: 'normal',
        markDefs: [],
      },
    ]

    const {editor} = await createTestEditor({
      initialValue,
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [
          {
            name: 'cell',
            fields: [
              {
                name: 'alive',
                type: 'boolean',
              },
              {
                name: 'abilities',
                type: 'object',
              },
            ],
          },
        ],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })

    await vi.waitFor(() => {
      return expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: {cell alive=false}',
      )
    })

    editor.send({
      type: 'child.set',
      at: [{_key: blockKey}, 'children', {_key: cellKey}],
      props: {
        alive: true,
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          ...initialValue[0],
          children: [
            ...initialValue[0]!.children.slice(0, 1),
            {
              ...initialValue[0]!.children[1],
              alive: true,
            },
            ...initialValue[0]!.children.slice(2),
          ],
        },
      ])
    })

    await vi.waitFor(() => {
      expect(patches).toEqual([
        {
          origin: 'local',
          path: [{_key: blockKey}, 'children', {_key: cellKey}, 'alive'],
          type: 'set',
          value: true,
        },
      ])
    })
  })

  test('Scenario: Setting _key on inline object', async () => {
    const patches: Array<Patch> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const cellKey = keyGenerator()
    const span1 = {
      _type: 'span',
      _key: keyGenerator(),
      text: '',
      marks: [],
    }
    const cell = {
      _type: 'cell',
      _key: cellKey,
      alive: false,
      abilities: {
        fly: true,
        swim: false,
      },
    }
    const span2 = {
      _type: 'span',
      _key: keyGenerator(),
      text: '',
      marks: [],
    }
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [span1, cell, span2],
        style: 'normal',
        markDefs: [],
      },
    ]

    const {editor} = await createTestEditor({
      initialValue,
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [
          {
            name: 'cell',
            fields: [
              {name: 'alive', type: 'boolean'},
              {name: 'abilities', type: 'object'},
            ],
          },
        ],
      }),
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })

    await vi.waitFor(() => {
      return expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: {cell alive=false}',
      )
    })

    editor.send({
      type: 'child.set',
      at: [{_key: blockKey}, 'children', {_key: cellKey}],
      props: {
        _key: 'new-cell-key',
      },
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        {
          ...initialValue[0],
          children: [
            span1,
            {
              ...cell,
              _key: 'new-cell-key',
            },
            span2,
          ],
        },
      ])
    })

    await vi.waitFor(() => {
      return expect(patches).toEqual([
        {
          origin: 'local',
          path: [{_key: blockKey}, 'children', {_key: cellKey}, '_key'],
          type: 'set',
          value: 'new-cell-key',
        },
      ])
    })
  })

  test('Scenario: Setting properties on span', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {
            _type: 'span',
            _key: spanKey,
            text: 'Hello',
            marks: [],
          },
        ],
        style: 'normal',
        markDefs: [],
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}],
      }),
    })

    await vi.waitFor(() => {
      return expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: Hello',
      )
    })

    const newSpanKey = keyGenerator()

    editor.send({
      type: 'child.set',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      props: {
        _type: 'span2',
        _key: newSpanKey,
        marks: ['strong'],
        text: 'Hello, world!',
      },
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        {
          ...initialValue[0],
          children: [
            {
              ...initialValue[0]!.children[0],
              _key: newSpanKey,
              text: 'Hello, world!',
              marks: ['strong'],
            },
          ],
        },
      ])
    })
  })

  test('Scenario: Setting text on an empty span emits no empty `remove.text`', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: '', marks: []}],
          style: 'normal',
          markDefs: [],
        },
      ],
    })
    const operations: Array<Operation> = []
    editor.on('operation', (event) => {
      operations.push(event.operation)
    })

    editor.send({
      type: 'child.set',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      props: {text: 'foo'},
    })

    await vi.waitFor(() => {
      expect(operations).toEqual([
        {
          type: 'insert.text',
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
          text: 'foo',
        },
      ])
    })
  })

  test('Scenario: Clearing the text of a span emits no empty `insert.text`', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          style: 'normal',
          markDefs: [],
        },
      ],
    })
    const operations: Array<Operation> = []
    editor.on('operation', (event) => {
      operations.push(event.operation)
    })

    editor.send({
      type: 'child.set',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      props: {text: ''},
    })

    await vi.waitFor(() => {
      expect(operations).toEqual([
        {
          type: 'remove.text',
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 0,
          text: 'foo',
        },
      ])
    })
  })

  test('Scenario: Setting "text" field on inline object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const mentionKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {
            _type: 'span',
            _key: keyGenerator(),
            text: '',
            marks: [],
          },
          {
            _type: 'mention',
            _key: mentionKey,
            text: 'J',
          },
          {
            _type: 'span',
            _key: keyGenerator(),
            text: '',
            marks: [],
          },
        ],
        style: 'normal',
        markDefs: [],
      },
    ]

    const {editor} = await createTestEditor({
      initialValue,
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [
          {
            name: 'mention',
            fields: [{name: 'text', type: 'string'}],
          },
        ],
      }),
    })

    await vi.waitFor(() => {
      return expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: {mention text="J"}',
      )
    })

    editor.send({
      type: 'child.set',
      at: [{_key: blockKey}, 'children', {_key: mentionKey}],
      props: {
        text: 'John Doe',
      },
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        {
          ...initialValue[0],
          children: [
            initialValue[0]!.children[0],
            {
              _type: 'mention',
              _key: mentionKey,
              text: 'John Doe',
            },
            initialValue[0]!.children[2],
          ],
        },
      ])
    })
  })

  test("Scenario: `child.set` at a path into an inline object's data sets props on the inline object", async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const stockTickerKey = keyGenerator()
    const tagKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [
          {
            name: 'stock-ticker',
            fields: [
              {name: 'symbol', type: 'string'},
              {name: 'tags', type: 'array', of: [{type: 'tag'}]},
            ],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
            {
              _type: 'stock-ticker',
              _key: stockTickerKey,
              tags: [{_type: 'tag', _key: tagKey}],
            },
            {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    editor.send({
      type: 'child.set',
      at: [
        {_key: blockKey},
        'children',
        {_key: stockTickerKey},
        'tags',
        {_key: tagKey},
      ],
      props: {symbol: 'baz'},
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
            {
              _type: 'stock-ticker',
              _key: stockTickerKey,
              tags: [{_type: 'tag', _key: tagKey}],
              symbol: 'baz',
            },
            {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })
})

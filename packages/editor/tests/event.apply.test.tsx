import {
  applyAll,
  diffMatchPatch,
  insert,
  set,
  unset,
  type Patch,
} from '@portabletext/patches'
import {defineSchema, type PortableTextBlock} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import type {ChangeEvent, Editor} from '../src'
import {createTestEditor} from '../src/test/vitest'

describe('event.apply', () => {
  test('Scenario: A collaborator’s text change emits one remote `change` and no local change', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [block(blockKey, spanKey, 'foo')],
    })
    const changes = collectChanges(editor)
    const textPath = [{_key: blockKey}, 'children', {_key: spanKey}, 'text']

    editor.send({
      type: 'apply',
      patches: [diffMatchPatch('foo', 'fool', textPath)],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      block(blockKey, spanKey, 'fool'),
    ])
    expect(changes).toEqual([
      {
        type: 'change',
        origin: 'remote',
        operations: [
          {
            type: 'insert.text',
            path: textPath.slice(0, 3),
            offset: 3,
            text: 'l',
          },
        ],
      },
    ])
  })

  test('Scenario: An `apply` with no patches emits no `change` and keeps the value and undo stack', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [block(blockKey, spanKey, 'foo')],
    })

    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const end = {path: spanPath, offset: 3}

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: end, focus: end}})
    editor.send({type: 'insert.text', text: 'x'})
    const changes = collectChanges(editor)

    editor.send({type: 'apply', patches: []})

    expect(changes).toEqual([])
    expect(editor.getSnapshot().context.value).toEqual([
      block(blockKey, spanKey, 'foox'),
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      block(blockKey, spanKey, 'foo'),
    ])
  })

  test('Scenario: Undo after a remote patch that fails to apply undoes the local edit', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [block(blockKey, spanKey, 'foobar')],
    })
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const textPath = [...spanPath, 'text']
    const end = {path: spanPath, offset: 6}

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: end, focus: end}})
    editor.send({type: 'insert.text', text: 'x'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(blockKey, spanKey, 'foobarx'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [diffMatchPatch('bazbazbaz', 'qbazbazbaz', textPath)],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      block(blockKey, spanKey, 'foobarx'),
    ])

    editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(blockKey, spanKey, 'foobar'),
      ])
    })
  })

  test('Scenario: Undo after a remote whole-value `unset` keeps the received value', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [block(blockKey, spanKey, 'foo')],
    })
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const end = {path: spanPath, offset: 3}

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: end, focus: end}})
    editor.send({type: 'insert.text', text: 'x'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(blockKey, spanKey, 'foox'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [unset([]), set([block(blockKey, spanKey, 'foox')], [])],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      block(blockKey, spanKey, 'foox'),
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      block(blockKey, spanKey, 'foox'),
    ])
  })

  test('Scenario: Undo after a remote whole-value `set` keeps the new value', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [block(blockKey, spanKey, 'foo')],
    })
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const end = {path: spanPath, offset: 3}

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: end, focus: end}})
    editor.send({type: 'insert.text', text: 'x'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(blockKey, spanKey, 'foox'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [set([block(blockKey, spanKey, 'barbaz')], [])],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      block(blockKey, spanKey, 'barbaz'),
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      block(blockKey, spanKey, 'barbaz'),
    ])
  })

  test('Scenario: Undo after a remote `set` of the field a local step set keeps the remote value', async () => {
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'title', type: 'string'}]},
        ],
      }),
      initialValue: [{_type: 'image', _key: imageKey, title: 'foo'}],
    })

    editor.send({
      type: 'block.set',
      at: [{_key: imageKey}],
      props: {title: 'baz'},
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_type: 'image', _key: imageKey, title: 'baz'},
      ])
    })

    editor.send({
      type: 'apply',
      patches: [set('bar', [{_key: imageKey}, 'title'])],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'image', _key: imageKey, title: 'bar'},
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'image', _key: imageKey, title: 'bar'},
    ])
  })

  test('Scenario: Undo after a remote `set` of the block a local step edited keeps the received block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [block(blockKey, spanKey, 'foo')],
    })
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const end = {path: spanPath, offset: 3}

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: end, focus: end}})
    editor.send({type: 'insert.text', text: 'x'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(blockKey, spanKey, 'foox'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [set(block(blockKey, spanKey, 'barbaz'), [{_key: blockKey}])],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      block(blockKey, spanKey, 'barbaz'),
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      block(blockKey, spanKey, 'barbaz'),
    ])
  })

  test('Scenario: Undo after a remote whole-value `set` undoes a local edit made after it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [block(blockKey, spanKey, 'foo')],
    })

    editor.send({
      type: 'apply',
      patches: [set([block(blockKey, spanKey, 'bar')], [])],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(blockKey, spanKey, 'bar'),
      ])
    })

    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const end = {path: spanPath, offset: 3}

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: end, focus: end}})
    editor.send({type: 'insert.text', text: 'x'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        block(blockKey, spanKey, 'barx'),
      ])
    })

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      block(blockKey, spanKey, 'bar'),
    ])
  })

  test('Scenario: Undo after a remote `set` that leaves the newest step nothing to undo undoes the step before it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooImageKey = keyGenerator()
    const barImageKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'title', type: 'string'}]},
        ],
      }),
      initialValue: [
        {_type: 'image', _key: fooImageKey, title: 'foo'},
        {_type: 'image', _key: barImageKey, title: 'bar'},
      ],
    })

    editor.send({
      type: 'block.set',
      at: [{_key: fooImageKey}],
      props: {title: 'foobaz'},
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_type: 'image', _key: fooImageKey, title: 'foobaz'},
        {_type: 'image', _key: barImageKey, title: 'bar'},
      ])
    })

    editor.send({
      type: 'block.set',
      at: [{_key: barImageKey}],
      props: {title: 'barbaz'},
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_type: 'image', _key: fooImageKey, title: 'foobaz'},
        {_type: 'image', _key: barImageKey, title: 'barbaz'},
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        set({_type: 'image', _key: barImageKey, title: 'baz'}, [
          {_key: barImageKey},
        ]),
      ],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'image', _key: fooImageKey, title: 'foobaz'},
      {_type: 'image', _key: barImageKey, title: 'baz'},
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'image', _key: fooImageKey, title: 'foo'},
      {_type: 'image', _key: barImageKey, title: 'baz'},
    ])
  })

  test('Scenario: Undo after a remote `unset` of an array item a local step set keeps the received array', async () => {
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {
            name: 'image',
            fields: [{name: 'tags', type: 'array', of: [{type: 'string'}]}],
          },
        ],
      }),
      initialValue: [{_type: 'image', _key: imageKey, tags: ['bar', 'foo']}],
    })

    editor.send({type: 'set', at: [{_key: imageKey}, 'tags', 0], value: 'foo'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_type: 'image', _key: imageKey, tags: ['foo', 'foo']},
      ])
    })

    editor.send({
      type: 'apply',
      patches: [unset([{_key: imageKey}, 'tags', 0])],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'image', _key: imageKey, tags: ['foo']},
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'image', _key: imageKey, tags: ['foo']},
    ])
  })

  test('Scenario: Redo after a remote `unset` of an array item a local step set keeps the received array', async () => {
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {
            name: 'image',
            fields: [{name: 'tags', type: 'array', of: [{type: 'string'}]}],
          },
        ],
      }),
      initialValue: [{_type: 'image', _key: imageKey, tags: ['foo', 'foo']}],
    })

    editor.send({type: 'set', at: [{_key: imageKey}, 'tags', 0], value: 'bar'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_type: 'image', _key: imageKey, tags: ['bar', 'foo']},
      ])
    })

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'image', _key: imageKey, tags: ['foo', 'foo']},
    ])

    editor.send({
      type: 'apply',
      patches: [unset([{_key: imageKey}, 'tags', 0])],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'image', _key: imageKey, tags: ['foo']},
    ])

    editor.send({type: 'history.redo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'image', _key: imageKey, tags: ['foo']},
    ])
  })

  test('Scenario: A remote `inc` increments a number field on a block object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    const before: Array<PortableTextBlock> = [
      {_type: 'image', _key: imageKey, count: 1},
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'count', type: 'number'}]},
        ],
      }),
      initialValue: structuredClone(before),
    })
    const patches: Array<Patch> = [
      {type: 'inc', path: [{_key: imageKey}, 'count'], value: 2},
    ]

    editor.send({type: 'apply', patches})

    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'image', _key: imageKey, count: 3},
    ])
  })

  test('Scenario: A remote `dec` decrements a number field on a block object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    const before: Array<PortableTextBlock> = [
      {_type: 'image', _key: imageKey, count: 3},
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {name: 'image', fields: [{name: 'count', type: 'number'}]},
        ],
      }),
      initialValue: structuredClone(before),
    })
    const patches: Array<Patch> = [
      {type: 'dec', path: [{_key: imageKey}, 'count'], value: 1},
    ]

    editor.send({type: 'apply', patches})

    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'image', _key: imageKey, count: 2},
    ])
  })

  test('Scenario: A remote `inc` on a field that is not a number or is absent changes nothing', async () => {
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    const before: Array<PortableTextBlock> = [
      {_type: 'image', _key: imageKey, title: 'foo'},
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [
          {
            name: 'image',
            fields: [
              {name: 'title', type: 'string'},
              {name: 'count', type: 'number'},
            ],
          },
        ],
      }),
      initialValue: structuredClone(before),
    })

    editor.send({
      type: 'apply',
      patches: [
        {type: 'inc', path: [{_key: imageKey}, 'title'], value: 2},
        {type: 'inc', path: [{_key: imageKey}, 'count'], value: 2},
      ],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {_type: 'image', _key: imageKey, title: 'foo'},
    ])
  })

  test('Scenario: A remote `insert` with position `replace` replaces a span', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const before = [block(blockKey, fooSpanKey, 'foo')]
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: structuredClone(before),
    })
    const patches = [
      insert(
        [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
        'replace',
        [{_key: blockKey}, 'children', {_key: fooSpanKey}],
      ),
    ]

    editor.send({type: 'apply', patches})

    expect(editor.getSnapshot().context.value).toEqual(
      applyAll(before, patches),
    )
  })

  test('Scenario: A remote `insert` with position `replace` at a negative index replaces the block with every item', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const quxBlockKey = keyGenerator()
    const quxSpanKey = keyGenerator()
    const before = [
      block(fooBlockKey, fooSpanKey, 'foo'),
      block(barBlockKey, barSpanKey, 'bar'),
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: structuredClone(before),
    })
    const patches = [
      insert(
        [
          block(bazBlockKey, bazSpanKey, 'baz'),
          block(quxBlockKey, quxSpanKey, 'qux'),
        ],
        'replace',
        [-1],
      ),
    ]

    editor.send({type: 'apply', patches})

    expect(editor.getSnapshot().context.value).toEqual(
      applyAll(before, patches),
    )
  })

  test('Scenario: A remote `insert` with position `replace` and no items removes the block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const before = [
      block(fooBlockKey, fooSpanKey, 'foo'),
      block(barBlockKey, barSpanKey, 'bar'),
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: structuredClone(before),
    })
    const patches = [insert([], 'replace', [{_key: barBlockKey}])]

    editor.send({type: 'apply', patches})

    expect(editor.getSnapshot().context.value).toEqual(
      applyAll(before, patches),
    )
  })
})

function collectChanges(editor: Editor): Array<ChangeEvent> {
  const changes: Array<ChangeEvent> = []
  editor.on('change', (event) => {
    changes.push(event)
  })
  return changes
}

function block(
  blockKey: string,
  spanKey: string,
  text: string,
): PortableTextBlock {
  return {
    _type: 'block',
    _key: blockKey,
    style: 'normal',
    markDefs: [],
    children: [{_type: 'span', _key: spanKey, text, marks: []}],
  }
}

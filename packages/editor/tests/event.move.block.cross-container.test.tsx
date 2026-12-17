import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {defineSchema} from '../src'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'

const schemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block'}],
        },
      ],
    },
  ],
})

const calloutContainer = [
  defineContainer({
    type: 'callout',
    arrayField: 'content',
    render: ({children}) => <>{children}</>,
  }),
]

describe('event.move.block cross-container', () => {
  test('Scenario: Moving a root block to a destination inside a container lands before the destination', async () => {
    const keyGenerator = createTestKeyGenerator()
    const rootBlock = {
      _key: keyGenerator(),
      _type: 'block',
      children: [
        {_key: keyGenerator(), _type: 'span', text: 'root', marks: []},
      ],
      markDefs: [],
      style: 'normal',
    }
    const calloutKey = keyGenerator()
    const innerBlockKey = keyGenerator()
    const innerSpanKey = keyGenerator()
    const callout = {
      _type: 'callout',
      _key: calloutKey,
      content: [
        {
          _type: 'block',
          _key: innerBlockKey,
          children: [
            {_type: 'span', _key: innerSpanKey, text: 'inner', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    }

    const {editor} = await createTestEditor({
      initialValue: [rootBlock, callout],
      keyGenerator,
      schemaDefinition,
      children: <NodePlugin nodes={calloutContainer} />,
    })

    editor.send({
      type: 'move.block',
      at: [{_key: rootBlock._key}],
      to: [{_key: calloutKey}, 'content', {_key: innerBlockKey}],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          rootBlock,
          {
            _type: 'block',
            _key: innerBlockKey,
            children: [
              {_type: 'span', _key: innerSpanKey, text: 'inner', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
  })

  test('Scenario: Moving a block out of a container to a root destination lands before the destination', async () => {
    const keyGenerator = createTestKeyGenerator()
    const rootBlock = {
      _key: keyGenerator(),
      _type: 'block',
      children: [
        {_key: keyGenerator(), _type: 'span', text: 'root', marks: []},
      ],
      markDefs: [],
      style: 'normal',
    }
    const calloutKey = keyGenerator()
    const innerBlockKey = keyGenerator()
    const innerSpanKey = keyGenerator()
    const callout = {
      _type: 'callout',
      _key: calloutKey,
      content: [
        {
          _type: 'block',
          _key: innerBlockKey,
          children: [
            {_type: 'span', _key: innerSpanKey, text: 'inner', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    }
    // Keys allocated AFTER initial value so we can predict the placeholder
    // block + span the empty container gets normalized with.
    const placeholderBlockKey = 'k7'
    const placeholderSpanKey = 'k8'

    const {editor} = await createTestEditor({
      initialValue: [rootBlock, callout],
      keyGenerator,
      schemaDefinition,
      children: <NodePlugin nodes={calloutContainer} />,
    })

    editor.send({
      type: 'move.block',
      at: [{_key: calloutKey}, 'content', {_key: innerBlockKey}],
      to: [{_key: rootBlock._key}],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: innerBlockKey,
        children: [
          {_type: 'span', _key: innerSpanKey, text: 'inner', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
      rootBlock,
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'block',
            _key: placeholderBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {
                _type: 'span',
                _key: placeholderSpanKey,
                text: '',
                marks: [],
              },
            ],
          },
        ],
      },
    ])
  })

  test('Scenario: Moving a block between two containers lands before the destination', async () => {
    const keyGenerator = createTestKeyGenerator()
    const callout1Key = keyGenerator()
    const block1Key = keyGenerator()
    const callout2Key = keyGenerator()
    const block2Key = keyGenerator()
    const span1Key = keyGenerator()
    const span2Key = keyGenerator()
    const callout1 = {
      _type: 'callout',
      _key: callout1Key,
      content: [
        {
          _type: 'block',
          _key: block1Key,
          children: [{_type: 'span', _key: span1Key, text: 'a', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
    }
    const callout2 = {
      _type: 'callout',
      _key: callout2Key,
      content: [
        {
          _type: 'block',
          _key: block2Key,
          children: [{_type: 'span', _key: span2Key, text: 'b', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
    }
    // Keys allocated AFTER initial value for the placeholder in the
    // now-empty origin container.
    const placeholderBlockKey = 'k8'
    const placeholderSpanKey = 'k9'

    const {editor} = await createTestEditor({
      initialValue: [callout1, callout2],
      keyGenerator,
      schemaDefinition,
      children: <NodePlugin nodes={calloutContainer} />,
    })

    editor.send({
      type: 'move.block',
      at: [{_key: callout1Key}, 'content', {_key: block1Key}],
      to: [{_key: callout2Key}, 'content', {_key: block2Key}],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: callout1Key,
        content: [
          {
            _type: 'block',
            _key: placeholderBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {
                _type: 'span',
                _key: placeholderSpanKey,
                text: '',
                marks: [],
              },
            ],
          },
        ],
      },
      {
        _type: 'callout',
        _key: callout2Key,
        content: [
          {
            _type: 'block',
            _key: block1Key,
            children: [{_type: 'span', _key: span1Key, text: 'a', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: block2Key,
            children: [{_type: 'span', _key: span2Key, text: 'b', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
  })

  test('Scenario: Moving a selected root block into a container that holds a block with the same key leaves the caret on the nearest remaining span', async () => {
    const keyGenerator = createTestKeyGenerator()
    const sharedKey = keyGenerator()
    const rootSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const innerSpanKey = keyGenerator()
    const rootBlock = {
      _key: sharedKey,
      _type: 'block',
      children: [{_key: rootSpanKey, _type: 'span', text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const callout = {
      _type: 'callout',
      _key: calloutKey,
      content: [
        {
          _type: 'block',
          _key: sharedKey,
          children: [
            {_type: 'span', _key: innerSpanKey, text: 'bar', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    }

    const {editor} = await createTestEditor({
      initialValue: [rootBlock, callout],
      keyGenerator,
      schemaDefinition,
      children: <NodePlugin nodes={calloutContainer} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: sharedKey}, 'children', {_key: rootSpanKey}],
          offset: 1,
        },
        focus: {
          path: [{_key: sharedKey}, 'children', {_key: rootSpanKey}],
          offset: 1,
        },
      },
    })

    editor.send({
      type: 'move.block',
      at: [{_key: sharedKey}],
      to: [{_key: calloutKey}, 'content', {_key: sharedKey}],
    })

    editor.send({type: 'insert.text', text: 'x'})

    expect({
      value: editor.getSnapshot().context.value,
      selection: editor.getSnapshot().context.selection,
    }).toEqual({
      value: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _key: 'k6',
              _type: 'block',
              children: [
                {_key: rootSpanKey, _type: 'span', text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: sharedKey,
              children: [
                {_type: 'span', _key: innerSpanKey, text: 'xbar', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      selection: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: sharedKey},
            'children',
            {_key: innerSpanKey},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: sharedKey},
            'children',
            {_key: innerSpanKey},
          ],
          offset: 1,
        },
        backward: false,
      },
    })
  })

  test('Scenario: Moving a block into a container lands before a destination whose key matches a root sibling below the block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const movedBlockKey = keyGenerator()
    const movedSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const sharedKey = keyGenerator()
    const innerSpanKey = keyGenerator()
    const lowerSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      initialValue: [
        {
          _key: movedBlockKey,
          _type: 'block',
          children: [
            {_key: movedSpanKey, _type: 'span', text: 'moved', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: sharedKey,
              children: [
                {_type: 'span', _key: innerSpanKey, text: 'inner', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
        {
          _key: sharedKey,
          _type: 'block',
          children: [
            {_key: lowerSpanKey, _type: 'span', text: 'lower', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
      keyGenerator,
      schemaDefinition,
      children: <NodePlugin nodes={calloutContainer} />,
    })

    editor.send({
      type: 'move.block',
      at: [{_key: movedBlockKey}],
      to: [{_key: calloutKey}, 'content', {_key: sharedKey}],
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _key: movedBlockKey,
            _type: 'block',
            children: [
              {_key: movedSpanKey, _type: 'span', text: 'moved', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: sharedKey,
            children: [
              {_type: 'span', _key: innerSpanKey, text: 'inner', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
      {
        _key: sharedKey,
        _type: 'block',
        children: [
          {_key: lowerSpanKey, _type: 'span', text: 'lower', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])
  })

  test.fails('Scenario: Typing after moving a root block with the caret into a container lands at the same offset in the moved block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const rootBlockKey = keyGenerator()
    const rootSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const innerBlockKey = keyGenerator()
    const innerSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      initialValue: [
        {
          _key: rootBlockKey,
          _type: 'block',
          children: [
            {_key: rootSpanKey, _type: 'span', text: 'root', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'block',
              _key: innerBlockKey,
              children: [
                {_type: 'span', _key: innerSpanKey, text: 'inner', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      keyGenerator,
      schemaDefinition,
      children: <NodePlugin nodes={calloutContainer} />,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: rootBlockKey}, 'children', {_key: rootSpanKey}],
          offset: 2,
        },
        focus: {
          path: [{_key: rootBlockKey}, 'children', {_key: rootSpanKey}],
          offset: 2,
        },
      },
    })

    editor.send({
      type: 'move.block',
      at: [{_key: rootBlockKey}],
      to: [{_key: calloutKey}, 'content', {_key: innerBlockKey}],
    })

    editor.send({type: 'insert.text', text: 'x'})

    expect({
      value: editor.getSnapshot().context.value,
      selection: editor.getSnapshot().context.selection,
    }).toEqual({
      value: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _key: rootBlockKey,
              _type: 'block',
              children: [
                {_key: rootSpanKey, _type: 'span', text: 'roxot', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: innerBlockKey,
              children: [
                {_type: 'span', _key: innerSpanKey, text: 'inner', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      selection: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: rootBlockKey},
            'children',
            {_key: rootSpanKey},
          ],
          offset: 3,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: rootBlockKey},
            'children',
            {_key: rootSpanKey},
          ],
          offset: 3,
        },
        backward: false,
      },
    })
  })
})

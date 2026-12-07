// Keep in sync with `packages/editor/src/traversal/is-inline.test.ts`.
import {compileSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../test-utils/text-block-depths'
import {isInline} from './is-inline'
import {
  createNodeTraversalTestbed,
  resolveTestbedContainers,
} from './node-traversal-testbed'

describe(`${isInline.name} with a compact path to a text block`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('at the root, a compact span path (indexed) is not inline', () => {
    const value = [
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ]
    const snapshot = createTestSnapshot({context: {schema, containers, value}})

    expect(isInline(snapshot, [0, 0])).toEqual(false)
  })

  test('inside a callout, a compact span path (indexed) is not inline', () => {
    const value = [
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]
    const snapshot = createTestSnapshot({context: {schema, containers, value}})

    expect(isInline(snapshot, [0, 'content', 0, 0])).toEqual(false)
  })

  test('inside a callout inside a callout, a compact span path (indexed) is not inline', () => {
    const value = [
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ]
    const snapshot = createTestSnapshot({context: {schema, containers, value}})

    expect(isInline(snapshot, [0, 'content', 0, 'content', 0, 0])).toEqual(
      false,
    )
  })

  test('inside a field with its own sub-schema, a compact span path (indexed) is not inline', () => {
    const value = [
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]
    const snapshot = createTestSnapshot({context: {schema, containers, value}})

    expect(isInline(snapshot, [0, 'body', 0, 0])).toEqual(false)
  })
})

describe(`${isInline.name} at a path that names no node`, () => {
  test('a missing span in a text block is not inline', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        value: [
          {
            _type: 'block',
            _key: blockKey,
            children: [{_type: 'span', _key: keyGenerator(), text: 'foo'}],
          },
        ],
      },
    })

    expect(
      isInline(snapshot, [{_key: blockKey}, 'children', {_key: 'missing'}]),
    ).toEqual(false)
  })

  test('a missing annotation on a text block is not inline', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        value: [
          {
            _type: 'block',
            _key: blockKey,
            children: [{_type: 'span', _key: keyGenerator(), text: 'foo'}],
            markDefs: [],
          },
        ],
      },
    })

    expect(
      isInline(snapshot, [{_key: blockKey}, 'markDefs', {_key: 'missing'}]),
    ).toEqual(false)
  })
})

describe(`${isInline.name} at an annotation path`, () => {
  test('an existing annotation on a text block is not inline', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const linkKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        value: [
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {
                _type: 'span',
                _key: keyGenerator(),
                text: 'foo',
                marks: [linkKey],
              },
            ],
            markDefs: [
              {_type: 'link', _key: linkKey, href: 'https://example.com'},
            ],
          },
        ],
      },
    })

    expect(
      isInline(snapshot, [{_key: blockKey}, 'markDefs', {_key: linkKey}]),
    ).toEqual(false)
  })
})

describe(`${isInline.name} at a path into an inline object`, () => {
  test('a path into the own array of an inline object names the inline object', () => {
    const testbed = createNodeTraversalTestbed()
    const stockTicker = {
      ...testbed.stockTicker1,
      items: [{_type: 'item', _key: 'i0'}],
    }
    const snapshot = {
      ...testbed.snapshot,
      context: {
        ...testbed.snapshot.context,
        value: [
          {
            ...testbed.textBlock1,
            children: [testbed.span1, stockTicker, testbed.span2],
          },
          ...testbed.snapshot.context.value.slice(1),
        ],
      },
    }

    expect(
      isInline(snapshot, [
        {_key: 'k3'},
        'children',
        {_key: 'k1'},
        'items',
        {_key: 'i0'},
      ]),
    ).toEqual(true)
  })
})

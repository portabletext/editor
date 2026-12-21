import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {resolveContainers} from '../schema/resolve-containers'
import {getBlockEndPoint} from './util.get-block-end-point'

describe(getBlockEndPoint.name, () => {
  const keyGenerator = createTestKeyGenerator()
  const callout = keyGenerator()
  const paragraph = keyGenerator()
  const firstSpan = keyGenerator()
  const lastSpan = keyGenerator()
  const root = keyGenerator()
  const rootSpan = keyGenerator()
  const objects = keyGenerator()
  const firstObject = keyGenerator()
  const lastObject = keyGenerator()
  const empty = keyGenerator()
  const image = keyGenerator()
  const duplicate = keyGenerator()
  const repeatedSpan = keyGenerator()
  const unkeyed = keyGenerator()
  const schema = compileSchema(
    defineSchema({
      inlineObjects: [{name: 'mention', fields: []}],
      blockObjects: [
        {name: 'image', fields: []},
        {
          name: 'callout',
          fields: [
            {
              name: 'content',
              type: 'array',
              of: [{type: 'block', name: 'paragraph'}],
            },
          ],
        },
      ],
    }),
  )
  const snapshot = createTestSnapshot({
    context: {
      schema,
      containers: resolveContainers(schema, [
        {kind: 'container', type: 'callout', arrayField: 'content'},
      ]),
      value: [
        {
          _key: callout,
          _type: 'callout',
          content: [
            {
              _key: paragraph,
              _type: 'paragraph',
              children: [
                {_key: firstSpan, _type: 'span', text: 'foo', marks: []},
                {_key: lastSpan, _type: 'span', text: 'bar', marks: []},
              ],
            },
            {
              _key: unkeyed,
              _type: 'paragraph',
              children: [{_type: 'span', text: 'foo', marks: []}],
            },
          ],
        },
        {
          _key: root,
          _type: 'block',
          children: [{_key: rootSpan, _type: 'span', text: 'baz', marks: []}],
        },
        {
          _key: objects,
          _type: 'block',
          children: [
            {_key: firstObject, _type: 'mention'},
            {_key: lastObject, _type: 'mention'},
          ],
        },
        {_key: empty, _type: 'block', children: []},
        {_key: image, _type: 'image'},
        {
          _key: duplicate,
          _type: 'block',
          children: [
            {_key: repeatedSpan, _type: 'span', text: 'foo', marks: []},
            {_key: repeatedSpan, _type: 'span', text: 'bar', marks: []},
          ],
        },
      ],
    },
  })

  test('Scenario: a text block that the container field renames ends at its last span', () => {
    expect(
      getBlockEndPoint(snapshot, [
        {_key: callout},
        'content',
        {_key: paragraph},
      ]),
    ).toEqual({
      path: [
        {_key: callout},
        'content',
        {_key: paragraph},
        'children',
        {_key: lastSpan},
      ],
      offset: 3,
    })
  })

  test('Scenario: an indexed path resolves to a keyed point', () => {
    expect(getBlockEndPoint(snapshot, [0, 'content', 0])).toEqual({
      path: [
        {_key: callout},
        'content',
        {_key: paragraph},
        'children',
        {_key: lastSpan},
      ],
      offset: 3,
    })
  })

  test('Scenario: a root path and a data path resolve to the owning block', () => {
    expect(getBlockEndPoint(snapshot, [1])).toEqual({
      path: [{_key: root}, 'children', {_key: rootSpan}],
      offset: 3,
    })
    expect(getBlockEndPoint(snapshot, [1, '_type'])).toEqual({
      path: [{_key: root}, 'children', {_key: rootSpan}],
      offset: 3,
    })
  })

  test('Scenario: an inline object at the edge has offset zero', () => {
    expect(getBlockEndPoint(snapshot, [2])).toEqual({
      path: [{_key: objects}, 'children', {_key: lastObject}],
      offset: 0,
    })
  })

  test('Scenario: a childless text block, a block object and a container select the block itself', () => {
    expect(getBlockEndPoint(snapshot, [3])).toEqual({
      path: [{_key: empty}],
      offset: 0,
    })
    expect(getBlockEndPoint(snapshot, [4])).toEqual({
      path: [{_key: image}],
      offset: 0,
    })
    expect(getBlockEndPoint(snapshot, [0])).toEqual({
      path: [{_key: callout}],
      offset: 0,
    })
  })

  test('Scenario: a repeated child key identifies only the first span', () => {
    expect(getBlockEndPoint(snapshot, [5])).toEqual({
      path: [{_key: duplicate}, 'children', 1],
      offset: 3,
    })
  })

  test('Scenario: a child without a key keeps its index', () => {
    expect(getBlockEndPoint(snapshot, [0, 'content', 1])).toEqual({
      path: [{_key: callout}, 'content', {_key: unkeyed}, 'children', 0],
      offset: 3,
    })
  })

  test('Scenario: a path that no longer resolves and the document root have no point', () => {
    const stale = keyGenerator()
    expect(getBlockEndPoint(snapshot, [{_key: stale}])).toEqual(undefined)
    expect(getBlockEndPoint(snapshot, [])).toEqual(undefined)
  })

  test('Scenario: an inline path has no point', () => {
    expect(getBlockEndPoint(snapshot, [2, 'children', 0])).toEqual(undefined)
  })
})

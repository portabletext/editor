import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {resolveContainers} from '../schema/resolve-containers'
import {getBlockStartPoint} from './util.get-block-start-point'

describe(getBlockStartPoint.name, () => {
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

  test('Scenario: a text block that the container field renames starts at its first span', () => {
    expect(
      getBlockStartPoint(snapshot, [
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
        {_key: firstSpan},
      ],
      offset: 0,
    })
  })

  test('Scenario: an indexed path resolves to a keyed point', () => {
    expect(getBlockStartPoint(snapshot, [0, 'content', 0])).toEqual({
      path: [
        {_key: callout},
        'content',
        {_key: paragraph},
        'children',
        {_key: firstSpan},
      ],
      offset: 0,
    })
  })

  test('Scenario: a root path and a data path resolve to the owning block', () => {
    expect(getBlockStartPoint(snapshot, [1])).toEqual({
      path: [{_key: root}, 'children', {_key: rootSpan}],
      offset: 0,
    })
    expect(getBlockStartPoint(snapshot, [1, '_type'])).toEqual({
      path: [{_key: root}, 'children', {_key: rootSpan}],
      offset: 0,
    })
  })

  test('Scenario: an inline object at the edge has offset zero', () => {
    expect(getBlockStartPoint(snapshot, [2])).toEqual({
      path: [{_key: objects}, 'children', {_key: firstObject}],
      offset: 0,
    })
  })

  test('Scenario: a childless text block, a block object and a container select the block itself', () => {
    expect(getBlockStartPoint(snapshot, [3])).toEqual({
      path: [{_key: empty}],
      offset: 0,
    })
    expect(getBlockStartPoint(snapshot, [4])).toEqual({
      path: [{_key: image}],
      offset: 0,
    })
    expect(getBlockStartPoint(snapshot, [0])).toEqual({
      path: [{_key: callout}],
      offset: 0,
    })
  })

  test('Scenario: a repeated child key identifies only the first span', () => {
    expect(getBlockStartPoint(snapshot, [5])).toEqual({
      path: [{_key: duplicate}, 'children', {_key: repeatedSpan}],
      offset: 0,
    })
  })

  test('Scenario: a child without a key keeps its index', () => {
    expect(getBlockStartPoint(snapshot, [0, 'content', 1])).toEqual({
      path: [{_key: callout}, 'content', {_key: unkeyed}, 'children', 0],
      offset: 0,
    })
  })

  test('Scenario: a path that no longer resolves and the document root have no point', () => {
    const stale = keyGenerator()
    expect(getBlockStartPoint(snapshot, [{_key: stale}])).toEqual(undefined)
    expect(getBlockStartPoint(snapshot, [])).toEqual(undefined)
  })

  test('Scenario: an inline path has no point', () => {
    expect(getBlockStartPoint(snapshot, [2, 'children', 0])).toEqual(undefined)
  })
})

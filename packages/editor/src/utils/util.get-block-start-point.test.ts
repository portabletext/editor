import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {getBlock} from '@portabletext/traversal'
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
  const objects = keyGenerator()
  const mention = keyGenerator()
  const schema = compileSchema(
    defineSchema({
      inlineObjects: [{name: 'mention', fields: []}],
      blockObjects: [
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
          ],
        },
        {
          _key: objects,
          _type: 'block',
          children: [{_key: mention, _type: 'mention'}],
        },
      ],
    },
  })

  test.fails('Scenario: a text block that the container field renames starts at its first span', () => {
    expect(
      getBlockStartPoint({
        context: snapshot.context,
        block: getBlock(snapshot, [
          {_key: callout},
          'content',
          {_key: paragraph},
        ])!,
      }),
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

  test.fails('Scenario: a path that no longer resolves has no start point', () => {
    const stale = keyGenerator()
    expect(
      getBlockStartPoint({
        context: snapshot.context,
        block: {node: {_key: stale, _type: 'image'}, path: [{_key: stale}]},
      }),
    ).toEqual(undefined)
  })

  test.fails('Scenario: an inline path has no start point', () => {
    expect(
      getBlockStartPoint({
        context: snapshot.context,
        block: {
          node: {_key: mention, _type: 'mention'},
          path: [1, 'children', 0],
        },
      }),
    ).toEqual(undefined)
  })
})

// Keep in sync with `packages/editor/src/traversal/get-span.test.ts`.
import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {defineContainer} from '../../test-utils/define-container'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../test-utils/text-block-depths'
import {getSpan} from './get-span'
import {resolveTestbedContainers} from './node-traversal-testbed'

describe(`${getSpan.name} with a compact path to a text block`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('at the root, a compact span path (indexed) returns no span', () => {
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

    expect(getSpan(snapshot, [0, 0])).toEqual(undefined)
  })

  test('inside a callout, a compact span path (indexed) returns no span', () => {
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

    expect(getSpan(snapshot, [0, 'content', 0, 0])).toEqual(undefined)
  })

  test('inside a callout inside a callout, a compact span path (indexed) returns no span', () => {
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

    expect(getSpan(snapshot, [0, 'content', 0, 'content', 0, 0])).toEqual(
      undefined,
    )
  })

  test('inside a field with its own sub-schema, a compact span path (indexed) returns no span', () => {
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

    expect(getSpan(snapshot, [0, 'body', 0, 0])).toEqual(undefined)
  })
})

describe(`${getSpan.name} in a text block renamed by its container`, () => {
  test('returns a span in a text block whose type a container renames', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const paragraphKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema(
      defineSchema({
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
    const containers = resolveTestbedContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const span = {_type: 'span', _key: spanKey, text: 'foo', marks: []}
    const paragraph = {
      _type: 'paragraph',
      _key: paragraphKey,
      children: [span],
      markDefs: [],
      style: 'normal',
    }
    const callout = {_type: 'callout', _key: calloutKey, content: [paragraph]}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout]},
    })

    expect(
      getSpan(snapshot, [
        {_key: calloutKey},
        'content',
        {_key: paragraphKey},
        'children',
        {_key: spanKey},
      ]),
    ).toEqual({
      node: span,
      path: [
        {_key: calloutKey},
        'content',
        {_key: paragraphKey},
        'children',
        {_key: spanKey},
      ],
    })
  })
})

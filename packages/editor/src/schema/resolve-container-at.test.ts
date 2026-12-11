import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {getContainer} from '@portabletext/traversal'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {resolveTestbedContainers} from '../../test-utils/node-traversal-testbed'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../test-utils/text-block-depths'
import {defineContainer} from '../renderers/renderer.types'
import {resolveContainerAt} from './resolve-container-at'

describe(`${resolveContainerAt.name} with a compact path to a text block`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('inside a callout, a compact container path (the innermost container with an index after it) resolves nothing', () => {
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

    expect(
      resolveContainerAt(
        createTestSnapshot({context: {schema, containers, value}}),
        [{_key: 'c0'}, 0],
      ),
    ).toEqual(undefined)
  })

  test('inside a callout inside a callout, a compact container path (keyed) resolves nothing', () => {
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

    expect(
      resolveContainerAt(
        createTestSnapshot({context: {schema, containers, value}}),
        [{_key: 'c0'}, {_key: 'c1'}],
      ),
    ).toEqual(undefined)
  })

  test('inside a field with its own sub-schema, a compact container path (the innermost container with an index after it) resolves nothing', () => {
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

    expect(
      resolveContainerAt(
        createTestSnapshot({context: {schema, containers, value}}),
        [{_key: 'n0'}, 0],
      ),
    ).toEqual(undefined)
  })
})

describe(`${getContainer.name} with a node addressed by index`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('a container without a key is found at its index', () => {
    const keyGenerator = createTestKeyGenerator()
    const block = {
      _type: 'block',
      _key: keyGenerator(),
      children: [{_type: 'span', _key: keyGenerator(), text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const callout = {_type: 'callout', content: [block]}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout] as never},
    })

    expect(getContainer(snapshot, [0])).toEqual({node: callout, path: [0]})
  })

  test('a text block without a key inside a keyed container is not a container', () => {
    const keyGenerator = createTestKeyGenerator()
    const block = {
      _type: 'block',
      children: [{_type: 'span', _key: keyGenerator(), text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const calloutKey = keyGenerator()
    const callout = {_type: 'callout', _key: calloutKey, content: [block]}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout] as never},
    })

    expect(getContainer(snapshot, [{_key: calloutKey}, 'content', 0])).toEqual(
      undefined,
    )
  })
})

describe(`${getContainer.name} with a data path`, () => {
  const schema = compileSchema(
    defineSchema({
      blockObjects: [
        {
          name: 'section',
          fields: [
            {name: 'metadata', type: 'array', of: [{type: 'meta'}]},
            {
              name: 'body',
              type: 'array',
              of: [{type: 'block'}, {type: 'section'}],
            },
          ],
        },
      ],
    }),
  )
  const containers = resolveTestbedContainers(schema, [
    defineContainer({type: 'section', arrayField: 'body'}),
  ])

  test('a path into a container field other than its child field resolves to the container', () => {
    const keyGenerator = createTestKeyGenerator()
    const metadataKey = keyGenerator()
    const innerSection = {
      _type: 'section',
      _key: keyGenerator(),
      metadata: [{_type: 'meta', _key: metadataKey}],
      body: [],
    }
    const outerSection = {
      _type: 'section',
      _key: keyGenerator(),
      metadata: [{_type: 'meta', _key: metadataKey}],
      body: [innerSection],
    }
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [outerSection] as never},
    })

    expect(
      getContainer(snapshot, [
        {_key: outerSection._key},
        'metadata',
        {_key: metadataKey},
      ]),
    ).toEqual({node: outerSection, path: [{_key: outerSection._key}]})
    expect(
      getContainer(snapshot, [
        {_key: outerSection._key},
        'body',
        {_key: innerSection._key},
        'metadata',
        {_key: metadataKey},
      ]),
    ).toEqual({
      node: innerSection,
      path: [{_key: outerSection._key}, 'body', {_key: innerSection._key}],
    })
  })
})

test('a renamed text block does not activate a container registration of its name', () => {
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
        {
          name: 'paragraph',
          fields: [{name: 'body', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    }),
  )
  const containers = resolveTestbedContainers(schema, [
    defineContainer({type: 'callout', arrayField: 'content'}),
    defineContainer({type: 'paragraph', arrayField: 'body'}),
  ])
  const keyGenerator = createTestKeyGenerator()
  const calloutKey = keyGenerator()
  const paragraphKey = keyGenerator()
  const value = [
    {
      _type: 'callout',
      _key: calloutKey,
      content: [
        {
          _type: 'paragraph',
          _key: paragraphKey,
          children: [
            {_type: 'span', _key: keyGenerator(), text: 'foo', marks: []},
          ],
          markDefs: [],
          body: [],
        },
      ],
    },
  ]

  expect(
    resolveContainerAt(
      createTestSnapshot({context: {schema, containers, value}}),
      [{_key: calloutKey}, 'content', {_key: paragraphKey}],
    ),
  ).toEqual(undefined)
})

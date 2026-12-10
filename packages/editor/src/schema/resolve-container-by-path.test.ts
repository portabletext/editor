import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../test-utils/text-block-depths'
import {defineContainer} from '../renderers/renderer.types'
import {resolveContainerByPath} from './resolve-container-by-path'
import {resolveContainersRich} from './resolve-containers'

describe(`${resolveContainerByPath.name} with a compact path to a text block`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveContainersRich(schema, textBlockDepthsContainers)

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
    const innermostContainer = {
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
    }

    expect(
      resolveContainerByPath(
        {containers, snapshot: createTestSnapshot({context: {schema, value}})},
        [{_key: 'c0'}, 0],
        innermostContainer,
      ),
    ).toEqual(undefined)
  })

  test('inside a callout inside a callout, a compact container path (indexed) resolves nothing', () => {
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
    const innermostContainer = {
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
    }

    expect(
      resolveContainerByPath(
        {containers, snapshot: createTestSnapshot({context: {schema, value}})},
        [0, 0],
        innermostContainer,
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
    const innermostContainer = {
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
    }

    expect(
      resolveContainerByPath(
        {containers, snapshot: createTestSnapshot({context: {schema, value}})},
        [{_key: 'n0'}, 0],
        innermostContainer,
      ),
    ).toEqual(undefined)
  })
})

test('a data path through a renamed text block does not resolve a root container', () => {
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
  const containers = resolveContainersRich(schema, [
    defineContainer({type: 'callout', arrayField: 'content'}),
    defineContainer({type: 'paragraph', arrayField: 'body'}),
  ])
  const keyGenerator = createTestKeyGenerator()
  const outerKey = keyGenerator()
  const paragraphKey = keyGenerator()
  const node = {_type: 'callout', _key: keyGenerator(), content: []}
  const value = [
    {
      _type: 'callout',
      _key: outerKey,
      content: [
        {
          _type: 'paragraph',
          _key: paragraphKey,
          children: [],
          markDefs: [],
          body: [node],
        },
      ],
    },
  ]
  expect(
    resolveContainerByPath(
      {containers, snapshot: createTestSnapshot({context: {schema, value}})},
      [
        {_key: outerKey},
        'content',
        {_key: paragraphKey},
        'body',
        {_key: node._key},
      ],
      node,
    ),
  ).toEqual(undefined)
})

test('a data path through a renamed text block does not resolve a container the renamed text block declares', () => {
  const schema = compileSchema(
    defineSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [
            {
              name: 'content',
              type: 'array',
              of: [{type: 'block', name: 'paragraph'}, {type: 'callout'}],
            },
          ],
        },
        {
          name: 'paragraph',
          fields: [
            {
              name: 'body',
              type: 'array',
              of: [{type: 'block'}, {type: 'callout'}],
            },
          ],
        },
      ],
    }),
  )
  const containers = resolveContainersRich(schema, [
    defineContainer({type: 'callout', arrayField: 'content'}),
    defineContainer({type: 'paragraph', arrayField: 'body'}),
  ])
  const keyGenerator = createTestKeyGenerator()
  const outerKey = keyGenerator()
  const paragraphKey = keyGenerator()
  const node = {_type: 'callout', _key: keyGenerator(), content: []}
  const value = [
    {
      _type: 'callout',
      _key: outerKey,
      content: [
        {
          _type: 'paragraph',
          _key: paragraphKey,
          children: [],
          markDefs: [],
          body: [node],
        },
      ],
    },
  ]

  expect(
    resolveContainerByPath(
      {containers, snapshot: createTestSnapshot({context: {schema, value}})},
      [
        {_key: outerKey},
        'content',
        {_key: paragraphKey},
        'body',
        {_key: node._key},
      ],
      node,
    ),
  ).toEqual(undefined)
  expect(
    resolveContainerByPath(
      {containers, snapshot: createTestSnapshot({context: {schema, value}})},
      [{_key: outerKey}, 'content', {_key: paragraphKey}, 'body', 0],
      node,
    ),
  ).toEqual(undefined)
})

test('a node below an unregistered ancestor does not fall back to the global registration', () => {
  const schema = compileSchema(
    defineSchema({
      blockObjects: [
        {
          name: 'wrapper',
          fields: [{name: 'items', type: 'array', of: [{type: 'callout'}]}],
        },
        {
          name: 'callout',
          fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    }),
  )
  const containers = resolveContainersRich(schema, [
    defineContainer({type: 'callout', arrayField: 'content'}),
  ])
  const keyGenerator = createTestKeyGenerator()
  const wrapperKey = keyGenerator()
  const node = {_type: 'callout', _key: keyGenerator(), content: []}
  const value = [{_type: 'wrapper', _key: wrapperKey, items: [node]}]

  expect(
    resolveContainerByPath(
      {containers, snapshot: createTestSnapshot({context: {schema, value}})},
      [{_key: wrapperKey}, 'items', {_key: node._key}],
      node,
    ),
  ).toEqual(undefined)
})

test('a renamed text block does not resolve a positional container registration of its name', () => {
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
  const containers = resolveContainersRich(schema, [
    defineContainer({
      type: 'callout',
      arrayField: 'content',
      of: [defineContainer({type: 'paragraph', arrayField: 'body'})],
    }),
  ])
  const node = {
    _type: 'paragraph',
    _key: 'p0',
    children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
    markDefs: [],
    body: [],
  }
  const value = [{_type: 'callout', _key: 'c0', content: [node]}]

  expect(
    resolveContainerByPath(
      {containers, snapshot: createTestSnapshot({context: {schema, value}})},
      [{_key: 'c0'}, 'content', {_key: 'p0'}],
      node,
    ),
  ).toEqual(undefined)
})

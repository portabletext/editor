// Keep in sync with `packages/editor/src/traversal/get-annotation.test.ts`.
import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {buildBlockIndexMap} from '../../test-utils/build-block-index-map'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {defineContainer} from '../../test-utils/define-container'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../test-utils/text-block-depths'
import {getAnnotation} from './get-annotation'
import {resolveTestbedContainers} from './node-traversal-testbed'

function createAnnotationTestbed() {
  const keyGenerator = createTestKeyGenerator()

  const link1 = {_key: 'mark1', _type: 'link', href: 'https://a'}
  const link2 = {_key: 'mark2', _type: 'link', href: 'https://b'}
  const span1 = {
    _key: keyGenerator(),
    _type: 'span',
    text: 'linked',
    marks: ['mark1'],
  }
  const textBlock = {
    _key: keyGenerator(),
    _type: 'block',
    children: [span1],
    markDefs: [link1, link2],
  }

  const nestedLink = {_key: 'nested-mark', _type: 'link', href: 'https://c'}
  const nestedSpan = {
    _key: keyGenerator(),
    _type: 'span',
    text: 'nested',
    marks: ['nested-mark'],
  }
  const nestedBlock = {
    _key: keyGenerator(),
    _type: 'block',
    children: [nestedSpan],
    markDefs: [nestedLink],
  }
  const weirdContainer = {
    _key: keyGenerator(),
    _type: 'weird-container',
    markDefs: [nestedBlock],
  }

  const schema = compileSchema(
    defineSchema({
      annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      blockObjects: [
        {
          name: 'weird-container',
          fields: [
            {
              name: 'markDefs',
              type: 'array',
              of: [{type: 'block'}],
            },
          ],
        },
      ],
    }),
  )

  const weirdContainerDef = defineContainer({
    type: 'weird-container',
    arrayField: 'markDefs',
  })

  const value = [textBlock, weirdContainer]
  const containers = resolveTestbedContainers(schema, [weirdContainerDef])
  const blockIndexMap = buildBlockIndexMap(schema, containers, value)

  const snapshot = {
    context: {schema, containers, value},
    indexMap: blockIndexMap,
  }

  return {
    snapshot,
    textBlock,
    link1,
    link2,
    weirdContainer,
    nestedBlock,
    nestedLink,
  }
}

describe(getAnnotation.name, () => {
  const testbed = createAnnotationTestbed()

  test('empty path', () => {
    expect(getAnnotation(testbed.snapshot, [])).toBeUndefined()
  })

  test('path without markDefs', () => {
    expect(
      getAnnotation(testbed.snapshot, [{_key: testbed.textBlock._key}]),
    ).toBeUndefined()
  })

  test('annotation by key', () => {
    const entry = getAnnotation(testbed.snapshot, [
      {_key: testbed.textBlock._key},
      'markDefs',
      {_key: 'mark1'},
    ])
    expect(entry).toEqual({
      node: testbed.link1,
      path: [{_key: testbed.textBlock._key}, 'markDefs', {_key: 'mark1'}],
    })
  })

  test('second annotation by key', () => {
    const entry = getAnnotation(testbed.snapshot, [
      {_key: testbed.textBlock._key},
      'markDefs',
      {_key: 'mark2'},
    ])
    expect(entry?.node).toBe(testbed.link2)
  })

  test('annotation by index', () => {
    expect(getAnnotation(testbed.snapshot, [0, 'markDefs', 0])).toEqual({
      node: testbed.link1,
      path: [{_key: testbed.textBlock._key}, 'markDefs', {_key: 'mark1'}],
    })
  })

  test('annotation by negative index', () => {
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: testbed.textBlock._key},
        'markDefs',
        -1,
      ]),
    ).toEqual({
      node: testbed.link2,
      path: [{_key: testbed.textBlock._key}, 'markDefs', {_key: 'mark2'}],
    })
  })

  test('annotation by index with trailing field segment', () => {
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: testbed.textBlock._key},
        'markDefs',
        1,
        'href',
      ]),
    ).toEqual({
      node: testbed.link2,
      path: [{_key: testbed.textBlock._key}, 'markDefs', {_key: 'mark2'}],
    })
  })

  test('an index outside markDefs or not an integer returns no annotation', () => {
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: testbed.textBlock._key},
        'markDefs',
        2,
      ]),
    ).toEqual(undefined)
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: testbed.textBlock._key},
        'markDefs',
        -3,
      ]),
    ).toEqual(undefined)
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: testbed.textBlock._key},
        'markDefs',
        0.5,
      ]),
    ).toEqual(undefined)
  })

  test('annotations sharing a key', () => {
    const schema = compileSchema(
      defineSchema({
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      }),
    )
    const link1 = {_key: 'l0', _type: 'link', href: 'https://a'}
    const link2 = {_key: 'l0', _type: 'link', href: 'https://b'}
    const value = [
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: ['l0']}],
        markDefs: [link1, link2],
        style: 'normal',
      },
    ]
    const snapshot = createTestSnapshot({context: {schema, value}})

    expect(getAnnotation(snapshot, [{_key: 'b0'}, 'markDefs', 1])).toEqual({
      node: link2,
      path: [{_key: 'b0'}, 'markDefs', 1],
    })
    expect(
      getAnnotation(snapshot, [{_key: 'b0'}, 'markDefs', {_key: 'l0'}]),
    ).toEqual({
      node: link1,
      path: [{_key: 'b0'}, 'markDefs', {_key: 'l0'}],
    })
  })

  test('annotation with trailing field segment', () => {
    const entry = getAnnotation(testbed.snapshot, [
      {_key: testbed.textBlock._key},
      'markDefs',
      {_key: 'mark1'},
      'href',
    ])
    expect(entry?.node).toBe(testbed.link1)
    expect(entry?.path).toEqual([
      {_key: testbed.textBlock._key},
      'markDefs',
      {_key: 'mark1'},
    ])
  })

  test('annotation with trailing field segments', () => {
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: testbed.textBlock._key},
        'markDefs',
        {_key: 'mark1'},
        'href',
        'length',
      ]),
    ).toEqual({
      node: testbed.link1,
      path: [{_key: testbed.textBlock._key}, 'markDefs', {_key: 'mark1'}],
    })
  })

  test("a keyed entry inside the annotation's data returns the annotation", () => {
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: testbed.textBlock._key},
        'markDefs',
        {_key: 'mark1'},
        'data',
        {_key: 'entry'},
        'href',
      ]),
    ).toEqual({
      node: testbed.link1,
      path: [{_key: testbed.textBlock._key}, 'markDefs', {_key: 'mark1'}],
    })
  })

  test("an index inside the annotation's data returns the annotation", () => {
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: testbed.textBlock._key},
        'markDefs',
        {_key: 'mark1'},
        'data',
        0,
        'href',
      ]),
    ).toEqual({
      node: testbed.link1,
      path: [{_key: testbed.textBlock._key}, 'markDefs', {_key: 'mark1'}],
    })
  })

  test("a range inside the annotation's data returns the annotation", () => {
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: testbed.textBlock._key},
        'markDefs',
        {_key: 'mark1'},
        'data',
        [0, 1],
      ]),
    ).toEqual({
      node: testbed.link1,
      path: [{_key: testbed.textBlock._key}, 'markDefs', {_key: 'mark1'}],
    })
  })

  test('annotation key not found', () => {
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: testbed.textBlock._key},
        'markDefs',
        {_key: 'nonexistent'},
      ]),
    ).toBeUndefined()
  })

  test('markDefs followed by a string segment', () => {
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: testbed.textBlock._key},
        'markDefs',
        'href',
      ]),
    ).toBeUndefined()
  })

  test('markDefs as the final segment', () => {
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: testbed.textBlock._key},
        'markDefs',
      ]),
    ).toBeUndefined()
  })

  test('markDefs on a container with a markDefs-named array field', () => {
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: testbed.weirdContainer._key},
        'markDefs',
        {_key: testbed.nestedBlock._key},
      ]),
    ).toBeUndefined()
  })

  test('block path does not exist', () => {
    expect(
      getAnnotation(testbed.snapshot, [
        {_key: 'nonexistent'},
        'markDefs',
        {_key: 'mark1'},
      ]),
    ).toBeUndefined()
  })

  test('annotation on a text block inside a container with markDefs-named array field', () => {
    const entry = getAnnotation(testbed.snapshot, [
      {_key: testbed.weirdContainer._key},
      'markDefs',
      {_key: testbed.nestedBlock._key},
      'markDefs',
      {_key: testbed.nestedLink._key},
    ])
    expect(entry).toEqual({
      node: testbed.nestedLink,
      path: [
        {_key: testbed.weirdContainer._key},
        'markDefs',
        {_key: testbed.nestedBlock._key},
        'markDefs',
        {_key: testbed.nestedLink._key},
      ],
    })
  })
})

describe(`${getAnnotation.name} with a compact path to a text block`, () => {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)

  test('at the root, a compact annotation path (numeric suffix) returns the annotation', () => {
    const value = [
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: ['l0']},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [{_key: 'l0', _type: 'link', href: 'https://a'}],
        style: 'normal',
      },
    ]
    const snapshot = createTestSnapshot({context: {schema, containers, value}})

    expect(
      getAnnotation(snapshot, [{_key: 'b0'}, 'markDefs', {_key: 'l0'}, 0]),
    ).toEqual({
      node: {_key: 'l0', _type: 'link', href: 'https://a'},
      path: [{_key: 'b0'}, 'markDefs', {_key: 'l0'}],
    })
  })

  test('inside a callout, a compact annotation path (numeric suffix) returns the annotation', () => {
    const value = [
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: ['l0']},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [{_key: 'l0', _type: 'link', href: 'https://a'}],
            style: 'normal',
          },
        ],
      },
    ]
    const snapshot = createTestSnapshot({context: {schema, containers, value}})

    expect(
      getAnnotation(snapshot, [
        {_key: 'c0'},
        'content',
        {_key: 'b0'},
        'markDefs',
        {_key: 'l0'},
        0,
      ]),
    ).toEqual({
      node: {_key: 'l0', _type: 'link', href: 'https://a'},
      path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'markDefs', {_key: 'l0'}],
    })
  })

  test('inside a callout inside a callout, a compact annotation path (numeric suffix) returns the annotation', () => {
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
                  {_type: 'span', _key: 's0', text: 'foo', marks: ['l0']},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [{_key: 'l0', _type: 'link', href: 'https://a'}],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ]
    const snapshot = createTestSnapshot({context: {schema, containers, value}})

    expect(
      getAnnotation(snapshot, [
        {_key: 'c0'},
        'content',
        {_key: 'c1'},
        'content',
        {_key: 'b0'},
        'markDefs',
        {_key: 'l0'},
        0,
      ]),
    ).toEqual({
      node: {_key: 'l0', _type: 'link', href: 'https://a'},
      path: [
        {_key: 'c0'},
        'content',
        {_key: 'c1'},
        'content',
        {_key: 'b0'},
        'markDefs',
        {_key: 'l0'},
      ],
    })
  })

  test('inside a field with its own sub-schema, a compact annotation path (numeric suffix) returns the annotation', () => {
    const value = [
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: ['l0']},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [{_key: 'l0', _type: 'link', href: 'https://a'}],
            style: 'normal',
          },
        ],
      },
    ]
    const snapshot = createTestSnapshot({context: {schema, containers, value}})

    expect(
      getAnnotation(snapshot, [
        {_key: 'n0'},
        'body',
        {_key: 'b0'},
        'markDefs',
        {_key: 'l0'},
        0,
      ]),
    ).toEqual({
      node: {_key: 'l0', _type: 'link', href: 'https://a'},
      path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'markDefs', {_key: 'l0'}],
    })
  })
})

describe(`${getAnnotation.name} in a text block renamed by its container`, () => {
  test('returns an annotation of a text block whose type a container renames', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const paragraphKey = keyGenerator()
    const spanKey = keyGenerator()
    const linkKey = keyGenerator()
    const link = {_type: 'link', _key: linkKey, href: 'https://example.com'}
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
      markDefs: [link],
      style: 'normal',
    }
    const callout = {_type: 'callout', _key: calloutKey, content: [paragraph]}
    const snapshot = createTestSnapshot({
      context: {schema, containers, value: [callout]},
    })

    expect(
      getAnnotation(snapshot, [
        {_key: calloutKey},
        'content',
        {_key: paragraphKey},
        'markDefs',
        {_key: linkKey},
      ]),
    ).toEqual({
      node: link,
      path: [
        {_key: calloutKey},
        'content',
        {_key: paragraphKey},
        'markDefs',
        {_key: linkKey},
      ],
    })
  })
})

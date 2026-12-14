import {
  compileSchema,
  defineSchema,
  type PortableTextBlock,
  type PortableTextTextBlock,
} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {defineContainer} from '../renderers/renderer.types'
import {resolveContainers} from '../schema/resolve-containers'
import {getSelectedTextBlocks} from './selector.get-selected-text-blocks'

describe(getSelectedTextBlocks.name, () => {
  test('returns text blocks at the root when the selection is at the root', () => {
    const schema = compileSchema(defineSchema({}))
    const b1: PortableTextTextBlock = {
      _type: 'block',
      _key: 'b1',
      children: [{_type: 'span', _key: 'b1c1', text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const b2: PortableTextTextBlock = {
      _type: 'block',
      _key: 'b2',
      children: [{_type: 'span', _key: 'b2c1', text: 'bar', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const value: Array<PortableTextBlock> = [b1, b2]
    const selection = {
      anchor: {
        path: [{_key: 'b1'}, 'children', {_key: 'b1c1'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'b2'}, 'children', {_key: 'b2c1'}],
        offset: 3,
      },
    }

    expect(
      getSelectedTextBlocks(
        createTestSnapshot({context: {schema, value, selection}}),
      ),
    ).toEqual([
      {node: b1, path: [{_key: 'b1'}]},
      {node: b2, path: [{_key: 'b2'}]},
    ])
  })

  test('returns text blocks from inside a container when the selection crosses a container boundary', () => {
    const schema = compileSchema(
      defineSchema({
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
      }),
    )
    const containers = resolveContainers(schema, [
      defineContainer({
        type: 'callout',
        arrayField: 'content',
      }),
    ])

    const rootBlock: PortableTextTextBlock = {
      _type: 'block',
      _key: 'b1',
      children: [{_type: 'span', _key: 'b1c1', text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const innerBlock: PortableTextTextBlock = {
      _type: 'block',
      _key: 'ib1',
      children: [{_type: 'span', _key: 'ib1c1', text: 'bar', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const callout = {
      _type: 'callout',
      _key: 'cal1',
      content: [innerBlock],
    }
    const trailing: PortableTextTextBlock = {
      _type: 'block',
      _key: 'b3',
      children: [{_type: 'span', _key: 'b3c1', text: 'baz', marks: []}],
      markDefs: [],
      style: 'normal',
    }
    const value: Array<PortableTextBlock> = [rootBlock, callout, trailing]

    const selection = {
      anchor: {
        path: [{_key: 'b1'}, 'children', {_key: 'b1c1'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'b3'}, 'children', {_key: 'b3c1'}],
        offset: 3,
      },
    }

    expect(
      getSelectedTextBlocks(
        createTestSnapshot({context: {schema, value, selection, containers}}),
      ),
    ).toEqual([
      {node: rootBlock, path: [{_key: 'b1'}]},
      {
        node: innerBlock,
        path: [{_key: 'cal1'}, 'content', {_key: 'ib1'}],
      },
      {node: trailing, path: [{_key: 'b3'}]},
    ])
  })

  test("returns every block in the range when a block in it repeats an earlier sibling's key", () => {
    const keyGenerator = createTestKeyGenerator()
    const schema = compileSchema(defineSchema({}))
    const spanZ = {_type: 'span', _key: keyGenerator(), text: 'z', marks: []}
    const blockZ: PortableTextTextBlock = {
      _type: 'block',
      _key: keyGenerator(),
      children: [spanZ],
      markDefs: [],
      style: 'normal',
    }
    const spanA = {_type: 'span', _key: keyGenerator(), text: 'a', marks: []}
    const blockA: PortableTextTextBlock = {
      _type: 'block',
      _key: keyGenerator(),
      children: [spanA],
      markDefs: [],
      style: 'normal',
    }
    const spanB = {_type: 'span', _key: keyGenerator(), text: 'b', marks: []}
    const blockB: PortableTextTextBlock = {
      _type: 'block',
      _key: blockZ._key,
      children: [spanB],
      markDefs: [],
      style: 'normal',
    }
    const spanC = {_type: 'span', _key: keyGenerator(), text: 'c', marks: []}
    const blockC: PortableTextTextBlock = {
      _type: 'block',
      _key: keyGenerator(),
      children: [spanC],
      markDefs: [],
      style: 'normal',
    }
    const value: Array<PortableTextBlock> = [blockZ, blockA, blockB, blockC]
    const selection = {
      anchor: {
        path: [{_key: blockA._key}, 'children', {_key: spanA._key}],
        offset: 0,
      },
      focus: {
        path: [{_key: blockC._key}, 'children', {_key: spanC._key}],
        offset: 1,
      },
    }

    expect(
      getSelectedTextBlocks(
        createTestSnapshot({context: {schema, value, selection}}),
      ),
    ).toEqual([
      {node: blockA, path: [{_key: 'k3'}]},
      {node: blockB, path: [2]},
      {node: blockC, path: [{_key: 'k6'}]},
    ])
  })

  test('returns both text blocks when a selection spans two containers whose paragraphs share a key', () => {
    const keyGenerator = createTestKeyGenerator()
    const firstCalloutKey = keyGenerator()
    const secondCalloutKey = keyGenerator()
    const sharedBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const schema = compileSchema(
      defineSchema({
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
      }),
    )
    const containers = resolveContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const value: Array<PortableTextBlock> = [
      {
        _type: 'callout',
        _key: firstCalloutKey,
        content: [
          {
            _type: 'block',
            _key: sharedBlockKey,
            children: [
              {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
      {
        _type: 'callout',
        _key: secondCalloutKey,
        content: [
          {
            _type: 'block',
            _key: sharedBlockKey,
            children: [
              {_type: 'span', _key: secondSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]
    const selection = {
      anchor: {
        path: [
          {_key: firstCalloutKey},
          'content',
          {_key: sharedBlockKey},
          'children',
          {_key: firstSpanKey},
        ],
        offset: 1,
      },
      focus: {
        path: [
          {_key: secondCalloutKey},
          'content',
          {_key: sharedBlockKey},
          'children',
          {_key: secondSpanKey},
        ],
        offset: 1,
      },
    }

    expect(
      getSelectedTextBlocks(
        createTestSnapshot({context: {schema, value, selection, containers}}),
      ),
    ).toEqual([
      {
        node: {
          _type: 'block',
          _key: 'k2',
          children: [{_type: 'span', _key: 'k3', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}, 'content', {_key: 'k2'}],
      },
      {
        node: {
          _type: 'block',
          _key: 'k2',
          children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k1'}, 'content', {_key: 'k2'}],
      },
    ])
  })

  test('returns a text block a container field renames when the selection is inside it', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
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
    const containers = resolveContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const value: Array<PortableTextBlock> = [
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'paragraph',
            _key: blockKey,
            children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]
    const selection = {
      anchor: {
        path: [
          {_key: calloutKey},
          'content',
          {_key: blockKey},
          'children',
          {_key: spanKey},
        ],
        offset: 1,
      },
      focus: {
        path: [
          {_key: calloutKey},
          'content',
          {_key: blockKey},
          'children',
          {_key: spanKey},
        ],
        offset: 2,
      },
    }

    expect(
      getSelectedTextBlocks(
        createTestSnapshot({context: {schema, value, selection, containers}}),
      ),
    ).toEqual([
      {
        node: {
          _type: 'paragraph',
          _key: 'k1',
          children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
      },
    ])
  })

  test('returns every text block a container field renames when the selection spans them', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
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
    const containers = resolveContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const value: Array<PortableTextBlock> = [
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'paragraph',
            _key: firstBlockKey,
            children: [
              {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'paragraph',
            _key: secondBlockKey,
            children: [
              {_type: 'span', _key: secondSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]
    const selection = {
      anchor: {
        path: [
          {_key: calloutKey},
          'content',
          {_key: firstBlockKey},
          'children',
          {_key: firstSpanKey},
        ],
        offset: 1,
      },
      focus: {
        path: [
          {_key: calloutKey},
          'content',
          {_key: secondBlockKey},
          'children',
          {_key: secondSpanKey},
        ],
        offset: 2,
      },
    }

    expect(
      getSelectedTextBlocks(
        createTestSnapshot({context: {schema, value, selection, containers}}),
      ),
    ).toEqual([
      {
        node: {
          _type: 'paragraph',
          _key: 'k1',
          children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
      },
      {
        node: {
          _type: 'paragraph',
          _key: 'k3',
          children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}, 'content', {_key: 'k3'}],
      },
    ])
  })

  test('returns text blocks the root renames inside a container whose field does not rename them', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const schema = compileSchema(
      defineSchema({
        block: {name: 'text'},
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
    )
    const containers = resolveContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const value: Array<PortableTextBlock> = [
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'text',
            _key: firstBlockKey,
            children: [
              {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'text',
            _key: secondBlockKey,
            children: [
              {_type: 'span', _key: secondSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]
    const selection = {
      anchor: {
        path: [
          {_key: calloutKey},
          'content',
          {_key: firstBlockKey},
          'children',
          {_key: firstSpanKey},
        ],
        offset: 1,
      },
      focus: {
        path: [
          {_key: calloutKey},
          'content',
          {_key: secondBlockKey},
          'children',
          {_key: secondSpanKey},
        ],
        offset: 2,
      },
    }

    expect(
      getSelectedTextBlocks(
        createTestSnapshot({context: {schema, value, selection, containers}}),
      ),
    ).toEqual([
      {
        node: {
          _type: 'text',
          _key: 'k1',
          children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
      },
      {
        node: {
          _type: 'text',
          _key: 'k3',
          children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}, 'content', {_key: 'k3'}],
      },
    ])
  })

  test('skips a root text block without `children` in the range', () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const malformedBlockKey = keyGenerator()
    const thirdBlockKey = keyGenerator()
    const thirdSpanKey = keyGenerator()
    const schema = compileSchema(defineSchema({}))
    const value: Array<PortableTextBlock> = [
      {
        _type: 'block',
        _key: firstBlockKey,
        children: [{_type: 'span', _key: firstSpanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {_type: 'block', _key: malformedBlockKey, markDefs: [], style: 'normal'},
      {
        _type: 'block',
        _key: thirdBlockKey,
        children: [{_type: 'span', _key: thirdSpanKey, text: 'bar', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ]
    const selection = {
      anchor: {
        path: [{_key: firstBlockKey}, 'children', {_key: firstSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: thirdBlockKey}, 'children', {_key: thirdSpanKey}],
        offset: 2,
      },
    }

    expect(
      getSelectedTextBlocks(
        createTestSnapshot({context: {schema, value, selection}}),
      ),
    ).toEqual([
      {
        node: {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}],
      },
      {
        node: {
          _type: 'block',
          _key: 'k3',
          children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k3'}],
      },
    ])
  })

  test('returns no text block for a root text block in a container field that only accepts a renamed one', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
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
    const containers = resolveContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const value: Array<PortableTextBlock> = [
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'block',
            _key: blockKey,
            children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]
    const selection = {
      anchor: {
        path: [{_key: calloutKey}, 'content', {_key: blockKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: calloutKey}, 'content', {_key: blockKey}],
        offset: 0,
      },
    }

    expect(
      getSelectedTextBlocks(
        createTestSnapshot({context: {schema, value, selection, containers}}),
      ),
    ).toEqual([])
  })

  test('returns no text block for a container that has a `children` array', () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const innerBlockKey = keyGenerator()
    const innerSpanKey = keyGenerator()
    const strayBlockKey = keyGenerator()
    const straySpanKey = keyGenerator()
    const lastBlockKey = keyGenerator()
    const lastSpanKey = keyGenerator()
    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [
              {name: 'content', type: 'array', of: [{type: 'block'}]},
              {name: 'children', type: 'array', of: [{type: 'block'}]},
            ],
          },
        ],
      }),
    )
    const containers = resolveContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const value: Array<PortableTextBlock> = [
      {
        _type: 'block',
        _key: firstBlockKey,
        children: [{_type: 'span', _key: firstSpanKey, text: 'foo', marks: []}],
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
              {_type: 'span', _key: innerSpanKey, text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
        children: [
          {
            _type: 'block',
            _key: strayBlockKey,
            children: [
              {_type: 'span', _key: straySpanKey, text: 'stray', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
      {
        _type: 'block',
        _key: lastBlockKey,
        children: [{_type: 'span', _key: lastSpanKey, text: 'baz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ]
    const selection = {
      anchor: {
        path: [{_key: firstBlockKey}, 'children', {_key: firstSpanKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: lastBlockKey}, 'children', {_key: lastSpanKey}],
        offset: 3,
      },
    }

    expect(
      getSelectedTextBlocks(
        createTestSnapshot({context: {schema, value, selection, containers}}),
      ),
    ).toEqual([
      {
        node: {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}],
      },
      {
        node: {
          _type: 'block',
          _key: 'k3',
          children: [{_type: 'span', _key: 'k4', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k2'}, 'content', {_key: 'k3'}],
      },
      {
        node: {
          _type: 'block',
          _key: 'k7',
          children: [{_type: 'span', _key: 'k8', text: 'baz', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k7'}],
      },
    ])
  })

  test('returns no text block for a block object that has a `children` array', () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const imageKey = keyGenerator()
    const strayBlockKey = keyGenerator()
    const straySpanKey = keyGenerator()
    const lastBlockKey = keyGenerator()
    const lastSpanKey = keyGenerator()
    const schema = compileSchema(
      defineSchema({
        blockObjects: [
          {
            name: 'image',
            fields: [{name: 'children', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
    )
    const value: Array<PortableTextBlock> = [
      {
        _type: 'block',
        _key: firstBlockKey,
        children: [{_type: 'span', _key: firstSpanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'image',
        _key: imageKey,
        children: [
          {
            _type: 'block',
            _key: strayBlockKey,
            children: [
              {_type: 'span', _key: straySpanKey, text: 'stray', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
      {
        _type: 'block',
        _key: lastBlockKey,
        children: [{_type: 'span', _key: lastSpanKey, text: 'baz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ]
    const selection = {
      anchor: {
        path: [{_key: firstBlockKey}, 'children', {_key: firstSpanKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: lastBlockKey}, 'children', {_key: lastSpanKey}],
        offset: 3,
      },
    }

    expect(
      getSelectedTextBlocks(
        createTestSnapshot({context: {schema, value, selection}}),
      ),
    ).toEqual([
      {
        node: {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}],
      },
      {
        node: {
          _type: 'block',
          _key: 'k5',
          children: [{_type: 'span', _key: 'k6', text: 'baz', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k5'}],
      },
    ])
  })

  test('returns no text block for a span that has a `children` array', () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const oddSpanKey = keyGenerator()
    const strayBlockKey = keyGenerator()
    const straySpanKey = keyGenerator()
    const lastBlockKey = keyGenerator()
    const lastSpanKey = keyGenerator()
    const schema = compileSchema(defineSchema({}))
    const value: Array<PortableTextBlock> = [
      {
        _type: 'block',
        _key: firstBlockKey,
        children: [
          {_type: 'span', _key: firstSpanKey, text: 'foo', marks: []},
          {
            _type: 'span',
            _key: oddSpanKey,
            text: 'bar',
            marks: [],
            children: [
              {
                _type: 'block',
                _key: strayBlockKey,
                children: [
                  {_type: 'span', _key: straySpanKey, text: 'stray', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'block',
        _key: lastBlockKey,
        children: [{_type: 'span', _key: lastSpanKey, text: 'baz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ]
    const selection = {
      anchor: {
        path: [{_key: firstBlockKey}, 'children', {_key: firstSpanKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: lastBlockKey}, 'children', {_key: lastSpanKey}],
        offset: 3,
      },
    }

    expect(
      getSelectedTextBlocks(
        createTestSnapshot({context: {schema, value, selection}}),
      ),
    ).toEqual([
      {
        node: {
          _type: 'block',
          _key: 'k0',
          children: [
            {_type: 'span', _key: 'k1', text: 'foo', marks: []},
            {
              _type: 'span',
              _key: 'k2',
              text: 'bar',
              marks: [],
              children: [
                {
                  _type: 'block',
                  _key: 'k3',
                  children: [
                    {_type: 'span', _key: 'k4', text: 'stray', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}],
      },
      {
        node: {
          _type: 'block',
          _key: 'k5',
          children: [{_type: 'span', _key: 'k6', text: 'baz', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k5'}],
      },
    ])
  })
})

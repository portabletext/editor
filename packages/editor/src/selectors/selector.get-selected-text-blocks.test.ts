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
})

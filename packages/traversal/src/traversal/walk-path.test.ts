// Keep in sync with `packages/editor/src/traversal/walk-path.test.ts`.
import {compileSchema, type PortableTextBlock} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, inject, test, vi} from 'vitest'
import {buildIndexMap} from '../../test-utils/build-index-map'
import {buildIndexMaps} from '../../test-utils/build-index-maps'
import {defineContainer} from '../../test-utils/define-container'
import {IndexMap} from '../../test-utils/index-map'
import {resolveContainers} from '../../test-utils/resolve-containers'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../test-utils/text-block-depths'
import {serializePath} from '../paths/serialize-path'
import {resolveTestbedContainers} from './node-traversal-testbed'
import {walkPath} from './walk-path'

const schema = compileSchema(textBlockDepthsSchemaDefinition)
const containers = resolveTestbedContainers(schema, textBlockDepthsContainers)
const calloutContainer = containers.get('callout')
const noteContainer = containers.get('note')

function snapshotOf(value: Array<PortableTextBlock>) {
  const indexMap = buildIndexMap(schema, containers, value)

  return indexMap
    ? {context: {schema, containers, value}, indexMap}
    : {context: {schema, containers, value}}
}

describe('walkPath at the root', () => {
  test('a keyed path is missing after the root is unset', () => {
    const keyGenerator = createTestKeyGenerator()
    const image = {_key: keyGenerator(), _type: 'image'}
    const previous = snapshotOf([image])
    const snapshot = {
      ...previous,
      context: {schema, containers, value: undefined},
    }
    const path = [{_key: image._key}]

    expect(snapshot.indexMap?.get(serializePath(path))).toEqual(
      inject('withIndexMap') ? 0 : undefined,
    )
    expect(walkPath(snapshot, path)).toEqual({
      status: 'missing',
      nodes: [],
      siblings: [],
      segmentIndex: 0,
    })
    expect(snapshot.context.value).toEqual(undefined)
  })

  test('a numeric path is missing before consulting a custom child field on an unset root', () => {
    const snapshot = {context: {schema, containers, value: undefined}}
    const childField = vi.fn(() => ({name: 'content'}))

    expect(walkPath(snapshot, [0, 'content', 0], {childField})).toEqual({
      status: 'missing',
      nodes: [],
      siblings: [],
      segmentIndex: 0,
    })
    expect(childField.mock.calls).toEqual([])
    expect(snapshot.context.value).toEqual(undefined)
  })

  test('a full span path is found with every node', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: block,
        path: [{_key: 'b0'}],
        segmentIndex: 0,
        index: 0,
        siblings: value,
        container: undefined,
        children: {
          children: [fooSpan, barSpan],
          fieldName: 'children',
          parent: undefined,
        },
      },
      {
        node: fooSpan,
        path: [{_key: 'b0'}, 'children', {_key: 's0'}],
        segmentIndex: 2,
        index: 0,
        siblings: [fooSpan, barSpan],
        container: undefined,
        children: undefined,
      },
    ])
  })

  test('a full block path is found with the block as the last node', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [{_key: 'b0'}])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: block,
        path: [{_key: 'b0'}],
        segmentIndex: 0,
        index: 0,
        siblings: value,
        container: undefined,
        children: {
          children: [fooSpan, barSpan],
          fieldName: 'children',
          parent: undefined,
        },
      },
    ])
  })

  test('an indexed span path is found at the keyed path', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [0, 'children', 0])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: block,
        path: [{_key: 'b0'}],
        segmentIndex: 0,
        index: 0,
        siblings: value,
        container: undefined,
        children: {
          children: [fooSpan, barSpan],
          fieldName: 'children',
          parent: undefined,
        },
      },
      {
        node: fooSpan,
        path: [{_key: 'b0'}, 'children', {_key: 's0'}],
        segmentIndex: 2,
        index: 0,
        siblings: [fooSpan, barSpan],
        container: undefined,
        children: undefined,
      },
    ])
  })

  test('a mark definition path is found with the data path as the rest', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'b0'},
      'markDefs',
      {_key: 'l0'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['markDefs', {_key: 'l0'}])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([{node: block, path: [{_key: 'b0'}], segmentIndex: 0, index: 0}])
  })

  test('a data path inside a span is found with the data path as the rest', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'b0'},
      'children',
      {_key: 's0'},
      'marks',
      0,
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['marks', 0])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: block, path: [{_key: 'b0'}], segmentIndex: 0, index: 0},
      {
        node: fooSpan,
        path: [{_key: 'b0'}, 'children', {_key: 's0'}],
        segmentIndex: 2,
        index: 0,
      },
    ])
  })

  test('a data path into nested arrays in a block object is found with the data path as the rest', () => {
    const keyGenerator = createTestKeyGenerator()
    const image = {
      _key: keyGenerator(),
      _type: 'image',
      data: [[{_key: keyGenerator(), value: 'foo'}]],
    }
    const value = [image]
    const walk = walkPath(snapshotOf(value), [{_key: 'k0'}, 'data', 0, 0])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['data', 0, 0])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([{node: image, path: [{_key: 'k0'}], segmentIndex: 0, index: 0}])
  })

  test('a keyed data path into nested arrays in a span is found with the data path as the rest', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooSpan = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'foo',
      data: [[{_key: keyGenerator(), value: 'bar'}]],
    }
    const block = {_key: keyGenerator(), _type: 'block', children: [fooSpan]}
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'k2'},
      'children',
      {_key: 'k0'},
      'data',
      0,
      {_key: 'k1'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['data', 0, {_key: 'k1'}])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: block, path: [{_key: 'k2'}], segmentIndex: 0, index: 0},
      {
        node: fooSpan,
        path: [{_key: 'k2'}, 'children', {_key: 'k0'}],
        segmentIndex: 2,
        index: 0,
      },
    ])
  })

  test('a missing span key is missing at the span segment, with the spans searched', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'b0'},
      'children',
      {_key: 'missing-span'},
    ])

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.segmentIndex).toEqual(2)
    expect(walk.siblings).toEqual([fooSpan, barSpan])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([{node: block, path: [{_key: 'b0'}], segmentIndex: 0, index: 0}])
  })

  test('a missing block key is missing at the block segment', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'missing-block'},
      'children',
      {_key: 's0'},
    ])

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.segmentIndex).toEqual(0)
    expect(walk.siblings).toBe(value)
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([])
  })

  test('a missing top-level key is missing at the first segment', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'missing-top-level'},
      'children',
      {_key: 's0'},
    ])

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.segmentIndex).toEqual(0)
    expect(walk.siblings).toBe(value)
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([])
  })

  test('a compact span path (keyed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [{_key: 'b0'}, {_key: 's0'}])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (indexed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [0, 0])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (keyed then indexed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [{_key: 'b0'}, 0])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (indexed then keyed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [0, {_key: 's0'}])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing key then indexed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [{_key: 'missing-block'}, 0])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing block prefix) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'missing-block'},
      'children',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing container after a missing text block) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'missing-block'},
      'children',
      {_key: 'missing-container'},
      'content',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing container prefix) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'missing-block'},
      'children',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact annotation path (keyed, with a compact block prefix) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'b0'},
      {_key: 's0'},
      'markDefs',
      {_key: 'l0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('an index after an annotation key is found with the data path as the rest', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'b0'},
      'markDefs',
      {_key: 'l0'},
      0,
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['markDefs', {_key: 'l0'}, 0])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([{node: block, path: [{_key: 'b0'}], segmentIndex: 0, index: 0}])
  })

  test('a compact pair after a missing key is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'missing-block'},
      'children',
      {_key: 's0'},
      {_key: 'other'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact pair after the found node is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'b0'},
      'children',
      {_key: 's0'},
      0,
      1,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact pair after a field name inside the children field is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const block = {_key: 'b0', _type: 'block', children: [fooSpan]}
    const value = [block]
    const walk = walkPath(snapshotOf(value), [0, 'children', 'foo', 0, 0])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact pair after a non-segment object inside the children field is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const block = {_key: 'b0', _type: 'block', children: [fooSpan]}
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      0,
      'children',
      {} as unknown as string,
      0,
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a leading field name is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(snapshotOf(value), [
      'children',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a child segment with a number `_key` is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const block = {_key: 'b0', _type: 'block', children: [fooSpan]}
    const walk = walkPath(snapshotOf([block]), [
      {_key: 'b0'},
      'children',
      {_key: 1 as unknown as string},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a segment with an undefined `_key` in a data path is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan],
      markDefs: [],
    }
    const walk = walkPath(snapshotOf([block]), [
      {_key: 'b0'},
      'markDefs',
      {_key: undefined as unknown as string},
      'href',
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a middle block is found at its index', () => {
    const b0 = {
      _key: 'b0',
      _type: 'block',
      children: [{_key: 's0', _type: 'span', text: 'text 0'}],
      markDefs: [],
    }
    const b1 = {
      _key: 'b1',
      _type: 'block',
      children: [{_key: 's1', _type: 'span', text: 'text 1'}],
      markDefs: [],
    }
    const b2 = {
      _key: 'b2',
      _type: 'block',
      children: [{_key: 's2', _type: 'span', text: 'text 2'}],
      markDefs: [],
    }
    const blocks = [b0, b1, b2]
    const walk = walkPath(snapshotOf(blocks), [{_key: 'b1'}])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: b1,
        path: [{_key: 'b1'}],
        segmentIndex: 0,
        index: 1,
        siblings: blocks,
        container: undefined,
        children: {
          children: b1.children,
          fieldName: 'children',
          parent: undefined,
        },
      },
    ])
  })

  test('the last block is found at its index', () => {
    const b0 = {
      _key: 'b0',
      _type: 'block',
      children: [{_key: 's0', _type: 'span', text: 'text 0'}],
      markDefs: [],
    }
    const b1 = {
      _key: 'b1',
      _type: 'block',
      children: [{_key: 's1', _type: 'span', text: 'text 1'}],
      markDefs: [],
    }
    const b2 = {
      _key: 'b2',
      _type: 'block',
      children: [{_key: 's2', _type: 'span', text: 'text 2'}],
      markDefs: [],
    }
    const blocks = [b0, b1, b2]
    const walk = walkPath(snapshotOf(blocks), [{_key: 'b2'}])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: b2,
        path: [{_key: 'b2'}],
        segmentIndex: 0,
        index: 2,
        siblings: blocks,
        container: undefined,
        children: {
          children: b2.children,
          fieldName: 'children',
          parent: undefined,
        },
      },
    ])
  })

  test('the last span is found at its index', () => {
    const s0 = {_key: 's0', _type: 'span', text: 'a'}
    const s1 = {_key: 's1', _type: 'span', text: 'b'}
    const s2 = {_key: 's2', _type: 'span', text: 'c'}
    const b0 = {
      _key: 'b0',
      _type: 'block',
      children: [s0, s1, s2],
      markDefs: [],
    }
    const blocks = [b0]
    const walk = walkPath(snapshotOf(blocks), [
      {_key: 'b0'},
      'children',
      {_key: 's2'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: b0,
        path: [{_key: 'b0'}],
        segmentIndex: 0,
        index: 0,
        siblings: blocks,
        container: undefined,
        children: {
          children: [s0, s1, s2],
          fieldName: 'children',
          parent: undefined,
        },
      },
      {
        node: s2,
        path: [{_key: 'b0'}, 'children', {_key: 's2'}],
        segmentIndex: 2,
        index: 2,
        siblings: [s0, s1, s2],
        container: undefined,
        children: undefined,
      },
    ])
  })

  test('a block index past the end is missing', () => {
    const b0 = {
      _key: 'b0',
      _type: 'block',
      children: [{_key: 's0', _type: 'span', text: 'text 0'}],
      markDefs: [],
    }
    const b1 = {
      _key: 'b1',
      _type: 'block',
      children: [{_key: 's1', _type: 'span', text: 'text 1'}],
      markDefs: [],
    }
    const b2 = {
      _key: 'b2',
      _type: 'block',
      children: [{_key: 's2', _type: 'span', text: 'text 2'}],
      markDefs: [],
    }
    const blocks = [b0, b1, b2]
    const walk = walkPath(snapshotOf(blocks), [3])

    expect(walk).toEqual({
      status: 'missing',
      nodes: [],
      siblings: blocks,
      segmentIndex: 0,
    })
  })

  test('a span index past the end is missing with the block walked', () => {
    const s0 = {_key: 's0', _type: 'span', text: 'a'}
    const s1 = {_key: 's1', _type: 'span', text: 'b'}
    const s2 = {_key: 's2', _type: 'span', text: 'c'}
    const b0 = {
      _key: 'b0',
      _type: 'block',
      children: [s0, s1, s2],
      markDefs: [],
    }
    const blocks = [b0]
    const walk = walkPath(snapshotOf(blocks), [0, 'children', 3])

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.segmentIndex).toEqual(2)
    expect(walk.siblings).toEqual([s0, s1, s2])
    expect(walk.nodes.map((n) => n.node)).toEqual([b0])
  })

  test('negative indexes count from the end', () => {
    const s0 = {_key: 's0', _type: 'span', text: 'a'}
    const s1 = {_key: 's1', _type: 'span', text: 'b'}
    const s2 = {_key: 's2', _type: 'span', text: 'c'}
    const b0 = {
      _key: 'b0',
      _type: 'block',
      children: [s0, s1, s2],
      markDefs: [],
    }
    const blocks = [b0]
    const walk = walkPath(snapshotOf(blocks), [-1, 'children', -1])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: b0,
        path: [{_key: 'b0'}],
        segmentIndex: 0,
        index: 0,
        siblings: blocks,
        container: undefined,
        children: {
          children: [s0, s1, s2],
          fieldName: 'children',
          parent: undefined,
        },
      },
      {
        node: s2,
        path: [{_key: 'b0'}, 'children', {_key: 's2'}],
        segmentIndex: 2,
        index: 2,
        siblings: [s0, s1, s2],
        container: undefined,
        children: undefined,
      },
    ])
  })

  test('a block index map entry pointing at the wrong index falls back to a scan', () => {
    const b0 = {
      _key: 'b0',
      _type: 'block',
      children: [{_key: 's0', _type: 'span', text: 'text 0'}],
      markDefs: [],
    }
    const b1 = {
      _key: 'b1',
      _type: 'block',
      children: [{_key: 's1', _type: 'span', text: 'text 1'}],
      markDefs: [],
    }
    const b2 = {
      _key: 'b2',
      _type: 'block',
      children: [{_key: 's2', _type: 'span', text: 'text 2'}],
      markDefs: [],
    }
    const blocks = [b0, b1, b2]
    const snapshot = snapshotOf(blocks)
    const indexMap = new Map(snapshot.indexMap)
    indexMap.set('[_key=="b2"]', 0)
    const walk = walkPath({...snapshot, indexMap}, [{_key: 'b2'}])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: b2,
        path: [{_key: 'b2'}],
        segmentIndex: 0,
        index: 2,
        siblings: blocks,
        container: undefined,
        children: {
          children: b2.children,
          fieldName: 'children',
          parent: undefined,
        },
      },
    ])
  })
})

describe('walkPath inside a callout', () => {
  test('a full span path is found with every node', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: callout,
        path: [{_key: 'c0'}],
        segmentIndex: 0,
        index: 0,
        siblings: value,
        container: undefined,
        children: {
          children: [block],
          fieldName: 'content',
          parent: calloutContainer,
        },
      },
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
        siblings: [block],
        container: calloutContainer,
        children: {
          children: [fooSpan, barSpan],
          fieldName: 'children',
          parent: undefined,
        },
      },
      {
        node: fooSpan,
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        segmentIndex: 4,
        index: 0,
        siblings: [fooSpan, barSpan],
        container: undefined,
        children: undefined,
      },
    ])
  })

  test('a full block path is found with the block as the last node', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'b0'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: callout,
        path: [{_key: 'c0'}],
        segmentIndex: 0,
        index: 0,
        siblings: value,
        container: undefined,
        children: {
          children: [block],
          fieldName: 'content',
          parent: calloutContainer,
        },
      },
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
        siblings: [block],
        container: calloutContainer,
        children: {
          children: [fooSpan, barSpan],
          fieldName: 'children',
          parent: undefined,
        },
      },
    ])
  })

  test('an indexed span path is found at the keyed path', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [0, 'content', 0, 'children', 0])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: callout, path: [{_key: 'c0'}], segmentIndex: 0, index: 0},
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
      },
      {
        node: fooSpan,
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        segmentIndex: 4,
        index: 0,
      },
    ])
  })

  test('a mark definition path is found with the data path as the rest', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'b0'},
      'markDefs',
      {_key: 'l0'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['markDefs', {_key: 'l0'}])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: callout, path: [{_key: 'c0'}], segmentIndex: 0, index: 0},
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
      },
    ])
  })

  test('a data path inside a span is found with the data path as the rest', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
      'marks',
      0,
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['marks', 0])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: callout, path: [{_key: 'c0'}], segmentIndex: 0, index: 0},
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
      },
      {
        node: fooSpan,
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        segmentIndex: 4,
        index: 0,
      },
    ])
  })

  test('a missing span key is missing at the span segment, with the spans searched', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'b0'},
      'children',
      {_key: 'missing-span'},
    ])

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.segmentIndex).toEqual(4)
    expect(walk.siblings).toEqual([fooSpan, barSpan])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: callout, path: [{_key: 'c0'}], segmentIndex: 0, index: 0},
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
      },
    ])
  })

  test('a missing block key is missing at the block segment', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'missing-block'},
      'children',
      {_key: 's0'},
    ])

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.segmentIndex).toEqual(2)
    expect(walk.siblings).toEqual([block])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: callout, path: [{_key: 'c0'}], segmentIndex: 0, index: 0},
    ])
  })

  test('a missing top-level key is missing at the first segment', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'missing-top-level'},
      'content',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.segmentIndex).toEqual(0)
    expect(walk.siblings).toBe(value)
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([])
  })

  test('a compact span path (keyed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'b0'},
      {_key: 's0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (indexed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [0, 'content', 0, 0])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (keyed then indexed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (indexed then keyed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [0, 'content', 0, {_key: 's0'}])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing key then indexed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'missing-block'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing block prefix) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'missing-block'},
      'children',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing container after a missing text block) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'missing-block'},
      'children',
      {_key: 'missing-container'},
      'content',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing container prefix) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'missing-block'},
      'content',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact annotation path (keyed, with a compact block prefix) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'b0'},
      {_key: 's0'},
      'markDefs',
      {_key: 'l0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('an index after an annotation key is found with the data path as the rest', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'b0'},
      'markDefs',
      {_key: 'l0'},
      0,
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['markDefs', {_key: 'l0'}, 0])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: callout, path: [{_key: 'c0'}], segmentIndex: 0, index: 0},
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
      },
    ])
  })

  test('a compact pair after a missing key is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'missing-block'},
      'children',
      {_key: 's0'},
      {_key: 'other'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact pair after the found node is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
      0,
      1,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact pair after a field name inside the container field is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const block = {_key: 'b0', _type: 'block', children: [fooSpan]}
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [0, 'content', 'foo', 0, 0])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a leading field name is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      'children',
      {_key: 'c0'},
      'content',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (keyed, missing only the container field) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]

    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (indexed, missing only the container field) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]

    const walk = walkPath(snapshotOf(value), [0, 0, 'children', 0])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a middle block is found at its index', () => {
    const b0 = {
      _key: 'b0',
      _type: 'block',
      children: [{_key: 's0', _type: 'span', text: 'text 0'}],
      markDefs: [],
    }
    const b1 = {
      _key: 'b1',
      _type: 'block',
      children: [{_key: 's1', _type: 'span', text: 'text 1'}],
      markDefs: [],
    }
    const b2 = {
      _key: 'b2',
      _type: 'block',
      children: [{_key: 's2', _type: 'span', text: 'text 2'}],
      markDefs: [],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [b0, b1, b2]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'b1'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: callout,
        path: [{_key: 'c0'}],
        segmentIndex: 0,
        index: 0,
        siblings: value,
        container: undefined,
        children: {
          children: [b0, b1, b2],
          fieldName: 'content',
          parent: calloutContainer,
        },
      },
      {
        node: b1,
        path: [{_key: 'c0'}, 'content', {_key: 'b1'}],
        segmentIndex: 2,
        index: 1,
        siblings: [b0, b1, b2],
        container: calloutContainer,
        children: {
          children: b1.children,
          fieldName: 'children',
          parent: undefined,
        },
      },
    ])
  })

  test('a negative index counts from the end', () => {
    const b0 = {
      _key: 'b0',
      _type: 'block',
      children: [{_key: 's0', _type: 'span', text: 'text 0'}],
      markDefs: [],
    }
    const b1 = {
      _key: 'b1',
      _type: 'block',
      children: [{_key: 's1', _type: 'span', text: 'text 1'}],
      markDefs: [],
    }
    const b2 = {
      _key: 'b2',
      _type: 'block',
      children: [{_key: 's2', _type: 'span', text: 'text 2'}],
      markDefs: [],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [b0, b1, b2]}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [0, 'content', -1])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: callout,
        path: [{_key: 'c0'}],
        segmentIndex: 0,
        index: 0,
        siblings: value,
        container: undefined,
        children: {
          children: [b0, b1, b2],
          fieldName: 'content',
          parent: calloutContainer,
        },
      },
      {
        node: b2,
        path: [{_key: 'c0'}, 'content', {_key: 'b2'}],
        segmentIndex: 2,
        index: 2,
        siblings: [b0, b1, b2],
        container: calloutContainer,
        children: {
          children: b2.children,
          fieldName: 'children',
          parent: undefined,
        },
      },
    ])
  })

  test('a block index map entry pointing at the wrong index falls back to a scan', () => {
    const b0 = {
      _key: 'b0',
      _type: 'block',
      children: [{_key: 's0', _type: 'span', text: 'text 0'}],
      markDefs: [],
    }
    const b1 = {
      _key: 'b1',
      _type: 'block',
      children: [{_key: 's1', _type: 'span', text: 'text 1'}],
      markDefs: [],
    }
    const b2 = {
      _key: 'b2',
      _type: 'block',
      children: [{_key: 's2', _type: 'span', text: 'text 2'}],
      markDefs: [],
    }
    const callout = {_key: 'c0', _type: 'callout', content: [b0, b1, b2]}
    const value = [callout]
    const snapshot = snapshotOf(value)
    const indexMap = new Map(snapshot.indexMap)
    indexMap.set('[_key=="c0"].content[_key=="b2"]', 0)
    const walk = walkPath({...snapshot, indexMap}, [
      {_key: 'c0'},
      'content',
      {_key: 'b2'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: callout,
        path: [{_key: 'c0'}],
        segmentIndex: 0,
        index: 0,
        siblings: value,
        container: undefined,
        children: {
          children: [b0, b1, b2],
          fieldName: 'content',
          parent: calloutContainer,
        },
      },
      {
        node: b2,
        path: [{_key: 'c0'}, 'content', {_key: 'b2'}],
        segmentIndex: 2,
        index: 2,
        siblings: [b0, b1, b2],
        container: calloutContainer,
        children: {
          children: b2.children,
          fieldName: 'children',
          parent: undefined,
        },
      },
    ])
  })
})

describe('walkPath inside a callout inside a callout', () => {
  test('a full span path is found with every node', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: outer,
        path: [{_key: 'c0'}],
        segmentIndex: 0,
        index: 0,
        siblings: value,
        container: undefined,
        children: {
          children: [inner],
          fieldName: 'content',
          parent: calloutContainer,
        },
      },
      {
        node: inner,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}],
        segmentIndex: 2,
        index: 0,
        siblings: [inner],
        container: calloutContainer,
        children: {
          children: [block],
          fieldName: 'content',
          parent: calloutContainer,
        },
      },
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}, 'content', {_key: 'b0'}],
        segmentIndex: 4,
        index: 0,
        siblings: [block],
        container: calloutContainer,
        children: {
          children: [fooSpan, barSpan],
          fieldName: 'children',
          parent: undefined,
        },
      },
      {
        node: fooSpan,
        path: [
          {_key: 'c0'},
          'content',
          {_key: 'c1'},
          'content',
          {_key: 'b0'},
          'children',
          {_key: 's0'},
        ],
        segmentIndex: 6,
        index: 0,
        siblings: [fooSpan, barSpan],
        container: undefined,
        children: undefined,
      },
    ])
  })

  test('a full block path is found with the block as the last node', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: outer,
        path: [{_key: 'c0'}],
        segmentIndex: 0,
        index: 0,
        siblings: value,
        container: undefined,
        children: {
          children: [inner],
          fieldName: 'content',
          parent: calloutContainer,
        },
      },
      {
        node: inner,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}],
        segmentIndex: 2,
        index: 0,
        siblings: [inner],
        container: calloutContainer,
        children: {
          children: [block],
          fieldName: 'content',
          parent: calloutContainer,
        },
      },
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}, 'content', {_key: 'b0'}],
        segmentIndex: 4,
        index: 0,
        siblings: [block],
        container: calloutContainer,
        children: {
          children: [fooSpan, barSpan],
          fieldName: 'children',
          parent: undefined,
        },
      },
    ])
  })

  test('an indexed span path is found at the keyed path', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      0,
      'content',
      0,
      'content',
      0,
      'children',
      0,
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: outer, path: [{_key: 'c0'}], segmentIndex: 0, index: 0},
      {
        node: inner,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}],
        segmentIndex: 2,
        index: 0,
      },
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}, 'content', {_key: 'b0'}],
        segmentIndex: 4,
        index: 0,
      },
      {
        node: fooSpan,
        path: [
          {_key: 'c0'},
          'content',
          {_key: 'c1'},
          'content',
          {_key: 'b0'},
          'children',
          {_key: 's0'},
        ],
        segmentIndex: 6,
        index: 0,
      },
    ])
  })

  test('a mark definition path is found with the data path as the rest', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
      'markDefs',
      {_key: 'l0'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['markDefs', {_key: 'l0'}])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: outer, path: [{_key: 'c0'}], segmentIndex: 0, index: 0},
      {
        node: inner,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}],
        segmentIndex: 2,
        index: 0,
      },
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}, 'content', {_key: 'b0'}],
        segmentIndex: 4,
        index: 0,
      },
    ])
  })

  test('a data path inside a span is found with the data path as the rest', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
      'marks',
      0,
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['marks', 0])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: outer, path: [{_key: 'c0'}], segmentIndex: 0, index: 0},
      {
        node: inner,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}],
        segmentIndex: 2,
        index: 0,
      },
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}, 'content', {_key: 'b0'}],
        segmentIndex: 4,
        index: 0,
      },
      {
        node: fooSpan,
        path: [
          {_key: 'c0'},
          'content',
          {_key: 'c1'},
          'content',
          {_key: 'b0'},
          'children',
          {_key: 's0'},
        ],
        segmentIndex: 6,
        index: 0,
      },
    ])
  })

  test('a missing span key is missing at the span segment, with the spans searched', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
      'children',
      {_key: 'missing-span'},
    ])

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.segmentIndex).toEqual(6)
    expect(walk.siblings).toEqual([fooSpan, barSpan])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: outer, path: [{_key: 'c0'}], segmentIndex: 0, index: 0},
      {
        node: inner,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}],
        segmentIndex: 2,
        index: 0,
      },
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}, 'content', {_key: 'b0'}],
        segmentIndex: 4,
        index: 0,
      },
    ])
  })

  test('a missing block key is missing at the block segment', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'missing-block'},
      'children',
      {_key: 's0'},
    ])

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.segmentIndex).toEqual(4)
    expect(walk.siblings).toEqual([block])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: outer, path: [{_key: 'c0'}], segmentIndex: 0, index: 0},
      {
        node: inner,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}],
        segmentIndex: 2,
        index: 0,
      },
    ])
  })

  test('a missing top-level key is missing at the first segment', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'missing-top-level'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.segmentIndex).toEqual(0)
    expect(walk.siblings).toBe(value)
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([])
  })

  test('a compact span path (keyed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
      {_key: 's0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (indexed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [0, 'content', 0, 'content', 0, 0])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (keyed then indexed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (indexed then keyed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      0,
      'content',
      0,
      'content',
      0,
      {_key: 's0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing key then indexed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'missing-block'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing block prefix) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'missing-block'},
      'children',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing container after a missing text block) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'missing-block'},
      'children',
      {_key: 'missing-container'},
      'content',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing container prefix) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'missing-block'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact annotation path (keyed, with a compact block prefix) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
      {_key: 's0'},
      'markDefs',
      {_key: 'l0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('an index after an annotation key is found with the data path as the rest', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
      'markDefs',
      {_key: 'l0'},
      0,
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['markDefs', {_key: 'l0'}, 0])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: outer, path: [{_key: 'c0'}], segmentIndex: 0, index: 0},
      {
        node: inner,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}],
        segmentIndex: 2,
        index: 0,
      },
      {
        node: block,
        path: [{_key: 'c0'}, 'content', {_key: 'c1'}, 'content', {_key: 'b0'}],
        segmentIndex: 4,
        index: 0,
      },
    ])
  })

  test('a compact pair after a missing key is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'missing-block'},
      'children',
      {_key: 's0'},
      {_key: 'other'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact pair after the found node is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
      0,
      1,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a leading field name is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]
    const walk = walkPath(snapshotOf(value), [
      'children',
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (keyed, missing only the outer container field) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]

    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      {_key: 'c1'},
      'content',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (indexed, missing only the outer container field) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]

    const walk = walkPath(snapshotOf(value), [
      0,
      0,
      'content',
      0,
      'children',
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (keyed, missing only the inner container field) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]

    const walk = walkPath(snapshotOf(value), [
      {_key: 'c0'},
      'content',
      {_key: 'c1'},
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (indexed, missing only the inner container field) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const inner = {_key: 'c1', _type: 'callout', content: [block]}
    const outer = {_key: 'c0', _type: 'callout', content: [inner]}
    const value = [outer]

    const walk = walkPath(snapshotOf(value), [
      0,
      'content',
      0,
      0,
      'children',
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })
})

describe('walkPath inside a field with its own sub-schema', () => {
  test('a full span path is found with every node', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: note,
        path: [{_key: 'n0'}],
        segmentIndex: 0,
        index: 0,
        siblings: value,
        container: undefined,
        children: {
          children: [block],
          fieldName: 'body',
          parent: noteContainer,
        },
      },
      {
        node: block,
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
        siblings: [block],
        container: noteContainer,
        children: {
          children: [fooSpan, barSpan],
          fieldName: 'children',
          parent: undefined,
        },
      },
      {
        node: fooSpan,
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        segmentIndex: 4,
        index: 0,
        siblings: [fooSpan, barSpan],
        container: undefined,
        children: undefined,
      },
    ])
  })

  test('a full block path is found with the block as the last node', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'b0'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: note,
        path: [{_key: 'n0'}],
        segmentIndex: 0,
        index: 0,
        siblings: value,
        container: undefined,
        children: {
          children: [block],
          fieldName: 'body',
          parent: noteContainer,
        },
      },
      {
        node: block,
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
        siblings: [block],
        container: noteContainer,
        children: {
          children: [fooSpan, barSpan],
          fieldName: 'children',
          parent: undefined,
        },
      },
    ])
  })

  test('an indexed span path is found at the keyed path', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [0, 'body', 0, 'children', 0])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: note, path: [{_key: 'n0'}], segmentIndex: 0, index: 0},
      {
        node: block,
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
      },
      {
        node: fooSpan,
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        segmentIndex: 4,
        index: 0,
      },
    ])
  })

  test('a mark definition path is found with the data path as the rest', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'b0'},
      'markDefs',
      {_key: 'l0'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['markDefs', {_key: 'l0'}])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: note, path: [{_key: 'n0'}], segmentIndex: 0, index: 0},
      {
        node: block,
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
      },
    ])
  })

  test('a data path inside a span is found with the data path as the rest', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
      'marks',
      0,
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['marks', 0])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: note, path: [{_key: 'n0'}], segmentIndex: 0, index: 0},
      {
        node: block,
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
      },
      {
        node: fooSpan,
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        segmentIndex: 4,
        index: 0,
      },
    ])
  })

  test('a missing span key is missing at the span segment, with the spans searched', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'b0'},
      'children',
      {_key: 'missing-span'},
    ])

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.segmentIndex).toEqual(4)
    expect(walk.siblings).toEqual([fooSpan, barSpan])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: note, path: [{_key: 'n0'}], segmentIndex: 0, index: 0},
      {
        node: block,
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
      },
    ])
  })

  test('a missing block key is missing at the block segment', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'missing-block'},
      'children',
      {_key: 's0'},
    ])

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.segmentIndex).toEqual(2)
    expect(walk.siblings).toEqual([block])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([{node: note, path: [{_key: 'n0'}], segmentIndex: 0, index: 0}])
  })

  test('a missing top-level key is missing at the first segment', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'missing-top-level'},
      'body',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.segmentIndex).toEqual(0)
    expect(walk.siblings).toBe(value)
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([])
  })

  test('a compact span path (keyed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'b0'},
      {_key: 's0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (indexed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [0, 'body', 0, 0])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (keyed then indexed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (indexed then keyed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [0, 'body', 0, {_key: 's0'}])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing key then indexed) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'missing-block'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing block prefix) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'missing-block'},
      'children',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing container after a missing text block) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'missing-block'},
      'children',
      {_key: 'missing-container'},
      'content',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (missing container prefix) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'missing-block'},
      'body',
      {_key: 'b0'},
      0,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact annotation path (keyed, with a compact block prefix) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'b0'},
      {_key: 's0'},
      'markDefs',
      {_key: 'l0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('an index after an annotation key is found with the data path as the rest', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'b0'},
      'markDefs',
      {_key: 'l0'},
      0,
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual(['markDefs', {_key: 'l0'}, 0])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
      })),
    ).toEqual([
      {node: note, path: [{_key: 'n0'}], segmentIndex: 0, index: 0},
      {
        node: block,
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}],
        segmentIndex: 2,
        index: 0,
      },
    ])
  })

  test('a compact pair after a missing key is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'missing-block'},
      'children',
      {_key: 's0'},
      {_key: 'other'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact pair after the found node is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      'body',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
      0,
      1,
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a leading field name is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]
    const walk = walkPath(snapshotOf(value), [
      'children',
      {_key: 'n0'},
      'body',
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (keyed, missing only the container field) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]

    const walk = walkPath(snapshotOf(value), [
      {_key: 'n0'},
      {_key: 'b0'},
      'children',
      {_key: 's0'},
    ])

    expect(walk).toEqual({status: 'invalid'})
  })

  test('a compact span path (indexed, missing only the container field) is invalid', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const barSpan = {_key: 's1', _type: 'span', text: 'bar'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan, barSpan],
      markDefs: [link],
    }
    const note = {_key: 'n0', _type: 'note', body: [block]}
    const value = [note]

    const walk = walkPath(snapshotOf(value), [0, 0, 'children', 0])

    expect(walk).toEqual({status: 'invalid'})
  })
})

test('cached keys equal serialized paths through null fields and indexes', () => {
  const keyGenerator = createTestKeyGenerator()
  const containerKey = keyGenerator()
  const blockKey = keyGenerator()
  const schema = compileSchema({
    blockObjects: [
      {
        name: 'callout',
        fields: [{name: 'null', type: 'array', of: [{type: 'block'}]}],
      },
    ],
  })
  const containers = resolveContainers(schema, [
    defineContainer({type: 'callout', arrayField: 'null'}),
  ])
  const value = [
    {
      _type: 'callout',
      _key: containerKey,
      null: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', text: 'foo'}],
        },
      ],
    },
  ]
  const indexMap = new IndexMap()
  buildIndexMaps({schema, containers, value}, {indexMap})
  const mapGet = vi.spyOn(indexMap, 'get')
  const walk = walkPath({context: {schema, containers, value}, indexMap}, [
    {_key: containerKey},
    'null',
    {_key: blockKey},
    'children',
    0,
  ])
  expect(mapGet.mock.calls).toEqual([
    ['[_key=="k0"]'],
    ['[_key=="k0"]["null"][_key=="k1"]'],
  ])
  expect(walk.status).toEqual('found')
  if (walk.status !== 'found') {
    return
  }
  expect(walk.nodes.map((node) => Reflect.get(node, 'key'))).toEqual(
    walk.nodes.map((node) => serializePath(node.path)),
  )
  expect(walk.nodes.map((node) => Reflect.get(node, 'key'))).toEqual([
    '[_key=="k0"]',
    '[_key=="k0"]["null"][_key=="k1"]',
    '[_key=="k0"]["null"][_key=="k1"].children[0]',
  ])
})

describe('walkPath with siblings that share a key', () => {
  test('a later sibling with the same key gets its index in its path and serialized key', () => {
    const keyGenerator = createTestKeyGenerator()
    const duplicateKey = keyGenerator()
    const fooBlock = {_key: duplicateKey, _type: 'block', children: []}
    const barSpan = {_key: keyGenerator(), _type: 'span', text: 'bar'}
    const barBlock = {_key: duplicateKey, _type: 'block', children: [barSpan]}
    const walk = walkPath(snapshotOf([fooBlock, barBlock]), [
      1,
      'children',
      {_key: 'k1'},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(
      walk.nodes.map((node) => ({
        path: node.path,
        key: Reflect.get(node, 'key'),
      })),
    ).toEqual([
      {path: [1], key: '[1]'},
      {path: [1, 'children', {_key: 'k1'}], key: '[1].children[_key=="k1"]'},
    ])
  })
})

describe('walkPath inside a field that renames the text block', () => {
  test('a node with the renamed name walks as a text block, with its spans as children', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema({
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
    })
    const containers = resolveContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const span = {_key: spanKey, _type: 'span', text: 'foo'}
    const block = {_key: blockKey, _type: 'paragraph', children: [span]}
    const callout = {_key: calloutKey, _type: 'callout', content: [block]}
    const value = [callout]
    const indexMap = new IndexMap()
    buildIndexMaps({schema, containers, value}, {indexMap})

    const walk = walkPath({context: {schema, containers, value}, indexMap}, [
      {_key: calloutKey},
      'content',
      {_key: blockKey},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(
      walk.nodes.map((node) => ({
        node: node.node,
        kind: node.kind,
        path: node.path,
        children: node.children,
      })),
    ).toEqual([
      {
        node: callout,
        kind: 'object',
        path: [{_key: 'k0'}],
        children: {
          children: [block],
          fieldName: 'content',
          parent: containers.get('callout'),
        },
      },
      {
        node: block,
        kind: 'text block',
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
        children: {
          children: [span],
          fieldName: 'children',
          parent: undefined,
        },
      },
    ])
  })

  test('a node with the root block name walks as an object, with no children', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema({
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
    })
    const containers = resolveContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const span = {_key: spanKey, _type: 'span', text: 'foo'}
    const block = {_key: blockKey, _type: 'block', children: [span]}
    const callout = {_key: calloutKey, _type: 'callout', content: [block]}
    const value = [callout]
    const indexMap = new IndexMap()
    buildIndexMaps({schema, containers, value}, {indexMap})

    const walk = walkPath({context: {schema, containers, value}, indexMap}, [
      {_key: calloutKey},
      'content',
      {_key: blockKey},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(
      walk.nodes.map((node) => ({
        node: node.node,
        kind: node.kind,
        path: node.path,
        children: node.children,
      })),
    ).toEqual([
      {
        node: callout,
        kind: 'object',
        path: [{_key: 'k0'}],
        children: {
          children: [block],
          fieldName: 'content',
          parent: containers.get('callout'),
        },
      },
      {
        node: block,
        kind: 'object',
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
        children: undefined,
      },
    ])
  })
})

describe('walkPath inside a field that declares no text block', () => {
  test('a node with the root block name walks as an object, with no children', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [{name: 'content', type: 'array', of: [{type: 'image'}]}],
        },
        {name: 'image', fields: [{name: 'url', type: 'string'}]},
      ],
    })
    const containers = resolveContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const span = {_key: spanKey, _type: 'span', text: 'foo'}
    const block = {_key: blockKey, _type: 'block', children: [span]}
    const callout = {_key: calloutKey, _type: 'callout', content: [block]}
    const value = [callout]
    const indexMap = new IndexMap()
    buildIndexMaps({schema, containers, value}, {indexMap})

    const walk = walkPath({context: {schema, containers, value}, indexMap}, [
      {_key: calloutKey},
      'content',
      {_key: blockKey},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(
      walk.nodes.map((node) => ({
        node: node.node,
        kind: node.kind,
        path: node.path,
        children: node.children,
      })),
    ).toEqual([
      {
        node: callout,
        kind: 'object',
        path: [{_key: 'k0'}],
        children: {
          children: [block],
          fieldName: 'content',
          parent: containers.get('callout'),
        },
      },
      {
        node: block,
        kind: 'object',
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
        children: undefined,
      },
    ])
  })
})

describe('walkPath inside a field with a plain text block', () => {
  test('a node with the root block name walks as a text block, with its spans as children', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema({
      blockObjects: [
        {
          name: 'callout',
          fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    })
    const containers = resolveContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const span = {_key: spanKey, _type: 'span', text: 'foo'}
    const block = {_key: blockKey, _type: 'block', children: [span]}
    const callout = {_key: calloutKey, _type: 'callout', content: [block]}
    const value = [callout]
    const indexMap = new IndexMap()
    buildIndexMaps({schema, containers, value}, {indexMap})

    const walk = walkPath({context: {schema, containers, value}, indexMap}, [
      {_key: calloutKey},
      'content',
      {_key: blockKey},
    ])

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(
      walk.nodes.map((node) => ({
        node: node.node,
        kind: node.kind,
        path: node.path,
        children: node.children,
      })),
    ).toEqual([
      {
        node: callout,
        kind: 'object',
        path: [{_key: 'k0'}],
        children: {
          children: [block],
          fieldName: 'content',
          parent: containers.get('callout'),
        },
      },
      {
        node: block,
        kind: 'text block',
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
        children: {
          children: [span],
          fieldName: 'children',
          parent: undefined,
        },
      },
    ])
  })
})

describe('walkPath with a childField', () => {
  test('a mark definition is a walked node when the child field follows the path', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const link = {_key: 'l0', _type: 'link', href: 'https://a'}
    const block = {
      _key: 'b0',
      _type: 'block',
      children: [fooSpan],
      markDefs: [link],
    }
    const value = [block]
    const walk = walkPath(
      snapshotOf(value),
      [{_key: 'b0'}, 'markDefs', {_key: 'l0'}],
      {
        childField: (node, pathField) =>
          pathField !== undefined &&
          Array.isArray((node.node as Record<string, unknown>)[pathField])
            ? {name: pathField}
            : undefined,
      },
    )

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.rest).toEqual([])
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        kind: n.kind,
        path: n.path,
        segmentIndex: n.segmentIndex,
        index: n.index,
        siblings: n.siblings,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: block,
        kind: undefined,
        path: [{_key: 'b0'}],
        segmentIndex: 0,
        index: 0,
        siblings: value,
        container: undefined,
        children: {children: [link], fieldName: 'markDefs', parent: undefined},
      },
      {
        node: link,
        kind: undefined,
        path: [{_key: 'b0'}, 'markDefs', {_key: 'l0'}],
        segmentIndex: 2,
        index: 0,
        siblings: [link],
        container: undefined,
        children: undefined,
      },
    ])
  })

  test('every node has no kind, where the same walk without a childField has one', () => {
    const fooSpan = {_key: 's0', _type: 'span', text: 'foo'}
    const block = {_key: 'b0', _type: 'block', children: [fooSpan]}
    const value = [block]
    const path = [{_key: 'b0'}, 'children', {_key: 's0'}]
    const walk = walkPath(snapshotOf(value), path, {
      childField: (_node, pathField) =>
        pathField === undefined ? undefined : {name: pathField},
    })
    const schemaWalk = walkPath(snapshotOf(value), path)

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.nodes.map((n) => n.kind)).toEqual([undefined, undefined])
    expect(schemaWalk.status).toEqual('found')
    if (schemaWalk.status !== 'found') {
      return
    }
    expect(schemaWalk.nodes.map((n) => n.kind)).toEqual(['text block', 'span'])
  })

  test('the parent the child field returns is the container of the nodes inside', () => {
    const block = {_key: 'b0', _type: 'block', children: []}
    const callout = {_key: 'c0', _type: 'callout', content: [block]}
    const value = [callout]
    const walk = walkPath<{type: string}>(
      snapshotOf(value),
      [{_key: 'c0'}, 'content', {_key: 'b0'}],
      {
        childField: (node) =>
          node.node._type === 'callout'
            ? {name: 'content', parent: {type: 'callout'}}
            : undefined,
      },
    )

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(
      walk.nodes.map((n) => ({
        node: n.node,
        container: n.container,
        children: n.children,
      })),
    ).toEqual([
      {
        node: callout,
        container: undefined,
        children: {
          children: [block],
          fieldName: 'content',
          parent: {type: 'callout'},
        },
      },
      {node: block, container: {type: 'callout'}, children: undefined},
    ])
  })

  test('a child field naming an absent field holds no children, so the node under it is missing', () => {
    const callout = {_key: 'c0', _type: 'callout'}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [{_key: 'c0'}, 'content', 0], {
      childField: () => ({name: 'content'}),
    })

    expect(walk.status).toEqual('missing')
    if (walk.status !== 'missing') {
      return
    }
    expect(walk.siblings).toEqual([])
    expect(walk.segmentIndex).toEqual(2)
    expect(walk.nodes.map((n) => n.node)).toEqual([callout])
  })

  test('a child field naming a field that is not an array holds no children', () => {
    const callout = {_key: 'c0', _type: 'callout', content: 'foo'}
    const value = [callout]
    const walk = walkPath(snapshotOf(value), [{_key: 'c0'}], {
      childField: () => ({name: 'content'}),
    })

    expect(walk.status).toEqual('found')
    if (walk.status !== 'found') {
      return
    }
    expect(walk.nodes.map((n) => n.children)).toEqual([
      {children: [], fieldName: 'content', parent: undefined},
    ])
  })
})

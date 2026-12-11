import {
  compileSchema,
  defineSchema,
  isSpan,
  type PortableTextSpan,
} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import type {Path} from '../engine/interfaces/path'
import type {TextDirection} from '../engine/types/types'
import {pathContains} from '../path-contains'
import {serializePath} from '../paths/serialize-path'
import {comparePoints} from './compare-points'
import {getNearestSpan} from './get-nearest-span'
import {getNodes} from './get-nodes'
import {createNodeTraversalTestbed} from './node-traversal-testbed'
import type {TraversalSnapshot} from './traversal-snapshot'

describe(getNearestSpan.name, () => {
  const testbed = createNodeTraversalTestbed()

  test('equals the document scan for every node path in the testbed', () => {
    for (const {path} of getNodes(testbed.snapshot)) {
      expect(
        getNearestSpan(testbed.snapshot, path, {direction: 'backward'}),
        `backward from ${serializePath(path)}`,
      ).toEqual(
        documentScanNearestSpan(testbed.snapshot, path, {
          direction: 'backward',
        }),
      )
      expect(
        getNearestSpan(testbed.snapshot, path, {direction: 'forward'}),
        `forward from ${serializePath(path)}`,
      ).toEqual(
        documentScanNearestSpan(testbed.snapshot, path, {
          direction: 'forward',
        }),
      )
    }
  })

  test('block object between two text blocks', () => {
    expect(
      getNearestSpan(testbed.snapshot, [{_key: 'k4'}], {direction: 'backward'}),
    ).toEqual({
      node: {_key: 'k2', _type: 'span', text: ' world'},
      path: [{_key: 'k3'}, 'children', {_key: 'k2'}],
    })
    expect(
      getNearestSpan(testbed.snapshot, [{_key: 'k4'}], {direction: 'forward'}),
    ).toEqual({
      node: {_key: 'k5', _type: 'span', text: 'second block'},
      path: [{_key: 'k6'}, 'children', {_key: 'k5'}],
    })
  })

  test('the first block skips its own spans', () => {
    expect(
      getNearestSpan(testbed.snapshot, [{_key: 'k3'}], {direction: 'backward'}),
    ).toBeUndefined()
    expect(
      getNearestSpan(testbed.snapshot, [{_key: 'k3'}], {direction: 'forward'}),
    ).toEqual({
      node: {_key: 'k5', _type: 'span', text: 'second block'},
      path: [{_key: 'k6'}, 'children', {_key: 'k5'}],
    })
  })

  test('a nested cell block reaches across container boundaries', () => {
    expect(
      getNearestSpan(
        testbed.snapshot,
        [
          {_key: 'k26'},
          'rows',
          {_key: 'k21'},
          'cells',
          {_key: 'k20'},
          'content',
          {_key: 'k19'},
        ],
        {direction: 'backward'},
      ),
    ).toEqual({
      node: {_key: 'k15', _type: 'span', text: 'b'},
      path: [
        {_key: 'k26'},
        'rows',
        {_key: 'k21'},
        'cells',
        {_key: 'k17'},
        'content',
        {_key: 'k16'},
        'children',
        {_key: 'k15'},
      ],
    })
    expect(
      getNearestSpan(
        testbed.snapshot,
        [
          {_key: 'k26'},
          'rows',
          {_key: 'k21'},
          'cells',
          {_key: 'k20'},
          'content',
          {_key: 'k19'},
        ],
        {direction: 'forward'},
      ),
    ).toEqual({
      node: {_key: 'k22', _type: 'span', text: ''},
      path: [
        {_key: 'k26'},
        'rows',
        {_key: 'k25'},
        'cells',
        {_key: 'k24'},
        'content',
        {_key: 'k23'},
        'children',
        {_key: 'k22'},
      ],
    })
  })

  test('a numeric path addressing a root child', () => {
    expect(
      getNearestSpan(testbed.snapshot, [1], {direction: 'backward'}),
    ).toEqual({
      node: {_key: 'k2', _type: 'span', text: ' world'},
      path: [{_key: 'k3'}, 'children', {_key: 'k2'}],
    })
    expect(
      getNearestSpan(testbed.snapshot, [1], {direction: 'forward'}),
    ).toEqual({
      node: {_key: 'k5', _type: 'span', text: 'second block'},
      path: [{_key: 'k6'}, 'children', {_key: 'k5'}],
    })
  })

  test('a path that names no node returns undefined', () => {
    const missingKey = createTestKeyGenerator('missing-')()

    expect(
      getNearestSpan(
        testbed.snapshot,
        [{_key: 'k6'}, 'children', {_key: missingKey}],
        {direction: 'backward'},
      ),
    ).toBeUndefined()
    expect(
      getNearestSpan(
        testbed.snapshot,
        [{_key: 'k6'}, 'children', {_key: missingKey}],
        {direction: 'forward'},
      ),
    ).toBeUndefined()
  })

  test('a path to an entry that is not an object names no node', () => {
    const keyGenerator = createTestKeyGenerator()
    const block1Key = keyGenerator()
    const fooKey = keyGenerator()
    const block2Key = keyGenerator()
    const barKey = keyGenerator()
    const bazKey = keyGenerator()
    const block3Key = keyGenerator()
    const quxKey = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: compileSchema(defineSchema({})),
        value: [
          {
            _key: block1Key,
            _type: 'block',
            children: [{_key: fooKey, _type: 'span', text: 'foo'}],
          },
          {
            _key: block2Key,
            _type: 'block',
            children: [
              {_key: barKey, _type: 'span', text: 'bar'},
              null,
              42,
              'foo',
              {_key: bazKey, _type: 'span', text: 'baz'},
            ],
          },
          {
            _key: block3Key,
            _type: 'block',
            children: [{_key: quxKey, _type: 'span', text: 'qux'}],
          },
        ],
      },
    })

    for (const index of [1, 2, 3]) {
      expect(
        getNearestSpan(snapshot, [1, 'children', index], {
          direction: 'backward',
        }),
      ).toBeUndefined()
      expect(
        getNearestSpan(snapshot, [1, 'children', index], {
          direction: 'forward',
        }),
      ).toBeUndefined()
    }
  })

  test('a negative index resolves like its positive twin', () => {
    expect(
      getNearestSpan(testbed.snapshot, [-5, 'children', -1], {
        direction: 'backward',
      }),
    ).toEqual({
      node: {_key: 'k0', _type: 'span', text: 'hello ', marks: ['mark1']},
      path: [{_key: 'k3'}, 'children', {_key: 'k0'}],
    })
    expect(
      getNearestSpan(testbed.snapshot, [0, 'children', 2], {
        direction: 'backward',
      }),
    ).toEqual({
      node: {_key: 'k0', _type: 'span', text: 'hello ', marks: ['mark1']},
      path: [{_key: 'k3'}, 'children', {_key: 'k0'}],
    })
    expect(
      getNearestSpan(testbed.snapshot, [-5, 'children', -1], {
        direction: 'forward',
      }),
    ).toEqual({
      node: {_key: 'k5', _type: 'span', text: 'second block'},
      path: [{_key: 'k6'}, 'children', {_key: 'k5'}],
    })
    expect(
      getNearestSpan(testbed.snapshot, [0, 'children', 2], {
        direction: 'forward',
      }),
    ).toEqual({
      node: {_key: 'k5', _type: 'span', text: 'second block'},
      path: [{_key: 'k6'}, 'children', {_key: 'k5'}],
    })
  })

  test('a path ending in data anchors on the node that owns the data', () => {
    expect(
      getNearestSpan(
        testbed.snapshot,
        [{_key: 'k3'}, 'children', {_key: 'k2'}, 'text'],
        {direction: 'backward'},
      ),
    ).toEqual({
      node: {_key: 'k0', _type: 'span', text: 'hello ', marks: ['mark1']},
      path: [{_key: 'k3'}, 'children', {_key: 'k0'}],
    })
    expect(
      getNearestSpan(
        testbed.snapshot,
        [{_key: 'k3'}, 'markDefs', {_key: 'mark1'}],
        {direction: 'forward'},
      ),
    ).toEqual({
      node: {_key: 'k5', _type: 'span', text: 'second block'},
      path: [{_key: 'k6'}, 'children', {_key: 'k5'}],
    })
  })

  test('an annotation keyed like a span anchors on the block', () => {
    const keyGenerator = createTestKeyGenerator()
    const span1Key = keyGenerator()
    const span2Key = keyGenerator()
    const span3Key = keyGenerator()
    const block1Key = keyGenerator()
    const block2Key = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: compileSchema(
          defineSchema({
            annotations: [
              {name: 'link', fields: [{name: 'href', type: 'string'}]},
            ],
          }),
        ),
        value: [
          {
            _key: block1Key,
            _type: 'block',
            children: [
              {_key: span1Key, _type: 'span', text: 'foo', marks: []},
              {_key: span2Key, _type: 'span', text: 'bar', marks: [span2Key]},
            ],
            markDefs: [{_key: span2Key, _type: 'link', href: 'https://foo'}],
          },
          {
            _key: block2Key,
            _type: 'block',
            children: [{_key: span3Key, _type: 'span', text: 'baz', marks: []}],
          },
        ],
      },
    })

    expect(
      getNearestSpan(
        snapshot,
        [{_key: block1Key}, 'markDefs', {_key: span2Key}],
        {direction: 'backward'},
      ),
    ).toBeUndefined()
    expect(
      getNearestSpan(
        snapshot,
        [{_key: block1Key}, 'markDefs', {_key: span2Key}],
        {direction: 'forward'},
      ),
    ).toEqual({
      node: {_key: span3Key, _type: 'span', text: 'baz', marks: []},
      path: [{_key: block2Key}, 'children', {_key: span3Key}],
    })
  })

  test('only block objects between the path and the nearest spans', () => {
    const keyGenerator = createTestKeyGenerator()
    const span1Key = keyGenerator()
    const block1Key = keyGenerator()
    const image1Key = keyGenerator()
    const image2Key = keyGenerator()
    const image3Key = keyGenerator()
    const span2Key = keyGenerator()
    const block2Key = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: compileSchema(defineSchema({blockObjects: [{name: 'image'}]})),
        value: [
          {
            _key: block1Key,
            _type: 'block',
            children: [{_key: span1Key, _type: 'span', text: 'foo', marks: []}],
          },
          {_key: image1Key, _type: 'image'},
          {_key: image2Key, _type: 'image'},
          {_key: image3Key, _type: 'image'},
          {
            _key: block2Key,
            _type: 'block',
            children: [{_key: span2Key, _type: 'span', text: 'bar', marks: []}],
          },
        ],
      },
    })

    expect(
      getNearestSpan(snapshot, [{_key: image2Key}], {direction: 'backward'}),
    ).toEqual({
      node: {_key: span1Key, _type: 'span', text: 'foo', marks: []},
      path: [{_key: block1Key}, 'children', {_key: span1Key}],
    })
    expect(
      getNearestSpan(snapshot, [{_key: image2Key}], {direction: 'forward'}),
    ).toEqual({
      node: {_key: span2Key, _type: 'span', text: 'bar', marks: []},
      path: [{_key: block2Key}, 'children', {_key: span2Key}],
    })
  })

  test('a document without spans', () => {
    const keyGenerator = createTestKeyGenerator()
    const image1Key = keyGenerator()
    const image2Key = keyGenerator()
    const image3Key = keyGenerator()
    const snapshot = createTestSnapshot({
      context: {
        schema: compileSchema(defineSchema({blockObjects: [{name: 'image'}]})),
        value: [
          {_key: image1Key, _type: 'image'},
          {_key: image2Key, _type: 'image'},
          {_key: image3Key, _type: 'image'},
        ],
      },
    })

    expect(
      getNearestSpan(snapshot, [{_key: image2Key}], {direction: 'backward'}),
    ).toBeUndefined()
    expect(
      getNearestSpan(snapshot, [{_key: image2Key}], {direction: 'forward'}),
    ).toBeUndefined()
  })
})

/**
 * The whole-document scan `getNearestSpan` answers without, kept as the
 * oracle the anchored walk is checked against.
 */
function documentScanNearestSpan(
  snapshot: TraversalSnapshot,
  path: Path,
  options: {direction: TextDirection},
): {node: PortableTextSpan; path: Path} | undefined {
  let previousSpan: {node: PortableTextSpan; path: Path} | undefined

  for (const {node, path: nodePath} of getNodes(snapshot)) {
    if (!isSpan({schema: snapshot.context.schema}, node)) {
      continue
    }
    if (pathContains(path, nodePath)) {
      continue
    }
    if (
      comparePoints(
        snapshot,
        {path: nodePath, offset: 0},
        {path, offset: 0},
      ) === -1
    ) {
      previousSpan = {node, path: nodePath}
    } else {
      return options.direction === 'forward'
        ? {node, path: nodePath}
        : previousSpan
    }
  }

  return options.direction === 'forward' ? undefined : previousSpan
}

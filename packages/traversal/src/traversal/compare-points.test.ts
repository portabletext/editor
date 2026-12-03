// Keep in sync with `packages/editor/src/traversal/compare-points.test.ts`.
import {describe, expect, test} from 'vitest'
import {comparePoints} from './compare-points'
import {createNodeTraversalTestbed} from './node-traversal-testbed'

describe(comparePoints.name, () => {
  test('orders top-level blocks by their position in the value', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {path: [{_key: testbed.textBlock2._key}], offset: 0},
        {path: [{_key: testbed.image._key}], offset: 0},
      ),
    ).toEqual(1)
  })

  test('a span path with a trailing field name is the span', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {
          path: [
            {_key: testbed.textBlock1._key},
            'children',
            {_key: testbed.span1._key},
            'text',
          ],
          offset: 2,
        },
        {
          path: [
            {_key: testbed.textBlock1._key},
            'children',
            {_key: testbed.span1._key},
          ],
          offset: 2,
        },
      ),
    ).toEqual(0)
  })

  test('returns undefined when a key names no node', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {path: [{_key: 'missing'}], offset: 0},
        {path: [{_key: testbed.textBlock1._key}], offset: 0},
      ),
    ).toEqual(undefined)
    expect(
      comparePoints(
        testbed.snapshot,
        {path: [{_key: testbed.textBlock1._key}], offset: 0},
        {path: [{_key: 'missing'}], offset: 0},
      ),
    ).toEqual(undefined)
  })

  test('returns undefined when a nested key names no node', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {
          path: [
            {_key: testbed.textBlock1._key},
            'children',
            {_key: 'missing'},
          ],
          offset: 0,
        },
        {
          path: [
            {_key: testbed.textBlock1._key},
            'children',
            {_key: testbed.span1._key},
          ],
          offset: 0,
        },
      ),
    ).toEqual(undefined)
  })

  test('returns undefined when an index is past the end', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {path: [99], offset: 0},
        {path: [0], offset: 0},
      ),
    ).toEqual(undefined)
    expect(
      comparePoints(
        testbed.snapshot,
        {path: [5], offset: 0},
        {path: [0], offset: 0},
      ),
    ).toEqual(undefined)
  })

  test('returns undefined when a negative index counts past the start', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {path: [-6], offset: 0},
        {path: [0], offset: 0},
      ),
    ).toEqual(undefined)
  })

  test('returns undefined for the empty path', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {path: [], offset: 0},
        {path: [], offset: 0},
      ),
    ).toEqual(undefined)
  })

  test('a negative index counts from the end', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {path: [-1], offset: 0},
        {path: [0], offset: 0},
      ),
    ).toEqual(1)
    expect(
      comparePoints(
        testbed.snapshot,
        {path: [-5], offset: 0},
        {path: [1], offset: 0},
      ),
    ).toEqual(-1)
  })

  test('orders a keyed segment against an indexed segment by position', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {path: [{_key: testbed.table._key}], offset: 0},
        {path: [0], offset: 0},
      ),
    ).toEqual(1)
    expect(
      comparePoints(
        testbed.snapshot,
        {path: [0], offset: 0},
        {path: [{_key: testbed.table._key}], offset: 0},
      ),
    ).toEqual(-1)
  })

  test('a key and an index naming the same node are the same position', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {
          path: [
            {_key: testbed.textBlock1._key},
            'children',
            {_key: testbed.span2._key},
          ],
          offset: 2,
        },
        {path: [0, 'children', -1], offset: 2},
      ),
    ).toEqual(0)
    expect(
      comparePoints(
        testbed.snapshot,
        {
          path: [
            {_key: testbed.textBlock1._key},
            'children',
            {_key: testbed.span2._key},
          ],
          offset: 1,
        },
        {path: [0, 'children', -1], offset: 2},
      ),
    ).toEqual(-1)
  })

  test('orders mixed keyed and indexed paths inside a container', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {
          path: [
            {_key: testbed.table._key},
            'rows',
            0,
            'cells',
            {_key: testbed.cell2._key},
            'content',
            0,
            'children',
            0,
          ],
          offset: 0,
        },
        {
          path: [
            -1,
            'rows',
            {_key: testbed.row1._key},
            'cells',
            0,
            'content',
            {_key: testbed.cellBlock2._key},
            'children',
            {_key: testbed.cellSpan2._key},
          ],
          offset: 1,
        },
      ),
    ).toEqual(1)
  })

  test('an annotation path means the text block that owns it', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {
          path: [
            {_key: testbed.textBlock1._key},
            'markDefs',
            {_key: testbed.link1._key},
          ],
          offset: 0,
        },
        {path: [{_key: testbed.textBlock1._key}], offset: 0},
      ),
    ).toEqual(0)
    expect(
      comparePoints(
        testbed.snapshot,
        {
          path: [
            {_key: testbed.textBlock1._key},
            'markDefs',
            {_key: testbed.link1._key},
          ],
          offset: 0,
        },
        {
          path: [
            {_key: testbed.textBlock1._key},
            'children',
            {_key: testbed.span2._key},
          ],
          offset: 0,
        },
      ),
    ).toEqual(0)
  })

  test('an annotation path means its text block when the annotation key is missing', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {
          path: [
            {_key: testbed.textBlock1._key},
            'markDefs',
            {_key: 'missing'},
          ],
          offset: 0,
        },
        {
          path: [
            {_key: testbed.textBlock1._key},
            'children',
            {_key: testbed.span1._key},
          ],
          offset: 0,
        },
      ),
    ).toEqual(0)
  })

  test("a path to an entry in a span's `marks` means the span", () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {
          path: [
            {_key: testbed.textBlock1._key},
            'children',
            {_key: testbed.span1._key},
            'marks',
            0,
          ],
          offset: 0,
        },
        {
          path: [
            {_key: testbed.textBlock1._key},
            'children',
            {_key: testbed.span2._key},
          ],
          offset: 0,
        },
      ),
    ).toEqual(-1)
    expect(
      comparePoints(
        testbed.snapshot,
        {
          path: [
            {_key: testbed.textBlock1._key},
            'children',
            {_key: testbed.span1._key},
            'marks',
            0,
          ],
          offset: 0,
        },
        {
          path: [
            {_key: testbed.textBlock1._key},
            'children',
            {_key: testbed.span1._key},
          ],
          offset: 0,
        },
      ),
    ).toEqual(0)
  })

  test('a path with an absent field means the node that owns it', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {path: [{_key: testbed.image._key}, 'caption'], offset: 0},
        {path: [{_key: testbed.image._key}], offset: 0},
      ),
    ).toEqual(0)
    expect(
      comparePoints(
        testbed.snapshot,
        {path: [{_key: testbed.image._key}, 'caption'], offset: 1},
        {path: [{_key: testbed.image._key}], offset: 0},
      ),
    ).toEqual(1)
  })

  test('returns undefined for a compact pair after a field name inside a structural child field', () => {
    const testbed = createNodeTraversalTestbed()

    expect(
      comparePoints(
        testbed.snapshot,
        {
          path: [{_key: testbed.textBlock1._key}, 'children', 'foo', 0, 0],
          offset: 0,
        },
        {path: [{_key: testbed.textBlock1._key}], offset: 0},
      ),
    ).toEqual(undefined)
    expect(
      comparePoints(
        testbed.snapshot,
        {path: [{_key: testbed.table._key}, 'rows', 'foo', 0, 0], offset: 0},
        {path: [{_key: testbed.textBlock1._key}], offset: 0},
      ),
    ).toEqual(undefined)
  })
})

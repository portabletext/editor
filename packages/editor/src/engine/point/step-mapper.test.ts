import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import type {Path} from '../interfaces/path'
import {
  mapPathThroughSteps,
  mapPointThroughStep,
  mapPointThroughSteps,
  type Step,
} from './step-mapper'

describe(mapPointThroughStep.name, () => {
  test('a null point stays null for any step', () => {
    const step: Step = {
      type: 'insert.text',
      path: [{_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 0,
      length: 5,
    }
    expect(mapPointThroughStep(step, null)).toEqual(null)
  })

  describe('insert.text', () => {
    test('shifts the offset forward when the insertion is before it', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 5,
      }
      const step: Step = {
        type: 'insert.text',
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
        length: 3,
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 8,
      })
    })

    test('shifts the offset at the same position with forward affinity', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
      }
      const step: Step = {
        type: 'insert.text',
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
        length: 3,
      }
      expect(mapPointThroughStep(step, point, {affinity: 'forward'})).toEqual({
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 6,
      })
    })

    test('shifts the offset at the same position when no affinity is given', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'insert.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
        length: 3,
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 6,
      })
    })

    test('leaves the offset untouched at the same position with backward affinity', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
      }
      const step: Step = {
        type: 'insert.text',
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
        length: 3,
      }
      expect(mapPointThroughStep(step, point, {affinity: 'backward'})).toBe(
        point,
      )
    })

    test('is a no-op when the insertion is after the offset', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 2,
      }
      const step: Step = {
        type: 'insert.text',
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 5,
        length: 3,
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })

    test('is a no-op on a different path', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 5,
      }
      const step: Step = {
        type: 'insert.text',
        path: [{_key: 'b1'}, 'children', {_key: 's2'}],
        offset: 0,
        length: 3,
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })
  })

  describe('remove.text', () => {
    test('shifts the offset backward', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 5,
      }
      const step: Step = {
        type: 'remove.text',
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 2,
        length: 2,
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
      })
    })

    test('clamps to the removal offset when the point sits inside the removed text', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
      }
      const step: Step = {
        type: 'remove.text',
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 1,
        length: 6,
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 1,
      })
    })

    test('is a no-op when the removal starts after the offset', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 2,
      }
      const step: Step = {
        type: 'remove.text',
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 5,
        length: 3,
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })

    test('is a no-op on a different path', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 5,
      }
      const step: Step = {
        type: 'remove.text',
        path: [{_key: 'b1'}, 'children', {_key: 's2'}],
        offset: 0,
        length: 2,
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })
  })

  describe('remove', () => {
    test('invalidates a point at the removed node', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'remove',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        nearest: {
          path: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
          offset: 0,
        },
      }
      expect(mapPointThroughStep(step, point)).toEqual(null)
    })

    test('invalidates a point inside the removed node', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'remove',
        path: [{_key: fooBlockKey}],
        nearest: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 0,
        },
      }
      expect(mapPointThroughStep(step, point)).toEqual(null)
    })

    test("invalidates a removed point with the 'none' fallback", () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'remove',
        path: [{_key: fooBlockKey}],
        nearest: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 0,
        },
      }
      expect(mapPointThroughStep(step, point, {fallback: 'none'})).toEqual(null)
    })

    test("moves a removed point to the removal's nearest point with the 'nearest' fallback", () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'remove',
        path: [{_key: fooBlockKey}],
        nearest: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 4,
        },
      }
      expect(mapPointThroughStep(step, point, {fallback: 'nearest'})).toEqual({
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 4,
      })
    })

    test("returns the removal's nearest point as is, without mapping it through the removal", () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const nearest = {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 4,
      }
      const step: Step = {type: 'remove', path: [{_key: fooBlockKey}], nearest}
      expect(mapPointThroughStep(step, point, {fallback: 'nearest'})).toBe(
        nearest,
      )
    })

    test("invalidates a removed point with the 'nearest' fallback when there is no nearest point", () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'remove',
        path: [{_key: fooBlockKey}],
        nearest: null,
      }
      expect(mapPointThroughStep(step, point, {fallback: 'nearest'})).toEqual(
        null,
      )
    })

    test("is a no-op on a different path with the 'nearest' fallback", () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()
      const bazBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'remove',
        path: [{_key: barBlockKey}],
        nearest: {
          path: [{_key: bazBlockKey}, 'children', {_key: barSpanKey}],
          offset: 0,
        },
      }
      expect(mapPointThroughStep(step, point, {fallback: 'nearest'})).toBe(
        point,
      )
    })

    test('is a no-op on a different path', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()
      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'remove',
        path: [{_key: barBlockKey}],
        nearest: null,
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })

    test('is a no-op on a sibling whose key starts with the same characters', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'remove',
        path: [{_key: barBlockKey}],
        nearest: null,
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })
  })

  describe('split', () => {
    test('moves a point after the split offset to the new span', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 5,
      }
      const step: Step = {
        type: 'split',
        at: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 3,
        },
        to: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
        offset: 2,
      })
    })

    test('moves a point at the split offset to the start of the new span with forward affinity', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'split',
        at: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 3,
        },
        to: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
      }
      expect(mapPointThroughStep(step, point, {affinity: 'forward'})).toEqual({
        path: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
        offset: 0,
      })
    })

    test('keeps a point at the split offset at the end of the split span with backward affinity', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'split',
        at: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 3,
        },
        to: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
      }
      expect(mapPointThroughStep(step, point, {affinity: 'backward'})).toBe(
        point,
      )
    })

    test('keeps a point before the split offset', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 2,
      }
      const step: Step = {
        type: 'split',
        at: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 3,
        },
        to: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })

    test('is a no-op on a different path', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const bazSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 5,
      }
      const step: Step = {
        type: 'split',
        at: {
          path: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
          offset: 3,
        },
        to: [{_key: fooBlockKey}, 'children', {_key: bazSpanKey}],
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })
  })

  describe('merge', () => {
    test('moves a point on the merged span into the destination, past its original text', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 2,
      }
      const step: Step = {
        type: 'merge',
        from: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        at: {
          path: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
          offset: 3,
        },
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
        offset: 5,
      })
    })

    test('rewrites the prefix of a point inside the merged node without changing its offset', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 4,
      }
      const step: Step = {
        type: 'merge',
        from: [{_key: fooBlockKey}],
        at: {path: [{_key: barBlockKey}], offset: 2},
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [{_key: barBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 4,
      })
    })

    test('keeps a point in the destination', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 2,
      }
      const step: Step = {
        type: 'merge',
        from: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
        at: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 3,
        },
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })

    test('keeps a point inside the destination block when another block merges into it', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 2,
      }
      const step: Step = {
        type: 'merge',
        from: [{_key: barBlockKey}],
        at: {path: [{_key: fooBlockKey}], offset: 1},
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })
  })

  describe('move', () => {
    test('rewrites the path of a point on the moved node and keeps its offset', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'move',
        from: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        position: null,
        path: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
        offset: 3,
      })
    })

    test('rewrites the prefix of a point inside the moved node', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()
      const bazBlockKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'move',
        from: [{_key: fooBlockKey}],
        position: {path: [{_key: barBlockKey}], side: 'after'},
        path: [{_key: bazBlockKey}],
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [{_key: bazBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      })
    })

    test('moves a point to a node under another parent', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'move',
        from: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        position: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          side: 'before',
        },
        path: [{_key: barBlockKey}, 'children', {_key: fooSpanKey}],
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [{_key: barBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      })
    })

    test('is a no-op when the moved node is a different sibling', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barSpanKey = keyGenerator()
      const bazSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'move',
        from: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
        position: null,
        path: [{_key: fooBlockKey}, 'children', {_key: bazSpanKey}],
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })

    test('is a no-op when a node with the same key under another parent moves', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barBlockKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'move',
        from: [{_key: barBlockKey}, 'children', {_key: fooSpanKey}],
        position: null,
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })

    test('rewrites only the segment at the depth of the moved node when the same key repeats deeper', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [
          {_key: fooBlockKey},
          'children',
          {_key: fooSpanKey},
          'children',
          {_key: fooSpanKey},
        ],
        offset: 3,
      }
      const step: Step = {
        type: 'move',
        from: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        position: null,
        path: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [
          {_key: fooBlockKey},
          'children',
          {_key: barSpanKey},
          'children',
          {_key: fooSpanKey},
        ],
        offset: 3,
      })
    })

    test('is a no-op when the moved node has the same key at a deeper depth than the point', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()
      const barSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'move',
        from: [
          {_key: fooBlockKey},
          'children',
          {_key: fooSpanKey},
          'children',
          {_key: fooSpanKey},
        ],
        position: null,
        path: [
          {_key: fooBlockKey},
          'children',
          {_key: fooSpanKey},
          'children',
          {_key: barSpanKey},
        ],
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })

    test('is a no-op when the node moves to its own path', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBlockKey = keyGenerator()
      const fooSpanKey = keyGenerator()

      const point = {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      }
      const step: Step = {
        type: 'move',
        from: [{_key: fooBlockKey}],
        position: null,
        path: [{_key: fooBlockKey}],
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })
  })

  describe('nested paths', () => {
    test('insert.text shifts the offset of a container-depth point', () => {
      const point = {
        path: [
          {_key: 'container1'},
          'rows',
          {_key: 'row1'},
          'cells',
          {_key: 'cell1'},
          'children',
          {_key: 'block1'},
          'children',
          {_key: 'span1'},
        ],
        offset: 5,
      }
      const step: Step = {
        type: 'insert.text',
        path: [
          {_key: 'container1'},
          'rows',
          {_key: 'row1'},
          'cells',
          {_key: 'cell1'},
          'children',
          {_key: 'block1'},
          'children',
          {_key: 'span1'},
        ],
        offset: 3,
        length: 3,
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [
          {_key: 'container1'},
          'rows',
          {_key: 'row1'},
          'cells',
          {_key: 'cell1'},
          'children',
          {_key: 'block1'},
          'children',
          {_key: 'span1'},
        ],
        offset: 8,
      })
    })

    test('insert.text at a different container-depth path is a no-op', () => {
      const point = {
        path: [
          {_key: 'container1'},
          'rows',
          {_key: 'row1'},
          'cells',
          {_key: 'cell1'},
          'children',
          {_key: 'block1'},
          'children',
          {_key: 'span1'},
        ],
        offset: 5,
      }
      const step: Step = {
        type: 'insert.text',
        path: [
          {_key: 'container1'},
          'rows',
          {_key: 'row1'},
          'cells',
          {_key: 'cell1'},
          'children',
          {_key: 'block1'},
          'children',
          {_key: 'span2'},
        ],
        offset: 0,
        length: 3,
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })

    test('remove.text collapses a container-depth point to the removal start', () => {
      const point = {
        path: [
          {_key: 'container1'},
          'rows',
          {_key: 'row1'},
          'cells',
          {_key: 'cell1'},
          'children',
          {_key: 'block1'},
          'children',
          {_key: 'span1'},
        ],
        offset: 3,
      }
      const step: Step = {
        type: 'remove.text',
        path: [
          {_key: 'container1'},
          'rows',
          {_key: 'row1'},
          'cells',
          {_key: 'cell1'},
          'children',
          {_key: 'block1'},
          'children',
          {_key: 'span1'},
        ],
        offset: 1,
        length: 6,
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [
          {_key: 'container1'},
          'rows',
          {_key: 'row1'},
          'cells',
          {_key: 'cell1'},
          'children',
          {_key: 'block1'},
          'children',
          {_key: 'span1'},
        ],
        offset: 1,
      })
    })

    test('remove of the container root nullifies a point nested inside it', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooKey = keyGenerator()
      const barKey = keyGenerator()
      const bazKey = keyGenerator()
      const quxKey = keyGenerator()
      const quuxKey = keyGenerator()

      const point = {
        path: [
          {_key: fooKey},
          'rows',
          {_key: barKey},
          'cells',
          {_key: bazKey},
          'children',
          {_key: quxKey},
          'children',
          {_key: quuxKey},
        ],
        offset: 5,
      }
      const step: Step = {
        type: 'remove',
        path: [{_key: fooKey}],
        nearest: null,
      }
      expect(mapPointThroughStep(step, point)).toEqual(null)
    })

    test('remove of a sibling block inside the same container leaves a nested point untouched', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooKey = keyGenerator()
      const barKey = keyGenerator()
      const bazKey = keyGenerator()
      const quxKey = keyGenerator()
      const quuxKey = keyGenerator()
      const corgeKey = keyGenerator()

      const point = {
        path: [
          {_key: fooKey},
          'rows',
          {_key: barKey},
          'cells',
          {_key: bazKey},
          'children',
          {_key: quxKey},
          'children',
          {_key: quuxKey},
        ],
        offset: 2,
      }
      const step: Step = {
        type: 'remove',
        path: [
          {_key: fooKey},
          'rows',
          {_key: barKey},
          'cells',
          {_key: bazKey},
          'children',
          {_key: corgeKey},
        ],
        nearest: null,
      }
      expect(mapPointThroughStep(step, point)).toBe(point)
    })

    test('move rewrites a middle segment of a container-depth path', () => {
      const keyGenerator = createTestKeyGenerator()
      const fooKey = keyGenerator()
      const barKey = keyGenerator()
      const bazKey = keyGenerator()
      const quxKey = keyGenerator()
      const quuxKey = keyGenerator()
      const corgeKey = keyGenerator()

      const point = {
        path: [
          {_key: fooKey},
          'rows',
          {_key: barKey},
          'cells',
          {_key: bazKey},
          'children',
          {_key: quxKey},
          'children',
          {_key: quuxKey},
        ],
        offset: 3,
      }
      const step: Step = {
        type: 'move',
        from: [{_key: fooKey}, 'rows', {_key: barKey}, 'cells', {_key: bazKey}],
        position: null,
        path: [
          {_key: fooKey},
          'rows',
          {_key: barKey},
          'cells',
          {_key: corgeKey},
        ],
      }
      expect(mapPointThroughStep(step, point)).toEqual({
        path: [
          {_key: fooKey},
          'rows',
          {_key: barKey},
          'cells',
          {_key: corgeKey},
          'children',
          {_key: quxKey},
          'children',
          {_key: quuxKey},
        ],
        offset: 3,
      })
    })
  })
})

describe(mapPointThroughSteps.name, () => {
  test('folds a batch of steps over the point in order', () => {
    const point = {
      path: [{_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 5,
    }
    const steps: Step[] = [
      {
        type: 'insert.text',
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
        length: 3,
      },
      {
        type: 'move',
        from: [{_key: 'b1'}, 'children', {_key: 's1'}],
        position: null,
        path: [{_key: 'b1'}, 'children', {_key: 's2'}],
      },
    ]
    expect(mapPointThroughSteps(steps, point)).toEqual({
      path: [{_key: 'b1'}, 'children', {_key: 's2'}],
      offset: 8,
    })
  })

  test('applies each step to the result of the previous one', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const point = {
      path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
      offset: 5,
    }
    const steps: Step[] = [
      {
        type: 'split',
        at: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 3,
        },
        to: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
      },
      {
        type: 'insert.text',
        path: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
        offset: 0,
        length: 4,
      },
    ]
    expect(mapPointThroughSteps(steps, point)).toEqual({
      path: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
      offset: 6,
    })
  })

  test('short-circuits once a step invalidates the point', () => {
    const point = {
      path: [{_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 5,
    }
    const steps: Step[] = [
      {
        type: 'remove',
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        nearest: null,
      },
      {
        type: 'move',
        from: [{_key: 'b1'}, 'children', {_key: 's1'}],
        position: null,
        path: [{_key: 'b1'}, 'children', {_key: 's2'}],
      },
    ]
    expect(mapPointThroughSteps(steps, point)).toEqual(null)
  })

  test("maps a removal's nearest point through the steps after the removal", () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()

    const point = {
      path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
      offset: 5,
    }
    const steps: Step[] = [
      {
        type: 'remove',
        path: [{_key: fooBlockKey}],
        nearest: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 0,
        },
      },
      {
        type: 'insert.text',
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 0,
        length: 3,
      },
      {
        type: 'move',
        from: [{_key: barBlockKey}],
        position: null,
        path: [{_key: bazBlockKey}],
      },
    ]
    expect(mapPointThroughSteps(steps, point, {fallback: 'nearest'})).toEqual({
      path: [{_key: bazBlockKey}, 'children', {_key: barSpanKey}],
      offset: 3,
    })
  })

  test("a removal's nearest point is invalidated by a later removal of its own node", () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const point = {
      path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
      offset: 5,
    }
    const steps: Step[] = [
      {
        type: 'remove',
        path: [{_key: fooBlockKey}],
        nearest: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 0,
        },
      },
      {type: 'remove', path: [{_key: barBlockKey}], nearest: null},
    ]
    expect(mapPointThroughSteps(steps, point, {fallback: 'nearest'})).toEqual(
      null,
    )
  })

  test("a removal with no nearest point short-circuits with the 'nearest' fallback", () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const point = {
      path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
      offset: 5,
    }
    const steps: Step[] = [
      {type: 'remove', path: [{_key: fooBlockKey}], nearest: null},
      {
        type: 'insert.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 0,
        length: 3,
      },
    ]
    expect(mapPointThroughSteps(steps, point, {fallback: 'nearest'})).toEqual(
      null,
    )
  })

  test('an empty batch leaves the point untransformed', () => {
    const point = {
      path: [{_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 5,
    }
    expect(mapPointThroughSteps([], point)).toBe(point)
  })

  test('a batch that moves nothing returns the same point reference', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()

    const point = {
      path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
      offset: 5,
    }
    const steps: Step[] = [
      {
        type: 'insert.text',
        path: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
        offset: 0,
        length: 3,
      },
      {type: 'remove', path: [{_key: barBlockKey}], nearest: null},
    ]
    expect(mapPointThroughSteps(steps, point)).toBe(point)
  })

  test('a null point stays null through a batch', () => {
    const steps: Step[] = [
      {
        type: 'move',
        from: [{_key: 'b1'}, 'children', {_key: 's1'}],
        position: null,
        path: [{_key: 'b1'}, 'children', {_key: 's2'}],
      },
    ]
    expect(mapPointThroughSteps(steps, null)).toEqual(null)
  })
})

describe(mapPathThroughSteps.name, () => {
  test('a null path stays null', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()

    const steps: Step[] = [
      {type: 'remove', path: [{_key: fooBlockKey}], nearest: null},
    ]
    expect(mapPathThroughSteps(steps, null)).toEqual(null)
  })

  test('a removal nulls the removed node', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()

    const steps: Step[] = [
      {type: 'remove', path: [{_key: fooBlockKey}], nearest: null},
    ]
    expect(mapPathThroughSteps(steps, [{_key: fooBlockKey}])).toEqual(null)
  })

  test('a removal nulls a descendant of the removed node', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const steps: Step[] = [
      {type: 'remove', path: [{_key: fooBlockKey}], nearest: null},
    ]
    expect(
      mapPathThroughSteps(steps, [
        {_key: fooBlockKey},
        'children',
        {_key: fooSpanKey},
      ]),
    ).toEqual(null)
  })

  test('a removal nulls the node even when it has a nearest point', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const steps: Step[] = [
      {
        type: 'remove',
        path: [{_key: fooBlockKey}],
        nearest: {
          path: [{_key: barBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 0,
        },
      },
    ]
    expect(mapPathThroughSteps(steps, [{_key: fooBlockKey}])).toEqual(null)
  })

  test('a removal leaves the ancestor of the removed node', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const path = [{_key: fooBlockKey}]
    const steps: Step[] = [
      {
        type: 'remove',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        nearest: null,
      },
    ]
    expect(mapPathThroughSteps(steps, path)).toBe(path)
  })

  test('the root path is never removed by the removal of a node', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()

    const path: Path = []
    const steps: Step[] = [
      {type: 'remove', path: [{_key: fooBlockKey}], nearest: null},
    ]
    expect(mapPathThroughSteps(steps, path)).toBe(path)
  })

  test('a removal of the root nulls every path', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const steps: Step[] = [{type: 'remove', path: [], nearest: null}]
    expect(mapPathThroughSteps(steps, [])).toEqual(null)
    expect(mapPathThroughSteps(steps, [{_key: fooBlockKey}])).toEqual(null)
    expect(
      mapPathThroughSteps(steps, [
        {_key: fooBlockKey},
        'children',
        {_key: fooSpanKey},
      ]),
    ).toEqual(null)
  })

  test('a move rewrites the path of the moved node', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const barBlockKey = keyGenerator()

    const steps: Step[] = [
      {
        type: 'move',
        from: [{_key: fooBlockKey}],
        position: null,
        path: [{_key: barBlockKey}],
      },
    ]
    expect(mapPathThroughSteps(steps, [{_key: fooBlockKey}])).toEqual([
      {_key: barBlockKey},
    ])
  })

  test('a move rewrites the prefix of a descendant of the moved node', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const steps: Step[] = [
      {
        type: 'move',
        from: [{_key: fooBlockKey}],
        position: {path: [{_key: barBlockKey}], side: 'before'},
        path: [{_key: bazBlockKey}],
      },
    ]
    expect(
      mapPathThroughSteps(steps, [
        {_key: fooBlockKey},
        'children',
        {_key: fooSpanKey},
      ]),
    ).toEqual([{_key: bazBlockKey}, 'children', {_key: fooSpanKey}])
  })

  test('a move leaves a node with the same key under another parent', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const path = [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}]
    const steps: Step[] = [
      {
        type: 'move',
        from: [{_key: barBlockKey}, 'children', {_key: fooSpanKey}],
        position: null,
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
      },
    ]
    expect(mapPathThroughSteps(steps, path)).toBe(path)
  })

  test('a merge rewrites the merged node to the destination', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const barBlockKey = keyGenerator()

    const steps: Step[] = [
      {
        type: 'merge',
        from: [{_key: fooBlockKey}],
        at: {path: [{_key: barBlockKey}], offset: 1},
      },
    ]
    expect(mapPathThroughSteps(steps, [{_key: fooBlockKey}])).toEqual([
      {_key: barBlockKey},
    ])
  })

  test('a merge rewrites the prefix of a descendant of the merged node', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const steps: Step[] = [
      {
        type: 'merge',
        from: [{_key: fooBlockKey}],
        at: {path: [{_key: barBlockKey}], offset: 1},
      },
    ]
    expect(
      mapPathThroughSteps(steps, [
        {_key: fooBlockKey},
        'children',
        {_key: fooSpanKey},
      ]),
    ).toEqual([{_key: barBlockKey}, 'children', {_key: fooSpanKey}])
  })

  test('a merge leaves the destination node', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const barBlockKey = keyGenerator()

    const path = [{_key: fooBlockKey}]
    const steps: Step[] = [
      {
        type: 'merge',
        from: [{_key: barBlockKey}],
        at: {path: [{_key: fooBlockKey}], offset: 1},
      },
    ]
    expect(mapPathThroughSteps(steps, path)).toBe(path)
  })

  test('a split moves the split path to the new node with forward affinity', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const steps: Step[] = [
      {
        type: 'split',
        at: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 3,
        },
        to: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
      },
    ]
    expect(
      mapPathThroughSteps(
        steps,
        [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        {
          affinity: 'forward',
        },
      ),
    ).toEqual([{_key: fooBlockKey}, 'children', {_key: barSpanKey}])
  })

  test('a split leaves the split path with backward affinity', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const path = [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}]
    const steps: Step[] = [
      {
        type: 'split',
        at: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 3,
        },
        to: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
      },
    ]
    expect(mapPathThroughSteps(steps, path, {affinity: 'backward'})).toBe(path)
  })

  test('a split leaves the split path when no affinity is given', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const path = [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}]
    const steps: Step[] = [
      {
        type: 'split',
        at: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 3,
        },
        to: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
      },
    ]
    expect(mapPathThroughSteps(steps, path)).toBe(path)
  })

  test('a split leaves the ancestor of the split path with forward affinity', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const path = [{_key: fooBlockKey}]
    const steps: Step[] = [
      {
        type: 'split',
        at: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 3,
        },
        to: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
      },
    ]
    expect(mapPathThroughSteps(steps, path, {affinity: 'forward'})).toBe(path)
  })

  test('folds the steps over the path in order', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const steps: Step[] = [
      {
        type: 'move',
        from: [{_key: fooBlockKey}],
        position: null,
        path: [{_key: barBlockKey}],
      },
      {
        type: 'merge',
        from: [{_key: barBlockKey}],
        at: {path: [{_key: bazBlockKey}], offset: 2},
      },
    ]
    expect(
      mapPathThroughSteps(steps, [
        {_key: fooBlockKey},
        'children',
        {_key: fooSpanKey},
      ]),
    ).toEqual([{_key: bazBlockKey}, 'children', {_key: fooSpanKey}])
  })

  test('returns the same path reference when no step moves it', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const quxBlockKey = keyGenerator()

    const path = [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}]
    const steps: Step[] = [
      {
        type: 'insert.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 0,
        length: 3,
      },
      {
        type: 'remove.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 0,
        length: 1,
      },
      {type: 'remove', path: [{_key: barBlockKey}], nearest: null},
      {
        type: 'move',
        from: [{_key: bazBlockKey}],
        position: null,
        path: [{_key: quxBlockKey}],
      },
    ]
    expect(mapPathThroughSteps(steps, path)).toBe(path)
  })
})

import {readFileSync} from 'node:fs'
import type {Patch} from '@portabletext/patches'
import {
  compileSchema as compileStepsSchema,
  type Schema as StepsSchema,
} from '@portabletext/schema'
import type {
  Containers as StepsContainers,
  Node as StepsNode,
} from '@portabletext/traversal'
import {describe, expect, test} from 'vitest'
import {interpretPatches} from './interpret-patches'
import {mapPointThroughStep, mapPoint, mapPath, type Step} from './step-mapper'

describe(mapPointThroughStep.name, () => {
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
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toEqual({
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
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toEqual({
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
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
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'backward',
          fallback: 'none',
        }),
      ).toBe(point)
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
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toBe(point)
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
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toBe(point)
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
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toEqual({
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
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toEqual({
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
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toBe(point)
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
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toBe(point)
    })
  })

  describe('unset', () => {
    test('invalidates a point at the removed node', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
      }
      const step: Step = {
        type: 'unset',
        nearest: null,
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
      }
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toEqual(null)
    })

    test('invalidates a point inside the removed node', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
      }
      const step: Step = {
        type: 'unset',
        nearest: null,
        path: [{_key: 'b1'}],
      }
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toEqual(null)
    })

    test('is a no-op on a different path', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
      }
      const step: Step = {
        type: 'unset',
        nearest: null,
        path: [{_key: 'b2'}],
      }
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toBe(point)
    })
  })

  describe('move', () => {
    test('substitutes the old key with the new key at the segment addressed by the step source', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
      }
      const step: Step = {
        type: 'move',
        from: [{_key: 'b1'}, 'children', {_key: 's1'}],
        to: [{_key: 'b1'}, 'children', {_key: 's2'}],
      }
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toEqual({
        path: [{_key: 'b1'}, 'children', {_key: 's2'}],
        offset: 3,
      })
    })

    test('is a no-op when the old key is not the segment addressed by the step source', () => {
      const point = {
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
      }
      const step: Step = {
        type: 'move',
        from: [{_key: 'b1'}, 'children', {_key: 's9'}],
        to: [{_key: 'b1'}, 'children', {_key: 's2'}],
      }
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toBe(point)
    })

    test('rewrites only the addressed segment when the same key repeats deeper', () => {
      const point = {
        path: [
          {_key: 'b1'},
          'children',
          {_key: 's1'},
          'children',
          {_key: 's1'},
        ],
        offset: 3,
      }
      const step: Step = {
        type: 'move',
        from: [{_key: 'b1'}, 'children', {_key: 's1'}],
        to: [{_key: 'b1'}, 'children', {_key: 's2'}],
      }

      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toEqual({
        path: [
          {_key: 'b1'},
          'children',
          {_key: 's2'},
          'children',
          {_key: 's1'},
        ],
        offset: 3,
      })
    })

    test('a same-valued key elsewhere never matches: identity is by address, not by value', () => {
      const point = {
        path: [{_key: 'other'}, 'children', {_key: 's1'}],
        offset: 3,
      }
      const step: Step = {
        type: 'move',
        from: [{_key: 'b1'}, 'children', {_key: 's1'}],
        to: [{_key: 'b1'}, 'children', {_key: 's2'}],
      }
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toBe(point)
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
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toEqual({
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
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toBe(point)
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
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toEqual({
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

    test('unset of the container root nullifies a point nested inside it', () => {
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
        type: 'unset',
        nearest: null,
        path: [{_key: 'container1'}],
      }
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toEqual(null)
    })

    test('move rewrites a middle segment of a container-depth path', () => {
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
        type: 'move',
        from: [
          {_key: 'container1'},
          'rows',
          {_key: 'row1'},
          'cells',
          {_key: 'cell1'},
        ],
        to: [
          {_key: 'container1'},
          'rows',
          {_key: 'row1'},
          'cells',
          {_key: 'cell2'},
        ],
      }
      expect(
        mapPointThroughStep(step, point, {
          affinity: 'forward',
          fallback: 'none',
        }),
      ).toEqual({
        path: [
          {_key: 'container1'},
          'rows',
          {_key: 'row1'},
          'cells',
          {_key: 'cell2'},
          'children',
          {_key: 'block1'},
          'children',
          {_key: 'span1'},
        ],
        offset: 3,
      })
    })
  })
})

describe(mapPoint.name, () => {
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
        to: [{_key: 'b1'}, 'children', {_key: 's2'}],
      },
    ]
    expect(mapPoint(steps, point)).toEqual({
      path: [{_key: 'b1'}, 'children', {_key: 's2'}],
      offset: 8,
    })
  })

  test('short-circuits once a step invalidates the point', () => {
    const point = {
      path: [{_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 5,
    }
    const steps: Step[] = [
      {
        type: 'unset',
        nearest: null,
        path: [{_key: 'b1'}, 'children', {_key: 's1'}],
      },
      {
        type: 'move',
        from: [{_key: 'b1'}, 'children', {_key: 's1'}],
        to: [{_key: 'b1'}, 'children', {_key: 's2'}],
      },
    ]
    expect(mapPoint(steps, point)).toEqual(null)
  })

  test('an empty batch leaves the point untransformed', () => {
    const point = {
      path: [{_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 5,
    }
    expect(mapPoint([], point)).toBe(point)
  })
})

test('removed block caret follows the editor in AB order', () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL('./__fixtures__/nearest/witness-AB.json', import.meta.url),
      'utf8',
    ),
  )
  const steps = stepsOf({value: fixture.before}, fixture.patches)
  expect(mapPoint(steps, fixture.point, {fallback: 'nearest'})).toEqual({
    path: [{_key: 'k2'}, 'children', {_key: 'k3'}],
    offset: 0,
  })
})

test('removed block caret follows the editor in BA order', () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL('./__fixtures__/nearest/witness-BA.json', import.meta.url),
      'utf8',
    ),
  )
  const steps = stepsOf({value: fixture.before}, fixture.patches)
  expect(mapPoint(steps, fixture.point, {fallback: 'nearest'})).toEqual({
    path: [{_key: 'k2'}, 'children', {_key: 'k3'}],
    offset: 3,
  })
})

// Tests here pass {schema, containers, value}; `interpretPatches` takes a
// snapshot and also returns operations, which these tests do not assert.
function stepsOf(
  input: {
    schema?: StepsSchema
    containers?: StepsContainers
    value: ReadonlyArray<unknown>
  },
  patches: ReadonlyArray<Patch>,
) {
  return interpretPatches(
    {
      context: {
        schema: input.schema ?? compileStepsSchema({}),
        containers: input.containers ?? new Map(),
        value: input.value as Array<StepsNode>,
      },
    },
    patches,
  ).steps
}
describe('v9 acceptance: mapPoint and mapPath', () => {
  const p = [{_key: 'b1'}, 'children', {_key: 's1'}]
  const q = [{_key: 'b2'}, 'children', {_key: 's2'}]

  test('text inserted at the point moves it only with forward affinity', () => {
    const steps: Array<Step> = [
      {type: 'insert.text', path: p, offset: 2, length: 3},
    ]
    expect(mapPoint(steps, {path: p, offset: 2})).toEqual({path: p, offset: 5})
    expect(
      mapPoint(steps, {path: p, offset: 2}, {affinity: 'backward'}),
    ).toEqual({path: p, offset: 2})
    expect(mapPath(steps, p)).toEqual(p)
  })

  test('a point after a split follows its letters into the new span', () => {
    const steps: Array<Step> = [
      {type: 'split', at: {path: p, offset: 1}, to: q},
    ]
    expect(mapPoint(steps, {path: p, offset: 2})).toEqual({path: q, offset: 1})
    expect(mapPoint(steps, {path: p, offset: 1})).toEqual({path: q, offset: 0})
    expect(
      mapPoint(steps, {path: p, offset: 1}, {affinity: 'backward'}),
    ).toEqual({path: p, offset: 1})
    expect(mapPath(steps, p)).toEqual(p)
  })

  test('a merged span adds the destination length to the offset', () => {
    const steps: Array<Step> = [
      {type: 'merge', from: q, at: {path: p, offset: 3}},
    ]
    expect(mapPoint(steps, {path: q, offset: 2})).toEqual({path: p, offset: 5})
    expect(mapPath(steps, q)).toEqual(p)
  })

  test('a moved ancestor keeps the offset and leaves siblings alone', () => {
    const steps: Array<Step> = [
      {
        type: 'move',
        from: [{_key: 'b1'}],
        to: [{_key: 'c1'}, 'content', {_key: 'b1'}],
      },
    ]
    expect(mapPoint(steps, {path: p, offset: 2})).toEqual({
      path: [{_key: 'c1'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 2,
    })
    expect(mapPoint(steps, {path: q, offset: 1})).toEqual({path: q, offset: 1})
  })

  test('a renamed cell carries the point through a later edit under the new key', () => {
    const steps: Array<Step> = [
      {type: 'move', from: [{_key: 'c1'}], to: [{_key: 'c9'}]},
      {
        type: 'insert.text',
        path: [{_key: 'c9'}, 'children', {_key: 's1'}],
        offset: 0,
        length: 1,
      },
    ]
    expect(
      mapPoint(steps, {
        path: [{_key: 'c1'}, 'children', {_key: 's1'}],
        offset: 2,
      }),
    ).toEqual({path: [{_key: 'c9'}, 'children', {_key: 's1'}], offset: 3})
  })

  test('an unset point is null unless nearest is asked for', () => {
    const steps: Array<Step> = [
      {type: 'unset', path: p, nearest: {path: q, offset: 0}},
      {type: 'insert.text', path: q, offset: 0, length: 2},
    ]
    expect(mapPoint(steps, {path: p, offset: 1})).toEqual(null)
    expect(
      mapPoint(steps, {path: p, offset: 1}, {fallback: 'nearest'}),
    ).toEqual({path: q, offset: 2})
    expect(mapPath(steps, p)).toEqual(null)
    expect(mapPath(steps, q)).toEqual(q)
  })

  test('removed text puts the point at the start of the removal', () => {
    const steps: Array<Step> = [
      {type: 'remove.text', path: p, offset: 1, length: 3},
    ]
    expect(mapPoint(steps, {path: p, offset: 2})).toEqual({path: p, offset: 1})
    expect(mapPoint(steps, {path: p, offset: 5})).toEqual({path: p, offset: 2})
  })
})

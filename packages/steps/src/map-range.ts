import {
  mapPoint,
  pathEquals,
  mapPointThroughStep,
  type Affinity,
  type Fallback,
  type Point,
  type Step,
} from './step-mapper'

/**
 * A stretch of a Portable Text document between an `anchor` and a `focus`.
 * @public
 */
export type Range = {anchor: Point; focus: Point}

function pointEquals(a: Point, b: Point): boolean {
  return a.offset === b.offset && pathEquals(a.path, b.path)
}

/**
 * Map a range through steps, each end with its own affinity (both
 * `'forward'` by default). A comment passes inward affinities so text typed
 * at either edge stays outside.
 *
 * With fallback `'none'` (the default) the range is `null` once either end is
 * removed, or once a range that covered text collapses to one point. With
 * `'nearest'` a collapsed range stays collapsed and maps on as one point.
 * A range that starts collapsed maps as one point with the anchor's affinity.
 * @public
 */
export function mapRange(
  steps: ReadonlyArray<Step>,
  range: Range,
  options?: {
    affinity?: {anchor: Affinity; focus: Affinity}
    fallback?: Fallback
  },
): Range | null {
  const affinity = options?.affinity ?? {anchor: 'forward', focus: 'forward'}
  const fallback = options?.fallback ?? 'none'

  if (pointEquals(range.anchor, range.focus)) {
    const point = mapPoint(steps, range.anchor, {
      affinity: affinity.anchor,
      fallback,
    })
    return point === null ? null : {anchor: point, focus: point}
  }

  let anchor = range.anchor
  let focus = range.focus
  for (const [index, step] of steps.entries()) {
    const nextAnchor = mapPointThroughStep(step, anchor, {
      affinity: affinity.anchor,
      fallback,
    })
    const nextFocus = mapPointThroughStep(step, focus, {
      affinity: affinity.focus,
      fallback,
    })
    if (nextAnchor === null || nextFocus === null) {
      return null
    }
    if (pointEquals(nextAnchor, nextFocus)) {
      if (fallback === 'none') {
        return null
      }
      const point = mapPoint(steps.slice(index + 1), nextAnchor, {
        affinity: affinity.anchor,
        fallback,
      })
      return point === null ? null : {anchor: point, focus: point}
    }
    anchor = nextAnchor
    focus = nextFocus
  }
  return {anchor, focus}
}

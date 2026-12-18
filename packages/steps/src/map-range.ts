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
 * `backward: true` means the focus comes before the anchor in the document.
 * @public
 */
export type Range = {anchor: Point; focus: Point; backward?: boolean}

function pointEquals(a: Point, b: Point): boolean {
  return a.offset === b.offset && pathEquals(a.path, b.path)
}

/**
 * Map a range through steps.
 *
 * By default an expanded range maps its first point (the anchor, or the focus
 * when `range.backward`) forward and its last point backward, so text typed
 * exactly at either edge stays outside and text typed inside grows the range.
 * A collapsed range maps backward, so text typed at its offset lands after it.
 * Pass `affinity` to choose an affinity for each end; a collapsed range then
 * uses the anchor's. `range.backward` is returned unchanged.
 *
 * Removed text never makes an end `null`: an end inside it moves to the start
 * of the removal. A removed node is decided by the fallback. With `'none'`
 * (the default) the range is `null` once either end is inside a removed node,
 * or once both ends of a range that covered text land on the same point. With
 * `'nearest'` an end inside a removed node moves to the removal's `nearest`
 * point, and a collapsed range stays collapsed and maps on as one point
 * backward (or with the anchor's affinity when one is given). The range is
 * still `null` when a removed node has no `nearest` point.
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
  const fallback = options?.fallback ?? 'none'
  const defaultAffinity: Affinity = 'backward'
  const affinity =
    options?.affinity ??
    (range.backward
      ? {anchor: 'backward', focus: 'forward'}
      : {anchor: 'forward', focus: 'backward'})
  const collapsedAffinity = options?.affinity?.anchor ?? defaultAffinity

  if (pointEquals(range.anchor, range.focus)) {
    const point = mapPoint(steps, range.anchor, {
      affinity: collapsedAffinity,
      fallback,
    })
    return point === null ? null : {...range, anchor: point, focus: point}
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
        affinity: collapsedAffinity,
        fallback,
      })
      return point === null ? null : {...range, anchor: point, focus: point}
    }
    anchor = nextAnchor
    focus = nextFocus
  }
  return {...range, anchor, focus}
}

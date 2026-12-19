import type {EditorSelection} from '../../types/editor'
import type {Node} from '../interfaces/node'
import type {Range, RangeTransformOptions} from '../interfaces/range'
import {pointEquals} from '../point/point-equals'
import {
  mapPointThroughStep,
  mapPointThroughSteps,
  type Step,
} from '../point/step-mapper'
import {isBackwardRange} from './is-backward-range'
import {isCollapsedRange} from './is-collapsed-range'
import {resolveRangeAffinities} from './resolve-range-affinities'

/**
 * Map a range through steps, with no fallback: the range is `null` once a
 * step removes either endpoint, or once a range that started wider than a
 * point has had all its text removed. Endpoint affinities resolve against
 * `beforeRoot`, the document the steps start from, so a removed endpoint
 * still has a document position. Returns the same `range` reference when
 * no step moves either endpoint.
 */
export function mapRangeThroughSteps(
  range: Range | null,
  steps: ReadonlyArray<Step>,
  beforeRoot: {value: Array<Node>},
  options: RangeTransformOptions = {},
): Range | null {
  if (range === null) {
    return null
  }

  const {affinity = 'inward'} = options
  const [anchorAffinity, focusAffinity] = resolveRangeAffinities(
    range,
    beforeRoot,
    affinity,
  )
  const startedExpanded = !isCollapsedRange(range)
  let {anchor, focus} = range

  for (const step of steps) {
    const nextAnchor = mapPointThroughStep(step, anchor, {
      affinity: anchorAffinity,
    })
    const nextFocus = mapPointThroughStep(step, focus, {
      affinity: focusAffinity,
    })

    if (!nextAnchor || !nextFocus) {
      return null
    }

    if (startedExpanded && pointEquals(nextAnchor, nextFocus)) {
      return null
    }

    anchor = nextAnchor
    focus = nextFocus
  }

  if (anchor === range.anchor && focus === range.focus) {
    return range
  }

  return {anchor, focus}
}

/**
 * Map the selection through steps: both endpoints with forward affinity,
 * and an endpoint inside removed content moves to the removal's nearest
 * point. `null` when a removal has nowhere to put an endpoint. Returns the
 * same `selection` reference when no step moves either endpoint or
 * changes its direction, and otherwise recomputes `backward` against
 * `root`, the document after the steps.
 */
export function mapSelectionThroughSteps(
  selection: NonNullable<EditorSelection>,
  steps: ReadonlyArray<Step>,
  root: {value: Array<Node>},
): EditorSelection {
  const anchor = mapPointThroughSteps(steps, selection.anchor, {
    fallback: 'nearest',
  })
  const focus = mapPointThroughSteps(steps, selection.focus, {
    fallback: 'nearest',
  })

  if (!anchor || !focus) {
    return null
  }

  if (anchor === selection.anchor && focus === selection.focus) {
    // A node moved among its siblings keeps its keyed paths but can swap
    // the order of the endpoints.
    if (
      !steps.some((step) => step.type === 'move') ||
      isBackwardRange(selection, root) === selection.backward
    ) {
      return selection
    }

    return {...selection, backward: !selection.backward}
  }

  return {anchor, focus, backward: isBackwardRange({anchor, focus}, root)}
}

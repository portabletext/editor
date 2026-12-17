import type {Node} from '../interfaces/node'
import type {RangeRef} from '../interfaces/range-ref'
import type {Step} from '../point/step-mapper'
import {mapRangeThroughSteps} from '../range/map-range'

export function mapRangeRefThroughSteps(
  ref: RangeRef,
  steps: ReadonlyArray<Step>,
  beforeRoot: {value: Array<Node>},
): void {
  const {current, affinity} = ref

  if (current == null) {
    return
  }

  const range = mapRangeThroughSteps(current, steps, beforeRoot, {affinity})
  ref.current = range

  if (range == null) {
    ref.unref()
  }
}

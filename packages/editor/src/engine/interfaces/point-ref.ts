import {mapPointThroughSteps, type Step} from '../point/step-mapper'
import type {TextDirection} from '../types/types'
import type {Point} from './point'

/**
 * `PointRef` objects keep a specific point in a document synced over time as new
 * operations are applied to the editor. A point whose content is removed
 * ends the ref. You can access their `current` property
 * at any time for the up-to-date point value.
 */

// oxlint-disable-next-line no-redeclare -- interface and its companion `PointRef` const live in separate TypeScript namespaces
export interface PointRef {
  current: Point | null
  affinity: TextDirection | null
  unref(): Point | null
}

interface PointRefInterface {
  transform: (ref: PointRef, steps: ReadonlyArray<Step>) => void
}

// eslint-disable-next-line no-redeclare
export const PointRef: PointRefInterface = {
  transform(ref: PointRef, steps: ReadonlyArray<Step>): void {
    const {current, affinity} = ref

    if (current == null) {
      return
    }

    const point = mapPointThroughSteps(steps, current, {affinity})
    ref.current = point

    if (point == null) {
      ref.unref()
    }
  },
}

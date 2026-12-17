import {mapPathThroughSteps, type Step} from '../point/step-mapper'
import type {Path} from './path'

/**
 * `PathRef` objects keep a specific path in a document synced over time as new
 * operations are applied to the editor. You can access their `current` property
 * at any time for the up-to-date path value.
 */

// oxlint-disable-next-line no-redeclare -- interface and its companion `PathRef` const live in separate TypeScript namespaces
export interface PathRef {
  current: Path | null
  affinity: 'forward' | 'backward' | null
  unref(): Path | null
}

interface PathRefInterface {
  transform: (ref: PathRef, steps: ReadonlyArray<Step>) => void
}

// eslint-disable-next-line no-redeclare
export const PathRef: PathRefInterface = {
  transform(ref: PathRef, steps: ReadonlyArray<Step>): void {
    const {current, affinity} = ref

    if (current == null) {
      return
    }

    const path = mapPathThroughSteps(steps, current, {affinity})
    ref.current = path

    if (path == null) {
      ref.unref()
    }
  },
}

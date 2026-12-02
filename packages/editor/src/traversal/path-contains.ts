import {
  parseRangeSegment,
  primitiveOrRangeSegmentEquals,
} from '../internal-utils/range-segment'
import type {Path} from '../types/paths'
import {isKeyedSegment} from '../utils/util.is-keyed-segment'

/**
 * Returns true if `ancestor` is equal to `descendant`, or if `descendant`
 * lives anywhere inside `ancestor`'s subtree.
 *
 * @public
 */
export function pathContains(ancestor: Path, descendant: Path): boolean {
  if (ancestor.length > descendant.length) {
    return false
  }

  for (let i = 0; i < ancestor.length; i++) {
    const segment = ancestor[i]
    const otherSegment = descendant[i]

    if (isKeyedSegment(segment) && isKeyedSegment(otherSegment)) {
      if (segment._key !== otherSegment._key) {
        return false
      }
    } else if (!primitiveOrRangeSegmentEquals(segment, otherSegment)) {
      return false
    }
  }

  for (let i = ancestor.length; i < descendant.length; i++) {
    const segment = descendant[i]

    if (
      typeof segment !== 'string' &&
      typeof segment !== 'number' &&
      !isKeyedSegment(segment) &&
      !parseRangeSegment(segment)
    ) {
      return false
    }
  }

  return true
}

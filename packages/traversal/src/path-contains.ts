import type {Path} from '@portabletext/patches'
import {
  parseRangeSegment,
  primitiveOrRangeSegmentEquals,
} from './internal-utils/range-segment'
import {isKeyedSegment} from './is-keyed-segment'

/**
 * Returns true if `ancestor` is equal to `descendant`, or if `descendant`
 * lives anywhere inside `ancestor`'s subtree. The empty path contains every
 * path.
 *
 * Segments compare like in `pathEquals`: keyed segments by `_key`, numbers
 * and strings by value, index tuples by their bounds. The comparison reads
 * the paths only, so a keyed segment never matches an index segment at the
 * same position. A segment outside the `Path` type, such as `{_key: 1}`,
 * in either path makes the result false.
 *
 * @example
 * ```ts
 * import {pathContains} from '@portabletext/traversal'
 *
 * pathContains([{_key: 'b1'}], [{_key: 'b1'}, 'children', {_key: 's1'}]) // true
 * ```
 *
 * @public
 */
export function pathContains(ancestor: Path, descendant: Path): boolean {
  if (ancestor.length > descendant.length) {
    return false
  }

  for (let index = 0; index < ancestor.length; index++) {
    const segment = ancestor[index]
    const otherSegment = descendant[index]

    if (isKeyedSegment(segment) && isKeyedSegment(otherSegment)) {
      if (segment._key !== otherSegment._key) {
        return false
      }
    } else if (!primitiveOrRangeSegmentEquals(segment, otherSegment)) {
      return false
    }
  }

  for (let index = ancestor.length; index < descendant.length; index++) {
    const segment = descendant[index]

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

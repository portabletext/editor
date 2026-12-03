import type {KeyedSegment} from '@portabletext/patches'

/**
 * Returns true if `segment` is a keyed path segment: an object with a string
 * `_key`, such as `{_key: 'b1'}`. Numbers, strings, `null`, `undefined`,
 * objects without a `_key` and objects whose `_key` is not a string, such as
 * `{_key: 1}`, are not keyed segments.
 *
 * @example
 * ```ts
 * import {isKeyedSegment} from '@portabletext/traversal'
 *
 * isKeyedSegment({_key: 'b1'}) // true
 * isKeyedSegment('children') // false
 * ```
 *
 * @public
 */
export function isKeyedSegment(segment: unknown): segment is KeyedSegment {
  return (
    typeof segment === 'object' &&
    segment !== null &&
    '_key' in segment &&
    typeof segment._key === 'string'
  )
}

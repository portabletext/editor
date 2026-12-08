import type {KeyedSegment} from '../types/paths'
import {isRecord} from '../utils/asserters'

/**
 * A key only addresses a node when it's a non-empty string; sync payloads
 * and hand-authored content can carry `undefined`, `null`, or `''`.
 */
export function hasUsableKey(key: unknown): key is string {
  return typeof key === 'string' && key !== ''
}

/**
 * The path segment for `node`, judged without its siblings: keyed when the
 * node has a usable `_key`, otherwise the sibling index. A fabricated
 * `{_key: undefined}` segment identifies nothing (several keyless siblings
 * would all canonicalize to the same segment), so it falls back to the index
 * until normalization mints a key. A keyed segment names the first sibling
 * with its key, so for a later sibling with the same key this segment names
 * a different node. The renderer, normalization and `getDirtyPaths` use it.
 * Traversal names a node with a sibling-aware segment instead.
 */
export function nodeSegment(
  node: unknown,
  index: number,
): KeyedSegment | number {
  return isRecord(node) && hasUsableKey(node['_key'])
    ? {_key: node['_key']}
    : index
}

/**
 * A key only addresses an element when exactly one sibling carries it; a
 * duplicate key doesn't uniquely address an item. Returns `false` if any
 * sibling isn't a record, even when the key occurs once.
 */
export function isAddressableByKey(
  elements: Array<unknown>,
  key: string,
): boolean {
  let count = 0
  for (const element of elements) {
    if (!isRecord(element)) {
      return false
    }
    if (element['_key'] === key) {
      count++
    }
  }
  return count === 1
}

import type {Patch} from '@portabletext/patches'
import type {PortableTextBlock} from '@portabletext/schema'
import type {Path} from '../types/paths'
import {getValue} from './get-value'

/**
 * An index range in a patch path, such as the `[1, '']` in a path ending in a range. A bound is
 * `undefined` when the range is open on that side.
 */
export type RangeBounds = [start: number | undefined, end: number | undefined]

/**
 * Parse a path segment as an index range. Accepts only the tuple form
 * (`[1, '']`), where an empty string means open. Anything else, including a
 * string such as `1:`, is not a range.
 */
export function parseRangeSegment(segment: unknown): RangeBounds | undefined {
  if (!Array.isArray(segment) || segment.length !== 2) {
    return undefined
  }

  const [start, end] = segment.map((bound) =>
    bound === '' ? undefined : bound,
  )

  if (!isRangeBound(start) || !isRangeBound(end)) {
    return undefined
  }

  return [start, end]
}

function isRangeBound(bound: unknown): bound is number | undefined {
  return bound === undefined || Number.isInteger(bound)
}

/**
 * Keep in sync with `resolveRange` in `packages/patches/src/array.ts`.
 *
 * Resolve a range to the bounds it covers the way Content Lake does: the
 * start is inclusive and the end exclusive, an open bound reaches the start
 * or the end of the array, a negative bound counts from the end, and both
 * bounds clamp to the array. A start past the end is a reversed range, which
 * Content Lake reads as its own thing rather than as covering nothing.
 */
export function resolveRangeBounds(
  [start = 0, end = Infinity]: RangeBounds,
  length: number,
): [start: number, end: number] {
  return [clampBound(start, length), clampBound(end, length)]
}

function clampBound(bound: number, length: number) {
  return Math.min(length, Math.max(0, bound < 0 ? length + bound : bound))
}

/**
 * The patches a range segment such as `[1, 3]` or `[1, '']` stands for,
 * resolved against the array the range covers the way Content Lake resolves
 * it. Patches addressing an index, and patches whose range covers nothing,
 * come back as themselves and as nothing respectively.
 *
 * A `set` lands on each covered item, an `unset` removes them highest index
 * first so the lower indices stay valid, and an `insert` goes before the
 * first covered item, after the last, or removes the rest of the range and
 * replaces the first.
 *
 * Every patch is resolved against the value the range was read from, and
 * each addresses the same item whether or not the patches before it
 * applied: one that does not apply never shifts the ones that follow onto
 * another item.
 */
export function resolveRangeSegments(
  value: Array<PortableTextBlock>,
  patch: Patch,
): Array<Patch> {
  const segmentIndex = patch.path.findIndex(
    (segment) => parseRangeSegment(segment) !== undefined,
  )

  if (segmentIndex === -1) {
    return [patch]
  }

  const range = parseRangeSegment(patch.path[segmentIndex])!
  const arrayPath = patch.path.slice(0, segmentIndex)
  const tail = patch.path.slice(segmentIndex + 1)
  const array: unknown = getValue(value, arrayPath)

  if (!Array.isArray(array)) {
    return []
  }

  const [start, end] = resolveRangeBounds(range, array.length)
  const pathAt = (index: number): Path => [...arrayPath, index, ...tail]

  if (start > end) {
    // Sanity rejects an `insert` at a reversed range such as `[3, 1]` and
    // leaves the array unchanged for a `set`. An `unset` copies the items
    // between the bounds in at the start bound, unless the start is at the
    // end of the array or the end is at 0.
    return patch.type === 'unset' &&
      tail.length === 0 &&
      start < array.length &&
      end > 0
      ? // One insert per item, each at its own index: the copies carry the
        // keys of the items they were copied from, so an insert anchored on
        // the previous item's key would anchor on that item's original.
        array.slice(end, start).map((item, offset) => ({
          type: 'insert' as const,
          origin: patch.origin,
          path: pathAt(start + offset),
          position: 'before' as const,
          items: [item],
        }))
      : []
  }

  if (start === end) {
    return []
  }

  const covered = Array.from(
    {length: end - start},
    (_, offset) => start + offset,
  )

  // Sanity was measured for a `set` at the range itself and at one field
  // below it; a deeper path changes nothing, as it does in `applyAll`.
  if (patch.type === 'set' && tail.length <= 1) {
    return covered.map((index) => ({...patch, path: pathAt(index)}))
  }

  if (tail.length > 0) {
    return []
  }

  if (patch.type === 'unset') {
    return covered.reverse().map((index) => ({...patch, path: pathAt(index)}))
  }

  if (patch.type !== 'insert') {
    return []
  }

  if (patch.position === 'replace') {
    // The range beyond the first covered item is removed highest index
    // first, and only then is the first covered item replaced. Removing the
    // higher indexes leaves `start` and each lower index where they were,
    // so every patch addresses the item it named in the value the range
    // resolved against, whether or not the ones before it applied.
    // Staying a `replace` is what tells `transformOperation` that a local
    // operation targeted a node this patch removed or reused the key of.
    return [
      ...covered
        .slice(1)
        .reverse()
        .map((index) => ({
          type: 'unset' as const,
          origin: patch.origin,
          path: pathAt(index),
        })),
      {...patch, path: pathAt(start)},
    ]
  }

  return [
    {
      ...patch,
      path: pathAt(patch.position === 'after' ? end - 1 : start),
    },
  ]
}

/**
 * Whether two path segments that are not keyed segments name the same thing:
 * equal strings or numbers, or index ranges with the same bounds.
 */
export function primitiveOrRangeSegmentEquals(
  segment: unknown,
  other: unknown,
): boolean {
  if (typeof segment === 'string' || typeof segment === 'number') {
    return segment === other
  }

  const range = parseRangeSegment(segment)
  const otherRange = parseRangeSegment(other)

  return (
    range !== undefined &&
    otherRange !== undefined &&
    range[0] === otherRange[0] &&
    range[1] === otherRange[1]
  )
}

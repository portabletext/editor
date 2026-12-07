// Keep in sync with `packages/editor/src/internal-utils/range-segment.ts`.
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

import type {PathSegment} from '@portabletext/patches'
import {isKeyedSegment} from '@portabletext/traversal'
import type {StepPath} from '../step-mapper'
import {isRecord} from './is-record'

export function arrayIndex(
  value: ReadonlyArray<unknown>,
  segment: PathSegment | undefined,
): number {
  return typeof segment === 'number'
    ? segment < 0
      ? value.length + segment
      : segment
    : isKeyedSegment(segment)
      ? value.findIndex(
          (item) => isRecord(item) && item['_key'] === segment._key,
        )
      : -1
}

/**
 * Whether any entry of `value` is addressed by index rather than by key,
 * which is what `arraySegments` reports with a numeric segment. Answers
 * without building the segments, since the arrays checked are whole
 * documents.
 */
export function hasIndexedEntry(value: ReadonlyArray<unknown>): boolean {
  const seenKeys = new Set<string>()
  for (const item of value) {
    const key = isRecord(item) ? item['_key'] : undefined
    if (typeof key !== 'string' || key === '' || seenKeys.has(key)) {
      return true
    }
    seenKeys.add(key)
  }
  return false
}

export function arraySegments(value: ReadonlyArray<unknown>): StepPath {
  const seenKeys = new Set<string>()
  const segments: StepPath = []
  for (let index = 0; index < value.length; index++) {
    const item = value[index]
    const key = isRecord(item) ? item['_key'] : undefined
    if (typeof key === 'string' && key !== '' && !seenKeys.has(key)) {
      seenKeys.add(key)
      segments.push({_key: key})
    } else {
      segments.push(index)
    }
  }
  return segments
}

import type {KeyedSegment, PathSegment} from '@portabletext/patches'
import {isKeyedSegment} from '@portabletext/traversal'
import {isRecord} from './is-record'

export function arrayIndex(
  value: ReadonlyArray<unknown>,
  segment: PathSegment | undefined,
  cache?: ArrayKeyCache,
): number {
  return typeof segment === 'number'
    ? segment < 0
      ? value.length + segment
      : segment
    : isKeyedSegment(segment)
      ? cache
        ? (getArrayKeys(value, cache).firstIndices.get(segment._key) ?? -1)
        : value.findIndex(
            (item) => isRecord(item) && item['_key'] === segment._key,
          )
      : -1
}

export type ArrayKeyCache = WeakMap<ReadonlyArray<unknown>, ArrayKeys>

type ArrayKeys = {
  firstIndices: Map<unknown, number>
  segments: Array<number | KeyedSegment>
}

export function getArrayKeys(
  value: ReadonlyArray<unknown>,
  cache: ArrayKeyCache,
): ArrayKeys {
  const cached = cache.get(value)
  if (cached) {
    return cached
  }
  const firstIndices = new Map<unknown, number>()
  const segments: Array<number | KeyedSegment> = []
  for (let index = 0; index < value.length; index++) {
    const item = value[index]
    if (!isRecord(item)) {
      segments.push(index)
      continue
    }
    const key = item['_key']
    if (!firstIndices.has(key)) {
      firstIndices.set(key, index)
      segments.push(
        typeof key === 'string' && key !== '' ? {_key: key} : index,
      )
    } else {
      segments.push(index)
    }
  }
  const keys = {firstIndices, segments}
  cache.set(value, keys)
  return keys
}

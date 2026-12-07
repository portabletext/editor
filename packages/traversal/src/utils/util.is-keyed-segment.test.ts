// Keep in sync with `packages/editor/src/utils/util.is-keyed-segment.test.ts`.
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {isKeyedSegment} from './util.is-keyed-segment'

describe(isKeyedSegment.name, () => {
  test('an object with a string `_key` is a keyed segment', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()

    expect(isKeyedSegment({_key: blockKey})).toBe(true)
  })

  test('an object without a `_key` is not a keyed segment', () => {
    expect(isKeyedSegment({_type: 'block'})).toBe(false)
  })

  test('an object with an undefined `_key` is not a keyed segment', () => {
    expect(isKeyedSegment({_key: undefined})).toBe(false)
  })

  test('an object with a number `_key` is not a keyed segment', () => {
    expect(isKeyedSegment({_key: 1})).toBe(false)
  })
})

// Keep in sync with `packages/editor/src/engine/path/path-equals.test.ts`.
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {pathEquals} from '../../path-equals'

describe(pathEquals.name, () => {
  test('keyed segments with the same key are equal', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()

    expect(pathEquals([{_key: blockKey}], [{_key: blockKey}])).toBe(true)
  })

  test('a segment with a number `_key` does not equal itself', () => {
    const segment = {_key: 1} as never

    expect(pathEquals([segment], [segment])).toBe(false)
  })

  test('an `undefined` segment does not equal itself', () => {
    const segment = undefined as never

    expect(pathEquals([segment], [segment])).toBe(false)
  })

  test('index tuples with the same bounds are equal', () => {
    expect(
      pathEquals(
        [{_key: 'b0'}, 'children', [0, '']],
        [{_key: 'b0'}, 'children', [0, '']],
      ),
    ).toBe(true)
    expect(pathEquals([[0, '']], [[0, 1]])).toBe(false)
  })
})

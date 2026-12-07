// Keep in sync with `packages/editor/src/traversal/path-contains.test.ts`.
import {describe, expect, test} from 'vitest'
import {pathContains} from '../path-contains'
import type {Path} from '../types/paths'

describe(pathContains.name, () => {
  test('equal paths', () => {
    const a: Path = [{_key: 'b0'}, 'children', {_key: 's0'}]
    const b: Path = [{_key: 'b0'}, 'children', {_key: 's0'}]
    expect(pathContains(a, b)).toBe(true)
  })

  test('strict ancestor', () => {
    const ancestor: Path = [{_key: 'b0'}]
    const descendant: Path = [{_key: 'b0'}, 'children', {_key: 's0'}]
    expect(pathContains(ancestor, descendant)).toBe(true)
  })

  test('deep strict ancestor inside a container', () => {
    const ancestor: Path = [{_key: 't0'}, 'rows', {_key: 'r0'}]
    const descendant: Path = [
      {_key: 't0'},
      'rows',
      {_key: 'r0'},
      'cells',
      {_key: 'r0c0'},
      'content',
      {_key: 'r0c0b'},
    ]
    expect(pathContains(ancestor, descendant)).toBe(true)
  })

  test('sibling paths are not contained', () => {
    const a: Path = [{_key: 'b0'}]
    const b: Path = [{_key: 'b1'}]
    expect(pathContains(a, b)).toBe(false)
  })

  test('descendant does not contain its ancestor', () => {
    const ancestor: Path = [{_key: 'b0'}]
    const descendant: Path = [{_key: 'b0'}, 'children', {_key: 's0'}]
    expect(pathContains(descendant, ancestor)).toBe(false)
  })

  test('empty path contains every path', () => {
    expect(pathContains([], [{_key: 'b0'}])).toBe(true)
    expect(pathContains([], [])).toBe(true)
  })

  test('paths under different roots are not contained', () => {
    const a: Path = [{_key: 'b0'}, 'children']
    const b: Path = [{_key: 'b1'}, 'children']
    expect(pathContains(a, b)).toBe(false)
  })

  test('paths diverging mid-way are not contained', () => {
    const a: Path = [{_key: 'b0'}, 'children', {_key: 's0'}]
    const b: Path = [{_key: 'b0'}, 'children', {_key: 's1'}]
    expect(pathContains(a, b)).toBe(false)
  })

  test('a segment with a number `_key` does not contain itself', () => {
    const segment = {_key: 1} as never

    expect(pathContains([segment], [segment, 'text'])).toBe(false)
  })

  test('a segment with a number `_key` in the descendant past the ancestor is not contained', () => {
    const segment = {_key: 1} as never

    expect(
      pathContains([{_key: 'b0'}], [{_key: 'b0'}, 'children', segment]),
    ).toBe(false)
  })

  test('an `undefined` segment does not contain itself', () => {
    const segment = undefined as never

    expect(pathContains([segment], [segment])).toBe(false)
    expect(pathContains([], [{_key: 'b0'}, segment])).toBe(false)
  })

  test('an index tuple in the descendant past the ancestor is contained', () => {
    expect(
      pathContains([{_key: 'b0'}], [{_key: 'b0'}, 'children', [0, '']]),
    ).toBe(true)
  })

  test('an index tuple in both paths is contained when the bounds are the same', () => {
    expect(
      pathContains(
        [{_key: 'b0'}, 'children', [0, '']],
        [{_key: 'b0'}, 'children', [0, '']],
      ),
    ).toBe(true)
    expect(pathContains([[0, '']], [[1, '']])).toBe(false)
  })
})

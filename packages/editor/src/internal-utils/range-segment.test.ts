import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {
  parseRangeSegment,
  type RangeBounds,
  resolveRangeBounds,
  resolveRangeSegments,
} from './range-segment'

describe(parseRangeSegment.name, () => {
  test.each([
    [
      [-2, ''],
      [-2, undefined],
    ],
    [
      ['', ''],
      [undefined, undefined],
    ],
    [
      [1, ''],
      [1, undefined],
    ],
    [
      ['', 2],
      [undefined, 2],
    ],
    [
      [1, 3],
      [1, 3],
    ],
  ])('parses %j', (segment, expected) => {
    expect(parseRangeSegment(segment)).toEqual(expected)
  })

  test.each([
    '1:',
    ':2',
    '1:3',
    '-2:',
    ':',
    'x',
    '',
    0,
    {_key: 'a'},
    null,
    [1],
    [1, 2, 3],
    [1.5, ''],
    ['a', ''],
    [1, null],
  ])('does not parse %j as a range', (segment) => {
    expect(parseRangeSegment(segment)).toBeUndefined()
  })
})

describe(resolveRangeBounds.name, () => {
  test.each<[RangeBounds, [number, number]]>([
    [
      [1, undefined],
      [1, 5],
    ],
    [
      [1, 3],
      [1, 3],
    ],
    [
      [undefined, 2],
      [0, 2],
    ],
    [
      [0, undefined],
      [0, 5],
    ],
    [
      [-2, undefined],
      [3, 5],
    ],
    [
      [1, -1],
      [1, 4],
    ],
    [
      [-9, 1],
      [0, 1],
    ],
    [
      [2, 2],
      [2, 2],
    ],
    [
      [1, 99],
      [1, 5],
    ],
    [
      [7, undefined],
      [5, 5],
    ],
  ])('resolves %j against five items to %j', (range, expected) => {
    expect(resolveRangeBounds(range, 5)).toEqual(expected)
  })

  test.each<[RangeBounds, [number, number]]>([
    [
      [3, 1],
      [3, 1],
    ],
    [
      [2, 1],
      [2, 1],
    ],
    [
      [9, 1],
      [5, 1],
    ],
    [
      [3, -9],
      [3, 0],
    ],
  ])(
    'resolves the reversed range %j against five items to %j, which Content Lake reads as copying the items between the bounds',
    (range, expected) => {
      expect(resolveRangeBounds(range, 5)).toEqual(expected)
    },
  )

  test('an empty array has nothing to resolve', () => {
    expect(resolveRangeBounds([1, undefined], 0)).toEqual([0, 0])
  })
})

describe(resolveRangeSegments.name, () => {
  test('an `unset` of a range on a value that is not an array stands for no patch', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    expect(
      resolveRangeSegments(
        [
          {
            _type: 'block',
            _key: blockKey,
            children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
        {type: 'unset', path: [{_key: blockKey}, 'style', [0, '']]},
      ),
    ).toEqual([])
  })

  test('an `insert` at `replace` removes the range above the first covered item before replacing it, each at the index it holds in the value the range resolved against', () => {
    const keyGenerator = createTestKeyGenerator()
    const aKey = keyGenerator()
    const bKey = keyGenerator()
    const cKey = keyGenerator()
    const dKey = keyGenerator()
    const replacementKey = keyGenerator()
    const secondReplacementKey = keyGenerator()

    expect(
      resolveRangeSegments(
        [
          {_type: 'callout', _key: aKey, content: []},
          {_type: 'callout', _key: bKey, content: []},
          {_type: 'callout', _key: cKey, content: []},
          {_type: 'callout', _key: dKey, content: []},
        ],
        {
          type: 'insert',
          path: [[1, 3]],
          position: 'replace',
          items: [
            {_type: 'callout', _key: replacementKey, content: []},
            {_type: 'callout', _key: secondReplacementKey, content: []},
          ],
        },
      ),
    ).toEqual([
      {type: 'unset', origin: undefined, path: [2]},
      {
        type: 'insert',
        path: [1],
        position: 'replace',
        items: [
          {_type: 'callout', _key: replacementKey, content: []},
          {_type: 'callout', _key: secondReplacementKey, content: []},
        ],
      },
    ])
  })
})

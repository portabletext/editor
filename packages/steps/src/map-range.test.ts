import {readFileSync} from 'node:fs'
import type {Patch} from '@portabletext/patches'
import {
  compileSchema,
  isSpan,
  type PortableTextBlock,
  type SchemaDefinition,
} from '@portabletext/schema'
import {
  compileSchema as compileStepsSchema,
  type Schema as StepsSchema,
} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {
  compileContainers,
  getNodes,
  getTextBlock,
  type ContainerDeclaration,
} from '@portabletext/traversal'
import type {
  Containers as StepsContainers,
  Node as StepsNode,
} from '@portabletext/traversal'
import {describe, expect, test} from 'vitest'
import {interpretPatches} from './interpret-patches'
import {mapRange} from './map-range'
import {mapPoint, type Path, type Point, type Step} from './step-mapper'

const spanA = [{_key: 'b1'}, 'children', {_key: 's1'}]
const spanB = [{_key: 'b1'}, 'children', {_key: 's2'}]

describe(`${mapRange.name} with explicit steps`, () => {
  test('an insertion exactly at the range start rides the start past it, so the inserted text falls outside the range', () => {
    const range = {
      anchor: {path: spanA, offset: 4},
      focus: {path: spanA, offset: 8},
    }
    const steps: Array<Step> = [
      {type: 'insert.text', path: spanA, offset: 4, length: 3},
    ]

    expect(mapRange(steps, range)).toEqual({
      anchor: {path: spanA, offset: 7},
      focus: {path: spanA, offset: 11},
    })
  })

  test('an insertion exactly at the range end leaves the end behind it, so the inserted text falls outside the range', () => {
    const range = {
      anchor: {path: spanA, offset: 4},
      focus: {path: spanA, offset: 8},
    }
    const steps: Array<Step> = [
      {type: 'insert.text', path: spanA, offset: 8, length: 3},
    ]

    expect(
      mapRange(steps, range, {
        affinity: {anchor: 'forward', focus: 'backward'},
      }),
    ).toEqual({
      anchor: {path: spanA, offset: 4},
      focus: {path: spanA, offset: 8},
    })
  })

  test('an insertion strictly inside the range grows it', () => {
    const range = {
      anchor: {path: spanA, offset: 4},
      focus: {path: spanA, offset: 8},
    }
    const steps: Array<Step> = [
      {type: 'insert.text', path: spanA, offset: 6, length: 3},
    ]

    expect(mapRange(steps, range)).toEqual({
      anchor: {path: spanA, offset: 4},
      focus: {path: spanA, offset: 11},
    })
  })

  test('a collapsed range at an insertion point stays collapsed, before the insertion, with backward affinity', () => {
    const range = {
      anchor: {path: spanA, offset: 4},
      focus: {path: spanA, offset: 4},
    }
    const steps: Array<Step> = [
      {type: 'insert.text', path: spanA, offset: 4, length: 3},
    ]

    expect(
      mapRange(steps, range, {
        affinity: {anchor: 'backward', focus: 'backward'},
      }),
    ).toEqual({
      anchor: {path: spanA, offset: 4},
      focus: {path: spanA, offset: 4},
    })
  })

  test('a collapsed range strictly inside a later insertion still moves with it', () => {
    const range = {
      anchor: {path: spanA, offset: 4},
      focus: {path: spanA, offset: 4},
    }
    const steps: Array<Step> = [
      {type: 'insert.text', path: spanA, offset: 2, length: 3},
    ]

    expect(mapRange(steps, range)).toEqual({
      anchor: {path: spanA, offset: 7},
      focus: {path: spanA, offset: 7},
    })
  })

  test('a caret at an insertion stays before it with backward affinity', () => {
    const range = {
      anchor: {path: spanA, offset: 4},
      focus: {path: spanA, offset: 4},
    }
    const steps: Array<Step> = [
      {type: 'insert.text', path: spanA, offset: 4, length: 3},
    ]

    expect(
      mapRange(steps, range, {
        affinity: {anchor: 'backward', focus: 'backward'},
      }),
    ).toEqual({
      anchor: {path: spanA, offset: 4},
      focus: {path: spanA, offset: 4},
    })
  })

  test('a removal spanning the range end clamps the end to the removal start', () => {
    const range = {
      anchor: {path: spanA, offset: 2},
      focus: {path: spanA, offset: 6},
    }
    const steps: Array<Step> = [
      {type: 'remove.text', path: spanA, offset: 4, length: 10},
    ]

    expect(mapRange(steps, range)).toEqual({
      anchor: {path: spanA, offset: 2},
      focus: {path: spanA, offset: 4},
    })
  })

  test('a removal spanning the range start clamps the start to the removal start', () => {
    const range = {
      anchor: {path: spanA, offset: 4},
      focus: {path: spanA, offset: 10},
    }
    const steps: Array<Step> = [
      {type: 'remove.text', path: spanA, offset: 0, length: 6},
    ]

    expect(mapRange(steps, range)).toEqual({
      anchor: {path: spanA, offset: 0},
      focus: {path: spanA, offset: 4},
    })
  })

  test('a removed anchor shrinks to the surviving focus span', () => {
    const range = {
      anchor: {path: spanA, offset: 2},
      focus: {path: spanB, offset: 2},
    }
    const steps: Array<Step> = [
      {type: 'unset', nearest: {path: spanB, offset: 0}, path: spanA},
    ]

    expect(mapRange(steps, range, {fallback: 'nearest'})).toEqual({
      anchor: {path: spanB, offset: 0},
      focus: {path: spanB, offset: 2},
    })
  })

  test('a removed focus shrinks to the surviving anchor span', () => {
    const range = {
      anchor: {path: spanA, offset: 2},
      focus: {path: spanB, offset: 2},
    }
    const steps: Array<Step> = [
      {type: 'unset', nearest: {path: spanA, offset: 21}, path: spanB},
    ]

    expect(mapRange(steps, range, {fallback: 'nearest'})).toEqual({
      anchor: {path: spanA, offset: 2},
      focus: {path: spanA, offset: 21},
    })
  })

  test('an insertion at an anchor that sits after the focus stays outside the range with backward affinity', () => {
    const range = {
      anchor: {path: spanA, offset: 8},
      focus: {path: spanA, offset: 4},
    }
    const steps: Array<Step> = [
      {type: 'insert.text', path: spanA, offset: 8, length: 3},
    ]

    expect(
      mapRange(steps, range, {
        affinity: {anchor: 'backward', focus: 'forward'},
      }),
    ).toEqual({
      anchor: {path: spanA, offset: 8},
      focus: {path: spanA, offset: 4},
    })
  })

  test('an unrelated step on a different path leaves the range untransformed', () => {
    const range = {
      anchor: {path: spanA, offset: 2},
      focus: {path: spanA, offset: 5},
    }
    const steps: Array<Step> = [
      {type: 'insert.text', path: spanB, offset: 0, length: 3},
    ]

    expect(mapRange(steps, range)).toEqual(range)
  })
})

describe(`${mapRange.name} with deleted range endpoints`, () => {
  const nestedContainers: Array<ContainerDeclaration> = [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ]

  test('a range starting in a deleted span shrinks to its surviving text in the next span', () => {
    const steps: Array<Step> = [
      {
        type: 'unset',
        nearest: {path: [{_key: 'b0'}, 'children', {_key: 's2'}], offset: 0},
        path: [{_key: 'b0'}, 'children', {_key: 's1'}],
      },
    ]

    const range = {anchor: at('b0', 's1', 1), focus: at('b0', 's2', 2)}

    expect(mapRange(steps, range, {fallback: 'nearest'})).toEqual({
      anchor: at('b0', 's2', 0),
      focus: at('b0', 's2', 2),
    })
  })

  test('a range ending in a deleted span shrinks to its surviving text in the previous span', () => {
    const steps: Array<Step> = [
      {
        type: 'unset',
        nearest: {path: [{_key: 'b0'}, 'children', {_key: 's1'}], offset: 3},
        path: [{_key: 'b0'}, 'children', {_key: 's2'}],
      },
    ]

    const range = {anchor: at('b0', 's1', 1), focus: at('b0', 's2', 2)}

    expect(mapRange(steps, range, {fallback: 'nearest'})).toEqual({
      anchor: at('b0', 's1', 1),
      focus: at('b0', 's1', 3),
    })
  })

  test('a range whose end block is unset and reinserted unchanged elsewhere keeps both ends', () => {
    const base = [block('b0', [['s0', 'abc']]), block('b1', [['s1', 'def']])]
    const moved = base[1]!
    const steps = stepsOf({value: base}, [
      {type: 'unset', path: [{_key: 'b1'}], origin: 'local'},
      {
        type: 'insert',
        path: [{_key: 'b0'}],
        position: 'before',
        items: [moved],
        origin: 'local',
      },
    ])

    const range = {anchor: at('b0', 's0', 3), focus: at('b1', 's1', 2)}

    expect(mapRange(steps, range)).toEqual({
      anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 3},
      focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 2},
    })
  })

  test('an anchor after the focus stays the anchor', () => {
    const steps: Array<Step> = [
      {
        type: 'unset',
        nearest: {path: [{_key: 'b0'}, 'children', {_key: 's2'}], offset: 0},
        path: [{_key: 'b0'}, 'children', {_key: 's1'}],
      },
    ]
    const range = {
      anchor: at('b0', 's2', 2),
      focus: at('b0', 's1', 1),
    }

    expect(mapRange(steps, range, {fallback: 'nearest'})).toEqual({
      anchor: at('b0', 's2', 2),
      focus: at('b0', 's2', 0),
    })
  })

  test('collapses deleted selections at the surviving gap at root depth', () => {
    const withinSpan = readRangeCapture('delete-within-span@root')
    expect
      .soft(
        mapRange(
          stepsOf(
            {
              schema: compileSchema(withinSpan.schema),
              value: withinSpan.seedValue,
            },
            withinSpan.patches,
          ),
          {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 4},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 5},
          },
          {fallback: 'nearest'},
        ),
      )
      .toEqual({
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 4},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 4},
      })

    const typedAcrossBlocks = readRangeCapture('range-type-across-blocks@root')
    expect
      .soft(
        mapRange(
          stepsOf(
            {
              schema: compileSchema(typedAcrossBlocks.schema),
              value: typedAcrossBlocks.seedValue,
            },
            typedAcrossBlocks.patches,
          ),
          {
            anchor: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 0},
            focus: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 1},
          },
          {fallback: 'nearest'},
        ),
      )
      .toEqual({
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
      })

    const deletedAcrossBlocks = readRangeCapture(
      'range-delete-across-three-blocks@root',
    )
    expect
      .soft(
        mapRange(
          stepsOf(
            {
              schema: compileSchema(deletedAcrossBlocks.schema),
              value: deletedAcrossBlocks.seedValue,
            },
            deletedAcrossBlocks.patches,
          ),
          {
            anchor: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 0},
            focus: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 1},
          },
          {fallback: 'nearest'},
        ),
      )
      .toEqual({
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
      })

    expect
      .soft(
        mapRange(
          stepsOf({value: withinSpan.seedValue}, [
            {
              type: 'diffMatchPatch',
              path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
              value: '@@ -1,11 +1,3 @@\n-foo bar \n baz\n',
            },
          ]),
          {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 4},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 5},
          },
          {fallback: 'nearest'},
        ),
      )
      .toEqual({
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
      })

    expect
      .soft(
        mapRange(
          stepsOf({value: withinSpan.seedValue}, [
            {
              type: 'diffMatchPatch',
              path: [{_key: 'k0'}, 'children', {_key: 'k1'}, 'text'],
              value: '@@ -1,11 +0,0 @@\n-foo bar baz\n',
            },
          ]),
          {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 4},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 5},
          },
          {fallback: 'nearest'},
        ),
      )
      .toEqual({
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
      })
  })

  test('collapses deleted selections at the surviving gap at container depth', () => {
    const withinSpan = readRangeCapture('delete-within-span@container')
    const withinSpanSchema = compileSchema(withinSpan.schema)
    const withinSpanContainers = compileContainers(
      withinSpanSchema,
      nestedContainers,
    )
    expect
      .soft(
        mapRange(
          stepsOf(
            {
              schema: withinSpanSchema,
              containers: withinSpanContainers,
              value: withinSpan.seedValue,
            },
            withinSpan.patches,
          ),
          {
            anchor: {
              path: [
                {_key: 'k2'},
                'content',
                {_key: 'k0'},
                'children',
                {_key: 'k1'},
              ],
              offset: 4,
            },
            focus: {
              path: [
                {_key: 'k2'},
                'content',
                {_key: 'k0'},
                'children',
                {_key: 'k1'},
              ],
              offset: 5,
            },
          },
          {fallback: 'nearest'},
        ),
      )
      .toEqual({
        anchor: {
          path: [
            {_key: 'k2'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 4,
        },
        focus: {
          path: [
            {_key: 'k2'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 4,
        },
      })

    const typedAcrossBlocks = readRangeCapture(
      'range-type-across-blocks@container',
    )
    const typedAcrossBlocksSchema = compileSchema(typedAcrossBlocks.schema)
    const typedAcrossBlocksContainers = compileContainers(
      typedAcrossBlocksSchema,
      nestedContainers,
    )
    expect
      .soft(
        mapRange(
          stepsOf(
            {
              schema: typedAcrossBlocksSchema,
              containers: typedAcrossBlocksContainers,
              value: typedAcrossBlocks.seedValue,
            },
            typedAcrossBlocks.patches,
          ),
          {
            anchor: {
              path: [
                {_key: 'k4'},
                'content',
                {_key: 'k2'},
                'children',
                {_key: 'k3'},
              ],
              offset: 0,
            },
            focus: {
              path: [
                {_key: 'k4'},
                'content',
                {_key: 'k2'},
                'children',
                {_key: 'k3'},
              ],
              offset: 1,
            },
          },
          {fallback: 'nearest'},
        ),
      )
      .toEqual({
        anchor: {
          path: [
            {_key: 'k4'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
        },
        focus: {
          path: [
            {_key: 'k4'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
        },
      })

    const deletedAcrossBlocks = readRangeCapture(
      'range-delete-across-three-blocks@container',
    )
    const deletedAcrossBlocksSchema = compileSchema(deletedAcrossBlocks.schema)
    const deletedAcrossBlocksContainers = compileContainers(
      deletedAcrossBlocksSchema,
      nestedContainers,
    )
    expect
      .soft(
        mapRange(
          stepsOf(
            {
              schema: deletedAcrossBlocksSchema,
              containers: deletedAcrossBlocksContainers,
              value: deletedAcrossBlocks.seedValue,
            },
            deletedAcrossBlocks.patches,
          ),
          {
            anchor: {
              path: [
                {_key: 'k6'},
                'content',
                {_key: 'k2'},
                'children',
                {_key: 'k3'},
              ],
              offset: 0,
            },
            focus: {
              path: [
                {_key: 'k6'},
                'content',
                {_key: 'k2'},
                'children',
                {_key: 'k3'},
              ],
              offset: 1,
            },
          },
          {fallback: 'nearest'},
        ),
      )
      .toEqual({
        anchor: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
        },
        focus: {
          path: [
            {_key: 'k6'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
        },
      })
  })

  test('collapses deleted selections at the surviving gap at nested depth', () => {
    const withinSpan = readRangeCapture('delete-within-span@nested')
    const withinSpanSchema = compileSchema(withinSpan.schema)
    const withinSpanContainers = compileContainers(
      withinSpanSchema,
      nestedContainers,
    )
    expect
      .soft(
        mapRange(
          stepsOf(
            {
              schema: withinSpanSchema,
              containers: withinSpanContainers,
              value: withinSpan.seedValue,
            },
            withinSpan.patches,
          ),
          {
            anchor: {
              path: [
                {_key: 'k3'},
                'content',
                {_key: 'k2'},
                'content',
                {_key: 'k0'},
                'children',
                {_key: 'k1'},
              ],
              offset: 4,
            },
            focus: {
              path: [
                {_key: 'k3'},
                'content',
                {_key: 'k2'},
                'content',
                {_key: 'k0'},
                'children',
                {_key: 'k1'},
              ],
              offset: 5,
            },
          },
          {fallback: 'nearest'},
        ),
      )
      .toEqual({
        anchor: {
          path: [
            {_key: 'k3'},
            'content',
            {_key: 'k2'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 4,
        },
        focus: {
          path: [
            {_key: 'k3'},
            'content',
            {_key: 'k2'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 4,
        },
      })

    const typedAcrossBlocks = readRangeCapture(
      'range-type-across-blocks@nested',
    )
    const typedAcrossBlocksSchema = compileSchema(typedAcrossBlocks.schema)
    const typedAcrossBlocksContainers = compileContainers(
      typedAcrossBlocksSchema,
      nestedContainers,
    )
    expect
      .soft(
        mapRange(
          stepsOf(
            {
              schema: typedAcrossBlocksSchema,
              containers: typedAcrossBlocksContainers,
              value: typedAcrossBlocks.seedValue,
            },
            typedAcrossBlocks.patches,
          ),
          {
            anchor: {
              path: [
                {_key: 'k5'},
                'content',
                {_key: 'k4'},
                'content',
                {_key: 'k2'},
                'children',
                {_key: 'k3'},
              ],
              offset: 0,
            },
            focus: {
              path: [
                {_key: 'k5'},
                'content',
                {_key: 'k4'},
                'content',
                {_key: 'k2'},
                'children',
                {_key: 'k3'},
              ],
              offset: 1,
            },
          },
          {fallback: 'nearest'},
        ),
      )
      .toEqual({
        anchor: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k4'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
        },
        focus: {
          path: [
            {_key: 'k5'},
            'content',
            {_key: 'k4'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
        },
      })

    const deletedAcrossBlocks = readRangeCapture(
      'range-delete-across-three-blocks@nested',
    )
    const deletedAcrossBlocksSchema = compileSchema(deletedAcrossBlocks.schema)
    const deletedAcrossBlocksContainers = compileContainers(
      deletedAcrossBlocksSchema,
      nestedContainers,
    )
    expect
      .soft(
        mapRange(
          stepsOf(
            {
              schema: deletedAcrossBlocksSchema,
              containers: deletedAcrossBlocksContainers,
              value: deletedAcrossBlocks.seedValue,
            },
            deletedAcrossBlocks.patches,
          ),
          {
            anchor: {
              path: [
                {_key: 'k7'},
                'content',
                {_key: 'k6'},
                'content',
                {_key: 'k2'},
                'children',
                {_key: 'k3'},
              ],
              offset: 0,
            },
            focus: {
              path: [
                {_key: 'k7'},
                'content',
                {_key: 'k6'},
                'content',
                {_key: 'k2'},
                'children',
                {_key: 'k3'},
              ],
              offset: 1,
            },
          },
          {fallback: 'nearest'},
        ),
      )
      .toEqual({
        anchor: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k6'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
        },
        focus: {
          path: [
            {_key: 'k7'},
            'content',
            {_key: 'k6'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
        },
      })
  })
})

describe(`${mapRange.name} when endpoints cross after moves`, () => {
  test('when the block holding the end of "c\\nde" is unset and reinserted unchanged above its start, the range keeps both ends', () => {
    const base = [block('b0', [['s0', 'abc']]), block('b1', [['s1', 'def']])]
    const moved = base[1]!
    const patches = [
      {type: 'unset' as const, path: [{_key: 'b1'}], origin: 'local' as const},
      {
        type: 'insert' as const,
        path: [{_key: 'b0'}],
        position: 'before' as const,
        items: [moved],
        origin: 'local' as const,
      },
    ]
    const steps = stepsOf({value: base}, patches)
    const range = {anchor: at('b0', 's0', 2), focus: at('b1', 's1', 2)}

    expect(mapRange(steps, range)).toEqual({
      anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 2},
      focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 2},
    })
  })

  test('a block moved between the edges of "c\\nde" without swapping them leaves the edges alone', () => {
    const base = [
      block('b0', [['s0', 'abc']]),
      block('b1', [['s1', 'def']]),
      block('b2', [['s2', 'ghi']]),
    ]
    const steps = stepsOf({value: base}, [
      {type: 'unset', path: [{_key: 'b2'}], origin: 'local'},
      {
        type: 'insert',
        path: [{_key: 'b0'}],
        position: 'after',
        items: [base[2]!],
        origin: 'local',
      },
    ])
    const range = {anchor: at('b0', 's0', 2), focus: at('b1', 's1', 2)}

    expect(mapRange(steps, range)).toEqual({
      anchor: at('b0', 's0', 2),
      focus: at('b1', 's1', 2),
    })
  })
})

describe(`${mapRange.name} with nested object fields`, () => {
  test('object field text is included when shrinking range', () => {
    const keyGenerator = createTestKeyGenerator()
    const key0 = keyGenerator()
    const key1 = keyGenerator()
    const key2 = keyGenerator()
    const key3 = keyGenerator()
    expect(
      mapRange(
        [
          {
            type: 'unset',
            nearest: {
              path: [
                {_key: key0},
                'details',
                'body',
                {_key: key1},
                'children',
                {_key: key3},
              ],
              offset: 0,
            },
            path: [
              {_key: key0},
              'details',
              'body',
              {_key: key1},
              'children',
              {_key: key2},
            ],
          },
        ],
        {
          anchor: {
            path: [
              {_key: key0},
              'details',
              'body',
              {_key: key1},
              'children',
              {_key: key2},
            ],
            offset: 1,
          },
          focus: {
            path: [
              {_key: key0},
              'details',
              'body',
              {_key: key1},
              'children',
              {_key: key3},
            ],
            offset: 2,
          },
        },
        {fallback: 'nearest'},
      ),
    ).toEqual({
      anchor: {
        path: [
          {_key: key0},
          'details',
          'body',
          {_key: key1},
          'children',
          {_key: key3},
        ],
        offset: 0,
      },
      focus: {
        path: [
          {_key: key0},
          'details',
          'body',
          {_key: key1},
          'children',
          {_key: key3},
        ],
        offset: 2,
      },
    })
  })
})

test.each(['root', 'container', 'nested'])(
  'removed carets collapse at %s depth',
  (depth) => {
    const fixture = readRangeCapture(
      `range-delete-across-three-blocks@${depth}`,
    )
    const schema = compileSchema(fixture.schema)
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'callout', arrayField: 'content'},
      {kind: 'container', type: 'aside', arrayField: 'content'},
    ])
    const spans = [
      ...getNodes(
        {context: {schema, containers, value: fixture.seedValue}},
        {match: (node) => isSpan({schema}, node)},
      ),
    ].map((span) => ({...span, path: span.path as Path}))
    const middle = {path: spans[1]!.path, offset: 0}
    const change = stepsOf(
      {schema, containers, value: fixture.seedValue},
      fixture.patches,
    )
    const gap = {path: spans[0]!.path, offset: 2}
    expect(
      mapRange(change, {anchor: middle, focus: middle}, {fallback: 'nearest'}),
    ).toEqual({
      anchor: gap,
      focus: gap,
    })
  },
)

test.each(['root', 'container', 'nested'])(
  'keeps a deleted gap in its surviving span at %s depth',
  (depth) => {
    const fixture = readRangeCapture(
      `range-delete-across-three-blocks@${depth}`,
    )
    const schema = compileSchema(fixture.schema)
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'callout', arrayField: 'content'},
      {kind: 'container', type: 'aside', arrayField: 'content'},
    ])
    const spans = [
      ...getNodes(
        {context: {schema, containers, value: fixture.seedValue}},
        {match: (node) => isSpan({schema}, node)},
      ),
    ].map((span) => ({...span, path: span.path as Path}))
    const middle = {path: spans[1]!.path, offset: 0}
    const change = stepsOf({schema, containers, value: fixture.seedValue}, [
      {
        type: 'diffMatchPatch',
        path: [...middle.path, 'text'],
        value: '@@ -1,3 +0,0 @@\n-bar\n',
      },
    ])
    const gap = {path: middle.path, offset: 0}
    expect(
      mapRange(
        change,
        {
          anchor: gap,
          focus: {path: middle.path, offset: 3},
        },
        {fallback: 'nearest'},
      ),
    ).toEqual({anchor: gap, focus: gap})
  },
)

test.each(['root', 'container', 'nested'])(
  'maps inline-object edges inward in both directions at %s depth',
  (depth) => {
    const fixture = readRangeCapture(
      `range-delete-across-three-blocks@${depth}`,
    )
    const keyGenerator = createTestKeyGenerator()
    const inlineKey = keyGenerator()
    const schema = compileSchema({
      ...fixture.schema,
      inlineObjects: [{name: 'stock'}],
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'callout', arrayField: 'content'},
      {kind: 'container', type: 'aside', arrayField: 'content'},
    ])
    const snapshot = {context: {schema, containers, value: fixture.seedValue}}
    const spans = [
      ...getNodes(snapshot, {match: (node) => isSpan({schema}, node)}),
    ].map((span) => ({...span, path: span.path as Path}))
    const parentPath = spans[1]!.path.slice(0, -2) as Path
    const parent = getTextBlock(snapshot, [...parentPath])!
    parent.node.children = [
      {_type: 'stock', _key: inlineKey},
      {_type: 'span', _key: keyGenerator(), text: 'bar', marks: []},
    ]
    const change = stepsOf(
      {schema, containers, value: fixture.seedValue},
      fixture.patches,
    )
    const start = {path: spans[0]!.path, offset: 1}
    const inline = {
      path: [...parentPath, 'children', {_key: inlineKey}],
      offset: 0,
    }
    const end = {path: spans[0]!.path, offset: 2}
    expect(
      mapRange(change, {anchor: start, focus: inline}, {fallback: 'nearest'}),
    ).toEqual({
      anchor: start,
      focus: end,
    })
    expect(
      mapRange(change, {anchor: inline, focus: start}, {fallback: 'nearest'}),
    ).toEqual({anchor: end, focus: start})
  },
)

test.each(['root', 'container', 'nested'])(
  'keeps the surviving inline object before an edge insertion at %s depth',
  (depth) => {
    const fixture = readRangeCapture(`type-text@${depth}`)
    const schema = compileSchema({
      ...fixture.schema,
      inlineObjects: [{name: 'stock'}],
    })
    const containers = compileContainers(schema, [
      {kind: 'container', type: 'callout', arrayField: 'content'},
      {kind: 'container', type: 'aside', arrayField: 'content'},
    ])
    const snapshot = {context: {schema, containers, value: fixture.seedValue}}
    const [first] = getNodes(snapshot, {
      match: (node) => isSpan({schema}, node),
    })
    const parentPath = first!.path.slice(0, -2) as Path
    const parent = getTextBlock(snapshot, [...parentPath])!
    const keyGenerator = createTestKeyGenerator('inline')
    const inlineKey = keyGenerator()
    const spanKey = keyGenerator()
    parent.node.children = [
      {_type: 'stock', _key: inlineKey},
      {_type: 'span', _key: spanKey, text: 'bar', marks: []},
    ]
    const path = [...parentPath, 'children', {_key: spanKey}]
    const change = stepsOf({schema, containers, value: fixture.seedValue}, [
      {
        type: 'diffMatchPatch',
        path: [...path, 'text'],
        value: '@@ -1,3 +1,4 @@\n+X\n bar\n',
      },
    ])
    const inline = {
      path: [...parentPath, 'children', {_key: inlineKey}],
      offset: 0,
    }
    const end = {path, offset: 2}
    const mappedStart = inline
    const mappedEnd = {path, offset: 3}
    expect(mapRange(change, {anchor: inline, focus: end})).toEqual({
      anchor: mappedStart,
      focus: mappedEnd,
    })
    expect(mapRange(change, {anchor: end, focus: inline})).toEqual({
      anchor: mappedEnd,
      focus: mappedStart,
    })
  },
)

test.each([
  {
    depth: 'root',
    parentPath: [{_key: 'k2'}],
    middlePath: [{_key: 'k2'}, 'children', {_key: 'k3'}],
  },
  {
    depth: 'container',
    parentPath: [{_key: 'k6'}, 'content', {_key: 'k2'}],
    middlePath: [
      {_key: 'k6'},
      'content',
      {_key: 'k2'},
      'children',
      {_key: 'k3'},
    ],
  },
  {
    depth: 'nested',
    parentPath: [
      {_key: 'k7'},
      'content',
      {_key: 'k6'},
      'content',
      {_key: 'k2'},
    ],
    middlePath: [
      {_key: 'k7'},
      'content',
      {_key: 'k6'},
      'content',
      {_key: 'k2'},
      'children',
      {_key: 'k3'},
    ],
  },
])(
  'keeps a removed span gap in its surviving block at $depth depth',
  ({parentPath, middlePath}) => {
    const keyGenerator = createTestKeyGenerator('gap')
    const spanKey = keyGenerator()
    const gap = {path: [...parentPath, 'children', {_key: spanKey}], offset: 0}
    const change: Array<Step> = [
      {type: 'unset', nearest: gap, path: middlePath},
    ]
    expect(
      mapRange(
        change,
        {
          anchor: {path: middlePath, offset: 0},
          focus: {path: middlePath, offset: 3},
        },
        {fallback: 'nearest'},
      ),
    ).toEqual({anchor: gap, focus: gap})
  },
)

test.each(['root', 'container', 'nested'])(
  'maps captured inline-only range forms inward at %s depth',
  (depth) => {
    for (const kind of ['unrelated', 'left']) {
      const capture = JSON.parse(
        readFileSync(
          new URL(
            `./__fixtures__/inline-ranges/${depth}-${kind}.json`,
            import.meta.url,
          ),
          'utf8',
        ),
      ) as {
        before: Array<PortableTextBlock>
        schemaDefinition: SchemaDefinition
        mutations: Array<{patches: Array<Patch>}>
        points: {left: Point; inline: Point; right: Point}
      }
      const schema = compileSchema(capture.schemaDefinition)
      const containers = compileContainers(schema, [
        {kind: 'container', type: 'callout', arrayField: 'content'},
      ])
      const change = stepsOf(
        {
          schema,
          containers,
          value: capture.before,
        },
        capture.mutations.flatMap((mutation) => mutation.patches),
      )
      const {left, inline, right} = capture.points
      const mappedLeft = {
        ...left,
        offset: left.offset + (kind === 'left' ? 1 : 0),
      }
      expect(mapRange(change, {anchor: left, focus: inline})).toEqual({
        anchor: mappedLeft,
        focus: inline,
      })
      expect(mapRange(change, {anchor: left, focus: right})).toEqual({
        anchor: mappedLeft,
        focus: right,
      })
      expect(
        mapRange(change, {anchor: right, focus: left, backward: true}),
      ).toEqual({
        anchor: right,
        focus: mappedLeft,
        backward: true,
      })
      expect(mapRange(change, {anchor: inline, focus: right})).toEqual({
        anchor: inline,
        focus: right,
      })
    }
  },
)

test('nearest merged gap annotation-remove root', () => {
  const fixture = readRangeCapture('annotation-remove@root')
  const schema = compileSchema(fixture.schema)
  const spans = [
    ...getNodes(
      {context: {schema, containers: new Map(), value: fixture.seedValue}},
      {match: (node) => isSpan({schema}, node)},
    ),
  ].map((span) => ({...span, path: span.path as Path}))
  const start = {path: spans[1]!.path, offset: 3}
  const end = {path: spans[2]!.path, offset: 0}
  const expected = {path: spans[0]!.path, offset: 7}
  const change = stepsOf({schema, value: fixture.seedValue}, fixture.patches)
  expect(
    mapRange(
      change,
      {anchor: start, focus: end},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: expected,
    focus: expected,
  })
  expect(
    mapRange(
      change,
      {anchor: start, focus: start},
      {affinity: {anchor: 'backward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: expected,
    focus: expected,
  })
  expect(
    mapPoint(change, start, {affinity: 'backward', fallback: 'nearest'}),
  ).toEqual(expected)
})

test('nearest merged gap decorator-remove-whole-span root', () => {
  const fixture = readRangeCapture('decorator-remove-whole-span@root')
  const schema = compileSchema(fixture.schema)
  const spans = [
    ...getNodes(
      {context: {schema, containers: new Map(), value: fixture.seedValue}},
      {match: (node) => isSpan({schema}, node)},
    ),
  ].map((span) => ({...span, path: span.path as Path}))
  const start = {path: spans[1]!.path, offset: 3}
  const end = {path: spans[2]!.path, offset: 0}
  const expected = {path: spans[0]!.path, offset: 7}
  const change = stepsOf({schema, value: fixture.seedValue}, fixture.patches)
  expect(
    mapRange(
      change,
      {anchor: start, focus: end},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: expected,
    focus: expected,
  })
  expect(
    mapRange(
      change,
      {anchor: start, focus: start},
      {affinity: {anchor: 'backward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: expected,
    focus: expected,
  })
  expect(
    mapPoint(change, start, {affinity: 'backward', fallback: 'nearest'}),
  ).toEqual(expected)
})

test('nearest removed span root', () => {
  const parentPath = [{_key: 'k0'}]
  const keyGenerator = createTestKeyGenerator('gap')
  const keys = [keyGenerator(), keyGenerator(), keyGenerator(), keyGenerator()]
  const path = [...parentPath, 'children', {_key: keys[2]!}]
  const expected = {
    path: [...parentPath, 'children', {_key: keys[1]!}],
    offset: 3,
  }
  const change: Array<Step> = [{type: 'unset', nearest: expected, path}]
  expect(
    mapRange(
      change,
      {
        anchor: {path, offset: 0},
        focus: {path, offset: 3},
      },
      {fallback: 'nearest'},
    ),
  ).toEqual({anchor: expected, focus: expected})
})

test('surviving inline object unrelated root', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@root')
  const schema = compileSchema({
    ...fixture.schema,
    inlineObjects: [{name: 'stock'}],
  })
  const snapshot = {
    context: {schema, containers: new Map(), value: fixture.seedValue},
  }
  const spans = [
    ...getNodes(snapshot, {match: (node) => isSpan({schema}, node)}),
  ].map((span) => ({...span, path: span.path as Path}))
  const parentPath = spans[0]!.path.slice(0, -2) as Path
  const parent = getTextBlock(snapshot, [...parentPath])!
  const keyGenerator = createTestKeyGenerator('inline')
  const firstKey = keyGenerator()
  const inlineKey = keyGenerator()
  const lastKey = keyGenerator()
  parent.node.children = [
    {_type: 'span', _key: firstKey, text: 'foo', marks: []},
    {_type: 'stock', _key: inlineKey},
    {_type: 'span', _key: lastKey, text: 'bar', marks: []},
  ]
  const inline = {
    path: [...parentPath, 'children', {_key: inlineKey}],
    offset: 0,
  }
  const end = {path: [...parentPath, 'children', {_key: lastKey}], offset: 0}
  const change = stepsOf({schema, value: fixture.seedValue}, [
    {
      type: 'diffMatchPatch',
      path: [...spans[1]!.path, 'text'],
      value: '@@ -1,3 +1,4 @@\n+X\n bar\n',
    },
  ])
  expect(mapRange(change, {anchor: inline, focus: end})).toEqual({
    anchor: inline,
    focus: end,
  })
  expect(mapRange(change, {anchor: end, focus: inline})).toEqual({
    anchor: end,
    focus: inline,
  })
  const start = {path: [...parentPath, 'children', {_key: firstKey}], offset: 3}
  expect(mapRange(change, {anchor: start, focus: inline})).toEqual({
    anchor: start,
    focus: inline,
  })
  expect(mapRange(change, {anchor: inline, focus: start})).toEqual({
    anchor: inline,
    focus: start,
  })
})

test('surviving inline object adjacent root', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@root')
  const schema = compileSchema({
    ...fixture.schema,
    inlineObjects: [{name: 'stock'}],
  })
  const snapshot = {
    context: {schema, containers: new Map(), value: fixture.seedValue},
  }
  const spans = [
    ...getNodes(snapshot, {match: (node) => isSpan({schema}, node)}),
  ].map((span) => ({...span, path: span.path as Path}))
  const parentPath = spans[0]!.path.slice(0, -2) as Path
  const parent = getTextBlock(snapshot, [...parentPath])!
  const keyGenerator = createTestKeyGenerator('inline')
  const firstKey = keyGenerator()
  const inlineKey = keyGenerator()
  const lastKey = keyGenerator()
  parent.node.children = [
    {_type: 'span', _key: firstKey, text: 'foo', marks: []},
    {_type: 'stock', _key: inlineKey},
    {_type: 'span', _key: lastKey, text: 'bar', marks: []},
  ]
  const inline = {
    path: [...parentPath, 'children', {_key: inlineKey}],
    offset: 0,
  }
  const end = {path: [...parentPath, 'children', {_key: lastKey}], offset: 0}
  const change = stepsOf({schema, value: fixture.seedValue}, [
    {
      type: 'diffMatchPatch',
      path: [...end.path, 'text'],
      value: '@@ -1,3 +1,4 @@\n+X\n bar\n',
    },
  ])
  expect(
    mapRange(
      change,
      {anchor: inline, focus: end},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: inline,
    focus: end,
  })
  expect(
    mapRange(
      change,
      {anchor: end, focus: inline},
      {affinity: {anchor: 'backward', focus: 'forward'}, fallback: 'nearest'},
    ),
  ).toEqual({anchor: end, focus: inline})
  const start = {path: [...parentPath, 'children', {_key: firstKey}], offset: 3}
  expect(
    mapRange(
      change,
      {anchor: start, focus: inline},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: start,
    focus: inline,
  })
  expect(
    mapRange(
      change,
      {anchor: inline, focus: start},
      {affinity: {anchor: 'backward', focus: 'forward'}, fallback: 'nearest'},
    ),
  ).toEqual({anchor: inline, focus: start})
})

test('removed block path collapsed root', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@root')
  const schema = compileSchema(fixture.schema)
  const spans = [
    ...getNodes(
      {context: {schema, containers: new Map(), value: fixture.seedValue}},
      {match: (node) => isSpan({schema}, node)},
    ),
  ].map((span) => ({...span, path: span.path as Path}))
  const removed = {path: spans[1]!.path.slice(0, -2), offset: 0}
  const start = removed
  const gap = {path: spans[0]!.path, offset: 2}
  const change = stepsOf({schema, value: fixture.seedValue}, fixture.patches)
  expect(
    mapRange(change, {anchor: start, focus: removed}, {fallback: 'nearest'}),
  ).toEqual({
    anchor: gap,
    focus: gap,
  })
})

test('removed block path range root', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@root')
  const schema = compileSchema(fixture.schema)
  const spans = [
    ...getNodes(
      {context: {schema, containers: new Map(), value: fixture.seedValue}},
      {match: (node) => isSpan({schema}, node)},
    ),
  ].map((span) => ({...span, path: span.path as Path}))
  const removed = {path: spans[1]!.path.slice(0, -2), offset: 0}
  const start = {path: spans[0]!.path, offset: 1}
  const gap = {path: spans[0]!.path, offset: 2}
  const change = stepsOf({schema, value: fixture.seedValue}, fixture.patches)
  expect(
    mapRange(change, {anchor: start, focus: removed}, {fallback: 'nearest'}),
  ).toEqual({
    anchor: start,
    focus: gap,
  })
})

test('nearest merged gap annotation-remove container', () => {
  const fixture = readRangeCapture('annotation-remove@container')
  const schema = compileSchema(fixture.schema)
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const spans = [
    ...getNodes(
      {context: {schema, containers, value: fixture.seedValue}},
      {match: (node) => isSpan({schema}, node)},
    ),
  ].map((span) => ({...span, path: span.path as Path}))
  const start = {path: spans[1]!.path, offset: 3}
  const end = {path: spans[2]!.path, offset: 0}
  const expected = {path: spans[0]!.path, offset: 7}
  const change = stepsOf(
    {schema, containers, value: fixture.seedValue},
    fixture.patches,
  )
  expect(
    mapRange(
      change,
      {anchor: start, focus: end},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: expected,
    focus: expected,
  })
  expect(
    mapRange(
      change,
      {anchor: start, focus: start},
      {affinity: {anchor: 'backward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: expected,
    focus: expected,
  })
  expect(
    mapPoint(change, start, {affinity: 'backward', fallback: 'nearest'}),
  ).toEqual(expected)
})

test('nearest merged gap decorator-remove-whole-span container', () => {
  const fixture = readRangeCapture('decorator-remove-whole-span@container')
  const schema = compileSchema(fixture.schema)
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const spans = [
    ...getNodes(
      {context: {schema, containers, value: fixture.seedValue}},
      {match: (node) => isSpan({schema}, node)},
    ),
  ].map((span) => ({...span, path: span.path as Path}))
  const start = {path: spans[1]!.path, offset: 3}
  const end = {path: spans[2]!.path, offset: 0}
  const expected = {path: spans[0]!.path, offset: 7}
  const change = stepsOf(
    {schema, containers, value: fixture.seedValue},
    fixture.patches,
  )
  expect(
    mapRange(
      change,
      {anchor: start, focus: end},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: expected,
    focus: expected,
  })
  expect(
    mapRange(
      change,
      {anchor: start, focus: start},
      {affinity: {anchor: 'backward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: expected,
    focus: expected,
  })
  expect(
    mapPoint(change, start, {affinity: 'backward', fallback: 'nearest'}),
  ).toEqual(expected)
})

test('nearest removed span container', () => {
  const parentPath = [{_key: 'k2'}, 'content', {_key: 'k0'}]
  const keyGenerator = createTestKeyGenerator('gap')
  const keys = [keyGenerator(), keyGenerator(), keyGenerator(), keyGenerator()]
  const path = [...parentPath, 'children', {_key: keys[2]!}]
  const expected = {
    path: [...parentPath, 'children', {_key: keys[1]!}],
    offset: 3,
  }
  const change: Array<Step> = [{type: 'unset', nearest: expected, path}]
  expect(
    mapRange(
      change,
      {
        anchor: {path, offset: 0},
        focus: {path, offset: 3},
      },
      {fallback: 'nearest'},
    ),
  ).toEqual({anchor: expected, focus: expected})
})

test('surviving inline object unrelated container', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@container')
  const schema = compileSchema({
    ...fixture.schema,
    inlineObjects: [{name: 'stock'}],
  })
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const snapshot = {context: {schema, containers, value: fixture.seedValue}}
  const spans = [
    ...getNodes(snapshot, {match: (node) => isSpan({schema}, node)}),
  ].map((span) => ({...span, path: span.path as Path}))
  const parentPath = spans[0]!.path.slice(0, -2) as Path
  const parent = getTextBlock(snapshot, [...parentPath])!
  const keyGenerator = createTestKeyGenerator('inline')
  const firstKey = keyGenerator()
  const inlineKey = keyGenerator()
  const lastKey = keyGenerator()
  parent.node.children = [
    {_type: 'span', _key: firstKey, text: 'foo', marks: []},
    {_type: 'stock', _key: inlineKey},
    {_type: 'span', _key: lastKey, text: 'bar', marks: []},
  ]
  const inline = {
    path: [...parentPath, 'children', {_key: inlineKey}],
    offset: 0,
  }
  const end = {path: [...parentPath, 'children', {_key: lastKey}], offset: 0}
  const change = stepsOf({schema, containers, value: fixture.seedValue}, [
    {
      type: 'diffMatchPatch',
      path: [...spans[1]!.path, 'text'],
      value: '@@ -1,3 +1,4 @@\n+X\n bar\n',
    },
  ])
  expect(mapRange(change, {anchor: inline, focus: end})).toEqual({
    anchor: inline,
    focus: end,
  })
  expect(mapRange(change, {anchor: end, focus: inline})).toEqual({
    anchor: end,
    focus: inline,
  })
  const start = {path: [...parentPath, 'children', {_key: firstKey}], offset: 3}
  expect(mapRange(change, {anchor: start, focus: inline})).toEqual({
    anchor: start,
    focus: inline,
  })
  expect(mapRange(change, {anchor: inline, focus: start})).toEqual({
    anchor: inline,
    focus: start,
  })
})

test('surviving inline object adjacent container', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@container')
  const schema = compileSchema({
    ...fixture.schema,
    inlineObjects: [{name: 'stock'}],
  })
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const snapshot = {context: {schema, containers, value: fixture.seedValue}}
  const spans = [
    ...getNodes(snapshot, {match: (node) => isSpan({schema}, node)}),
  ].map((span) => ({...span, path: span.path as Path}))
  const parentPath = spans[0]!.path.slice(0, -2) as Path
  const parent = getTextBlock(snapshot, [...parentPath])!
  const keyGenerator = createTestKeyGenerator('inline')
  const firstKey = keyGenerator()
  const inlineKey = keyGenerator()
  const lastKey = keyGenerator()
  parent.node.children = [
    {_type: 'span', _key: firstKey, text: 'foo', marks: []},
    {_type: 'stock', _key: inlineKey},
    {_type: 'span', _key: lastKey, text: 'bar', marks: []},
  ]
  const inline = {
    path: [...parentPath, 'children', {_key: inlineKey}],
    offset: 0,
  }
  const end = {path: [...parentPath, 'children', {_key: lastKey}], offset: 0}
  const change = stepsOf({schema, containers, value: fixture.seedValue}, [
    {
      type: 'diffMatchPatch',
      path: [...end.path, 'text'],
      value: '@@ -1,3 +1,4 @@\n+X\n bar\n',
    },
  ])
  expect(
    mapRange(
      change,
      {anchor: inline, focus: end},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: inline,
    focus: end,
  })
  expect(
    mapRange(
      change,
      {anchor: end, focus: inline},
      {affinity: {anchor: 'backward', focus: 'forward'}, fallback: 'nearest'},
    ),
  ).toEqual({anchor: end, focus: inline})
  const start = {path: [...parentPath, 'children', {_key: firstKey}], offset: 3}
  expect(
    mapRange(
      change,
      {anchor: start, focus: inline},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: start,
    focus: inline,
  })
  expect(
    mapRange(
      change,
      {anchor: inline, focus: start},
      {affinity: {anchor: 'backward', focus: 'forward'}, fallback: 'nearest'},
    ),
  ).toEqual({anchor: inline, focus: start})
})

test('removed block path collapsed container', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@container')
  const schema = compileSchema(fixture.schema)
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const spans = [
    ...getNodes(
      {context: {schema, containers, value: fixture.seedValue}},
      {match: (node) => isSpan({schema}, node)},
    ),
  ].map((span) => ({...span, path: span.path as Path}))
  const removed = {path: spans[1]!.path.slice(0, -2), offset: 0}
  const start = removed
  const gap = {path: spans[0]!.path, offset: 2}
  const change = stepsOf(
    {schema, containers, value: fixture.seedValue},
    fixture.patches,
  )
  expect(
    mapRange(change, {anchor: start, focus: removed}, {fallback: 'nearest'}),
  ).toEqual({
    anchor: gap,
    focus: gap,
  })
})

test('removed block path range container', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@container')
  const schema = compileSchema(fixture.schema)
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const spans = [
    ...getNodes(
      {context: {schema, containers, value: fixture.seedValue}},
      {match: (node) => isSpan({schema}, node)},
    ),
  ].map((span) => ({...span, path: span.path as Path}))
  const removed = {path: spans[1]!.path.slice(0, -2), offset: 0}
  const start = {path: spans[0]!.path, offset: 1}
  const gap = {path: spans[0]!.path, offset: 2}
  const change = stepsOf(
    {schema, containers, value: fixture.seedValue},
    fixture.patches,
  )
  expect(
    mapRange(change, {anchor: start, focus: removed}, {fallback: 'nearest'}),
  ).toEqual({
    anchor: start,
    focus: gap,
  })
})

test('nearest merged gap annotation-remove nested', () => {
  const fixture = readRangeCapture('annotation-remove@nested')
  const schema = compileSchema(fixture.schema)
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const spans = [
    ...getNodes(
      {context: {schema, containers, value: fixture.seedValue}},
      {match: (node) => isSpan({schema}, node)},
    ),
  ].map((span) => ({...span, path: span.path as Path}))
  const start = {path: spans[1]!.path, offset: 3}
  const end = {path: spans[2]!.path, offset: 0}
  const expected = {path: spans[0]!.path, offset: 7}
  const change = stepsOf(
    {schema, containers, value: fixture.seedValue},
    fixture.patches,
  )
  expect(
    mapRange(
      change,
      {anchor: start, focus: end},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: expected,
    focus: expected,
  })
  expect(
    mapRange(
      change,
      {anchor: start, focus: start},
      {affinity: {anchor: 'backward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: expected,
    focus: expected,
  })
  expect(
    mapPoint(change, start, {affinity: 'backward', fallback: 'nearest'}),
  ).toEqual(expected)
})

test('nearest merged gap decorator-remove-whole-span nested', () => {
  const fixture = readRangeCapture('decorator-remove-whole-span@nested')
  const schema = compileSchema(fixture.schema)
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const spans = [
    ...getNodes(
      {context: {schema, containers, value: fixture.seedValue}},
      {match: (node) => isSpan({schema}, node)},
    ),
  ].map((span) => ({...span, path: span.path as Path}))
  const start = {path: spans[1]!.path, offset: 3}
  const end = {path: spans[2]!.path, offset: 0}
  const expected = {path: spans[0]!.path, offset: 7}
  const change = stepsOf(
    {schema, containers, value: fixture.seedValue},
    fixture.patches,
  )
  expect(
    mapRange(
      change,
      {anchor: start, focus: end},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: expected,
    focus: expected,
  })
  expect(
    mapRange(
      change,
      {anchor: start, focus: start},
      {affinity: {anchor: 'backward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: expected,
    focus: expected,
  })
  expect(
    mapPoint(change, start, {affinity: 'backward', fallback: 'nearest'}),
  ).toEqual(expected)
})

test('nearest removed span nested', () => {
  const parentPath = [
    {_key: 'k3'},
    'content',
    {_key: 'k2'},
    'content',
    {_key: 'k0'},
  ]
  const keyGenerator = createTestKeyGenerator('gap')
  const keys = [keyGenerator(), keyGenerator(), keyGenerator(), keyGenerator()]
  const path = [...parentPath, 'children', {_key: keys[2]!}]
  const expected = {
    path: [...parentPath, 'children', {_key: keys[1]!}],
    offset: 3,
  }
  const change: Array<Step> = [{type: 'unset', nearest: expected, path}]
  expect(
    mapRange(
      change,
      {
        anchor: {path, offset: 0},
        focus: {path, offset: 3},
      },
      {fallback: 'nearest'},
    ),
  ).toEqual({anchor: expected, focus: expected})
})

test('surviving inline object unrelated nested', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@nested')
  const schema = compileSchema({
    ...fixture.schema,
    inlineObjects: [{name: 'stock'}],
  })
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const snapshot = {context: {schema, containers, value: fixture.seedValue}}
  const spans = [
    ...getNodes(snapshot, {match: (node) => isSpan({schema}, node)}),
  ].map((span) => ({...span, path: span.path as Path}))
  const parentPath = spans[0]!.path.slice(0, -2) as Path
  const parent = getTextBlock(snapshot, [...parentPath])!
  const keyGenerator = createTestKeyGenerator('inline')
  const firstKey = keyGenerator()
  const inlineKey = keyGenerator()
  const lastKey = keyGenerator()
  parent.node.children = [
    {_type: 'span', _key: firstKey, text: 'foo', marks: []},
    {_type: 'stock', _key: inlineKey},
    {_type: 'span', _key: lastKey, text: 'bar', marks: []},
  ]
  const inline = {
    path: [...parentPath, 'children', {_key: inlineKey}],
    offset: 0,
  }
  const end = {path: [...parentPath, 'children', {_key: lastKey}], offset: 0}
  const change = stepsOf({schema, containers, value: fixture.seedValue}, [
    {
      type: 'diffMatchPatch',
      path: [...spans[1]!.path, 'text'],
      value: '@@ -1,3 +1,4 @@\n+X\n bar\n',
    },
  ])
  expect(mapRange(change, {anchor: inline, focus: end})).toEqual({
    anchor: inline,
    focus: end,
  })
  expect(mapRange(change, {anchor: end, focus: inline})).toEqual({
    anchor: end,
    focus: inline,
  })
  const start = {path: [...parentPath, 'children', {_key: firstKey}], offset: 3}
  expect(mapRange(change, {anchor: start, focus: inline})).toEqual({
    anchor: start,
    focus: inline,
  })
  expect(mapRange(change, {anchor: inline, focus: start})).toEqual({
    anchor: inline,
    focus: start,
  })
})

test('surviving inline object adjacent nested', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@nested')
  const schema = compileSchema({
    ...fixture.schema,
    inlineObjects: [{name: 'stock'}],
  })
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const snapshot = {context: {schema, containers, value: fixture.seedValue}}
  const spans = [
    ...getNodes(snapshot, {match: (node) => isSpan({schema}, node)}),
  ].map((span) => ({...span, path: span.path as Path}))
  const parentPath = spans[0]!.path.slice(0, -2) as Path
  const parent = getTextBlock(snapshot, [...parentPath])!
  const keyGenerator = createTestKeyGenerator('inline')
  const firstKey = keyGenerator()
  const inlineKey = keyGenerator()
  const lastKey = keyGenerator()
  parent.node.children = [
    {_type: 'span', _key: firstKey, text: 'foo', marks: []},
    {_type: 'stock', _key: inlineKey},
    {_type: 'span', _key: lastKey, text: 'bar', marks: []},
  ]
  const inline = {
    path: [...parentPath, 'children', {_key: inlineKey}],
    offset: 0,
  }
  const end = {path: [...parentPath, 'children', {_key: lastKey}], offset: 0}
  const change = stepsOf({schema, containers, value: fixture.seedValue}, [
    {
      type: 'diffMatchPatch',
      path: [...end.path, 'text'],
      value: '@@ -1,3 +1,4 @@\n+X\n bar\n',
    },
  ])
  expect(
    mapRange(
      change,
      {anchor: inline, focus: end},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: inline,
    focus: end,
  })
  expect(
    mapRange(
      change,
      {anchor: end, focus: inline},
      {affinity: {anchor: 'backward', focus: 'forward'}, fallback: 'nearest'},
    ),
  ).toEqual({anchor: end, focus: inline})
  const start = {path: [...parentPath, 'children', {_key: firstKey}], offset: 3}
  expect(
    mapRange(
      change,
      {anchor: start, focus: inline},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: start,
    focus: inline,
  })
  expect(
    mapRange(
      change,
      {anchor: inline, focus: start},
      {affinity: {anchor: 'backward', focus: 'forward'}, fallback: 'nearest'},
    ),
  ).toEqual({anchor: inline, focus: start})
})

test('removed block path collapsed nested', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@nested')
  const schema = compileSchema(fixture.schema)
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const spans = [
    ...getNodes(
      {context: {schema, containers, value: fixture.seedValue}},
      {match: (node) => isSpan({schema}, node)},
    ),
  ].map((span) => ({...span, path: span.path as Path}))
  const removed = {path: spans[1]!.path.slice(0, -2), offset: 0}
  const start = removed
  const gap = {path: spans[0]!.path, offset: 2}
  const change = stepsOf(
    {schema, containers, value: fixture.seedValue},
    fixture.patches,
  )
  expect(
    mapRange(change, {anchor: start, focus: removed}, {fallback: 'nearest'}),
  ).toEqual({
    anchor: gap,
    focus: gap,
  })
})

test('removed block path range nested', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@nested')
  const schema = compileSchema(fixture.schema)
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const spans = [
    ...getNodes(
      {context: {schema, containers, value: fixture.seedValue}},
      {match: (node) => isSpan({schema}, node)},
    ),
  ].map((span) => ({...span, path: span.path as Path}))
  const removed = {path: spans[1]!.path.slice(0, -2), offset: 0}
  const start = {path: spans[0]!.path, offset: 1}
  const gap = {path: spans[0]!.path, offset: 2}
  const change = stepsOf(
    {schema, containers, value: fixture.seedValue},
    fixture.patches,
  )
  expect(
    mapRange(change, {anchor: start, focus: removed}, {fallback: 'nearest'}),
  ).toEqual({
    anchor: start,
    focus: gap,
  })
})

test('collapsed mappings do not build range caches', () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  let keyReads = 0
  const value = [
    {
      _type: 'block',
      get _key() {
        keyReads++
        return blockKey
      },
      children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
      markDefs: [],
    },
  ]
  const change: Array<Step> = []
  const point = {
    path: [{_key: blockKey}, 'children', {_key: value[0]!.children[0]!._key}],
    offset: 1,
  }
  expect(mapRange(change, {anchor: point, focus: point})).toEqual({
    anchor: point,
    focus: point,
  })
  expect(keyReads).toEqual(0)
})

test('surviving inline endpoint root', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@root')
  const schema = compileSchema({
    ...fixture.schema,
    inlineObjects: [{name: 'stock'}],
  })
  const snapshot = {
    context: {schema, containers: new Map(), value: fixture.seedValue},
  }
  const spans = [
    ...getNodes(snapshot, {match: (node) => isSpan({schema}, node)}),
  ].map((span) => ({...span, path: span.path as Path}))
  const parentPath = spans[0]!.path.slice(0, -2) as Path
  const parent = getTextBlock(snapshot, [...parentPath])!
  const keyGenerator = createTestKeyGenerator('inline')
  const inlineKey = keyGenerator()
  parent.node.children.push({_type: 'stock', _key: inlineKey})
  const inline = {
    path: [...parentPath, 'children', {_key: inlineKey}],
    offset: 0,
  }
  const start = {path: spans[0]!.path, offset: 1}
  const end = inline
  const change = stepsOf({schema, value: fixture.seedValue}, fixture.patches)
  expect(mapRange(change, {anchor: start, focus: end})).toEqual({
    anchor: start,
    focus: inline,
  })
  expect(mapRange(change, {anchor: end, focus: start})).toEqual({
    anchor: inline,
    focus: start,
  })
})

test('surviving removed next block root', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@root')
  const schema = compileSchema({
    ...fixture.schema,
    inlineObjects: [{name: 'stock'}],
  })
  const snapshot = {
    context: {schema, containers: new Map(), value: fixture.seedValue},
  }
  const spans = [
    ...getNodes(snapshot, {match: (node) => isSpan({schema}, node)}),
  ].map((span) => ({...span, path: span.path as Path}))
  const parentPath = spans[0]!.path.slice(0, -2) as Path
  const parent = getTextBlock(snapshot, [...parentPath])!
  const keyGenerator = createTestKeyGenerator('inline')
  const inlineKey = keyGenerator()
  parent.node.children.push({_type: 'stock', _key: inlineKey})
  const start = {path: spans[0]!.path, offset: 1}
  const end = {path: spans[1]!.path, offset: 3}
  const change = stepsOf({schema, value: fixture.seedValue}, fixture.patches)
  expect(
    mapRange(
      change,
      {anchor: start, focus: end},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: start,
    focus: {path: spans[0]!.path, offset: 2},
  })
  expect(
    mapRange(
      change,
      {anchor: end, focus: start},
      {affinity: {anchor: 'backward', focus: 'forward'}, fallback: 'nearest'},
    ),
  ).toEqual({anchor: {path: spans[0]!.path, offset: 2}, focus: start})
})

test('surviving inline endpoint container', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@container')
  const schema = compileSchema({
    ...fixture.schema,
    inlineObjects: [{name: 'stock'}],
  })
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const snapshot = {context: {schema, containers, value: fixture.seedValue}}
  const spans = [
    ...getNodes(snapshot, {match: (node) => isSpan({schema}, node)}),
  ].map((span) => ({...span, path: span.path as Path}))
  const parentPath = spans[0]!.path.slice(0, -2) as Path
  const parent = getTextBlock(snapshot, [...parentPath])!
  const keyGenerator = createTestKeyGenerator('inline')
  const inlineKey = keyGenerator()
  parent.node.children.push({_type: 'stock', _key: inlineKey})
  const inline = {
    path: [...parentPath, 'children', {_key: inlineKey}],
    offset: 0,
  }
  const start = {path: spans[0]!.path, offset: 1}
  const end = inline
  const change = stepsOf(
    {schema, containers, value: fixture.seedValue},
    fixture.patches,
  )
  expect(mapRange(change, {anchor: start, focus: end})).toEqual({
    anchor: start,
    focus: inline,
  })
  expect(mapRange(change, {anchor: end, focus: start})).toEqual({
    anchor: inline,
    focus: start,
  })
})

test('surviving removed next block container', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@container')
  const schema = compileSchema({
    ...fixture.schema,
    inlineObjects: [{name: 'stock'}],
  })
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const snapshot = {context: {schema, containers, value: fixture.seedValue}}
  const spans = [
    ...getNodes(snapshot, {match: (node) => isSpan({schema}, node)}),
  ].map((span) => ({...span, path: span.path as Path}))
  const parentPath = spans[0]!.path.slice(0, -2) as Path
  const parent = getTextBlock(snapshot, [...parentPath])!
  const keyGenerator = createTestKeyGenerator('inline')
  const inlineKey = keyGenerator()
  parent.node.children.push({_type: 'stock', _key: inlineKey})
  const start = {path: spans[0]!.path, offset: 1}
  const end = {path: spans[1]!.path, offset: 3}
  const change = stepsOf(
    {schema, containers, value: fixture.seedValue},
    fixture.patches,
  )
  expect(
    mapRange(
      change,
      {anchor: start, focus: end},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: start,
    focus: {path: spans[0]!.path, offset: 2},
  })
  expect(
    mapRange(
      change,
      {anchor: end, focus: start},
      {affinity: {anchor: 'backward', focus: 'forward'}, fallback: 'nearest'},
    ),
  ).toEqual({anchor: {path: spans[0]!.path, offset: 2}, focus: start})
})

test('surviving inline endpoint nested', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@nested')
  const schema = compileSchema({
    ...fixture.schema,
    inlineObjects: [{name: 'stock'}],
  })
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const snapshot = {context: {schema, containers, value: fixture.seedValue}}
  const spans = [
    ...getNodes(snapshot, {match: (node) => isSpan({schema}, node)}),
  ].map((span) => ({...span, path: span.path as Path}))
  const parentPath = spans[0]!.path.slice(0, -2) as Path
  const parent = getTextBlock(snapshot, [...parentPath])!
  const keyGenerator = createTestKeyGenerator('inline')
  const inlineKey = keyGenerator()
  parent.node.children.push({_type: 'stock', _key: inlineKey})
  const inline = {
    path: [...parentPath, 'children', {_key: inlineKey}],
    offset: 0,
  }
  const start = {path: spans[0]!.path, offset: 1}
  const end = inline
  const change = stepsOf(
    {schema, containers, value: fixture.seedValue},
    fixture.patches,
  )
  expect(mapRange(change, {anchor: start, focus: end})).toEqual({
    anchor: start,
    focus: inline,
  })
  expect(mapRange(change, {anchor: end, focus: start})).toEqual({
    anchor: inline,
    focus: start,
  })
})

test('surviving removed next block nested', () => {
  const fixture = readRangeCapture('range-delete-across-three-blocks@nested')
  const schema = compileSchema({
    ...fixture.schema,
    inlineObjects: [{name: 'stock'}],
  })
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
    {kind: 'container', type: 'aside', arrayField: 'content'},
  ])
  const snapshot = {context: {schema, containers, value: fixture.seedValue}}
  const spans = [
    ...getNodes(snapshot, {match: (node) => isSpan({schema}, node)}),
  ].map((span) => ({...span, path: span.path as Path}))
  const parentPath = spans[0]!.path.slice(0, -2) as Path
  const parent = getTextBlock(snapshot, [...parentPath])!
  const keyGenerator = createTestKeyGenerator('inline')
  const inlineKey = keyGenerator()
  parent.node.children.push({_type: 'stock', _key: inlineKey})
  const start = {path: spans[0]!.path, offset: 1}
  const end = {path: spans[1]!.path, offset: 3}
  const change = stepsOf(
    {schema, containers, value: fixture.seedValue},
    fixture.patches,
  )
  expect(
    mapRange(
      change,
      {anchor: start, focus: end},
      {affinity: {anchor: 'forward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: start,
    focus: {path: spans[0]!.path, offset: 2},
  })
  expect(
    mapRange(
      change,
      {anchor: end, focus: start},
      {affinity: {anchor: 'backward', focus: 'forward'}, fallback: 'nearest'},
    ),
  ).toEqual({anchor: {path: spans[0]!.path, offset: 2}, focus: start})
})

test('maps the real editor range-delete comment at root depth', () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL('./__fixtures__/nearest/root-range-delete.json', import.meta.url),
      'utf8',
    ),
  )
  const schema = compileSchema(fixture.schemaDefinition)
  const steps = stepsOf({schema, value: fixture.before}, fixture.patches)
  expect(steps === undefined).toEqual(false)
  expect(mapRange(steps, fixture.comment, {fallback: 'nearest'})).toEqual({
    anchor: {path: [{_key: 'k4'}, 'children', {_key: 'k5'}], offset: 0},
    focus: {path: [{_key: 'k4'}, 'children', {_key: 'k5'}], offset: 0},
  })
})

test('maps the real editor drag-block comment at root depth', () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL('./__fixtures__/nearest/root-drag-block.json', import.meta.url),
      'utf8',
    ),
  )
  const schema = compileSchema(fixture.schemaDefinition)
  const steps = stepsOf({schema, value: fixture.before}, fixture.patches)
  expect(mapRange(steps, fixture.comment)).toEqual({
    anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
    focus: {path: [{_key: 'k4'}, 'children', {_key: 'k5'}], offset: 2},
  })
})

test('maps the real editor range-delete comment at callout depth', () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        './__fixtures__/nearest/callout-range-delete.json',
        import.meta.url,
      ),
      'utf8',
    ),
  )
  const schema = compileSchema(fixture.schemaDefinition)
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
  ])
  const steps = stepsOf(
    {schema, containers, value: fixture.before},
    fixture.patches,
  )
  expect(steps === undefined).toEqual(false)
  expect(mapRange(steps, fixture.comment, {fallback: 'nearest'})).toEqual({
    anchor: {
      path: [{_key: 'k6'}, 'content', {_key: 'k4'}, 'children', {_key: 'k5'}],
      offset: 0,
    },
    focus: {
      path: [{_key: 'k6'}, 'content', {_key: 'k4'}, 'children', {_key: 'k5'}],
      offset: 0,
    },
  })
})

test('maps the real editor drag-block comment at callout depth', () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        './__fixtures__/nearest/callout-drag-block.json',
        import.meta.url,
      ),
      'utf8',
    ),
  )
  const schema = compileSchema(fixture.schemaDefinition)
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
  ])
  const steps = stepsOf(
    {schema, containers, value: fixture.before},
    fixture.patches,
  )
  expect(mapRange(steps, fixture.comment)).toEqual({
    anchor: {
      path: [{_key: 'k6'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 1,
    },
    focus: {
      path: [{_key: 'k6'}, 'content', {_key: 'k4'}, 'children', {_key: 'k5'}],
      offset: 2,
    },
  })
})

test('maps the real editor range-delete comment at table depth', () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        './__fixtures__/nearest/table-range-delete.json',
        import.meta.url,
      ),
      'utf8',
    ),
  )
  const schema = compileSchema(fixture.schemaDefinition)
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'table', arrayField: 'rows'},
    {kind: 'container', type: 'row', arrayField: 'cells'},
    {kind: 'container', type: 'cell', arrayField: 'content'},
  ])
  const steps = stepsOf(
    {schema, containers, value: fixture.before},
    fixture.patches,
  )
  expect(steps === undefined).toEqual(false)
  expect(mapRange(steps, fixture.comment, {fallback: 'nearest'})).toEqual({
    anchor: {
      path: [
        {_key: 'k8'},
        'rows',
        {_key: 'k7'},
        'cells',
        {_key: 'k6'},
        'content',
        {_key: 'k4'},
        'children',
        {_key: 'k5'},
      ],
      offset: 0,
    },
    focus: {
      path: [
        {_key: 'k8'},
        'rows',
        {_key: 'k7'},
        'cells',
        {_key: 'k6'},
        'content',
        {_key: 'k4'},
        'children',
        {_key: 'k5'},
      ],
      offset: 0,
    },
  })
})

test('repeated letters make the range-delete diff ambiguous', () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        './__fixtures__/nearest/root-range-delete-repeated.json',
        import.meta.url,
      ),
      'utf8',
    ),
  )
  const steps = stepsOf({value: fixture.before}, fixture.patches)
  expect(mapRange(steps, fixture.comment, {fallback: 'nearest'})).toEqual({
    anchor: {path: [{_key: 'k4'}, 'children', {_key: 'k5'}], offset: 0},
    focus: {path: [{_key: 'k4'}, 'children', {_key: 'k5'}], offset: 1},
  })
})

test('collapses a deleted comment before the remaining paste steps at root depth', () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        './__fixtures__/nearest/root-heading-range-paste.json',
        import.meta.url,
      ),
      'utf8',
    ),
  )
  const schema = compileSchema(fixture.schemaDefinition)
  const steps = stepsOf({schema, value: fixture.before}, fixture.patches)
  expect(steps === undefined).toEqual(false)
  expect(
    mapRange(
      steps,
      {
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
      },
      {affinity: {anchor: 'backward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
    focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
  })
})

test('collapses a deleted comment before the remaining paste steps at callout depth', () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        './__fixtures__/nearest/callout-heading-range-paste.json',
        import.meta.url,
      ),
      'utf8',
    ),
  )
  const schema = compileSchema(fixture.schemaDefinition)
  const containers = compileContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
  ])
  const steps = stepsOf(
    {schema, containers, value: fixture.before},
    fixture.patches,
  )
  expect(steps === undefined).toEqual(false)
  expect(
    mapRange(
      steps,
      {
        anchor: {
          path: [
            {_key: 'k4'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: 'k4'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
        },
      },
      {affinity: {anchor: 'backward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: {
      path: [{_key: 'k4'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 1,
    },
    focus: {
      path: [{_key: 'k4'}, 'content', {_key: 'k0'}, 'children', {_key: 'k1'}],
      offset: 1,
    },
  })
})

test('collapses a deleted comment before the remaining paste steps at table depth', () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        './__fixtures__/nearest/table-heading-range-paste.json',
        import.meta.url,
      ),
      'utf8',
    ),
  )
  const schema = compileSchema(fixture.schemaDefinition)
  const containers = compileContainers(schema, [
    {
      kind: 'container',
      type: 'table',
      arrayField: 'rows',
      of: [
        {
          kind: 'container',
          type: 'row',
          arrayField: 'cells',
          of: [{kind: 'container', type: 'cell', arrayField: 'content'}],
        },
      ],
    },
  ])
  const steps = stepsOf(
    {schema, containers, value: fixture.before},
    fixture.patches,
  )
  expect(steps === undefined).toEqual(false)
  expect(
    mapRange(
      steps,
      {
        anchor: {
          path: [
            {_key: 'k6'},
            'rows',
            {_key: 'k5'},
            'cells',
            {_key: 'k4'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: 'k6'},
            'rows',
            {_key: 'k5'},
            'cells',
            {_key: 'k4'},
            'content',
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
          ],
          offset: 2,
        },
      },
      {affinity: {anchor: 'backward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: {
      path: [
        {_key: 'k6'},
        'rows',
        {_key: 'k5'},
        'cells',
        {_key: 'k4'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 1,
    },
    focus: {
      path: [
        {_key: 'k6'},
        'rows',
        {_key: 'k5'},
        'cells',
        {_key: 'k4'},
        'content',
        {_key: 'k0'},
        'children',
        {_key: 'k1'},
      ],
      offset: 1,
    },
  })
})

test('collapses a deleted comment before the remaining type steps at root depth', () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        './__fixtures__/nearest/root-heading-range-type.json',
        import.meta.url,
      ),
      'utf8',
    ),
  )
  const schema = compileSchema(fixture.schemaDefinition)
  const steps = stepsOf({schema, value: fixture.before}, fixture.patches)
  expect(steps === undefined).toEqual(false)
  expect(
    mapRange(
      steps,
      {
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
      },
      {affinity: {anchor: 'backward', focus: 'backward'}, fallback: 'nearest'},
    ),
  ).toEqual({
    anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
    focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
  })
})

const block = (key: string, spans: Array<[key: string, text: string]>) =>
  ({
    _type: 'block',
    _key: key,
    style: 'normal',
    markDefs: [],
    children: spans.map(([spanKey, text]) => ({
      _type: 'span',
      _key: spanKey,
      text,
      marks: [],
    })),
  }) satisfies PortableTextBlock

const at = (blockKey: string, spanKey: string, offset: number) => ({
  path: [{_key: blockKey}, 'children', {_key: spanKey}],
  offset,
})

function readRangeCapture(name: string): {
  seedValue: Array<PortableTextBlock>
  patches: Array<Patch>
  schema: SchemaDefinition
} {
  return JSON.parse(
    readFileSync(
      new URL(`../fixtures/wire-catalogue/${name}.json`, import.meta.url),
      'utf8',
    ),
  )
}

// Tests here pass {schema, containers, value}; `interpretPatches` takes a
// snapshot and also returns operations, which these tests do not assert.
function stepsOf(
  input: {
    schema?: StepsSchema
    containers?: StepsContainers
    value: ReadonlyArray<unknown>
  },
  patches: ReadonlyArray<Patch>,
) {
  return interpretPatches(
    {
      context: {
        schema: input.schema ?? compileStepsSchema({}),
        containers: input.containers ?? new Map(),
        value: input.value as Array<StepsNode>,
      },
    },
    patches,
  ).steps
}
describe('v9 acceptance: mapRange', () => {
  const p = [{_key: 'b1'}, 'children', {_key: 's1'}]
  const q = [{_key: 'b2'}, 'children', {_key: 's2'}]
  const inward = {anchor: 'forward', focus: 'backward'} as const

  test('a partly deleted comment keeps what is left', () => {
    expect(
      mapRange(
        [{type: 'remove.text', path: p, offset: 3, length: 2}],
        {anchor: {path: p, offset: 3}, focus: {path: p, offset: 6}},
        {affinity: inward},
      ),
    ).toEqual({anchor: {path: p, offset: 3}, focus: {path: p, offset: 4}})
  })

  test('a range deleted down to nothing does not come back when text is typed there', () => {
    const steps: Array<Step> = [
      {type: 'remove.text', path: p, offset: 3, length: 2},
      {type: 'remove.text', path: p, offset: 3, length: 1},
      {type: 'insert.text', path: p, offset: 3, length: 3},
    ]
    const range = {anchor: {path: p, offset: 3}, focus: {path: p, offset: 6}}
    expect(mapRange(steps, range, {affinity: inward})).toEqual(null)
    expect(mapRange(steps, range, {fallback: 'nearest'})).toEqual({
      anchor: {path: p, offset: 3},
      focus: {path: p, offset: 3},
    })
  })

  test('a deletion after an insertion before the range removes the whole range', () => {
    expect(
      mapRange(
        [
          {type: 'insert.text', path: p, offset: 0, length: 2},
          {type: 'remove.text', path: p, offset: 5, length: 3},
        ],
        {anchor: {path: p, offset: 3}, focus: {path: p, offset: 6}},
        {affinity: inward},
      ),
    ).toEqual(null)
  })

  test('a comment ending at a split stays on the first half', () => {
    expect(
      mapRange(
        [{type: 'split', at: {path: p, offset: 1}, to: q}],
        {anchor: {path: p, offset: 0}, focus: {path: p, offset: 1}},
        {affinity: inward},
      ),
    ).toEqual({anchor: {path: p, offset: 0}, focus: {path: p, offset: 1}})
  })

  test('a range whose end is unset is gone', () => {
    expect(
      mapRange(
        [{type: 'unset', path: q, nearest: {path: p, offset: 3}}],
        {anchor: {path: p, offset: 1}, focus: {path: q, offset: 1}},
        {affinity: inward},
      ),
    ).toEqual(null)
  })
})

describe(`${mapRange.name} default affinity`, () => {
  const span = [{_key: 'b1'}, 'children', {_key: 's1'}]

  test('text inserted at either edge of a range stays outside, text inside grows it', () => {
    const range = {
      anchor: {path: span, offset: 6},
      focus: {path: span, offset: 11},
    }

    expect(
      mapRange(
        [{type: 'insert.text', path: span, offset: 6, length: 1}],
        range,
      ),
    ).toEqual({
      anchor: {path: span, offset: 7},
      focus: {path: span, offset: 12},
    })
    expect(
      mapRange(
        [{type: 'insert.text', path: span, offset: 11, length: 1}],
        range,
      ),
    ).toEqual({
      anchor: {path: span, offset: 6},
      focus: {path: span, offset: 11},
    })
    expect(
      mapRange(
        [{type: 'insert.text', path: span, offset: 8, length: 1}],
        range,
      ),
    ).toEqual({
      anchor: {path: span, offset: 6},
      focus: {path: span, offset: 12},
    })
  })

  test('a backward range keeps text inserted at either edge outside and returns backward', () => {
    const range = {
      anchor: {path: span, offset: 11},
      focus: {path: span, offset: 6},
      backward: true,
    }

    expect(
      mapRange(
        [{type: 'insert.text', path: span, offset: 6, length: 1}],
        range,
      ),
    ).toEqual({
      anchor: {path: span, offset: 12},
      focus: {path: span, offset: 7},
      backward: true,
    })
    expect(
      mapRange(
        [{type: 'insert.text', path: span, offset: 11, length: 1}],
        range,
      ),
    ).toEqual({
      anchor: {path: span, offset: 11},
      focus: {path: span, offset: 6},
      backward: true,
    })
    expect(
      mapRange(
        [{type: 'insert.text', path: span, offset: 8, length: 1}],
        range,
      ),
    ).toEqual({
      anchor: {path: span, offset: 12},
      focus: {path: span, offset: 6},
      backward: true,
    })
  })

  test('a caret stays before text inserted at its offset', () => {
    const caret = {
      anchor: {path: span, offset: 11},
      focus: {path: span, offset: 11},
    }

    expect(
      mapRange(
        [{type: 'insert.text', path: span, offset: 11, length: 1}],
        caret,
      ),
    ).toEqual({
      anchor: {path: span, offset: 11},
      focus: {path: span, offset: 11},
    })
    expect(
      mapRange(
        [{type: 'insert.text', path: span, offset: 3, length: 1}],
        caret,
      ),
    ).toEqual({
      anchor: {path: span, offset: 12},
      focus: {path: span, offset: 12},
    })
  })

  test('an explicit forward affinity moves a caret past text inserted at its offset', () => {
    const caret = {
      anchor: {path: span, offset: 11},
      focus: {path: span, offset: 11},
    }

    expect(
      mapRange(
        [{type: 'insert.text', path: span, offset: 11, length: 1}],
        caret,
        {affinity: {anchor: 'forward', focus: 'forward'}},
      ),
    ).toEqual({
      anchor: {path: span, offset: 12},
      focus: {path: span, offset: 12},
    })
  })
})

import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import type {EditorSelection} from '../../types/editor'
import type {Range} from '../interfaces/range'
import type {Step} from '../point/step-mapper'
import {mapRangeThroughSteps, mapSelectionThroughSteps} from './map-range'

describe(mapRangeThroughSteps.name, () => {
  test('a null range stays null', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const steps: Step[] = [
      {
        type: 'insert.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 0,
        length: 1,
      },
    ]
    expect(
      mapRangeThroughSteps(null, steps, {
        value: [
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [{_type: 'span', _key: fooSpanKey, text: 'foobar'}],
          },
        ],
      }),
    ).toEqual(null)
  })

  test('moves both endpoints when text is inserted in front of them', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const range: Range = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
    }
    const steps: Step[] = [
      {
        type: 'insert.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 0,
        length: 3,
      },
    ]
    expect(
      mapRangeThroughSteps(range, steps, {
        value: [
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [{_type: 'span', _key: fooSpanKey, text: 'foobar'}],
          },
        ],
      }),
    ).toEqual({
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 4,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 6,
      },
    })
  })

  test('returns the same range reference when nothing moves', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const fooKey = keyGenerator()

    const range: Range = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
    }
    const steps: Step[] = [
      {
        type: 'insert.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooKey}],
        offset: 0,
        length: 3,
      },
    ]
    expect(
      mapRangeThroughSteps(range, steps, {
        value: [
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [{_type: 'span', _key: fooSpanKey, text: 'foobar'}],
          },
        ],
      }),
    ).toBe(range)
  })

  test('a range whose text is all removed is null', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const range: Range = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
    }
    const steps: Step[] = [
      {
        type: 'remove.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
        length: 2,
      },
    ]
    expect(
      mapRangeThroughSteps(range, steps, {
        value: [
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [{_type: 'span', _key: fooSpanKey, text: 'foobar'}],
          },
        ],
      }),
    ).toEqual(null)
  })

  test('a range whose text is all removed stays null when later steps would move it apart again', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const range: Range = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
    }
    const steps: Step[] = [
      {
        type: 'remove.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
        length: 2,
      },
      {
        type: 'split',
        at: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 1,
        },
        to: [{_key: fooBlockKey}, 'children', {_key: barSpanKey}],
      },
    ]
    expect(
      mapRangeThroughSteps(range, steps, {
        value: [
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [{_type: 'span', _key: fooSpanKey, text: 'foobar'}],
          },
        ],
      }),
    ).toEqual(null)
  })

  test('a collapsed range that stays collapsed survives', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const range: Range = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
    }
    const steps: Step[] = [
      {
        type: 'remove.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
        length: 2,
      },
    ]
    expect(
      mapRangeThroughSteps(range, steps, {
        value: [
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [{_type: 'span', _key: fooSpanKey, text: 'foobar'}],
          },
        ],
      }),
    ).toEqual({
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
    })
  })

  test('keeps text typed at the start of a forward range outside it', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const range: Range = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
    }
    const steps: Step[] = [
      {
        type: 'insert.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
        length: 2,
      },
    ]
    expect(
      mapRangeThroughSteps(range, steps, {
        value: [
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [{_type: 'span', _key: fooSpanKey, text: 'foobar'}],
          },
        ],
      }),
    ).toEqual({
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 5,
      },
    })
  })

  test('keeps text typed at the end of a forward range outside it', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const range: Range = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
    }
    const steps: Step[] = [
      {
        type: 'insert.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
        length: 2,
      },
    ]
    expect(
      mapRangeThroughSteps(range, steps, {
        value: [
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [{_type: 'span', _key: fooSpanKey, text: 'foobar'}],
          },
        ],
      }),
    ).toBe(range)
  })

  test('keeps text typed at either edge of a backward range outside it', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const range: Range = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
    }
    const steps: Step[] = [
      {
        type: 'insert.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
        length: 2,
      },
      {
        type: 'insert.text',
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
        length: 4,
      },
    ]
    expect(
      mapRangeThroughSteps(range, steps, {
        value: [
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [{_type: 'span', _key: fooSpanKey, text: 'foobar'}],
          },
        ],
      }),
    ).toEqual({
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 7,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 5,
      },
    })
  })

  test("is null when a removal takes one endpoint's node", () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const range: Range = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 3,
      },
    }
    const steps: Step[] = [
      {
        type: 'remove',
        path: [{_key: barBlockKey}],
        nearest: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 5,
        },
      },
    ]
    expect(
      mapRangeThroughSteps(range, steps, {
        value: [
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [{_type: 'span', _key: fooSpanKey, text: 'foobar'}],
          },
          {
            _type: 'block',
            _key: barBlockKey,
            children: [{_type: 'span', _key: barSpanKey, text: 'bazqux'}],
          },
        ],
      }),
    ).toEqual(null)
  })
})

describe(mapSelectionThroughSteps.name, () => {
  test("moves an endpoint inside a removal to the removal's nearest point", () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const selection: NonNullable<EditorSelection> = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 2,
      },
      focus: {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 3,
      },
      backward: false,
    }
    const steps: Step[] = [
      {
        type: 'remove',
        path: [{_key: barBlockKey}],
        nearest: {
          path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
          offset: 5,
        },
      },
    ]
    expect(
      mapSelectionThroughSteps(selection, steps, {
        value: [
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [{_type: 'span', _key: fooSpanKey, text: 'foobar'}],
          },
        ],
      }),
    ).toEqual({
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 2,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 5,
      },
      backward: false,
    })
  })

  test('is null when a removal has no nearest point for an endpoint', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const selection: NonNullable<EditorSelection> = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 2,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 4,
      },
      backward: false,
    }
    const steps: Step[] = [
      {type: 'remove', path: [{_key: fooBlockKey}], nearest: null},
    ]
    expect(mapSelectionThroughSteps(selection, steps, {value: []})).toEqual(
      null,
    )
  })

  test('returns the same selection reference when nothing moves', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const selection: NonNullable<EditorSelection> = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 2,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 4,
      },
      backward: false,
    }
    const steps: Step[] = [
      {
        type: 'insert.text',
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 0,
        length: 3,
      },
    ]
    expect(
      mapSelectionThroughSteps(selection, steps, {
        value: [
          {
            _type: 'block',
            _key: fooBlockKey,
            children: [{_type: 'span', _key: fooSpanKey, text: 'foobar'}],
          },
          {
            _type: 'block',
            _key: barBlockKey,
            children: [{_type: 'span', _key: barSpanKey, text: 'foobazqux'}],
          },
        ],
      }),
    ).toBe(selection)
  })

  test('recomputes backward against the document after the steps', () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const selection: NonNullable<EditorSelection> = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 2,
      },
      backward: true,
    }
    const steps: Step[] = [
      {
        type: 'remove',
        path: [{_key: fooBlockKey}],
        nearest: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 0,
        },
      },
    ]
    expect(
      mapSelectionThroughSteps(selection, steps, {
        value: [
          {
            _type: 'block',
            _key: barBlockKey,
            children: [{_type: 'span', _key: barSpanKey, text: 'foobar'}],
          },
        ],
      }),
    ).toEqual({
      anchor: {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 2,
      },
      backward: false,
    })
  })
})

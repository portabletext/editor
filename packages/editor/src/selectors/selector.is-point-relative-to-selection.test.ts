import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {defineContainer} from '../renderers/renderer.types'
import {resolveContainers} from '../schema/resolve-containers'
import {isAtTheEndOfBlock, isAtTheStartOfBlock} from './index'
import {isPointAfterSelection} from './selector.is-point-after-selection'
import {isPointBeforeSelection} from './selector.is-point-before-selection'

const schemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block'}],
        },
      ],
    },
  ],
})

const schema = compileSchema(schemaDefinition)

const calloutContainers = resolveContainers(schema, [
  defineContainer({
    type: 'callout',
    arrayField: 'content',
  }),
])

describe('block boundary selectors', () => {
  const keyGenerator = createTestKeyGenerator()
  const block = keyGenerator()
  const span = keyGenerator()
  const value = [
    {
      _type: 'block',
      _key: block,
      children: [{_type: 'span', _key: span, text: 'foo', marks: []}],
    },
  ]

  test('Scenario: an indexed caret matches the keyed start', () => {
    const point = {path: [0, 'children', 0], offset: 0}
    const snapshot = createTestSnapshot({
      context: {
        value,
        selection: {anchor: point, focus: point, backward: false},
      },
    })
    expect(isAtTheStartOfBlock([{_key: block}])(snapshot)).toEqual(true)
    expect(isAtTheEndOfBlock([0])(snapshot)).toEqual(false)
  })

  test('Scenario: an indexed caret matches the keyed end', () => {
    const point = {path: [0, 'children', 0], offset: 3}
    const snapshot = createTestSnapshot({
      context: {
        value,
        selection: {anchor: point, focus: point, backward: false},
      },
    })
    expect(isAtTheEndOfBlock([{_key: block}])(snapshot)).toEqual(true)
    expect(isAtTheStartOfBlock([0])(snapshot)).toEqual(false)
  })

  test('Scenario: keyed and indexed endpoints at the same offset form a caret', () => {
    const snapshot = createTestSnapshot({
      context: {
        value,
        selection: {
          anchor: {path: [{_key: block}, 'children', {_key: span}], offset: 3},
          focus: {path: [0, 'children', 0], offset: 3},
          backward: false,
        },
      },
    })
    expect(isAtTheEndOfBlock([0])(snapshot)).toEqual(true)
  })

  test('Scenario: a missing block matches neither boundary', () => {
    const missing = keyGenerator()
    const point = {path: [{_key: missing}], offset: 0}
    const snapshot = createTestSnapshot({
      context: {
        value,
        selection: {anchor: point, focus: point, backward: false},
      },
    })
    expect.soft(isAtTheStartOfBlock(point.path)(snapshot)).toEqual(false)
    expect.soft(isAtTheEndOfBlock(point.path)(snapshot)).toEqual(false)
  })

  describe('in a callout with two text blocks', () => {
    const calloutKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const calloutValue = [
      {
        _key: calloutKey,
        _type: 'callout',
        content: [
          {
            _key: firstBlockKey,
            _type: 'block',
            children: [
              {_key: firstSpanKey, _type: 'span', text: 'foo', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _key: secondBlockKey,
            _type: 'block',
            children: [
              {_key: secondSpanKey, _type: 'span', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]

    test('Scenario: a caret at the start of the second text block is neither the start nor the end of the callout', () => {
      const point = {
        path: [
          {_key: calloutKey},
          'content',
          {_key: secondBlockKey},
          'children',
          {_key: secondSpanKey},
        ],
        offset: 0,
      }
      const snapshot = createTestSnapshot({
        context: {
          schema,
          containers: calloutContainers,
          value: calloutValue,
          selection: {anchor: point, focus: point, backward: false},
        },
      })
      expect
        .soft(isAtTheStartOfBlock([{_key: calloutKey}])(snapshot))
        .toEqual(false)
      expect
        .soft(isAtTheEndOfBlock([{_key: calloutKey}])(snapshot))
        .toEqual(false)
    })

    test('Scenario: a caret at the start of the first text block is not the end of the callout', () => {
      const point = {
        path: [
          {_key: calloutKey},
          'content',
          {_key: firstBlockKey},
          'children',
          {_key: firstSpanKey},
        ],
        offset: 0,
      }
      const snapshot = createTestSnapshot({
        context: {
          schema,
          containers: calloutContainers,
          value: calloutValue,
          selection: {anchor: point, focus: point, backward: false},
        },
      })
      expect(isAtTheEndOfBlock([{_key: calloutKey}])(snapshot)).toEqual(false)
    })
  })
})

describe(isPointBeforeSelection.name, () => {
  test('Scenario: a point in an earlier text block in a callout is before a selection in a later text block in the same callout', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()

    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers: calloutContainers,
        value: [
          {
            _key: calloutKey,
            _type: 'callout',
            content: [
              {
                _key: firstBlockKey,
                _type: 'block',
                children: [
                  {
                    _key: firstSpanKey,
                    _type: 'span',
                    text: 'first',
                    marks: [],
                  },
                ],
                markDefs: [],
                style: 'normal',
              },
              {
                _key: secondBlockKey,
                _type: 'block',
                children: [
                  {
                    _key: secondSpanKey,
                    _type: 'span',
                    text: 'second',
                    marks: [],
                  },
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
        selection: {
          anchor: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: secondBlockKey},
              'children',
              {_key: secondSpanKey},
            ],
            offset: 2,
          },
          focus: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: secondBlockKey},
              'children',
              {_key: secondSpanKey},
            ],
            offset: 2,
          },
          backward: false,
        },
      },
    })

    const point = {
      path: [
        {_key: calloutKey},
        'content',
        {_key: firstBlockKey},
        'children',
        {_key: firstSpanKey},
      ],
      offset: 0,
    }

    expect(isPointBeforeSelection(point)(snapshot)).toBe(true)
  })

  test('Scenario: a point in a later text block in a callout is not before a selection in an earlier text block in the same callout', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()

    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers: calloutContainers,
        value: [
          {
            _key: calloutKey,
            _type: 'callout',
            content: [
              {
                _key: firstBlockKey,
                _type: 'block',
                children: [
                  {
                    _key: firstSpanKey,
                    _type: 'span',
                    text: 'first',
                    marks: [],
                  },
                ],
                markDefs: [],
                style: 'normal',
              },
              {
                _key: secondBlockKey,
                _type: 'block',
                children: [
                  {
                    _key: secondSpanKey,
                    _type: 'span',
                    text: 'second',
                    marks: [],
                  },
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
        selection: {
          anchor: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: firstBlockKey},
              'children',
              {_key: firstSpanKey},
            ],
            offset: 2,
          },
          focus: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: firstBlockKey},
              'children',
              {_key: firstSpanKey},
            ],
            offset: 2,
          },
          backward: false,
        },
      },
    })

    const point = {
      path: [
        {_key: calloutKey},
        'content',
        {_key: secondBlockKey},
        'children',
        {_key: secondSpanKey},
      ],
      offset: 0,
    }

    expect(isPointBeforeSelection(point)(snapshot)).toBe(false)
  })
})

describe(isPointAfterSelection.name, () => {
  test('Scenario: a point in a later text block in a callout is after a selection in an earlier text block in the same callout', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()

    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers: calloutContainers,
        value: [
          {
            _key: calloutKey,
            _type: 'callout',
            content: [
              {
                _key: firstBlockKey,
                _type: 'block',
                children: [
                  {
                    _key: firstSpanKey,
                    _type: 'span',
                    text: 'first',
                    marks: [],
                  },
                ],
                markDefs: [],
                style: 'normal',
              },
              {
                _key: secondBlockKey,
                _type: 'block',
                children: [
                  {
                    _key: secondSpanKey,
                    _type: 'span',
                    text: 'second',
                    marks: [],
                  },
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
        selection: {
          anchor: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: firstBlockKey},
              'children',
              {_key: firstSpanKey},
            ],
            offset: 2,
          },
          focus: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: firstBlockKey},
              'children',
              {_key: firstSpanKey},
            ],
            offset: 2,
          },
          backward: false,
        },
      },
    })

    const point = {
      path: [
        {_key: calloutKey},
        'content',
        {_key: secondBlockKey},
        'children',
        {_key: secondSpanKey},
      ],
      offset: 0,
    }

    expect(isPointAfterSelection(point)(snapshot)).toBe(true)
  })

  test('Scenario: a point in an earlier text block in a callout is not after a selection in a later text block in the same callout', () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()

    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers: calloutContainers,
        value: [
          {
            _key: calloutKey,
            _type: 'callout',
            content: [
              {
                _key: firstBlockKey,
                _type: 'block',
                children: [
                  {
                    _key: firstSpanKey,
                    _type: 'span',
                    text: 'first',
                    marks: [],
                  },
                ],
                markDefs: [],
                style: 'normal',
              },
              {
                _key: secondBlockKey,
                _type: 'block',
                children: [
                  {
                    _key: secondSpanKey,
                    _type: 'span',
                    text: 'second',
                    marks: [],
                  },
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
        selection: {
          anchor: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: secondBlockKey},
              'children',
              {_key: secondSpanKey},
            ],
            offset: 2,
          },
          focus: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: secondBlockKey},
              'children',
              {_key: secondSpanKey},
            ],
            offset: 2,
          },
          backward: false,
        },
      },
    })

    const point = {
      path: [
        {_key: calloutKey},
        'content',
        {_key: firstBlockKey},
        'children',
        {_key: firstSpanKey},
      ],
      offset: 0,
    }

    expect(isPointAfterSelection(point)(snapshot)).toBe(false)
  })
})

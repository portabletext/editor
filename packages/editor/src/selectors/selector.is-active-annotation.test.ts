import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../test-utils/create-test-snapshot'
import {resolveTestbedContainers} from '../../test-utils/node-traversal-testbed'
import {isActiveAnnotation} from './selector.is-active-annotation'

describe(isActiveAnnotation.name, () => {
  const keyGenerator = createTestKeyGenerator()
  const annotationKey = keyGenerator()
  const blockKey = keyGenerator()
  const fooKey = keyGenerator()
  const barKey = keyGenerator()
  const bazKey = keyGenerator()
  const value = [
    {
      _type: 'block',
      _key: blockKey,
      children: [
        {
          _type: 'span',
          _key: fooKey,
          text: 'foo ',
          marks: [],
        },
        {
          _type: 'span',
          _key: barKey,
          text: 'bar',
          marks: [annotationKey],
        },
        {
          _type: 'span',
          _key: bazKey,
          text: ' baz',
          marks: [],
        },
      ],
      markDefs: [
        {_key: annotationKey, _type: 'link', href: 'https://example.com'},
      ],
    },
  ]
  const schema = compileSchema(
    defineSchema({
      annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
    }),
  )

  describe('collapsed selection', () => {
    test('selection before the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: fooKey}],
              offset: 4,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: fooKey}],
              offset: 4,
            },
          },
        },
      })

      expect(isActiveAnnotation('link')(snapshot)).toBe(false)
    })

    test('selection at the start of the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 0,
            },
          },
        },
      })

      expect(isActiveAnnotation('link')(snapshot)).toBe(false)
    })

    test('selection after the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: bazKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: bazKey}],
              offset: 0,
            },
          },
        },
      })

      expect(isActiveAnnotation('link')(snapshot)).toBe(false)
    })

    test('selection at the end of the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 3,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 3,
            },
          },
        },
      })

      expect(isActiveAnnotation('link')(snapshot)).toBe(false)
    })

    test('selection in the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 2,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 2,
            },
          },
        },
      })

      expect(isActiveAnnotation('link')(snapshot)).toBe(true)
    })
  })

  describe('expanded selection', () => {
    describe('selection touching the start of the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: fooKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 0,
            },
          },
        },
      })

      test('mode: full', () => {
        expect(isActiveAnnotation('link')(snapshot)).toBe(false)
      })

      test('mode: partial', () => {
        expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(
          false,
        )
      })
    })

    describe('selection touching the end of the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 3,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: bazKey}],
              offset: 4,
            },
          },
        },
      })

      test('mode: full', () => {
        expect(isActiveAnnotation('link')(snapshot)).toBe(false)
      })

      test('mode: partial', () => {
        expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(
          false,
        )
      })
    })

    describe('selection covering one character of the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: fooKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 1,
            },
          },
        },
      })

      test('mode: full', () => {
        expect(isActiveAnnotation('link')(snapshot)).toBe(false)
      })

      test('mode: partial', () => {
        expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(
          true,
        )
      })
    })

    describe('collapsed selection in the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 1,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 1,
            },
          },
        },
      })

      test('mode: partial', () => {
        expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(
          true,
        )
      })
    })

    describe('collapsed selection at the start of the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 0,
            },
          },
        },
      })

      test('mode: partial', () => {
        expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(
          false,
        )
      })
    })

    describe('collapsed selection at the end of the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 3,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 3,
            },
          },
        },
      })

      test('mode: partial', () => {
        expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(
          false,
        )
      })
    })

    test('selection on the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 3,
            },
          },
        },
      })

      expect(isActiveAnnotation('link')(snapshot)).toBe(true)
    })

    test('selection in the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 1,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 2,
            },
          },
        },
      })

      expect(isActiveAnnotation('link')(snapshot)).toBe(true)
    })

    describe('selection including the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: fooKey}],
              offset: 2,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: bazKey}],
              offset: 2,
            },
          },
        },
      })

      test('mode: full', () => {
        expect(isActiveAnnotation('link')(snapshot)).toBe(false)
      })

      test('mode: partial', () => {
        expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(
          true,
        )
      })
    })

    describe('selection before the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: fooKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: fooKey}],
              offset: 4,
            },
          },
        },
      })

      test('mode: full', () => {
        expect(isActiveAnnotation('link')(snapshot)).toBe(false)
      })

      test('mode: partial', () => {
        expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(
          false,
        )
      })
    })

    test('selection overlapping from the start', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: fooKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 2,
            },
          },
        },
      })

      expect(isActiveAnnotation('link')(snapshot)).toBe(false)
    })

    test('selection after the annotation', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: bazKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: bazKey}],
              offset: 4,
            },
          },
        },
      })

      expect(isActiveAnnotation('link')(snapshot)).toBe(false)
    })

    test('selection overlapping from the end', () => {
      const snapshot = createTestSnapshot({
        context: {
          schema,
          value,
          selection: {
            anchor: {
              path: [{_key: blockKey}, 'children', {_key: barKey}],
              offset: 2,
            },
            focus: {
              path: [{_key: blockKey}, 'children', {_key: bazKey}],
              offset: 4,
            },
          },
        },
      })

      expect(isActiveAnnotation('link')(snapshot)).toBe(false)
    })
  })
})

describe(`${isActiveAnnotation.name} with mode: partial inside a container`, () => {
  const keyGenerator = createTestKeyGenerator()
  const calloutKey = keyGenerator()
  const blockKey = keyGenerator()
  const fooKey = keyGenerator()
  const barKey = keyGenerator()
  const bazKey = keyGenerator()
  const linkKey = keyGenerator()
  const schema = compileSchema(
    defineSchema({
      annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      blockObjects: [
        {
          name: 'callout',
          fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    }),
  )
  const containers = resolveTestbedContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
  ])

  test('selection covering one character of the annotation', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers,
        value: calloutWith('bar'),
        selection: {
          anchor: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: blockKey},
              'children',
              {_key: fooKey},
            ],
            offset: 2,
          },
          focus: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: blockKey},
              'children',
              {_key: barKey},
            ],
            offset: 1,
          },
        },
      },
    })

    expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(true)
  })

  test('selection before the annotation', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers,
        value: calloutWith('bar'),
        selection: {
          anchor: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: blockKey},
              'children',
              {_key: fooKey},
            ],
            offset: 0,
          },
          focus: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: blockKey},
              'children',
              {_key: fooKey},
            ],
            offset: 2,
          },
        },
      },
    })

    expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(false)
  })

  test('selection across an empty annotated span', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers,
        value: calloutWith(''),
        selection: {
          anchor: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: blockKey},
              'children',
              {_key: fooKey},
            ],
            offset: 0,
          },
          focus: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: blockKey},
              'children',
              {_key: bazKey},
            ],
            offset: 2,
          },
        },
      },
    })

    expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(false)
  })

  function calloutWith(barText: string) {
    return [
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: fooKey, text: 'foo ', marks: []},
              {_type: 'span', _key: barKey, text: barText, marks: [linkKey]},
              {_type: 'span', _key: bazKey, text: ' baz', marks: []},
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://example.com'},
            ],
          },
        ],
      },
    ]
  }
})

describe(`${isActiveAnnotation.name} with mode: partial across blocks`, () => {
  const keyGenerator = createTestKeyGenerator()
  const firstBlockKey = keyGenerator()
  const secondBlockKey = keyGenerator()
  const spanKey = keyGenerator()
  const linkKey = keyGenerator()
  const schema = compileSchema(
    defineSchema({
      annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
    }),
  )

  test('spans with the same key in different blocks', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema,
        value: [
          {
            _type: 'block',
            _key: firstBlockKey,
            children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
            markDefs: [],
          },
          {
            _type: 'block',
            _key: secondBlockKey,
            children: [
              {_type: 'span', _key: spanKey, text: 'bar', marks: [linkKey]},
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://example.com'},
            ],
          },
        ],
        selection: {
          anchor: {
            path: [{_key: firstBlockKey}, 'children', {_key: spanKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: secondBlockKey}, 'children', {_key: spanKey}],
            offset: 1,
          },
        },
      },
    })

    expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(true)
  })
})

describe(`${isActiveAnnotation.name} with mode: partial in a renamed text block inside a container`, () => {
  const keyGenerator = createTestKeyGenerator()
  const calloutKey = keyGenerator()
  const paragraphKey = keyGenerator()
  const fooKey = keyGenerator()
  const barKey = keyGenerator()
  const linkKey = keyGenerator()
  const schema = compileSchema(
    defineSchema({
      annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      blockObjects: [
        {
          name: 'callout',
          fields: [
            {
              name: 'content',
              type: 'array',
              of: [
                {
                  type: 'block',
                  name: 'paragraph',
                  annotations: [{name: 'link'}],
                },
              ],
            },
          ],
        },
      ],
    }),
  )
  const containers = resolveTestbedContainers(schema, [
    {kind: 'container', type: 'callout', arrayField: 'content'},
  ])
  const value = [
    {
      _type: 'callout',
      _key: calloutKey,
      content: [
        {
          _type: 'paragraph',
          _key: paragraphKey,
          children: [
            {_type: 'span', _key: fooKey, text: 'foo', marks: []},
            {_type: 'span', _key: barKey, text: 'bar', marks: [linkKey]},
          ],
          markDefs: [
            {_key: linkKey, _type: 'link', href: 'https://example.com'},
          ],
        },
      ],
    },
  ]

  test('selection covering one character of the annotation', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers,
        value,
        selection: {
          anchor: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: paragraphKey},
              'children',
              {_key: fooKey},
            ],
            offset: 1,
          },
          focus: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: paragraphKey},
              'children',
              {_key: barKey},
            ],
            offset: 1,
          },
        },
      },
    })

    expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(true)
  })

  test('selection touching the start of the annotation', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers,
        value,
        selection: {
          anchor: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: paragraphKey},
              'children',
              {_key: fooKey},
            ],
            offset: 1,
          },
          focus: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: paragraphKey},
              'children',
              {_key: barKey},
            ],
            offset: 0,
          },
        },
      },
    })

    expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(false)
  })

  test('backward selection touching the start of the annotation', () => {
    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers,
        value,
        selection: {
          anchor: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: paragraphKey},
              'children',
              {_key: barKey},
            ],
            offset: 0,
          },
          focus: {
            path: [
              {_key: calloutKey},
              'content',
              {_key: paragraphKey},
              'children',
              {_key: fooKey},
            ],
            offset: 1,
          },
          backward: true,
        },
      },
    })

    expect(isActiveAnnotation('link', {mode: 'partial'})(snapshot)).toBe(false)
  })
})

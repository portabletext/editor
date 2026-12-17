import {makeDiff, makePatches, stringifyPatches} from '@sanity/diff-match-patch'
import {describe, expect, test} from 'vitest'
import applyPatch, {applyAll} from './applyPatch'
import {diffMatchPatch, insert, set, setIfMissing, unset} from './patches'

describe(applyPatch.name, () => {
  const keyGenerator = createTestKeyGenerator()

  const span = {
    _type: 'span',
    _key: keyGenerator(),
    text: 'Hello',
  }
  const block = {
    _type: 'block',
    _key: keyGenerator(),
    children: [span],
  }
  const image1 = {
    _type: 'image',
    _key: keyGenerator(),
    src: 'https://sanity.io/image1.jpg',
  }
  const image2 = {
    _type: 'image',
    _key: keyGenerator(),
    src: 'https://sanity.io/image2.jpg',
  }
  const gallery = {
    _type: 'gallery',
    _key: keyGenerator(),
    images: [image1],
  }

  describe('`diffMatchPatch`', () => {
    describe('text block', () => {
      test('add text', () => {
        expect(
          applyPatch([block], {
            type: 'diffMatchPatch',
            path: [0, 'children', 0, 'text'],
            value: stringifyPatches(
              makePatches(makeDiff('Hello', 'Hello there')),
            ),
          }),
        ).toEqual([
          {
            ...block,
            children: [{...span, text: 'Hello there'}],
          },
        ])
      })

      test('remove text', () => {
        expect(
          applyPatch([block], {
            type: 'diffMatchPatch',
            path: [0, 'children', 0, 'text'],
            value: stringifyPatches(makePatches(makeDiff('Hello', 'Hell'))),
          }),
        ).toEqual([
          {
            ...block,
            children: [{...span, text: 'Hell'}],
          },
        ])
      })

      test('change text', () => {
        expect(
          applyPatch([block], {
            type: 'diffMatchPatch',
            path: [0, 'children', 0, 'text'],
            value: stringifyPatches(makePatches(makeDiff('Hello', 'HeLLo'))),
          }),
        ).toEqual([
          {
            ...block,
            children: [{...span, text: 'HeLLo'}],
          },
        ])
      })
    })
  })

  describe('`insert` before', () => {
    describe('root', () => {
      test('empty', () => {
        expect(
          applyPatch([], {
            type: 'insert',
            path: [0],
            position: 'before',
            items: [image1],
          }),
        ).toEqual([image1])
      })

      test('non-empty (indexed path)', () => {
        expect(
          applyPatch([image1], {
            type: 'insert',
            path: [0],
            position: 'before',
            items: [image2],
          }),
        ).toEqual([image2, image1])
      })

      test('non-empty (keyed path)', () => {
        expect(
          applyPatch([image1], {
            type: 'insert',
            path: [{_key: image1._key}],
            position: 'before',
            items: [image2],
          }),
        ).toEqual([image2, image1])
      })
    })

    describe('block object', () => {
      test('indexed path', () => {
        expect(
          applyPatch([gallery], {
            type: 'insert',
            path: [0, 'images', 0],
            position: 'before',
            items: [image2],
          }),
        ).toEqual([
          {
            ...gallery,
            images: [image2, image1],
          },
        ])
      })

      test('keyed path', () => {
        expect(
          applyPatch([gallery], {
            type: 'insert',
            path: [{_key: gallery._key}, 'images', {_key: image1._key}],
            position: 'before',
            items: [image2],
          }),
        ).toEqual([
          {
            ...gallery,
            images: [image2, image1],
          },
        ])
      })
    })
  })

  describe('`insert` after', () => {
    describe('root', () => {
      test('empty', () => {
        expect(
          applyPatch([], {
            type: 'insert',
            path: [0],
            position: 'after',
            items: [image1],
          }),
        ).toEqual([image1])
      })

      test('non-empty (indexed path)', () => {
        expect(
          applyPatch([image1], {
            type: 'insert',
            path: [0],
            position: 'after',
            items: [image2],
          }),
        ).toEqual([image1, image2])
      })

      test('non-empty (keyed path)', () => {
        expect(
          applyPatch([image1], {
            type: 'insert',
            path: [{_key: image1._key}],
            position: 'after',
            items: [image2],
          }),
        ).toEqual([image1, image2])
      })
    })

    describe('block object', () => {
      test('indexed path', () => {
        expect(
          applyPatch([gallery], {
            type: 'insert',
            path: [0, 'images', 0],
            position: 'after',
            items: [image2],
          }),
        ).toEqual([
          {
            ...gallery,
            images: [image1, image2],
          },
        ])
      })

      test('keyed path', () => {
        expect(
          applyPatch([gallery], {
            type: 'insert',
            path: [{_key: gallery._key}, 'images', {_key: image1._key}],
            position: 'after',
            items: [image2],
          }),
        ).toEqual([
          {
            ...gallery,
            images: [image1, image2],
          },
        ])
      })
    })
  })

  describe('`set`', () => {
    describe('root', () => {
      test('value to value', () => {
        expect(
          applyPatch([image1], {
            type: 'set',
            path: [],
            value: [gallery],
          }),
        ).toEqual([gallery])
      })

      test('value to empty', () => {
        expect(
          applyPatch([image1], {
            type: 'set',
            path: [],
            value: [],
          }),
        ).toEqual([])
      })

      test('empty to value', () => {
        expect(
          applyPatch([], {
            type: 'set',
            path: [],
            value: [gallery],
          }),
        ).toEqual([gallery])
      })

      test('empty to empty', () => {
        expect(
          applyPatch([], {
            type: 'set',
            path: [],
            value: [],
          }),
        ).toEqual([])
      })
    })

    describe('block object', () => {
      test('indexed path', () => {
        expect(
          applyPatch([image1], {
            type: 'set',
            path: [0],
            value: gallery,
          }),
        ).toEqual([gallery])
      })

      test('keyed path', () => {
        expect(
          applyPatch([image1], {
            type: 'set',
            path: [{_key: image1._key}],
            value: gallery,
          }),
        ).toEqual([gallery])
      })
    })

    describe('block object property', () => {
      test('indexed path', () => {
        expect(
          applyPatch([image1], {
            type: 'set',
            path: [0, 'alt'],
            value: 'Sanity.io is a headless CMS',
          }),
        ).toEqual([
          {
            ...image1,
            alt: 'Sanity.io is a headless CMS',
          },
        ])
      })

      test('keyed path', () => {
        expect(
          applyPatch([image1], {
            type: 'set',
            path: [{_key: image1._key}, 'alt'],
            value: 'Sanity.io is a headless CMS',
          }),
        ).toEqual([
          {
            ...image1,
            alt: 'Sanity.io is a headless CMS',
          },
        ])
      })

      test('string at unknown nested path creates the missing object', () => {
        const object = {
          asset: {
            _type: 'reference',
            _ref: 'image-912edcd083a3a642a4acbe906a3233071f196db8-699x127-png',
          },
          imageDimensions: {
            height: 127,
            width: 699,
          },
        }

        expect(
          applyPatch(object, {
            type: 'set',
            path: ['_analysis', 'status'],
            value: 'completed',
          }),
        ).toEqual({...object, _analysis: {status: 'completed'}})
      })

      test('object at unknown object path', () => {
        const object = {
          asset: {
            _type: 'reference',
            _ref: 'image-912edcd083a3a642a4acbe906a3233071f196db8-699x127-png',
          },
          imageDimensions: {
            height: 127,
            width: 699,
          },
        }

        expect(
          applyPatch(object, {
            type: 'set',
            path: ['_analysis'],
            value: {
              createdAt: '2025-08-21T07:22:46.357Z',
              updatedAt: '2025-08-21T07:22:46.357Z',
            },
          }),
        ).toEqual({
          ...object,
          _analysis: {
            createdAt: '2025-08-21T07:22:46.357Z',
            updatedAt: '2025-08-21T07:22:46.357Z',
          },
        })
      })

      test('string at unknown field', () => {
        const object = {
          asset: {
            _type: 'reference',
            _ref: 'image-912edcd083a3a642a4acbe906a3233071f196db8-699x127-png',
          },
          imageDimensions: {
            height: 127,
            width: 699,
          },
          _analysis: {
            createdAt: '2025-08-21T07:22:46.357Z',
            updatedAt: '2025-08-21T07:22:46.357Z',
          },
        }

        expect(
          applyPatch(object, {
            type: 'set',
            path: ['_analysis', 'status'],
            value: 'completed',
          }),
        ).toEqual({
          ...object,
          _analysis: {
            ...object._analysis,
            status: 'completed',
          },
        })
      })
    })
  })

  describe('`setIfMissing`', () => {
    describe('block object property', () => {
      test('missing value', () => {
        expect(
          applyPatch([image1], {
            type: 'setIfMissing',
            path: [0, 'alt'],
            value: 'Sanity.io is a headless CMS',
          }),
        ).toEqual([{...image1, alt: 'Sanity.io is a headless CMS'}])
      })

      test('existing value', () => {
        expect(
          applyPatch([image1], {
            type: 'setIfMissing',
            path: [0, 'src'],
            value: 'https://example.com/image-a.png',
          }),
        ).toEqual([image1])
      })

      test('`undefined` value', () => {
        expect(
          applyPatch(
            [
              {
                ...image1,
                alt: undefined,
              },
            ],
            {
              type: 'setIfMissing',
              path: [0, 'alt'],
              value: 'Sanity.io is a headless CMS',
            },
          ),
        ).toEqual([
          {
            ...image1,
            alt: 'Sanity.io is a headless CMS',
          },
        ])
      })

      test('`null` value is replaced', () => {
        expect(
          applyPatch(
            [
              {
                ...image1,
                alt: null,
              },
            ],
            {
              type: 'setIfMissing',
              path: [0, 'alt'],
              value: 'Sanity.io is a headless CMS',
            },
          ),
        ).toEqual([{...image1, alt: 'Sanity.io is a headless CMS'}])
      })
    })

    describe('existing object property', () => {
      test('existing empty object', () => {
        const object = {
          _type: 'image',
          _key: 'k0',
          _analysis: {},
        }

        expect(
          applyPatch(object, {
            type: 'setIfMissing',
            path: ['_analysis'],
            value: {status: 'pending'},
          }),
        ).toEqual(object)
      })

      test('existing object with values', () => {
        const object = {
          _type: 'image',
          _key: 'k0',
          _analysis: {
            createdAt: '2025-08-21T07:22:46.357Z',
          },
        }

        expect(
          applyPatch(object, {
            type: 'setIfMissing',
            path: ['_analysis'],
            value: {},
          }),
        ).toEqual(object)
      })

      test('nested in array with keyed path', () => {
        const blockWithAnalysis = {
          _type: 'block',
          _key: 'block-1',
          _analysis: {},
          children: [],
        }

        expect(
          applyPatch([blockWithAnalysis], {
            type: 'setIfMissing',
            path: [{_key: 'block-1'}, '_analysis'],
            value: {},
          }),
        ).toEqual([blockWithAnalysis])
      })
    })
  })

  describe('`unset`', () => {
    test('root', () => {
      expect(
        applyPatch([image1], {
          type: 'unset',
          path: [],
        }),
      ).toEqual(undefined)
    })

    describe('block object', () => {
      test('indexed path', () => {
        expect(
          applyPatch([image1], {
            type: 'unset',
            path: [0],
          }),
        ).toEqual([])
      })

      test('keyed path', () => {
        expect(
          applyPatch([image1], {
            type: 'unset',
            path: [{_key: image1._key}],
          }),
        ).toEqual([])
      })
    })

    test('range path', () => {
      expect(
        applyPatch([image1, image2, gallery, block], {
          type: 'unset',
          path: [[1, 3]],
        }),
      ).toEqual([image1, block])
    })

    test('set two fields below a range leaves the array unchanged', () => {
      const items = [
        {_key: 'a', child: {v: 1}},
        {_key: 'b', child: {v: 2}},
      ]

      expect(
        applyPatch(items, {
          type: 'set',
          path: [[0, 1], 'child', 'v'],
          value: 9,
        }),
      ).toEqual(items)
    })

    describe('block object property', () => {
      test('indexed path', () => {
        expect(
          applyPatch([image1], {
            type: 'unset',
            path: [0, 'alt'],
          }),
        ).toEqual([
          {
            ...image1,
            alt: undefined,
          },
        ])
      })

      test('keyed path', () => {
        expect(
          applyPatch([image1], {
            type: 'unset',
            path: [{_key: image1._key}, 'alt'],
          }),
        ).toEqual([
          {
            ...image1,
            alt: undefined,
          },
        ])
      })
    })
  })
})

describe('a segment whose `_key` is not a string', () => {
  test('an `unset` at an undefined `_key` keeps a keyless item', () => {
    expect(
      applyPatch([{_type: 'image'}], {
        type: 'unset',
        path: [{_key: undefined} as never],
      }),
    ).toEqual([{_type: 'image'}])
  })

  test('a `set` through a number `_key` leaves an item carrying that `_key` unchanged', () => {
    expect(
      applyPatch([{_type: 'image', _key: 1}], {
        type: 'set',
        path: [{_key: 1} as never, 'alt'],
        value: 'foo',
      }),
    ).toEqual([{_type: 'image', _key: 1}])
  })
})

describe('paths without a field name between two array items', () => {
  const keyGenerator = createTestKeyGenerator()
  const spanKey = keyGenerator()
  const blockKey = keyGenerator()
  const calloutKey = keyGenerator()
  const innerCalloutKey = keyGenerator()
  const noteKey = keyGenerator()
  const insertedSpanKey = keyGenerator()
  const tableKey = keyGenerator()
  const span = {_type: 'span', _key: spanKey, text: 'foo', marks: []}
  const block = {
    _type: 'block',
    _key: blockKey,
    style: 'normal',
    markDefs: [],
    children: [span],
  }
  const depths = [
    {name: 'at the root', value: [block], prefix: []},
    {
      name: 'inside a container',
      value: [{_type: 'callout', _key: calloutKey, content: [block]}],
      prefix: [{_key: calloutKey}, 'content'],
    },
    {
      name: 'inside a container inside a container',
      value: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {_type: 'callout', _key: innerCalloutKey, content: [block]},
          ],
        },
      ],
      prefix: [
        {_key: calloutKey},
        'content',
        {_key: innerCalloutKey},
        'content',
      ],
    },
    {
      name: 'inside a rich text field of a block object',
      value: [{_type: 'note', _key: noteKey, body: [block]}],
      prefix: [{_key: noteKey}, 'body'],
    },
  ] as const

  describe.each(depths)('$name', ({value, prefix}) => {
    test('Scenario: set with indexed segments changes nothing', () => {
      expect(applyPatch(value, set('bar', [...prefix, 0, 0, 'text']))).toEqual(
        value,
      )
    })

    test('Scenario: set with keyed segments changes nothing', () => {
      expect(
        applyPatch(
          value,
          set('bar', [...prefix, {_key: blockKey}, {_key: spanKey}, 'text']),
        ),
      ).toEqual(value)
    })

    test('Scenario: unset changes nothing', () => {
      expect(
        applyPatch(
          value,
          unset([...prefix, {_key: blockKey}, {_key: spanKey}]),
        ),
      ).toEqual(value)
    })

    test('Scenario: insert changes nothing', () => {
      expect(
        applyPatch(
          value,
          insert(
            [{_type: 'span', _key: insertedSpanKey, text: 'baz', marks: []}],
            'after',
            [...prefix, 0, 0],
          ),
        ),
      ).toEqual(value)
    })

    test('Scenario: diffMatchPatch changes nothing', () => {
      expect(
        applyPatch(
          value,
          diffMatchPatch('foo', 'foobar', [...prefix, 0, 0, 'text']),
        ),
      ).toEqual(value)
    })
  })

  test('Scenario: an array directly inside an array is still patched', () => {
    expect(
      applyPatch(
        [
          {
            _type: 'table',
            _key: tableKey,
            matrix: [
              [1, 2],
              [3, 4],
            ],
          },
        ],
        set(9, [{_key: tableKey}, 'matrix', 0, 1]),
      ),
    ).toEqual([
      {
        _type: 'table',
        _key: tableKey,
        matrix: [
          [1, 9],
          [3, 4],
        ],
      },
    ])
  })
})

describe(applyAll.name, () => {
  describe('applying patches to undefined', () => {
    test('setIfMissing on undefined returns the value', () => {
      expect(applyAll(undefined, [setIfMissing([], [])])).toEqual([])
    })

    test('sequence of setIfMissing and insert on undefined', () => {
      const block = {
        _key: 'k0',
        _type: 'block',
        children: [{_key: 'k1', _type: 'span', text: ''}],
      }

      const patches = [setIfMissing([], []), insert([block], 'before', [0])]

      expect(applyAll(undefined, patches)).toEqual([block])
    })
  })

  describe('applying patches to null', () => {
    test('setIfMissing on null applies, since null counts as missing', () => {
      expect(applyAll(null, [setIfMissing([], [])])).toEqual([])
    })
  })

  describe('a deep patch whose parent is missing is a no-op, as on the server', () => {
    test('set on a keyed item when the field is undefined', () => {
      expect(applyAll(undefined, [set('h1', [{_key: 'k0'}, 'style'])])).toEqual(
        undefined,
      )
    })

    test('unset of a keyed item when the field is undefined', () => {
      expect(applyAll(undefined, [unset([{_key: 'k0'}])])).toEqual(undefined)
    })

    test('insert before an index when the field is undefined', () => {
      const block = {
        _key: 'k0',
        _type: 'block',
        children: [{_key: 'k1', _type: 'span', text: ''}],
      }

      expect(applyAll(undefined, [insert([block], 'before', [0])])).toEqual(
        undefined,
      )
    })

    test('diffMatchPatch on a keyed span when the field is undefined', () => {
      expect(
        applyAll(undefined, [
          diffMatchPatch('Hello', 'Hello there', [
            {_key: 'k0'},
            'children',
            {_key: 'k1'},
            'text',
          ]),
        ]),
      ).toEqual(undefined)
    })

    test('a later patch in the same list still applies', () => {
      const block = {
        _key: 'k0',
        _type: 'block',
        children: [{_key: 'k1', _type: 'span', text: ''}],
      }

      expect(
        applyAll(undefined, [
          set('h1', [{_key: 'k9'}, 'style']),
          setIfMissing([], []),
          insert([block], 'before', [0]),
        ]),
      ).toEqual([block])
    })

    test('a deep patch into null is a no-op too', () => {
      expect(applyAll(null, [set('h1', [{_key: 'k0'}, 'style'])])).toEqual(null)
    })

    test('a deep patch through an array index past the end leaves the array unchanged', () => {
      const value = [{_key: 'k0', _type: 'block', style: 'normal'}]

      expect(applyAll(value, [set('h1', [3, 'style'])])).toStrictEqual(value)
    })
  })

  describe('an array index resolves as on the server', () => {
    test('a nested set through a negative index targets an item counted from the end', () => {
      expect(applyAll(items(), [set('Z', [-1, 'v'])])).toEqual([
        {_key: 'a', v: 'A'},
        {_key: 'b', v: 'B'},
        {_key: 'c', v: 'Z'},
      ])
    })

    test('a set of a whole item through a negative index replaces that item', () => {
      expect(applyAll(items(), [set({_key: 'z', v: 'Z'}, [-3])])).toEqual([
        {_key: 'z', v: 'Z'},
        {_key: 'b', v: 'B'},
        {_key: 'c', v: 'C'},
      ])
    })

    test('a diffMatchPatch through a negative index edits that item', () => {
      expect(applyAll(items(), [diffMatchPatch('C', 'CD', [-1, 'v'])])).toEqual(
        [
          {_key: 'a', v: 'A'},
          {_key: 'b', v: 'B'},
          {_key: 'c', v: 'CD'},
        ],
      )
    })

    test('an unset through a negative index removes that item', () => {
      expect(applyAll(items(), [unset([-1])])).toEqual([
        {_key: 'a', v: 'A'},
        {_key: 'b', v: 'B'},
      ])
    })

    test('an insert before a negative index lands before that item', () => {
      expect(
        applyAll(items(), [insert([{_key: 'z', v: 'Z'}], 'before', [-1])]),
      ).toEqual([
        {_key: 'a', v: 'A'},
        {_key: 'b', v: 'B'},
        {_key: 'z', v: 'Z'},
        {_key: 'c', v: 'C'},
      ])
    })

    test('a nested set through a negative index before the start is a no-op', () => {
      expect(applyAll(items(), [set('Z', [-4, 'v'])])).toEqual(items())
    })

    test('a set of a whole item outside the array is a no-op', () => {
      expect(
        applyAll(items(), [
          set({_key: 'z', v: 'Z'}, [5]),
          set({_key: 'z', v: 'Z'}, [-5]),
        ]),
      ).toEqual(items())
    })

    test('a diffMatchPatch through an index outside the array is a no-op', () => {
      expect(applyAll(items(), [diffMatchPatch('C', 'CD', [-5, 'v'])])).toEqual(
        items(),
      )
    })

    test('an unset of an index outside the array is a no-op', () => {
      expect(applyAll(items(), [unset([-5]), unset([5])])).toEqual(items())
    })

    test('an insert at an index outside the array is a no-op', () => {
      expect(
        applyAll(items(), [
          insert([{_key: 'z', v: 'Z'}], 'before', [-5]),
          insert([{_key: 'z', v: 'Z'}], 'after', [-5]),
          insert([{_key: 'z', v: 'Z'}], 'before', [3]),
          insert([{_key: 'z', v: 'Z'}], 'after', [3]),
        ]),
      ).toEqual(items())
    })

    test('an insert into an empty array lands at index 0 or -1', () => {
      expect(
        applyAll([], [insert([{_key: 'z', v: 'Z'}], 'after', [0])]),
      ).toEqual([{_key: 'z', v: 'Z'}])
      expect(
        applyAll([], [insert([{_key: 'z', v: 'Z'}], 'before', [-1])]),
      ).toEqual([{_key: 'z', v: 'Z'}])
    })

    test('an insert into an empty array at any other index is a no-op', () => {
      expect(
        applyAll(
          [],
          [
            insert([{_key: 'z', v: 'Z'}], 'after', [1]),
            insert([{_key: 'z', v: 'Z'}], 'before', [-2]),
          ],
        ),
      ).toEqual([])
    })
  })

  describe('`insert` replace', () => {
    test('replaces the item at an index', () => {
      expect(
        applyAll(items(), [insert([{_key: 'z', v: 'Z'}], 'replace', [1])]),
      ).toEqual([
        {_key: 'a', v: 'A'},
        {_key: 'z', v: 'Z'},
        {_key: 'c', v: 'C'},
      ])
    })

    test('replaces the item counted from the end for a negative index', () => {
      expect(
        applyAll(items(), [insert([{_key: 'z', v: 'Z'}], 'replace', [-1])]),
      ).toEqual([
        {_key: 'a', v: 'A'},
        {_key: 'b', v: 'B'},
        {_key: 'z', v: 'Z'},
      ])
    })

    test('replaces the item with a key', () => {
      expect(
        applyAll(items(), [
          insert([{_key: 'z', v: 'Z'}], 'replace', [{_key: 'b'}]),
        ]),
      ).toEqual([
        {_key: 'a', v: 'A'},
        {_key: 'z', v: 'Z'},
        {_key: 'c', v: 'C'},
      ])
    })

    test('replaces one item with every item given', () => {
      expect(
        applyAll(items(), [
          insert(
            [
              {_key: 'y', v: 'Y'},
              {_key: 'z', v: 'Z'},
            ],
            'replace',
            [1],
          ),
        ]),
      ).toEqual([
        {_key: 'a', v: 'A'},
        {_key: 'y', v: 'Y'},
        {_key: 'z', v: 'Z'},
        {_key: 'c', v: 'C'},
      ])
    })

    test('removes the item when no items are given', () => {
      expect(applyAll(items(), [insert([], 'replace', [1])])).toEqual([
        {_key: 'a', v: 'A'},
        {_key: 'c', v: 'C'},
      ])
    })

    test('replaces an item in a nested array', () => {
      expect(
        applyAll({list: items()}, [
          insert([{_key: 'z', v: 'Z'}], 'replace', ['list', -1]),
        ]),
      ).toEqual({
        list: [
          {_key: 'a', v: 'A'},
          {_key: 'b', v: 'B'},
          {_key: 'z', v: 'Z'},
        ],
      })
    })

    test('lands in an empty array at index 0 or -1', () => {
      expect(
        applyAll([], [insert([{_key: 'z', v: 'Z'}], 'replace', [0])]),
      ).toEqual([{_key: 'z', v: 'Z'}])
      expect(
        applyAll([], [insert([{_key: 'z', v: 'Z'}], 'replace', [-1])]),
      ).toEqual([{_key: 'z', v: 'Z'}])
    })

    test('is a no-op for a missing key or an index outside the array', () => {
      expect(
        applyAll(items(), [
          insert([{_key: 'z', v: 'Z'}], 'replace', [{_key: 'q'}]),
          insert([{_key: 'z', v: 'Z'}], 'replace', [3]),
          insert([{_key: 'z', v: 'Z'}], 'replace', [-4]),
        ]),
      ).toEqual(items())
    })
  })
})

function createTestKeyGenerator() {
  let index = 0

  return function keyGenerator() {
    const key = `k${index}`
    index++
    return key
  }
}

function items() {
  return [
    {_key: 'a', v: 'A'},
    {_key: 'b', v: 'B'},
    {_key: 'c', v: 'C'},
  ]
}

import {compileSchema, type PortableTextBlock} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../../test-utils/create-test-snapshot'
import {resolveTestbedContainers} from '../../../test-utils/node-traversal-testbed'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../../test-utils/text-block-depths'
import {buildIndexMaps} from '../../internal-utils/build-index-maps'
import {IndexMap} from '../../internal-utils/index-map'
import {resolveContainersRich} from '../../schema/resolve-containers-batch'
import type {PortableTextEditorEngine} from '../../types/editor-engine'
import {createEditor} from '../create-editor'
import {apply} from './apply'
import {inTestChange} from './change.test-utils'

describe(`${apply.name} with a compact path to a text block at the root`, () => {
  test('an `unset` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])

    inTestChange(editor, () => apply(editor, {type: 'unset', path: [0, 0]}))

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(editor.operations).toEqual([])
  })

  test('a `set` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {type: 'set', path: [0, 0, 'text'], value: 'baz'}),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])
  })

  test('a `insert` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'insert',
        path: [0, 0],
        node: {_key: 'i0', _type: 'span', text: 'baz', marks: []},
        position: 'after',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])
  })

  test('a `insert.text` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'insert.text',
        path: [0, 0],
        offset: 3,
        text: 'baz',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])
  })

  test('a `remove.text` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {type: 'remove.text', path: [0, 0], offset: 1, text: 'oo'}),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])
  })

  test('a `set.selection` to a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set.selection',
        properties: null,
        newProperties: {
          anchor: {path: [0, 0], offset: 0},
          focus: {path: [0, 0], offset: 0},
        },
      }),
    )

    expect(editor.snapshot.context.selection).toEqual(null)
    expect(editor.operations).toEqual([])
  })
})

describe(`${apply.name} with a compact path to a text block inside a callout`, () => {
  test('an `unset` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {type: 'unset', path: [0, 'content', 0, 0]}),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(editor.operations).toEqual([])
  })

  test('a `set` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set',
        path: [0, 'content', 0, 0, 'text'],
        value: 'baz',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
  })

  test('a `insert` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'insert',
        path: [0, 'content', 0, 0],
        node: {_key: 'i0', _type: 'span', text: 'baz', marks: []},
        position: 'after',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
  })

  test('a `insert.text` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'insert.text',
        path: [0, 'content', 0, 0],
        offset: 3,
        text: 'baz',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
  })

  test('a `remove.text` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'remove.text',
        path: [0, 'content', 0, 0],
        offset: 1,
        text: 'oo',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
  })

  test('a `set.selection` to a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set.selection',
        properties: null,
        newProperties: {
          anchor: {path: [0, 'content', 0, 0], offset: 0},
          focus: {path: [0, 'content', 0, 0], offset: 0},
        },
      }),
    )

    expect(editor.snapshot.context.selection).toEqual(null)
    expect(editor.operations).toEqual([])
  })
})

describe(`${apply.name} with a compact path to a text block inside a callout inside a callout`, () => {
  test('an `unset` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {type: 'unset', path: [0, 'content', 0, 'content', 0, 0]}),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
    expect(editor.operations).toEqual([])
  })

  test('a `set` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set',
        path: [0, 'content', 0, 'content', 0, 0, 'text'],
        value: 'baz',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
  })

  test('a `insert` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'insert',
        path: [0, 'content', 0, 'content', 0, 0],
        node: {_key: 'i0', _type: 'span', text: 'baz', marks: []},
        position: 'after',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
  })

  test('a `insert.text` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'insert.text',
        path: [0, 'content', 0, 'content', 0, 0],
        offset: 3,
        text: 'baz',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
  })

  test('a `remove.text` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'remove.text',
        path: [0, 'content', 0, 'content', 0, 0],
        offset: 1,
        text: 'oo',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
  })

  test('a `set.selection` to a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  {_type: 'span', _key: 's1', text: 'bar', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set.selection',
        properties: null,
        newProperties: {
          anchor: {path: [0, 'content', 0, 'content', 0, 0], offset: 0},
          focus: {path: [0, 'content', 0, 'content', 0, 0], offset: 0},
        },
      }),
    )

    expect(editor.snapshot.context.selection).toEqual(null)
    expect(editor.operations).toEqual([])
  })
})

describe(`${apply.name} with a compact path to a text block inside a field with its own sub-schema`, () => {
  test('an `unset` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {type: 'unset', path: [0, 'body', 0, 0]}),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(editor.operations).toEqual([])
  })

  test('a `set` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set',
        path: [0, 'body', 0, 0, 'text'],
        value: 'baz',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
  })

  test('a `insert` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'insert',
        path: [0, 'body', 0, 0],
        node: {_key: 'i0', _type: 'span', text: 'baz', marks: []},
        position: 'after',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
  })

  test('a `insert.text` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'insert.text',
        path: [0, 'body', 0, 0],
        offset: 3,
        text: 'baz',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
  })

  test('a `remove.text` at a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'remove.text',
        path: [0, 'body', 0, 0],
        offset: 1,
        text: 'oo',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
  })

  test('a `set.selection` to a compact span path (indexed) is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [
              {_type: 'span', _key: 's0', text: 'foo', marks: []},
              {_type: 'span', _key: 's1', text: 'bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set.selection',
        properties: null,
        newProperties: {
          anchor: {path: [0, 'body', 0, 0], offset: 0},
          focus: {path: [0, 'body', 0, 0], offset: 0},
        },
      }),
    )

    expect(editor.snapshot.context.selection).toEqual(null)
    expect(editor.operations).toEqual([])
  })
})

describe(`${apply.name} at the root path`, () => {
  test('an `insert` at `[]` changes nothing and records no operation', () => {
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'insert',
        path: [],
        node: {_key: 'i0', _type: 'span', text: 'baz', marks: []},
        position: 'after',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [
          {_type: 'span', _key: 's0', text: 'foo', marks: []},
          {_type: 'span', _key: 's1', text: 'bar', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(editor.operations).toEqual([])
  })
})

describe(`${apply.name} with a segment whose \`_key\` is not a string`, () => {
  test('a `set` through a number `_key` in a data path is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
        meta: {'counter': 3, '[object Object]': {counter: 10}},
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set',
        path: [{_key: 'b0'}, 'meta', {_key: 1} as never, 'counter'],
        value: 20,
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
        meta: {'counter': 3, '[object Object]': {counter: 10}},
      },
    ])
    expect(editor.operations).toEqual([])
  })

  test('an `unset` through a number `_key` after a field name is dropped', () => {
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
        meta: {'counter': 3, '[object Object]': {counter: 10}},
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'unset',
        path: [{_key: 'b0'}, 'meta', {_key: 1} as never],
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
        meta: {'counter': 3, '[object Object]': {counter: 10}},
      },
    ])
    expect(editor.operations).toEqual([])
  })

  test('an `unset` through an undefined `_key` keeps a keyless child', () => {
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      } as unknown as PortableTextBlock,
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'unset',
        path: [{_key: 'b0'}, 'children', {_key: undefined} as never],
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(editor.operations).toEqual([])
  })
})

describe(`${apply.name} at an index with no item at it`, () => {
  test("an `insert` 'before' the root array's length is dropped", () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: fooKey,
        children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'insert',
        path: [1],
        node: {
          _type: 'block',
          _key: barKey,
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        position: 'before',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: 'k0',
        children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(editor.operations).toEqual([])
  })

  test("an `insert` 'before' a container field's length is dropped", () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'block',
            _key: fooKey,
            children: [
              {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'insert',
        path: [{_key: calloutKey}, 'content', 1],
        node: {
          _type: 'block',
          _key: barKey,
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        position: 'before',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'callout',
        _key: 'k0',
        content: [
          {
            _type: 'block',
            _key: 'k1',
            children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(editor.operations).toEqual([])
  })
})

describe(`${apply.name} at index 0 of an empty array`, () => {
  test("an `insert` 'before' `[0]` of the empty root inserts the node", () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const editor = createBareEditor([])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'insert',
        path: [0],
        node: {
          _type: 'block',
          _key: fooKey,
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        position: 'before',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'block',
        _key: 'k0',
        children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(editor.operations).toEqual([
      {
        type: 'insert',
        path: [0],
        node: {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        position: 'before',
        inverse: {type: 'unset', path: [{_key: 'k0'}]},
      },
    ])
  })

  test("an `insert` 'before' `[0]` of an empty container field inserts the node", () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const editor = createBareEditor([
      {
        _type: 'callout',
        _key: calloutKey,
        content: [],
      },
    ])

    inTestChange(editor, () =>
      apply(editor, {
        type: 'insert',
        path: [{_key: calloutKey}, 'content', 0],
        node: {
          _type: 'block',
          _key: fooKey,
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        position: 'before',
      }),
    )

    expect(editor.snapshot.context.value).toEqual([
      {
        _type: 'callout',
        _key: 'k0',
        content: [
          {
            _type: 'block',
            _key: 'k1',
            children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(editor.operations).toEqual([
      {
        type: 'insert',
        path: [{_key: 'k0'}, 'content', 0],
        node: {
          _type: 'block',
          _key: 'k1',
          children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        position: 'before',
        inverse: {type: 'unset', path: [{_key: 'k0'}, 'content', {_key: 'k1'}]},
      },
    ])
  })
})

describe(`${apply.name} with a field-point selection`, () => {
  test('a collapsed `set.selection` from the root field point to a span applies and clears decorator state', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    const rootPoint = {path: [], offset: 0}
    const spanPoint = {
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 0,
    }
    editor.snapshot.context.selection = {
      anchor: rootPoint,
      focus: rootPoint,
      backward: false,
    }
    editor.snapshot.decoratorState = {strong: true}

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set.selection',
        properties: {anchor: rootPoint, focus: rootPoint},
        newProperties: {anchor: spanPoint, focus: spanPoint},
      }),
    )

    expect(editor.snapshot.context.selection).toEqual({
      anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
      focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
      backward: false,
    })
    expect(editor.snapshot.decoratorState).toEqual({})
  })

  test('a collapsed `set.selection` from a span to the root field point applies and clears decorator state', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    const spanPoint = {
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 0,
    }
    const rootPoint = {path: [], offset: 0}
    editor.snapshot.context.selection = {
      anchor: spanPoint,
      focus: spanPoint,
      backward: false,
    }
    editor.snapshot.decoratorState = {strong: true}

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set.selection',
        properties: {anchor: spanPoint, focus: spanPoint},
        newProperties: {anchor: rootPoint, focus: rootPoint},
      }),
    )

    expect(editor.snapshot.context.selection).toEqual({
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    })
    expect(editor.snapshot.decoratorState).toEqual({})
  })
})

function createBareEditor(
  value: Array<PortableTextBlock>,
): PortableTextEditorEngine {
  const schema = compileSchema(textBlockDepthsSchemaDefinition)
  const snapshot = createTestSnapshot({
    context: {
      schema,
      containers: resolveTestbedContainers(schema, textBlockDepthsContainers),
      keyGenerator: createTestKeyGenerator('generated-'),
      value,
    },
  })
  const editor = createEditor() as PortableTextEditorEngine

  editor.containers = resolveContainersRich(schema, textBlockDepthsContainers)
  editor.indexMap = new IndexMap()
  buildIndexMaps(snapshot.context, {indexMap: editor.indexMap})
  editor.verifiedUniqueChildGroups = new Set()
  editor.snapshot = {
    ...snapshot,
    indexMap: editor.indexMap,
  } as PortableTextEditorEngine['snapshot']

  return editor
}

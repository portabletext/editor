import {compileSchema, type PortableTextBlock} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../../test-utils/create-test-snapshot'
import {resolveTestbedContainers} from '../../../test-utils/node-traversal-testbed'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../../../test-utils/text-block-depths'
import {subscribeIndexMaps} from '../../editor/subscriber.index-maps'
import {withRemoteChanges} from '../../engine-plugins/engine-plugin.remote-changes'
import {buildIndexMaps} from '../../internal-utils/build-index-maps'
import {IndexMap} from '../../internal-utils/index-map'
import {resolveContainersRich} from '../../schema/resolve-containers-batch'
import type {PortableTextEditorEngine} from '../../types/editor-engine'
import {createEditor} from '../create-editor'
import {pathRef} from '../editor/path-ref'
import {pointRef} from '../editor/point-ref'
import {rangeRef} from '../editor/range-ref'
import type {EngineOperation} from '../interfaces/operation'
import {apply} from './apply'
import {inTestChange} from './change.test-utils'
import {subscribeToOperations} from './operation-channel'
import {subscribeToSteps} from './step-channel'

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

describe(`${apply.name} moving to index 0 of a container field`, () => {
  test("a `move` 'before' `[0]` of an empty array moves the node into it", () => {
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()
    const calloutKey = keyGenerator()
    const editor = createBareEditor([
      {_type: 'image', _key: imageKey},
      {_type: 'callout', _key: calloutKey, content: []},
    ])
    const operation: EngineOperation = {
      type: 'move',
      from: [0],
      position: 'before',
      path: [1, 'content', 0],
    }

    inTestChange(editor, () => apply(editor, operation))

    expect({value: editor.snapshot.context.value, operation}).toEqual({
      value: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [{_type: 'image', _key: imageKey}],
        },
      ],
      operation: {
        type: 'move',
        from: [{_key: imageKey}],
        position: 'before',
        path: [{_key: calloutKey}, 'content', 0],
        inverse: {
          type: 'move',
          from: [{_key: calloutKey}, 'content', {_key: imageKey}],
          position: 'before',
          path: [{_key: calloutKey}],
        },
      },
    })
  })

  test.each([
    {name: 'absent', fields: {}},
    {name: 'null', fields: {content: null}},
    {name: 'a string', fields: {content: 'foo'}},
    {name: 'an object', fields: {content: {_key: 'foo'}}},
  ])(
    "a `move` 'before' `[0]` of a field that is $name changes nothing",
    ({fields}) => {
      const keyGenerator = createTestKeyGenerator()
      const imageKey = keyGenerator()
      const calloutKey = keyGenerator()
      const value = [
        {_type: 'image', _key: imageKey},
        {_type: 'callout', _key: calloutKey, ...fields},
      ] as Array<PortableTextBlock>
      const editor = createBareEditor(value)
      const operations: Array<unknown> = []
      const steps: Array<unknown> = []
      subscribeToOperations(
        editor,
        (event) => operations.push(event.operation),
        {phase: 'before'},
      )
      subscribeToOperations(editor, (event) => operations.push(event.operation))
      subscribeToSteps(editor, (event) => steps.push(...event.steps))
      let applied = true
      let entries: Array<unknown> = []

      inTestChange(editor, () => {
        applied = apply(editor, {
          type: 'move',
          from: [0],
          position: 'before',
          path: [1, 'content', 0],
        })
        entries = [...(editor.change?.entries ?? [])]
      })

      expect({
        applied,
        value: editor.snapshot.context.value,
        operations,
        steps,
        entries,
        recorded: editor.operations,
      }).toEqual({
        applied: false,
        value,
        operations: [],
        steps: [],
        entries: [],
        recorded: [],
      })
    },
  )
})

describe(`${apply.name} keeping the index map through a numeric \`move\``, () => {
  test('an outward move from a container whose root index shifts leaves the map a fresh build would make', () => {
    const keyGenerator = createTestKeyGenerator()
    const rootImageKey = keyGenerator()
    const calloutKey = keyGenerator()
    const firstKey = keyGenerator()
    const secondKey = keyGenerator()
    const editor = createBareEditor([
      {_type: 'image', _key: rootImageKey},
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {_type: 'image', _key: firstKey},
          {_type: 'image', _key: secondKey},
        ],
      },
    ])
    subscribeIndexMaps(editor.snapshot.context, editor)

    inTestChange(editor, () =>
      apply(editor, {
        type: 'move',
        from: [1, 'content', 0],
        position: 'before',
        path: [0],
      }),
    )

    const freshIndexMap = new IndexMap()
    buildIndexMaps(editor.snapshot.context, {indexMap: freshIndexMap})

    expect({
      value: editor.snapshot.context.value,
      indexMap: Object.fromEntries([...editor.indexMap].sort()),
    }).toEqual({
      value: [
        {_type: 'image', _key: firstKey},
        {_type: 'image', _key: rootImageKey},
        {
          _type: 'callout',
          _key: calloutKey,
          content: [{_type: 'image', _key: secondKey}],
        },
      ],
      indexMap: Object.fromEntries([...freshIndexMap].sort()),
    })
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

describe(`${apply.name} with a node removed by numeric address`, () => {
  test('an `unset` at `[0]` ends the refs inside the block and leaves a sibling ref alone', () => {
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
      {
        _type: 'block',
        _key: barKey,
        children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    const fooSpanPath = [{_key: fooKey}, 'children', {_key: fooSpanKey}]
    const barSpanPath = [{_key: barKey}, 'children', {_key: barSpanKey}]
    const removedPathRef = pathRef(editor, fooSpanPath)
    const removedPointRef = pointRef(editor, {path: fooSpanPath, offset: 1})
    const removedRangeRef = rangeRef(editor, {
      anchor: {path: fooSpanPath, offset: 0},
      focus: {path: fooSpanPath, offset: 3},
    })
    const siblingPathRef = pathRef(editor, barSpanPath)
    const siblingPointRef = pointRef(editor, {path: barSpanPath, offset: 1})
    const siblingRangeRef = rangeRef(editor, {
      anchor: {path: barSpanPath, offset: 0},
      focus: {path: barSpanPath, offset: 3},
    })

    inTestChange(editor, () => apply(editor, {type: 'unset', path: [0]}))

    expect(removedPathRef.current).toEqual(null)
    expect(removedPointRef.current).toEqual(null)
    expect(removedRangeRef.current).toEqual(null)
    expect(editor.pathRefs.has(removedPathRef)).toEqual(false)
    expect(editor.pointRefs.has(removedPointRef)).toEqual(false)
    expect(editor.rangeRefs.has(removedRangeRef)).toEqual(false)
    expect(siblingPathRef.current).toEqual(barSpanPath)
    expect(siblingPointRef.current).toEqual({path: barSpanPath, offset: 1})
    expect(siblingRangeRef.current).toEqual({
      anchor: {path: barSpanPath, offset: 0},
      focus: {path: barSpanPath, offset: 3},
    })
  })
})

describe(`${apply.name} mapping refs and the selection through a span text \`set\``, () => {
  test('a forward point lands at the end of the new text and a backward point at its start', () => {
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
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const forwardPointRef = pointRef(editor, {path: spanPath, offset: 1})
    const backwardPointRef = pointRef(
      editor,
      {path: spanPath, offset: 1},
      {affinity: 'backward'},
    )
    editor.snapshot.context.selection = {
      anchor: {path: spanPath, offset: 1},
      focus: {path: spanPath, offset: 1},
      backward: false,
    }

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set',
        path: [...spanPath, 'text'],
        value: 'barbaz',
      }),
    )

    expect(forwardPointRef.current).toEqual({path: spanPath, offset: 6})
    expect(backwardPointRef.current).toEqual({path: spanPath, offset: 0})
    expect(editor.snapshot.context.selection).toEqual({
      anchor: {path: spanPath, offset: 6},
      focus: {path: spanPath, offset: 6},
      backward: false,
    })
  })

  test('a range inside the replaced text ends', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foobar', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const insideRangeRef = rangeRef(
      editor,
      {anchor: {path: spanPath, offset: 1}, focus: {path: spanPath, offset: 4}},
      {affinity: 'inward'},
    )

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set',
        path: [...spanPath, 'text'],
        value: 'foobar',
      }),
    )

    expect(insideRangeRef.current).toEqual(null)
    expect(editor.rangeRefs.has(insideRangeRef)).toEqual(false)
  })
})

describe(`${apply.name} mapping refs and the selection through a whole node \`set\``, () => {
  test('refs inside a block replaced under the same key end and the caret lands on the nearest span', () => {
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
      {
        _type: 'block',
        _key: barKey,
        children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    const barSpanPath = [{_key: barKey}, 'children', {_key: barSpanKey}]
    const removedPathRef = pathRef(editor, barSpanPath)
    const removedPointRef = pointRef(editor, {path: barSpanPath, offset: 1})
    editor.snapshot.context.selection = {
      anchor: {path: barSpanPath, offset: 1},
      focus: {path: barSpanPath, offset: 1},
      backward: false,
    }

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set',
        path: [{_key: barKey}],
        value: {
          _type: 'block',
          _key: barKey,
          children: [{_type: 'span', _key: barSpanKey, text: 'baz', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      }),
    )

    expect(removedPathRef.current).toEqual(null)
    expect(removedPointRef.current).toEqual(null)
    expect(editor.snapshot.context.selection).toEqual({
      anchor: {
        path: [{_key: fooKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      focus: {
        path: [{_key: fooKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      backward: false,
    })
  })
})

describe(`${apply.name} mapping refs and the selection through a \`children\` \`set\``, () => {
  test('refs on the old children end, even on a key that comes back, and the caret lands at the start of the first new span', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
          {_type: 'span', _key: barSpanKey, text: 'bar', marks: ['strong']},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])
    const fooSpanPath = [{_key: blockKey}, 'children', {_key: fooSpanKey}]
    const barSpanPath = [{_key: blockKey}, 'children', {_key: barSpanKey}]
    const reusedKeyPointRef = pointRef(editor, {path: fooSpanPath, offset: 1})
    const vanishedKeyPathRef = pathRef(editor, barSpanPath)
    editor.snapshot.context.selection = {
      anchor: {path: barSpanPath, offset: 2},
      focus: {path: barSpanPath, offset: 2},
      backward: false,
    }

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [
          {_type: 'span', _key: bazSpanKey, text: 'baz', marks: []},
          {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
        ],
      }),
    )

    expect(reusedKeyPointRef.current).toEqual(null)
    expect(vanishedKeyPathRef.current).toEqual(null)
    expect(editor.snapshot.context.selection).toEqual({
      anchor: {
        path: [{_key: blockKey}, 'children', {_key: bazSpanKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: blockKey}, 'children', {_key: bazSpanKey}],
        offset: 0,
      },
      backward: false,
    })
  })
})

describe(`${apply.name} mapping refs and the selection through a root removal`, () => {
  test('an `unset` at `[]` ends every ref and clears the selection before the empty editor is repaired', () => {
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
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const blockPathRef = pathRef(editor, [{_key: blockKey}])
    const spanPointRef = pointRef(editor, {path: spanPath, offset: 1})
    const spanRangeRef = rangeRef(editor, {
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 3},
    })
    editor.snapshot.context.selection = {
      anchor: {path: spanPath, offset: 1},
      focus: {path: spanPath, offset: 1},
      backward: false,
    }

    const selectionsBeforeRepair: Array<unknown> = []
    subscribeToOperations(
      editor,
      () => {
        selectionsBeforeRepair.push(editor.snapshot.context.selection)
      },
      {phase: 'before'},
    )

    inTestChange(editor, () => apply(editor, {type: 'unset', path: []}))

    expect(blockPathRef.current).toEqual(null)
    expect(spanPointRef.current).toEqual(null)
    expect(spanRangeRef.current).toEqual(null)
    expect(selectionsBeforeRepair).toEqual([
      {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 1},
        backward: false,
      },
      null,
      null,
    ])
  })
})

describe(`${apply.name} mapping refs and the selection through a \`_key\` \`set\``, () => {
  test('refs and the selection inside a block renamed by a remote `set` follow the new key', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const newBlockKey = keyGenerator()
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const renamedSpanPath = [{_key: newBlockKey}, 'children', {_key: spanKey}]
    const spanPathRef = pathRef(editor, spanPath)
    const spanPointRef = pointRef(editor, {path: spanPath, offset: 1})
    editor.snapshot.context.selection = {
      anchor: {path: spanPath, offset: 1},
      focus: {path: spanPath, offset: 1},
      backward: false,
    }

    inTestChange(editor, () =>
      withRemoteChanges(editor, () =>
        apply(editor, {
          type: 'set',
          path: [{_key: blockKey}, '_key'],
          value: newBlockKey,
        }),
      ),
    )

    expect(spanPathRef.current).toEqual(renamedSpanPath)
    expect(spanPointRef.current).toEqual({path: renamedSpanPath, offset: 1})
    expect(editor.snapshot.context.selection).toEqual({
      anchor: {path: renamedSpanPath, offset: 1},
      focus: {path: renamedSpanPath, offset: 1},
      backward: false,
    })
  })
})

describe(`${apply.name} mapping a range ref whose text is all removed`, () => {
  test('a `remove.text` over the whole range ends it', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const removedRangeRef = rangeRef(editor, {
      anchor: {path: spanPath, offset: 3},
      focus: {path: spanPath, offset: 6},
    })

    inTestChange(editor, () =>
      apply(editor, {
        type: 'remove.text',
        path: spanPath,
        offset: 2,
        text: 'obarb',
      }),
    )

    expect(removedRangeRef.current).toEqual(null)
    expect(editor.rangeRefs.has(removedRangeRef)).toEqual(false)
  })
})

describe(`${apply.name} replacing an array with duplicate and keyless items`, () => {
  test('a `children` `set` removes each old item by the segment that names it', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const fooKey = keyGenerator()
    const newKey = keyGenerator()
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {_type: 'span', _key: fooKey, text: 'foo', marks: []},
          {_type: 'span', _key: fooKey, text: 'bar', marks: []},
          {_type: 'span', text: 'baz', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      } as unknown as PortableTextBlock,
    ])
    const events: Array<Array<unknown>> = []
    subscribeToSteps(editor, ({steps}) => events.push([...steps]))

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [{_type: 'span', _key: newKey, text: 'qux', marks: []}],
      }),
    )

    const childrenPath = [{_key: blockKey}, 'children']
    const nearest = {path: [...childrenPath, {_key: newKey}], offset: 0}

    expect(events[0]).toEqual([
      {type: 'remove', path: [...childrenPath, {_key: fooKey}], nearest},
      {type: 'remove', path: [...childrenPath, 1], nearest},
      {type: 'remove', path: [...childrenPath, 2], nearest},
    ])
  })

  test('the caret lands on the first new span when the new array has a duplicate key', () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const oldKey = keyGenerator()
    const newKey = keyGenerator()
    const editor = createBareEditor([
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: oldKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    const events: Array<Array<unknown>> = []
    subscribeToSteps(editor, ({steps}) => events.push([...steps]))

    inTestChange(editor, () =>
      apply(editor, {
        type: 'set',
        path: [{_key: blockKey}, 'children'],
        value: [
          {_type: 'span', text: 'bar', marks: []},
          {_type: 'span', _key: newKey, text: 'baz', marks: []},
          {_type: 'span', _key: newKey, text: 'qux', marks: []},
        ],
      }),
    )

    expect(events[0]).toEqual([
      {
        type: 'remove',
        path: [{_key: blockKey}, 'children', {_key: oldKey}],
        nearest: {path: [{_key: blockKey}, 'children', 0], offset: 0},
      },
    ])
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

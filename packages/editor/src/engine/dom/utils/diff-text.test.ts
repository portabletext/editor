import {
  compileSchema,
  defineSchema,
  type PortableTextBlock,
} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {createTestSnapshot} from '../../../../test-utils/create-test-snapshot'
import {buildIndexMaps} from '../../../internal-utils/build-index-maps'
import {IndexMap} from '../../../internal-utils/index-map'
import {defineContainer} from '../../../renderers/renderer.types'
import {
  resolveContainers,
  resolveContainersRich,
} from '../../../schema/resolve-containers-batch'
import type {PortableTextEditorEngine} from '../../../types/editor-engine'
import {inTestChange} from '../../core/change.test-utils'
import {createEditor} from '../../create-editor'
import type {Path} from '../../interfaces/path'
import {withDOM} from '../plugin/with-dom'
import {
  transformPendingPoint,
  transformPendingRange,
  transformTextDiff,
} from './diff-text'

const schema = compileSchema(
  defineSchema({
    blockObjects: [
      {
        name: 'callout',
        fields: [
          {
            name: 'content',
            type: 'array',
            of: [{type: 'block'}, {type: 'callout'}],
          },
        ],
      },
      {
        name: 'note',
        fields: [
          {
            name: 'body',
            type: 'array',
            of: [
              {
                type: 'block',
                styles: [{name: 'normal'}, {name: 'h1'}],
                decorators: [{name: 'em'}],
              },
            ],
          },
        ],
      },
    ],
  }),
)

const containerDefinitions = [
  defineContainer({type: 'callout', arrayField: 'content'}),
  defineContainer({type: 'note', arrayField: 'body'}),
]

const containers = resolveContainers(schema, containerDefinitions)

describe.each([
  {depth: 'at the root', wrap: atRoot},
  {depth: 'inside a callout', wrap: inCallout},
  {depth: 'inside a callout inside a callout', wrap: inNestedCallout},
  {depth: 'inside a field with its own sub-schema', wrap: inNote},
])(`${transformPendingPoint.name} $depth`, ({wrap}) => {
  test('a caret after a pending deletion stays at the deletion when a text set shrinks the span', () => {
    const {editor, spanPath} = setUp(wrap)
    editor.pendingDiffs = [
      {id: 0, path: spanPath, diff: {start: 0, end: 6, text: ''}},
    ]

    expect(
      transformPendingPoint(editor, {path: spanPath, offset: 3}, [
        {type: 'remove.text', path: spanPath, offset: 0, length: 9},
        {type: 'insert.text', path: spanPath, offset: 0, length: 3},
      ]),
    ).toEqual({path: spanPath, offset: 0})
  })

  test('a caret after a pending deletion is dropped when a children replacement removes its span, even when the key comes back', () => {
    const {editor, blockPath, spanPath, spanKey} = setUp(wrap)
    editor.pendingDiffs = [
      {id: 0, path: spanPath, diff: {start: 0, end: 6, text: ''}},
    ]

    expect(
      transformPendingPoint(editor, {path: spanPath, offset: 3}, [
        {
          type: 'remove',
          path: spanPath,
          nearest: {
            path: [...blockPath, 'children', {_key: spanKey}],
            offset: 0,
          },
        },
      ]),
    ).toEqual(null)
  })

  test('a caret after a pending insertion stays after the insertion when a text set replaces the span text', () => {
    const {editor, spanPath} = setUp(wrap)
    editor.pendingDiffs = [
      {id: 0, path: spanPath, diff: {start: 9, end: 9, text: 'bar'}},
    ]

    expect(
      transformPendingPoint(editor, {path: spanPath, offset: 12}, [
        {type: 'remove.text', path: spanPath, offset: 0, length: 9},
        {type: 'insert.text', path: spanPath, offset: 0, length: 3},
      ]),
    ).toEqual({path: spanPath, offset: 3})
  })
})

describe.each([
  {depth: 'at the root', wrap: atRoot},
  {depth: 'inside a callout', wrap: inCallout},
  {depth: 'inside a callout inside a callout', wrap: inNestedCallout},
  {depth: 'inside a field with its own sub-schema', wrap: inNote},
])('Pending DOM state through a `children` replacement $depth', ({wrap}) => {
  test('a pending diff, selection and action on the replaced span are dropped, even when its key comes back', () => {
    const {editor, blockPath, spanPath, spanKey} = setUpEngine(wrap)
    editor.pendingDiffs = [
      {id: 0, path: spanPath, diff: {start: 3, end: 3, text: 'qux'}},
    ]
    editor.pendingSelection = {
      anchor: {path: spanPath, offset: 1},
      focus: {path: spanPath, offset: 1},
    }
    editor.pendingAction = {
      at: {path: spanPath, offset: 1},
      run: () => {},
    }

    inTestChange(editor, () =>
      editor.apply({
        type: 'set',
        path: [...blockPath, 'children'],
        value: [
          {_type: schema.span.name, _key: spanKey, text: 'foo', marks: []},
        ],
      }),
    )

    expect(editor.pendingDiffs).toEqual([])
    expect(editor.pendingSelection).toEqual(null)
    expect(editor.pendingAction).toEqual(null)
  })
})

describe.each([
  {depth: 'at the root', wrap: atRoot},
  {depth: 'inside a callout', wrap: inCallout},
  {depth: 'inside a callout inside a callout', wrap: inNestedCallout},
  {depth: 'inside a field with its own sub-schema', wrap: inNote},
])('Pending DOM state through a span text `set` $depth', ({wrap}) => {
  test('a pending diff whose target range is replaced is dropped', () => {
    const {editor, spanPath} = setUpEngine(wrap)
    editor.pendingDiffs = [
      {id: 0, path: spanPath, diff: {start: 1, end: 2, text: 'bar'}},
    ]

    inTestChange(editor, () =>
      editor.apply({type: 'set', path: [...spanPath, 'text'], value: 'foo'}),
    )

    expect(editor.pendingDiffs).toEqual([])
  })

  test('a pending selection inside replaced text is dropped', () => {
    const {editor, spanPath} = setUpEngine(wrap)
    editor.pendingSelection = {
      anchor: {path: spanPath, offset: 1},
      focus: {path: spanPath, offset: 2},
    }

    inTestChange(editor, () =>
      editor.apply({type: 'set', path: [...spanPath, 'text'], value: 'bar'}),
    )

    expect(editor.pendingSelection).toEqual(null)
  })

  test('a ranged pending action inside replaced text is dropped', () => {
    const {editor, spanPath} = setUpEngine(wrap)
    editor.pendingAction = {
      at: {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 2},
      },
      run: () => {},
    }

    inTestChange(editor, () =>
      editor.apply({type: 'set', path: [...spanPath, 'text'], value: 'bar'}),
    )

    expect(editor.pendingAction).toEqual(null)
  })

  test('a pending selection and action inside a pending insertion survive an earlier removal', () => {
    const {editor, spanPath} = setUpEngine(wrap)
    editor.pendingDiffs = [
      {id: 0, path: spanPath, diff: {start: 3, end: 3, text: 'qux'}},
    ]
    editor.pendingSelection = {
      anchor: {path: spanPath, offset: 4},
      focus: {path: spanPath, offset: 5},
    }
    const run = () => {}
    editor.pendingAction = {
      at: {
        anchor: {path: spanPath, offset: 4},
        focus: {path: spanPath, offset: 5},
      },
      run,
    }

    inTestChange(editor, () =>
      editor.apply({
        type: 'remove.text',
        path: spanPath,
        offset: 0,
        text: 'fo',
      }),
    )

    expect(editor.pendingDiffs).toEqual([
      {id: 0, path: spanPath, diff: {start: 1, end: 1, text: 'qux'}},
    ])
    expect(editor.pendingSelection).toEqual({
      anchor: {path: spanPath, offset: 2},
      focus: {path: spanPath, offset: 3},
    })
    expect(editor.pendingAction).toEqual({
      at: {
        anchor: {path: spanPath, offset: 2},
        focus: {path: spanPath, offset: 3},
      },
      run,
    })
  })
})

describe.each([
  {depth: 'at the root', wrap: atRoot},
  {depth: 'inside a callout', wrap: inCallout},
])(`${transformPendingRange.name} $depth`, ({wrap}) => {
  test('a range whose text is all removed is gone', () => {
    const {editor, spanPath} = setUp(wrap)

    expect(
      transformPendingRange(
        editor,
        {
          anchor: {path: spanPath, offset: 1},
          focus: {path: spanPath, offset: 2},
        },
        [{type: 'remove.text', path: spanPath, offset: 0, length: 9}],
      ),
    ).toEqual(null)
  })

  test('a range stays gone when the same batch inserts text again', () => {
    const {editor, spanPath} = setUp(wrap)

    expect(
      transformPendingRange(
        editor,
        {
          anchor: {path: spanPath, offset: 1},
          focus: {path: spanPath, offset: 2},
        },
        [
          {type: 'remove.text', path: spanPath, offset: 0, length: 9},
          {type: 'insert.text', path: spanPath, offset: 0, length: 3},
        ],
      ),
    ).toEqual(null)
  })

  test('a range that only loses part of its text survives', () => {
    const {editor, spanPath} = setUp(wrap)

    expect(
      transformPendingRange(
        editor,
        {
          anchor: {path: spanPath, offset: 3},
          focus: {path: spanPath, offset: 6},
        },
        [{type: 'remove.text', path: spanPath, offset: 0, length: 4}],
      ),
    ).toEqual({
      anchor: {path: spanPath, offset: 0},
      focus: {path: spanPath, offset: 2},
    })
  })
})

describe(`${transformTextDiff.name}`, () => {
  const path: Path = [{_key: createTestKeyGenerator()()}]

  test('a removal covering the whole target range drops the diff', () => {
    expect(
      transformTextDiff({id: 0, path, diff: {start: 1, end: 2, text: 'bar'}}, [
        {type: 'remove.text', path, offset: 0, length: 9},
      ]),
    ).toEqual(null)
  })

  test('a removal covering the start of the target range clamps it', () => {
    expect(
      transformTextDiff({id: 0, path, diff: {start: 3, end: 6, text: 'bar'}}, [
        {type: 'remove.text', path, offset: 0, length: 4},
      ]),
    ).toEqual({id: 0, path, diff: {start: 0, end: 2, text: 'bar'}})
  })

  test('a removal covering the end of the target range clamps it', () => {
    expect(
      transformTextDiff({id: 0, path, diff: {start: 3, end: 6, text: 'bar'}}, [
        {type: 'remove.text', path, offset: 4, length: 5},
      ]),
    ).toEqual({id: 0, path, diff: {start: 3, end: 4, text: 'bar'}})
  })
})

function setUp(wrap: Wrap) {
  const keyGenerator = createTestKeyGenerator()
  const {wrapValue, prefix} = wrap(keyGenerator)
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const editor = withDOM(createEditor())
  editor.snapshot = createTestSnapshot({
    context: {
      schema,
      containers,
      keyGenerator,
      value: wrapValue([
        {
          _type: schema.block.name,
          _key: blockKey,
          children: [
            {
              _type: schema.span.name,
              _key: spanKey,
              text: 'foobarbaz',
              marks: [],
            },
          ],
          markDefs: [],
          style: 'normal',
        },
      ]),
    },
  })

  const blockPath = [...prefix, {_key: blockKey}]

  return {
    editor,
    blockPath,
    spanPath: [...blockPath, 'children', {_key: spanKey}],
    spanKey,
  }
}

type Wrap = (keyGenerator: () => string) => {
  wrapValue: (blocks: Array<PortableTextBlock>) => Array<PortableTextBlock>
  prefix: Path
}

function atRoot(): ReturnType<Wrap> {
  return {wrapValue: (blocks) => blocks, prefix: []}
}

function inCallout(keyGenerator: () => string): ReturnType<Wrap> {
  const calloutKey = keyGenerator()

  return {
    wrapValue: (blocks) => [
      {_type: 'callout', _key: calloutKey, content: blocks},
    ],
    prefix: [{_key: calloutKey}, 'content'],
  }
}

function inNestedCallout(keyGenerator: () => string): ReturnType<Wrap> {
  const outerKey = keyGenerator()
  const innerKey = keyGenerator()

  return {
    wrapValue: (blocks) => [
      {
        _type: 'callout',
        _key: outerKey,
        content: [{_type: 'callout', _key: innerKey, content: blocks}],
      },
    ],
    prefix: [{_key: outerKey}, 'content', {_key: innerKey}, 'content'],
  }
}

function inNote(keyGenerator: () => string): ReturnType<Wrap> {
  const noteKey = keyGenerator()

  return {
    wrapValue: (blocks) => [{_type: 'note', _key: noteKey, body: blocks}],
    prefix: [{_key: noteKey}, 'body'],
  }
}

function setUpEngine(wrap: Wrap) {
  const keyGenerator = createTestKeyGenerator()
  const {wrapValue, prefix} = wrap(keyGenerator)
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const snapshot = createTestSnapshot({
    context: {
      schema,
      containers,
      keyGenerator,
      value: wrapValue([
        {
          _type: schema.block.name,
          _key: blockKey,
          children: [
            {
              _type: schema.span.name,
              _key: spanKey,
              text: 'foobarbaz',
              marks: [],
            },
          ],
          markDefs: [],
          style: 'normal',
        },
      ]),
    },
  })
  const editor = withDOM(createEditor()) as ReturnType<typeof withDOM> &
    PortableTextEditorEngine
  editor.containers = resolveContainersRich(schema, containerDefinitions)
  editor.indexMap = new IndexMap()
  buildIndexMaps(snapshot.context, {indexMap: editor.indexMap})
  editor.verifiedUniqueChildGroups = new Set()
  editor.snapshot = {
    ...snapshot,
    indexMap: editor.indexMap,
  } as PortableTextEditorEngine['snapshot']

  const blockPath = [...prefix, {_key: blockKey}]

  return {
    editor,
    blockPath,
    spanPath: [...blockPath, 'children', {_key: spanKey}],
    spanKey,
  }
}

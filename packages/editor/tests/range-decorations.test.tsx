import {
  diffMatchPatch,
  insert,
  set,
  unset,
  type Path,
} from '@portabletext/patches'
import {
  compileSchema,
  isSpan,
  isTextBlock,
  type PortableTextBlock,
} from '@portabletext/schema'
import {
  createTestKeyGenerator,
  getTersePt,
  toTextspec,
} from '@portabletext/test'
import {createRef, useState, type ReactNode, type RefObject} from 'react'
import {describe, expect, it, test, vi} from 'vitest'
import {render} from 'vitest-browser-react'
import {page, userEvent} from 'vitest/browser'
import {
  defineContainer,
  defineSchema,
  defineTextBlock,
  EditorProvider,
  PortableTextEditable,
  useEditor,
  type Decoration,
  type Editor,
  type RangeDecoration,
  type RangeDecorationOnMovedDetails,
} from '../src'
import type {PortableTextEditor} from '../src/editor/PortableTextEditor'
import {safeStringify} from '../src/internal-utils/safe-json'
import {EventListenerPlugin, NodePlugin} from '../src/plugins'
import {EditorRefPlugin} from '../src/plugins/plugin.editor-ref'
import {InternalPortableTextEditorRefPlugin} from '../src/plugins/plugin.internal.portable-text-editor-ref'
import {createTestEditor} from '../src/test/vitest'
import {
  getBlockKeyFromSelectionPoint,
  getChildKeyFromSelectionPoint,
} from '../src/utils/util.selection-point'
import {
  getSelectionAfterText,
  getSelectionBeforeText,
} from '../test-utils/text-selection'

const helloBlock: PortableTextBlock = {
  _key: '123',
  _type: 'block',
  markDefs: [],
  children: [{_key: '567', _type: 'span', text: 'Hello', marks: []}],
}

let rangeDecorationIteration = 0

const RangeDecorationTestComponent = ({children}: {children?: ReactNode}) => {
  rangeDecorationIteration++
  return <span data-testid="range-decoration">{children}</span>
}

function updateRangeDecorations({
  rangeDecorations,
  details,
}: {
  rangeDecorations: Array<RangeDecoration>
  details: RangeDecorationOnMovedDetails
}) {
  return rangeDecorations?.flatMap((rangeDecoration) => {
    if (
      rangeDecoration.payload?.['id'] ===
      details.rangeDecoration.payload?.['id']
    ) {
      if (!details.newSelection) {
        return []
      }

      return [
        {
          selection: details.newSelection,
          payload: rangeDecoration.payload,
          onMoved: rangeDecoration.onMoved,
          component: rangeDecoration.component,
        },
      ]
    }

    return [rangeDecoration]
  })
}

describe('RangeDecorations', () => {
  test('Scenario: Drawing a Range Decoration', async () => {
    let rangeDecorations: Array<RangeDecoration> = [
      {
        component: (props) => (
          <span data-testid="range-decoration">{props.children}</span>
        ),
        onMoved: (details) => {
          rangeDecorations = updateRangeDecorations({
            rangeDecorations,
            details,
          })
        },
        selection: {
          anchor: {
            path: [{_key: 'a'}, 'children', {_key: 'a1'}],
            offset: 6,
          },
          focus: {
            path: [{_key: 'a'}, 'children', {_key: 'a1'}],
            offset: 11,
          },
        },
      },
    ]

    const {locator} = await createTestEditor({
      initialValue: [
        {
          _type: 'block',
          _key: 'a',
          children: [{_type: 'span', _key: 'a1', text: 'Hello there world'}],
          markDefs: [],
        },
        {
          _type: 'block',
          _key: 'b',
          children: [
            {
              _type: 'span',
              _key: 'b1',
              text: "It's a beautiful day on planet earth",
            },
          ],
          markDefs: [],
        },
      ],
      editableProps: {
        rangeDecorations,
      },
    })

    await vi.waitFor(() =>
      expect
        .element(locator.getByTestId('range-decoration'))
        .toBeInTheDocument(),
    )

    await vi.waitFor(() =>
      expect
        .element(locator.getByTestId('range-decoration'))
        .toHaveTextContent('there'),
    )
  })

  test('Scenario: Moving a Range Decoration', async () => {
    let rangeDecorations: Array<RangeDecoration> = [
      {
        component: (props) => (
          <span data-testid="range-decoration">{props.children}</span>
        ),
        onMoved: (details) => {
          rangeDecorations = updateRangeDecorations({
            rangeDecorations,
            details,
          })
        },
        selection: {
          anchor: {
            path: [{_key: 'a'}, 'children', {_key: 'a1'}],
            offset: 6,
          },
          focus: {
            path: [{_key: 'a'}, 'children', {_key: 'a1'}],
            offset: 11,
          },
        },
        payload: {
          id: 'rd0',
        },
      },
    ]
    const initialValue = [
      {
        _type: 'block',
        _key: 'a',
        children: [{_type: 'span', _key: 'a1', text: 'Hello there world'}],
        markDefs: [],
      },
      {
        _type: 'block',
        _key: 'b',
        children: [
          {
            _type: 'span',
            _key: 'b1',
            text: "It's a beautiful day on planet earth",
          },
        ],
        markDefs: [],
      },
    ]

    const {editor, locator, rerender} = await createTestEditor({
      initialValue,
      editableProps: {
        rangeDecorations,
      },
    })

    await vi.waitFor(() =>
      expect
        .element(locator.getByTestId('range-decoration'))
        .toBeInTheDocument(),
    )

    await vi.waitFor(() =>
      expect
        .element(locator.getByTestId('range-decoration'))
        .toHaveTextContent('there'),
    )

    editor.send({
      type: 'select',
      at: getSelectionBeforeText(editor.getSnapshot().context, 'Hello'),
    })

    await userEvent.type(locator, '123 ')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        "B: 123 |Hello there world\nB: It's a beautiful day on planet earth",
      )
    })

    await rerender({
      initialValue,
      editableProps: {
        rangeDecorations,
      },
    })

    await vi.waitFor(() => {
      expect(locator.getByTestId('range-decoration')).toHaveTextContent('there')
    })
  })

  test('Scenario: Drawing a collapsed Range Decoration', async () => {
    let rangeDecorations: Array<RangeDecoration> = [
      {
        component: (props) => (
          <span data-testid="range-decoration">{props.children}</span>
        ),
        onMoved: (details) => {
          rangeDecorations = updateRangeDecorations({
            rangeDecorations,
            details,
          })
        },
        selection: {
          anchor: {
            path: [{_key: 'a'}, 'children', {_key: 'a1'}],
            offset: 6,
          },
          focus: {
            path: [{_key: 'a'}, 'children', {_key: 'a1'}],
            offset: 6,
          },
        },
      },
    ]

    const {locator} = await createTestEditor({
      initialValue: [
        {
          _type: 'block',
          _key: 'a',
          children: [{_type: 'span', _key: 'a1', text: 'Hello there world'}],
          markDefs: [],
        },
        {
          _type: 'block',
          _key: 'b',
          children: [
            {
              _type: 'span',
              _key: 'b1',
              text: "It's a beautiful day on planet earth",
            },
          ],
          markDefs: [],
        },
      ],
      editableProps: {
        rangeDecorations,
      },
    })

    await vi.waitFor(() =>
      expect
        .element(locator.getByTestId('range-decoration'))
        .toBeInTheDocument(),
    )
  })

  test('Scenario: Overlapping Range Decorations render nested, outer decoration first', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const rangeDecorations: Array<RangeDecoration> = [
      {
        component: (props) => (
          <span data-testid="decoration-a">{props.children}</span>
        ),
        selection: {
          anchor: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 2,
          },
        },
      },
      {
        component: (props) => (
          <span data-testid="decoration-b">{props.children}</span>
        ),
        selection: {
          anchor: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 1,
          },
          focus: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 3,
          },
        },
      },
    ]

    await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
        },
      ],
      editableProps: {
        rangeDecorations,
      },
    })

    await vi.waitFor(() => {
      const editorElement = document.querySelector('[data-pt-editor]')
      expect(editorElement).not.toEqual(null)
      expect(editorElement!.innerHTML).toEqual(
        [
          `<div data-pt-path="[_key==&quot;${blockKey}&quot;]" data-pt-block="text">`,
          '<div>',
          `<span data-pt-path="[_key==&quot;${blockKey}&quot;].children[_key==&quot;${spanKey}&quot;]" data-pt-inline="span">`,
          '<span data-testid="decoration-a">',
          '<span data-pt-marks="true"><span data-pt-text="true">f</span></span>',
          '</span>',
          '<span data-testid="decoration-a">',
          '<span data-testid="decoration-b">',
          '<span data-pt-marks="true"><span data-pt-text="true">o</span></span>',
          '</span>',
          '</span>',
          '<span data-testid="decoration-b">',
          '<span data-pt-marks="true"><span data-pt-text="true">o</span></span>',
          '</span>',
          '</span>',
          '</div>',
          '</div>',
        ].join(''),
      )
    })
  })

  test('Scenario: Three overlapping Range Decorations nest in array order', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const rangeDecorations: Array<RangeDecoration> = (
      ['a', 'b', 'c'] as const
    ).map((name) => ({
      component: (props) => (
        <span data-testid={`decoration-${name}`}>{props.children}</span>
      ),
      selection: {
        anchor: {path: spanPath, offset: 0},
        focus: {path: spanPath, offset: 3},
      },
    }))

    await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
        },
      ],
      editableProps: {
        rangeDecorations,
      },
    })

    await vi.waitFor(() => {
      const editorElement = document.querySelector('[data-pt-editor]')
      expect(editorElement).not.toEqual(null)
      expect(editorElement!.innerHTML).toEqual(
        [
          `<div data-pt-path="[_key==&quot;${blockKey}&quot;]" data-pt-block="text">`,
          '<div>',
          `<span data-pt-path="[_key==&quot;${blockKey}&quot;].children[_key==&quot;${spanKey}&quot;]" data-pt-inline="span">`,
          '<span data-testid="decoration-a">',
          '<span data-testid="decoration-b">',
          '<span data-testid="decoration-c">',
          '<span data-pt-marks="true"><span data-pt-text="true">foo</span></span>',
          '</span>',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</div>',
        ].join(''),
      )
    })
  })

  it('Scenario: Range decorations only render as necessary', async () => {
    const editorRef: RefObject<PortableTextEditor | null> = createRef()
    const onChange = vi.fn()
    const value = [helloBlock]
    let rangeDecorations: RangeDecoration[] = [
      {
        component: RangeDecorationTestComponent,
        selection: {
          anchor: {path: [{_key: '123'}, 'children', {_key: '567'}], offset: 0},
          focus: {path: [{_key: '123'}, 'children', {_key: '567'}], offset: 2},
        },
        payload: {id: 'a'},
      },
    ]

    const {rerender} = await createTestEditor({
      children: (
        <>
          <EventListenerPlugin on={onChange} />
          <InternalPortableTextEditorRefPlugin ref={editorRef} />
        </>
      ),
      initialValue: value,
      editableProps: {rangeDecorations},
    })

    await vi.waitFor(() => {
      if (editorRef.current) {
        expect(onChange).toHaveBeenCalledWith({type: 'ready'})
        expect(onChange).toHaveBeenCalledWith({type: 'ready'})
      }
    })

    await vi.waitFor(() => {
      expect([rangeDecorationIteration, 'initial']).toEqual([1, 'initial'])
    })

    // Re-render with the same range decorations
    await rerender({
      children: (
        <>
          <EventListenerPlugin on={onChange} />
          <InternalPortableTextEditorRefPlugin ref={editorRef} />
        </>
      ),
      initialValue: value,
      editableProps: {rangeDecorations},
    })

    await vi.waitFor(() => {
      expect([rangeDecorationIteration, 'initial']).toEqual([1, 'initial'])
    })
    // Update the range decorations, a new object with identical values
    rangeDecorations = [
      {
        component: RangeDecorationTestComponent,
        selection: {
          anchor: {path: [{_key: '123'}, 'children', {_key: '567'}], offset: 0},
          focus: {path: [{_key: '123'}, 'children', {_key: '567'}], offset: 2},
        },
        payload: {id: 'a'},
      },
    ]

    await rerender({
      children: (
        <>
          <EventListenerPlugin on={onChange} />
          <InternalPortableTextEditorRefPlugin ref={editorRef} />
        </>
      ),
      initialValue: value,
      editableProps: {rangeDecorations},
    })

    await vi.waitFor(() => {
      expect([rangeDecorationIteration, 'updated-with-equal-values']).toEqual([
        1,
        'updated-with-equal-values',
      ])
    })
    // Update the range decorations with a new offset
    rangeDecorations = [
      {
        component: RangeDecorationTestComponent,
        selection: {
          anchor: {path: [{_key: '123'}, 'children', {_key: '567'}], offset: 2},
          focus: {path: [{_key: '123'}, 'children', {_key: '567'}], offset: 4},
        },
        payload: {id: 'a'},
      },
    ]
    await rerender({
      children: (
        <>
          <EventListenerPlugin on={onChange} />
          <InternalPortableTextEditorRefPlugin ref={editorRef} />
        </>
      ),
      initialValue: value,
      editableProps: {rangeDecorations},
    })

    await vi.waitFor(() => {
      expect([rangeDecorationIteration, 'updated-with-different']).toEqual([
        2,
        'updated-with-different',
      ])
    })

    // Update the range decorations with a new offset again
    rangeDecorations = [
      {
        component: RangeDecorationTestComponent,
        selection: {
          anchor: {path: [{_key: '123'}, 'children', {_key: '567'}], offset: 0},
          focus: {path: [{_key: '123'}, 'children', {_key: '567'}], offset: 2},
        },
        payload: {id: 'a'},
      },
    ]

    await rerender({
      children: (
        <>
          <EventListenerPlugin on={onChange} />
          <InternalPortableTextEditorRefPlugin ref={editorRef} />
        </>
      ),
      initialValue: value,
      editableProps: {rangeDecorations},
    })

    await vi.waitFor(() => {
      expect([rangeDecorationIteration, 'updated-with-different']).toEqual([
        3,
        'updated-with-different',
      ])
    })

    // Update the range decorations with a new payload
    rangeDecorations = [
      {
        component: RangeDecorationTestComponent,
        selection: {
          anchor: {path: [{_key: '123'}, 'children', {_key: '567'}], offset: 0},
          focus: {path: [{_key: '123'}, 'children', {_key: '567'}], offset: 2},
        },
        payload: {id: 'b'},
      },
    ]

    await rerender({
      children: (
        <>
          <EventListenerPlugin on={onChange} />
          <InternalPortableTextEditorRefPlugin ref={editorRef} />
        </>
      ),
      initialValue: value,
      editableProps: {rangeDecorations},
    })

    await vi.waitFor(() => {
      expect([
        rangeDecorationIteration,
        'updated-with-different-payload',
      ]).toEqual([4, 'updated-with-different-payload'])
    })

    // Update the range decorations with a new payload again
    rangeDecorations = [
      {
        component: RangeDecorationTestComponent,
        selection: {
          anchor: {path: [{_key: '123'}, 'children', {_key: '567'}], offset: 0},
          focus: {path: [{_key: '123'}, 'children', {_key: '567'}], offset: 2},
        },
        payload: {id: 'c'},
      },
    ]

    await rerender({
      children: (
        <>
          <EventListenerPlugin on={onChange} />
          <InternalPortableTextEditorRefPlugin ref={editorRef} />
        </>
      ),
      initialValue: value,
      editableProps: {rangeDecorations},
    })

    await vi.waitFor(() => {
      expect([
        rangeDecorationIteration,
        'updated-with-different-payload',
      ]).toEqual([5, 'updated-with-different-payload'])
    })
  })

  test('Scenario: A remote edit that moves a Range Decoration reports a remote origin', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
      },
    ]

    const onMoved = vi.fn()

    const rangeDecoration: RangeDecoration = {
      component: (props) => (
        <span data-testid="range-decoration">{props.children}</span>
      ),
      onMoved,
      selection: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 1,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      },
    }

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue,
      editableProps: {
        rangeDecorations: [rangeDecoration],
      },
    })

    await vi.waitFor(() =>
      expect
        .element(locator.getByTestId('range-decoration'))
        .toBeInTheDocument(),
    )

    editor.send({
      type: 'apply',
      patches: [
        diffMatchPatch('foo', 'barfoo', [
          {_key: blockKey},
          'children',
          {_key: spanKey},
          'text',
        ]),
      ],
    })

    await vi.waitFor(() => {
      expect(onMoved).toHaveBeenCalledTimes(1)
    })

    expect(onMoved.mock.calls[0]?.[0]).toEqual({
      newSelection: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 4,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 6,
        },
      },
      rangeDecoration,
      origin: 'remote',
    })
  })

  test('Scenario: A remote edit moves a Range Decoration on a read-only editor', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo bar', marks: []}],
        markDefs: [],
      },
    ]

    const onMoved = vi.fn()

    const rangeDecoration: RangeDecoration = {
      component: (props) => (
        <span data-testid="range-decoration">{props.children}</span>
      ),
      onMoved,
      selection: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 4,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 7,
        },
      },
    }

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue,
      editableProps: {
        rangeDecorations: [rangeDecoration],
      },
    })

    await expect
      .element(locator.getByTestId('range-decoration'))
      .toHaveTextContent('bar')

    editor.send({type: 'update readOnly', readOnly: true})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.readOnly).toEqual(true)
    })

    editor.send({
      type: 'apply',
      patches: [
        diffMatchPatch('foo bar', 'baz foo bar', [
          {_key: blockKey},
          'children',
          {_key: spanKey},
          'text',
        ]),
      ],
    })

    await vi.waitFor(() => {
      expect(onMoved.mock.calls).toEqual([
        [
          {
            newSelection: {
              anchor: {
                path: [{_key: blockKey}, 'children', {_key: spanKey}],
                offset: 8,
              },
              focus: {
                path: [{_key: blockKey}, 'children', {_key: spanKey}],
                offset: 11,
              },
            },
            rangeDecoration,
            origin: 'remote',
          },
        ],
      ])
    })

    await expect
      .element(page.getByTestId('range-decoration'))
      .toHaveTextContent('bar')
  })

  test.each([{order: 'text first' as const}, {order: 'insert first' as const}])(
    'Scenario: A remote split inside a Range Decoration ($order) calls `onMoved` once with the final selection',
    async ({order}) => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const splitBlockKey = keyGenerator()
      const splitSpanKey = keyGenerator()
      const onMoved = vi.fn()
      const rangeDecoration: RangeDecoration = {
        component: ({children}) => <span>{children}</span>,
        onMoved,
        selection: acceptanceSelection(
          blockKey,
          spanKey,
          6,
          blockKey,
          spanKey,
          17,
        ),
      }
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: [
          acceptanceBlock(blockKey, spanKey, 'Hello highlighted words'),
        ],
        editableProps: {rangeDecorations: [rangeDecoration]},
      })
      const textPatch = diffMatchPatch(
        'Hello highlighted words',
        'Hello highl',
        [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
      )
      const insertPatch = {
        type: 'insert' as const,
        path: [{_key: blockKey}],
        position: 'after' as const,
        items: [acceptanceBlock(splitBlockKey, splitSpanKey, 'ighted words')],
        origin: 'remote' as const,
      }

      editor.send({
        type: 'apply',
        patches:
          order === 'text first'
            ? [textPatch, insertPatch]
            : [insertPatch, textPatch],
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          acceptanceBlock(blockKey, spanKey, 'Hello highl'),
          acceptanceBlock(splitBlockKey, splitSpanKey, 'ighted words'),
        ])
        expect(onMoved.mock.calls).toEqual([
          [
            {
              newSelection: acceptanceSelection(
                blockKey,
                spanKey,
                6,
                splitBlockKey,
                splitSpanKey,
                6,
              ),
              rangeDecoration,
              origin: 'remote',
            },
          ],
        ])
      })
    },
  )

  test.each([
    {
      name: 'two sequential removals at the same offset',
      textEdits: [
        ['fooQRSbaz', 'fooSbaz'],
        ['fooSbaz', 'foobaz'],
      ],
      survives: false,
    },
    {
      name: 'an insertion before the range and removal at its shifted offset',
      textEdits: [
        ['fooQRSbaz', 'xxfooQRSbaz'],
        ['xxfooQRSbaz', 'xxfoobaz'],
      ],
      survives: false,
    },
    {
      name: 'removing all but one original character',
      textEdits: [['fooQRSbaz', 'fooSbaz']],
      survives: true,
    },
  ])(
    'Scenario: remote $name applies decoration survival from steps',
    async ({textEdits, survives}) => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const onMoved = vi.fn()
      const rangeDecoration: RangeDecoration = {
        component: ({children}) => <span>{children}</span>,
        onMoved,
        selection: acceptanceSelection(
          blockKey,
          spanKey,
          3,
          blockKey,
          spanKey,
          6,
        ),
      }
      const {editor} = await createTestEditor({
        keyGenerator,
        initialValue: [acceptanceBlock(blockKey, spanKey, 'fooQRSbaz')],
        editableProps: {rangeDecorations: [rangeDecoration]},
      })

      editor.send({
        type: 'apply',
        patches: textEdits.map(([before, after]) =>
          diffMatchPatch(before!, after!, [
            {_key: blockKey},
            'children',
            {_key: spanKey},
            'text',
          ]),
        ),
      })

      await vi.waitFor(() => {
        expect(onMoved.mock.calls).toEqual([
          [
            {
              newSelection: survives
                ? acceptanceSelection(
                    blockKey,
                    spanKey,
                    3,
                    blockKey,
                    spanKey,
                    4,
                  )
                : null,
              rangeDecoration,
              origin: 'remote',
            },
          ],
        ])
      })
    },
  )

  test('Scenario: one remote batch applies both offset-shifting removal patterns', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const firstOnMoved = vi.fn()
    const secondOnMoved = vi.fn()
    const firstSelection = acceptanceSelection(
      blockKey,
      firstSpanKey,
      3,
      blockKey,
      firstSpanKey,
      6,
    )
    const secondSelection = acceptanceSelection(
      blockKey,
      secondSpanKey,
      3,
      blockKey,
      secondSpanKey,
      6,
    )
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          ...acceptanceBlock(blockKey, firstSpanKey, 'foobarbaz'),
          children: [
            {_key: firstSpanKey, _type: 'span', marks: [], text: 'fooQRSbaz'},
            {_key: secondSpanKey, _type: 'span', marks: [], text: 'fooQRSbaz'},
          ],
        },
      ],
      editableProps: {
        rangeDecorations: [
          {
            component: ({children}) => <span>{children}</span>,
            onMoved: firstOnMoved,
            selection: firstSelection,
          },
          {
            component: ({children}) => <span>{children}</span>,
            onMoved: secondOnMoved,
            selection: secondSelection,
          },
        ],
      },
    })

    editor.send({
      type: 'apply',
      patches: [
        diffMatchPatch('fooQRSbaz', 'fooSbaz', [
          {_key: blockKey},
          'children',
          {_key: firstSpanKey},
          'text',
        ]),
        diffMatchPatch('fooSbaz', 'foobaz', [
          {_key: blockKey},
          'children',
          {_key: firstSpanKey},
          'text',
        ]),
        diffMatchPatch('fooQRSbaz', 'xxfooQRSbaz', [
          {_key: blockKey},
          'children',
          {_key: secondSpanKey},
          'text',
        ]),
        diffMatchPatch('xxfooQRSbaz', 'xxfoobaz', [
          {_key: blockKey},
          'children',
          {_key: secondSpanKey},
          'text',
        ]),
      ],
    })

    await vi.waitFor(() => {
      expect(firstOnMoved.mock.calls[0]?.[0].newSelection).toEqual(null)
      expect(secondOnMoved.mock.calls[0]?.[0].newSelection).toEqual(null)
    })
  })

  // `@portabletext/steps` `mapRange` keeps a range whose ends land on different spans even when none of its covered text survived
  test.fails('Scenario: removing the only decorated middle block retires a cross-block decoration', async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const middleBlockKey = keyGenerator()
    const middleSpanKey = keyGenerator()
    const lastBlockKey = keyGenerator()
    const lastSpanKey = keyGenerator()
    const onMoved = vi.fn()
    const rangeDecoration: RangeDecoration = {
      component: ({children}) => (
        <span data-testid="middle-block-decoration">{children}</span>
      ),
      onMoved,
      selection: acceptanceSelection(
        firstBlockKey,
        firstSpanKey,
        3,
        lastBlockKey,
        lastSpanKey,
        0,
      ),
    }
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'foo'),
        acceptanceBlock(middleBlockKey, middleSpanKey, 'bar'),
        acceptanceBlock(lastBlockKey, lastSpanKey, 'baz'),
      ],
      editableProps: {rangeDecorations: [rangeDecoration]},
    })
    await expect
      .element(
        page.getByTestId('middle-block-decoration').filter({hasText: 'bar'}),
      )
      .toBeVisible()

    editor.send({
      type: 'apply',
      patches: [{type: 'unset', path: [{_key: middleBlockKey}]}],
    })

    await vi.waitFor(() => {
      expect(onMoved.mock.calls).toEqual([
        [
          {
            newSelection: null,
            rangeDecoration,
            origin: 'remote',
          },
        ],
      ])
    })
  })

  test('Scenario: a remote block move that carries the anchor past the focus retires the decoration', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazBlockKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const onMoved = vi.fn()
    const rangeDecoration: RangeDecoration = {
      component: ({children}) => (
        <span data-testid="crossed-decoration">{children}</span>
      ),
      onMoved,
      selection: acceptanceSelection(
        fooBlockKey,
        fooSpanKey,
        1,
        barBlockKey,
        barSpanKey,
        2,
      ),
    }
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        acceptanceBlock(fooBlockKey, fooSpanKey, 'foo'),
        acceptanceBlock(barBlockKey, barSpanKey, 'bar'),
        acceptanceBlock(bazBlockKey, bazSpanKey, 'baz'),
      ],
      editableProps: {rangeDecorations: [rangeDecoration]},
    })
    await expect
      .element(page.getByTestId('crossed-decoration').filter({hasText: 'oo'}))
      .toBeVisible()

    editor.send({
      type: 'apply',
      patches: [
        {type: 'unset', path: [{_key: fooBlockKey}], origin: 'remote'},
        {
          type: 'insert',
          path: [{_key: bazBlockKey}],
          position: 'after',
          items: [acceptanceBlock(fooBlockKey, fooSpanKey, 'foo')],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        acceptanceBlock(barBlockKey, barSpanKey, 'bar'),
        acceptanceBlock(bazBlockKey, bazSpanKey, 'baz'),
        acceptanceBlock(fooBlockKey, fooSpanKey, 'foo'),
      ])
      expect(onMoved.mock.calls).toEqual([
        [
          {
            newSelection: null,
            rangeDecoration,
            origin: 'remote',
          },
        ],
      ])
    })
  })

  test('Scenario: a remote `children` set that shortens a span clamps a decoration ending past the new text', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const onMoved = vi.fn()
    const rangeDecoration: RangeDecoration = {
      component: ({children}) => (
        <span data-testid="acceptance-decoration">{children}</span>
      ),
      onMoved,
      selection: acceptanceSelection(
        blockKey,
        spanKey,
        4,
        blockKey,
        spanKey,
        11,
      ),
    }
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'foo bar baz')],
      editableProps: {rangeDecorations: [rangeDecoration]},
    })
    await vi.waitFor(() => {
      expect(getDecoratedText()).toEqual(['bar baz'])
    })

    editor.send({
      type: 'apply',
      patches: [
        set(
          [{_type: 'span', _key: spanKey, text: 'foo bar', marks: []}],
          [{_key: blockKey}, 'children'],
        ),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        acceptanceBlock(blockKey, spanKey, 'foo bar'),
      ])
      expect(getDecoratedText()).toEqual(['bar'])
      expect(onMoved.mock.calls).toEqual([
        [
          {
            newSelection: acceptanceSelection(
              blockKey,
              spanKey,
              4,
              blockKey,
              spanKey,
              7,
            ),
            rangeDecoration,
            origin: 'remote',
          },
        ],
      ])
    })
  })

  test('Scenario: a remote `children` set that shortens a span and adds another clamps a decoration to the shortened span', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const quxSpanKey = keyGenerator()
    const onMoved = vi.fn()
    const rangeDecoration: RangeDecoration = {
      component: ({children}) => (
        <span data-testid="acceptance-decoration">{children}</span>
      ),
      onMoved,
      selection: acceptanceSelection(
        blockKey,
        spanKey,
        4,
        blockKey,
        spanKey,
        11,
      ),
    }
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'foo bar baz')],
      editableProps: {rangeDecorations: [rangeDecoration]},
    })
    await vi.waitFor(() => {
      expect(getDecoratedText()).toEqual(['bar baz'])
    })

    editor.send({
      type: 'apply',
      patches: [
        set(
          [
            {_type: 'span', _key: spanKey, text: 'foo bar', marks: []},
            {_type: 'span', _key: quxSpanKey, text: ' qux', marks: []},
          ],
          [{_key: blockKey}, 'children'],
        ),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          style: 'normal',
          children: [
            {_type: 'span', _key: spanKey, text: 'foo bar', marks: []},
            {_type: 'span', _key: quxSpanKey, text: ' qux', marks: []},
          ],
          markDefs: [],
        },
      ])
      expect(getDecoratedText()).toEqual(['bar'])
      expect(onMoved.mock.calls).toEqual([
        [
          {
            newSelection: acceptanceSelection(
              blockKey,
              spanKey,
              4,
              blockKey,
              spanKey,
              7,
            ),
            rangeDecoration,
            origin: 'remote',
          },
        ],
      ])
    })
  })

  test('Scenario: a local `children` set that shortens a span clamps a decoration ending past the new text', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const onMoved = vi.fn()
    const rangeDecoration: RangeDecoration = {
      component: ({children}) => (
        <span data-testid="acceptance-decoration">{children}</span>
      ),
      onMoved,
      selection: acceptanceSelection(
        blockKey,
        spanKey,
        4,
        blockKey,
        spanKey,
        11,
      ),
    }
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'foo bar baz')],
      editableProps: {rangeDecorations: [rangeDecoration]},
    })
    await vi.waitFor(() => {
      expect(getDecoratedText()).toEqual(['bar baz'])
    })

    editor.send({
      type: 'set',
      at: [{_key: blockKey}, 'children'],
      value: [{_type: 'span', _key: spanKey, text: 'foo bar', marks: []}],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        acceptanceBlock(blockKey, spanKey, 'foo bar'),
      ])
      expect(getDecoratedText()).toEqual(['bar'])
      expect(onMoved.mock.calls).toEqual([
        [
          {
            newSelection: acceptanceSelection(
              blockKey,
              spanKey,
              4,
              blockKey,
              spanKey,
              7,
            ),
            rangeDecoration,
            origin: 'local',
          },
        ],
      ])
    })
  })

  test("Scenario: a remote `children` set that removes all of a decoration's text removes the decoration", async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const onMoved = vi.fn()
    const rangeDecoration: RangeDecoration = {
      component: ({children}) => (
        <span data-testid="acceptance-decoration">{children}</span>
      ),
      onMoved,
      selection: acceptanceSelection(
        blockKey,
        spanKey,
        8,
        blockKey,
        spanKey,
        11,
      ),
    }
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'foo bar baz')],
      editableProps: {rangeDecorations: [rangeDecoration]},
    })
    await vi.waitFor(() => {
      expect(getDecoratedText()).toEqual(['baz'])
    })

    editor.send({
      type: 'apply',
      patches: [
        set(
          [{_type: 'span', _key: spanKey, text: 'foo bar', marks: []}],
          [{_key: blockKey}, 'children'],
        ),
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        acceptanceBlock(blockKey, spanKey, 'foo bar'),
      ])
      expect(getDecoratedText()).toEqual([])
      expect(onMoved.mock.calls).toEqual([
        [
          {
            newSelection: null,
            rangeDecoration,
            origin: 'remote',
          },
        ],
      ])
    })
  })

  test('Scenario: remote typing at both ends of a backward cross-block decoration only moves its document-order start', async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const lastBlockKey = keyGenerator()
    const lastSpanKey = keyGenerator()
    const onMoved = vi.fn()
    const selection = acceptanceSelection(
      lastBlockKey,
      lastSpanKey,
      3,
      firstBlockKey,
      firstSpanKey,
      1,
    )
    const rangeDecoration: RangeDecoration = {
      component: ({children}) => (
        <span data-testid="backward-decoration">{children}</span>
      ),
      onMoved,
      selection,
    }
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'foo'),
        acceptanceBlock(lastBlockKey, lastSpanKey, 'bar'),
      ],
      editableProps: {rangeDecorations: [rangeDecoration]},
    })
    await expect
      .element(page.getByTestId('backward-decoration').first())
      .toBeVisible()

    editor.send({
      type: 'apply',
      patches: [
        diffMatchPatch('bar', 'barbaz', [
          {_key: lastBlockKey},
          'children',
          {_key: lastSpanKey},
          'text',
        ]),
        diffMatchPatch('foo', 'xfoo', [
          {_key: firstBlockKey},
          'children',
          {_key: firstSpanKey},
          'text',
        ]),
      ],
    })

    await vi.waitFor(() => {
      expect(onMoved.mock.calls).toEqual([
        [
          {
            newSelection: acceptanceSelection(
              lastBlockKey,
              lastSpanKey,
              3,
              firstBlockKey,
              firstSpanKey,
              2,
            ),
            rangeDecoration,
            origin: 'remote',
          },
        ],
      ])
    })
  })

  test('Scenario: A duplicate-key repair of a remotely inserted span keeps the decoration on the original span', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
      },
    ]

    const onMoved = vi.fn()

    const rangeDecoration: RangeDecoration = {
      component: (props) => (
        <span data-testid="range-decoration">{props.children}</span>
      ),
      onMoved,
      selection: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 1,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      },
    }

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue,
      editableProps: {
        rangeDecorations: [rangeDecoration],
      },
    })

    await vi.waitFor(() =>
      expect
        .element(locator.getByTestId('range-decoration'))
        .toBeInTheDocument(),
    )

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          position: 'after',
          items: [
            {_type: 'span', _key: spanKey, text: 'bar', marks: ['strong']},
          ],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {_type: 'span', _key: spanKey, text: 'foo', marks: []},
            {_type: 'span', _key: 'k4', text: 'bar', marks: ['strong']},
          ],
          markDefs: [],
        },
      ])
    })
    await expect
      .element(locator.getByTestId('range-decoration'))
      .toHaveTextContent('oo')
    expect(onMoved.mock.calls).toEqual([])
  })

  test('Scenario: Undoing a local edit that moves a Range Decoration reports a local origin', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
      },
    ]

    const onMoved = vi.fn()

    const rangeDecoration: RangeDecoration = {
      component: (props) => (
        <span data-testid="range-decoration">{props.children}</span>
      ),
      onMoved,
      selection: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 1,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      },
    }

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue,
      editableProps: {
        rangeDecorations: [rangeDecoration],
      },
    })

    await vi.waitFor(() =>
      expect
        .element(locator.getByTestId('range-decoration'))
        .toBeInTheDocument(),
    )

    editor.send({
      type: 'select',
      at: getSelectionBeforeText(editor.getSnapshot().context, 'foo'),
    })

    await userEvent.type(locator, 'x')

    await vi.waitFor(() => {
      expect(onMoved).toHaveBeenCalledTimes(1)
    })

    expect(onMoved.mock.calls[0]?.[0]).toEqual({
      newSelection: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 2,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 4,
        },
      },
      rangeDecoration,
      origin: 'local',
    })

    editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(onMoved).toHaveBeenCalledTimes(2)
    })

    expect(onMoved.mock.calls[1]?.[0]).toEqual({
      newSelection: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 1,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      },
      rangeDecoration: {
        ...rangeDecoration,
        selection: {
          anchor: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 2,
          },
          focus: {
            path: [{_key: blockKey}, 'children', {_key: spanKey}],
            offset: 4,
          },
        },
      },
      origin: 'local',
    })
  })

  test("Scenario: Range Decorations don't affect the caret position", async () => {
    const keyGenerator = createTestKeyGenerator()
    const editorRef: RefObject<Editor | null> = createRef()

    function SpanRangeDecoration(props: {children?: ReactNode}) {
      return <span data-testid="range-decoration">{props.children}</span>
    }

    function App(props: {children: ReactNode}) {
      const [rangeDecorations, setRangeDecorations] = useState<
        Array<RangeDecoration>
      >([])
      const schema = compileSchema(defineSchema({}))
      const [value, setValue] = useState<Array<PortableTextBlock>>([])

      return (
        <EditorProvider
          initialConfig={{
            keyGenerator,
            schemaDefinition: schema,
            initialValue: value,
          }}
        >
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change' && event.origin === 'local') {
                for (const patch of event.patches) {
                  if (patch.type === 'diffMatchPatch') {
                    const blockKey = getBlockKeyFromSelectionPoint({
                      path: patch.path,
                      offset: 0,
                    })
                    const spanKey = getChildKeyFromSelectionPoint({
                      path: patch.path,
                      offset: 0,
                    })
                    const block = editorRef.current
                      ?.getSnapshot()
                      .context.value?.find((block) => block._key === blockKey)
                    const child = isTextBlock({schema}, block)
                      ? block?.children?.find((child) => child._key === spanKey)
                      : undefined

                    if (!isSpan({schema}, child)) {
                      continue
                    }

                    // Create a Range Decoration that follows the span from the
                    // start to the end
                    const rangeDecoration: RangeDecoration = {
                      component: SpanRangeDecoration,
                      selection: {
                        anchor: {
                          path: patch.path.slice(0, 2),
                          offset: 0,
                        },
                        focus: {
                          path: patch.path.slice(0, 2),
                          offset: child.text.length,
                        },
                      },
                    }

                    setRangeDecorations([rangeDecoration])
                  }
                }
                // Set the value to trigger a re-render of the App component
                setValue(editorRef.current?.getSnapshot().context.value ?? [])
              }
            }}
          />
          <PortableTextEditable rangeDecorations={rangeDecorations} />
          {props.children}
        </EditorProvider>
      )
    }

    render(
      <App>
        <EditorRefPlugin ref={editorRef} />
      </App>,
    )

    const locator = page.getByRole('textbox')

    await userEvent.click(locator)
    await userEvent.type(locator, 'f')

    // Assert that the caret is after "f"
    expect(editorRef.current?.getSnapshot().context.selection).toEqual(
      getSelectionAfterText(editorRef.current!.getSnapshot().context, 'f'),
    )

    await vi.waitFor(() => {
      expect(page.getByTestId('range-decoration')).toBeInTheDocument()
    })

    expect(editorRef.current?.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'k0',
        children: [{_type: 'span', _key: 'k1', text: 'f', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])

    // Assert that the caret is still after "f"
    expect(editorRef.current?.getSnapshot().context.selection).toEqual(
      getSelectionAfterText(editorRef.current!.getSnapshot().context, 'f'),
    )
  })
})

describe('RangeDecorations: transaction re-anchoring acceptance', () => {
  test('Scenario: splitting exactly at a decoration end keeps it in the first block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const harness = await createAcceptanceDecorationHarness({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'Hello world')],
      decoration: acceptanceSelection(
        blockKey,
        spanKey,
        0,
        blockKey,
        spanKey,
        5,
      ),
    })
    await expect.element(harness.locator).toBeVisible()
    await userEvent.click(harness.locator)
    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(blockKey, spanKey, 5, blockKey, spanKey, 5),
    })

    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(harness.getText()).toEqual(['Hello', ' world'])
      expect(harness.getSelection()).toEqual(
        acceptanceSelection(blockKey, spanKey, 0, blockKey, spanKey, 5),
      )
      expect(page.getByTestId('acceptance-decoration')).toHaveTextContent(
        'Hello',
      )
    })
  })

  test('Scenario: splitting exactly at a decoration start moves it into the new block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const harness = await createAcceptanceDecorationHarness({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'Hello world')],
      decoration: acceptanceSelection(
        blockKey,
        spanKey,
        6,
        blockKey,
        spanKey,
        11,
      ),
    })
    await expect.element(harness.locator).toBeVisible()
    await userEvent.click(harness.locator)
    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(blockKey, spanKey, 6, blockKey, spanKey, 6),
    })

    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(harness.getText()).toEqual(['Hello ', 'world'])
      expect(harness.getSelection()).toEqual(
        acceptanceSelection('k4', spanKey, 0, 'k4', spanKey, 5),
      )
      expect(page.getByTestId('acceptance-decoration')).toHaveTextContent(
        'world',
      )
    })
  })

  test('Scenario: merging at a decoration start preserves its text without growing backward', async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const harness = await createAcceptanceDecorationHarness({
      keyGenerator,
      initialValue: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'Hello '),
        acceptanceBlock(secondBlockKey, secondSpanKey, 'world'),
      ],
      decoration: acceptanceSelection(
        secondBlockKey,
        secondSpanKey,
        0,
        secondBlockKey,
        secondSpanKey,
        5,
      ),
    })
    await expect.element(harness.locator).toBeVisible()
    await userEvent.click(harness.locator)
    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(
        secondBlockKey,
        secondSpanKey,
        0,
        secondBlockKey,
        secondSpanKey,
        0,
      ),
    })

    await userEvent.keyboard('{Backspace}')

    await vi.waitFor(() => {
      expect(harness.getText()).toEqual(['Hello world'])
      expect(harness.getSelection()).toEqual(
        acceptanceSelection(
          firstBlockKey,
          firstSpanKey,
          6,
          firstBlockKey,
          firstSpanKey,
          11,
        ),
      )
      expect(page.getByTestId('acceptance-decoration')).toHaveTextContent(
        'world',
      )
    })
  })

  test('Scenario: mapping a registered split caret matches the editor selection', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const caret = acceptanceSelection(
      blockKey,
      spanKey,
      6,
      blockKey,
      spanKey,
      6,
    )
    const harness = await createAcceptanceDecorationHarness({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'Hello world')],
      decoration: acceptanceSelection(
        blockKey,
        spanKey,
        0,
        blockKey,
        spanKey,
        5,
      ),
    })
    await expect.element(harness.locator).toBeVisible()
    const registration = harness.editor.registerDecorations({
      decorations: [
        {
          id: 'caret',
          type: 'range',
          render: ({children}) => <span>{children}</span>,
          range: caret,
        },
      ],
    })
    await userEvent.click(harness.locator)
    harness.editor.send({type: 'select', at: caret})

    await userEvent.keyboard('{Enter}')

    await vi.waitFor(() => {
      expect(registration.getDecorations()).toEqual([
        {
          id: 'caret',
          range: acceptanceSelection('k4', spanKey, 0, 'k4', spanKey, 0),
        },
      ])
      expect(harness.editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: 'k4'}, 'children', {_key: spanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: 'k4'}, 'children', {_key: spanKey}],
          offset: 0,
        },
        backward: false,
      })
    })
  })

  test('Scenario: a controlled prop decoration keeps its anchor through repeated keyboard splits', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const editorRef: RefObject<Editor | null> = createRef()
    const movedSelections: Array<
      RangeDecorationOnMovedDetails['newSelection']
    > = []

    function App() {
      const [, setValue] = useState<Array<PortableTextBlock> | undefined>()
      const [rangeDecorations, setRangeDecorations] = useState<
        Array<RangeDecoration>
      >([
        {
          component: ({children}) => (
            <span data-testid="controlled-decoration">{children}</span>
          ),
          payload: {id: 'controlled'},
          selection: acceptanceSelection(
            blockKey,
            spanKey,
            16,
            blockKey,
            spanKey,
            33,
          ),
          onMoved: (details) => {
            movedSelections.push(details.newSelection)
            setRangeDecorations((decorations) =>
              decorations.map((decoration) =>
                decoration.payload?.['id'] === 'controlled'
                  ? {...decoration, selection: details.newSelection}
                  : decoration,
              ),
            )
          },
        },
        {
          component: ({children}) => <span>{children}</span>,
          payload: {id: 'live'},
          selection: acceptanceSelection(
            blockKey,
            spanKey,
            0,
            blockKey,
            spanKey,
            5,
          ),
        },
      ])

      return (
        <EditorProvider
          initialConfig={{
            keyGenerator,
            schemaDefinition: defineSchema({}),
            initialValue: [
              acceptanceBlock(
                blockKey,
                spanKey,
                'Alpha text then highlighted words move onward.',
              ),
            ],
          }}
        >
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                setValue(editorRef.current?.getSnapshot().context.value ?? [])
              }
            }}
          />
          <NodePlugin
            nodes={[
              defineTextBlock({
                type: 'block',
                render: (props) => (
                  <div {...props.attributes}>{props.children}</div>
                ),
              }),
            ]}
          />
          <PortableTextEditable rangeDecorations={rangeDecorations} />
          <EditorRefPlugin ref={editorRef} />
        </EditorProvider>
      )
    }

    await render(<App />)
    const locator = page.getByRole('textbox')
    await expect.element(locator).toBeVisible()
    await userEvent.click(locator)
    editorRef.current!.send({
      type: 'select',
      at: acceptanceSelection(blockKey, spanKey, 22, blockKey, spanKey, 22),
    })

    for (const word of ['asd', 'as', 'd', 'asd', 'as']) {
      await userEvent.keyboard('{Enter}')
      await userEvent.type(locator, word)
    }

    await vi.waitFor(() => {
      expect(toTextspec(editorRef.current!.getSnapshot().context)).toEqual(
        'B: Alpha text then highli\nB: asd\nB: as\nB: d\nB: asd\nB: as|ghted words move onward.',
      )
      expect(movedSelections.at(-1)).toEqual(
        acceptanceSelection(blockKey, spanKey, 16, 'k8', spanKey, 13),
      )
    })
  })

  test.each([
    {
      name: 'split across blocks',
      words: ['asd', 'as', 'd'],
      highlightFocusBlockKey: 'k6',
      highlightFocusOffset: 12,
    },
    {
      name: 'single block',
      words: [],
      highlightFocusBlockKey: undefined,
      highlightFocusOffset: 33,
    },
  ])(
    'Scenario: typing over a whole controlled prop decoration ($name) does not revive it',
    async ({words, highlightFocusBlockKey, highlightFocusOffset}) => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const highlight = acceptanceSelection(
        blockKey,
        spanKey,
        16,
        highlightFocusBlockKey ?? blockKey,
        spanKey,
        highlightFocusOffset,
      )
      const editorRef: RefObject<Editor | null> = createRef()
      const movedSelections: Array<
        RangeDecorationOnMovedDetails['newSelection']
      > = []

      function App() {
        const [rangeDecorations, setRangeDecorations] = useState<
          Array<RangeDecoration>
        >([
          {
            component: ({children}) => (
              <span data-testid="controlled-decoration">{children}</span>
            ),
            payload: {id: 'controlled'},
            selection: acceptanceSelection(
              blockKey,
              spanKey,
              16,
              blockKey,
              spanKey,
              33,
            ),
            onMoved: (details) => {
              movedSelections.push(details.newSelection)
              setRangeDecorations((decorations) =>
                decorations.map((decoration) =>
                  decoration.payload?.['id'] === 'controlled'
                    ? {...decoration, selection: details.newSelection}
                    : decoration,
                ),
              )
            },
          },
          {
            component: ({children}) => <span>{children}</span>,
            payload: {id: 'live'},
            selection: acceptanceSelection(
              blockKey,
              spanKey,
              0,
              blockKey,
              spanKey,
              5,
            ),
          },
        ])

        return (
          <EditorProvider
            initialConfig={{
              keyGenerator,
              schemaDefinition: defineSchema({}),
              initialValue: [
                acceptanceBlock(
                  blockKey,
                  spanKey,
                  'Alpha text then highlighted words move onward.',
                ),
              ],
            }}
          >
            <NodePlugin
              nodes={[
                defineTextBlock({
                  type: 'block',
                  render: (props) => (
                    <div {...props.attributes}>{props.children}</div>
                  ),
                }),
              ]}
            />
            <PortableTextEditable rangeDecorations={rangeDecorations} />
            <EditorRefPlugin ref={editorRef} />
          </EditorProvider>
        )
      }

      await render(<App />)
      const locator = page.getByRole('textbox')
      await expect.element(locator).toBeVisible()
      await userEvent.click(locator)
      editorRef.current!.send({
        type: 'select',
        at: acceptanceSelection(blockKey, spanKey, 22, blockKey, spanKey, 22),
      })

      for (const word of words) {
        await userEvent.keyboard('{Enter}')
        await userEvent.type(locator, word)
      }

      await vi.waitFor(() => {
        expect(movedSelections.at(-1) ?? highlight).toEqual(highlight)
      })

      editorRef.current!.send({type: 'select', at: highlight})
      const movedSelectionsBeforeTyping = movedSelections.length
      await userEvent.keyboard('a')

      await vi.waitFor(() => {
        expect(toTextspec(editorRef.current!.getSnapshot().context)).toEqual(
          'B: Alpha text then a| move onward.',
        )
        expect(movedSelections.slice(movedSelectionsBeforeTyping)).toEqual([
          null,
        ])
      })
      expect(page.getByTestId('controlled-decoration').elements()).toEqual([])
    },
  )

  test('Scenario: replacing a split controlled prop decoration from one character before it never grows it back', async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const editorRef: RefObject<Editor | null> = createRef()
    const movedSelections: Array<
      RangeDecorationOnMovedDetails['newSelection']
    > = []

    function App() {
      const [rangeDecorations, setRangeDecorations] = useState<
        Array<RangeDecoration>
      >([
        {
          component: ({children}) => (
            <span data-testid="controlled-decoration">{children}</span>
          ),
          payload: {id: 'controlled'},
          selection: acceptanceSelection(
            firstBlockKey,
            firstSpanKey,
            16,
            firstBlockKey,
            firstSpanKey,
            41,
          ),
          onMoved: (details) => {
            movedSelections.push(details.newSelection)
            setRangeDecorations((decorations) =>
              decorations.map((decoration) =>
                decoration.payload?.['id'] === 'controlled'
                  ? {...decoration, selection: details.newSelection}
                  : decoration,
              ),
            )
          },
        },
      ])

      return (
        <EditorProvider
          initialConfig={{
            keyGenerator,
            schemaDefinition: defineSchema({}),
            initialValue: [
              acceptanceBlock(
                firstBlockKey,
                firstSpanKey,
                'Paste into this highlighted middle phrase today.',
              ),
              acceptanceBlock(
                secondBlockKey,
                secondSpanKey,
                'Selection begins in this block.',
              ),
            ],
          }}
        >
          <NodePlugin
            nodes={[
              defineTextBlock({
                type: 'block',
                render: (props) => (
                  <div {...props.attributes}>{props.children}</div>
                ),
              }),
            ]}
          />
          <PortableTextEditable rangeDecorations={rangeDecorations} />
          <EditorRefPlugin ref={editorRef} />
        </EditorProvider>
      )
    }

    await render(<App />)
    const locator = page.getByRole('textbox')
    await expect.element(locator).toBeVisible()
    await userEvent.click(locator)
    editorRef.current!.send({
      type: 'select',
      at: acceptanceSelection(
        firstBlockKey,
        firstSpanKey,
        21,
        firstBlockKey,
        firstSpanKey,
        21,
      ),
    })

    for (const word of ['asd', 'as', 'd']) {
      await userEvent.keyboard('{Enter}')
      await userEvent.type(locator, word)
    }

    await vi.waitFor(() => {
      expect(movedSelections.at(-1)).toEqual(
        acceptanceSelection(
          firstBlockKey,
          firstSpanKey,
          16,
          'k8',
          firstSpanKey,
          21,
        ),
      )
    })

    editorRef.current!.send({
      type: 'select',
      at: acceptanceSelection(
        firstBlockKey,
        firstSpanKey,
        15,
        'k8',
        firstSpanKey,
        21,
      ),
    })
    const movedSelectionsBeforeReplacing = movedSelections.length
    await userEvent.keyboard('l')
    editorRef.current!.send({type: 'insert.text', text: 'jlkaj sdck.'})
    const dataTransfer = new DataTransfer()
    dataTransfer.setData('text/plain', 'jlkaj sdck.')
    editorRef.current!.send({
      type: 'clipboard.paste',
      originEvent: {dataTransfer},
      position: {
        selection: editorRef.current!.getSnapshot().context.selection!,
      },
    })

    await vi.waitFor(() => {
      expect(toTextspec(editorRef.current!.getSnapshot().context)).toEqual(
        'B: Paste into thisljlkaj sdck.jlkaj sdck.| today.\nB: Selection begins in this block.',
      )
      expect(movedSelections.slice(movedSelectionsBeforeReplacing)).toEqual([
        null,
      ])
    })
    expect(page.getByTestId('controlled-decoration').elements()).toEqual([])
  })

  test.each([
    {key: '{Backspace}', direction: 'backward' as const},
    {key: '{Delete}', direction: 'forward' as const},
  ])(
    'Scenario: a controlled prop decoration survives keyboard split then $direction merge',
    async ({key, direction}) => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const editorRef: RefObject<Editor | null> = createRef()
      const movedSelections: Array<
        RangeDecorationOnMovedDetails['newSelection']
      > = []

      function App() {
        const [, setValue] = useState<Array<PortableTextBlock> | undefined>()
        const [rangeDecorations, setRangeDecorations] = useState<
          Array<RangeDecoration>
        >([
          {
            component: ({children}) => (
              <span data-testid="controlled-decoration">{children}</span>
            ),
            payload: {id: 'controlled'},
            selection: acceptanceSelection(
              blockKey,
              spanKey,
              16,
              blockKey,
              spanKey,
              33,
            ),
            onMoved: (details) => {
              movedSelections.push(details.newSelection)
              setRangeDecorations((decorations) =>
                decorations.map((decoration) =>
                  decoration.payload?.['id'] === 'controlled'
                    ? {...decoration, selection: details.newSelection}
                    : decoration,
                ),
              )
            },
          },
          {
            component: ({children}) => <span>{children}</span>,
            payload: {id: 'other'},
            selection: acceptanceSelection(
              blockKey,
              spanKey,
              0,
              blockKey,
              spanKey,
              5,
            ),
          },
        ])

        return (
          <EditorProvider
            initialConfig={{
              keyGenerator,
              schemaDefinition: defineSchema({}),
              initialValue: [
                acceptanceBlock(
                  blockKey,
                  spanKey,
                  'Alpha text then highlighted words move onward.',
                ),
              ],
            }}
          >
            <EventListenerPlugin
              on={(event) => {
                if (event.type === 'change') {
                  setValue(editorRef.current?.getSnapshot().context.value ?? [])
                }
              }}
            />
            <NodePlugin
              nodes={[
                defineTextBlock({
                  type: 'block',
                  render: (props) => (
                    <div {...props.attributes}>{props.children}</div>
                  ),
                }),
              ]}
            />
            <PortableTextEditable rangeDecorations={rangeDecorations} />
            <EditorRefPlugin ref={editorRef} />
          </EditorProvider>
        )
      }

      await render(<App />)
      const locator = page.getByRole('textbox')
      await expect.element(locator).toBeVisible()
      await userEvent.click(locator)
      editorRef.current!.send({
        type: 'select',
        at: acceptanceSelection(blockKey, spanKey, 22, blockKey, spanKey, 22),
      })
      await userEvent.keyboard('{Enter}')

      await vi.waitFor(() => {
        expect(toTextspec(editorRef.current!.getSnapshot().context)).toEqual(
          'B: Alpha text then highli\nB: |ghted words move onward.',
        )
        expect(movedSelections.at(-1)).toEqual(
          acceptanceSelection(blockKey, spanKey, 16, 'k4', spanKey, 11),
        )
      })

      editorRef.current!.send({
        type: 'child.unset',
        at: [{_key: 'k4'}, 'children', {_key: spanKey}],
        props: ['_key'],
      })

      await vi.waitFor(() => {
        expect(movedSelections.at(-1)).toEqual(
          acceptanceSelection(blockKey, spanKey, 16, 'k4', 'k5', 11),
        )
      })

      if (direction === 'forward') {
        editorRef.current!.send({
          type: 'select',
          at: acceptanceSelection(blockKey, spanKey, 22, blockKey, spanKey, 22),
        })
      }
      await userEvent.keyboard(key)

      await vi.waitFor(() => {
        expect(editorRef.current!.getSnapshot().context.value).toEqual([
          acceptanceBlock(
            blockKey,
            spanKey,
            'Alpha text then highlighted words move onward.',
          ),
        ])
        expect(movedSelections).toEqual([
          acceptanceSelection(blockKey, spanKey, 16, 'k4', spanKey, 11),
          acceptanceSelection(blockKey, spanKey, 16, 'k4', 'k5', 11),
          acceptanceSelection(blockKey, spanKey, 16, blockKey, spanKey, 33),
        ])
        expect(page.getByTestId('controlled-decoration')).toHaveTextContent(
          'highlighted words',
        )
      })
    },
  )

  test.each([
    {kind: 'prop' as const, direction: 'backward' as const},
    {kind: 'prop' as const, direction: 'forward' as const},
    {kind: 'registered' as const, direction: 'backward' as const},
    {kind: 'registered' as const, direction: 'forward' as const},
  ])(
    'Scenario: a $kind decoration survives split then $direction merge',
    async ({kind, direction}) => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const harness = await createSplitMergeDecorationHarness({
        kind,
        keyGenerator,
        blockKey,
        spanKey,
      })

      harness.editor.send({
        type: 'select',
        at: acceptanceSelection(blockKey, spanKey, 6, blockKey, spanKey, 6),
      })
      harness.editor.send({type: 'insert.break'})

      await vi.waitFor(() => {
        expect(harness.getText()).toEqual(['highli', 'ghted words'])
        expect(harness.movedSelections).toEqual([
          acceptanceSelection(blockKey, spanKey, 0, 'k4', spanKey, 11),
        ])
      })

      const value = harness.editor.getSnapshot().context.value
      const firstBlock = value[0]!
      const secondBlock = value[1]!
      if (
        !isTextBlock(
          {schema: harness.editor.getSnapshot().context.schema},
          firstBlock,
        ) ||
        !isTextBlock(
          {schema: harness.editor.getSnapshot().context.schema},
          secondBlock,
        )
      ) {
        throw new Error('Expected text blocks')
      }
      const firstSpan = firstBlock.children[0]!
      const secondSpan = secondBlock.children[0]!
      if (
        !isSpan(
          {schema: harness.editor.getSnapshot().context.schema},
          firstSpan,
        ) ||
        !isSpan(
          {schema: harness.editor.getSnapshot().context.schema},
          secondSpan,
        )
      ) {
        throw new Error('Expected spans')
      }

      harness.editor.send({
        type: 'select',
        at:
          direction === 'backward'
            ? acceptanceSelection(
                secondBlock._key,
                secondSpan._key,
                0,
                secondBlock._key,
                secondSpan._key,
                0,
              )
            : acceptanceSelection(
                firstBlock._key,
                firstSpan._key,
                firstSpan.text.length,
                firstBlock._key,
                firstSpan._key,
                firstSpan.text.length,
              ),
      })
      harness.editor.send({type: 'delete', direction})

      await vi.waitFor(() => {
        expect(harness.getText()).toEqual(['highlighted words'])
        expect(harness.getSelection()).toEqual(
          acceptanceSelection(blockKey, spanKey, 0, blockKey, spanKey, 17),
        )
        expect(harness.movedSelections).toEqual([
          acceptanceSelection(blockKey, spanKey, 0, 'k4', spanKey, 11),
          acceptanceSelection(blockKey, spanKey, 0, blockKey, spanKey, 17),
        ])
        expect(getDecoratedText()).toEqual(['highlighted words'])
      })
    },
  )

  test.each([
    {kind: 'prop' as const, key: '{Backspace}'},
    {kind: 'prop' as const, key: '{Delete}'},
    {kind: 'registered' as const, key: '{Backspace}'},
    {kind: 'registered' as const, key: '{Delete}'},
  ])(
    'Scenario: a $kind decoration whose text is deleted with $key does not revive on identical text',
    async ({kind, key}) => {
      const keyGenerator = createTestKeyGenerator()
      const firstBlockKey = keyGenerator()
      const firstSpanKey = keyGenerator()
      const secondBlockKey = keyGenerator()
      const secondSpanKey = keyGenerator()
      const initialValue = [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'foo'),
        acceptanceBlock(secondBlockKey, secondSpanKey, 'foo'),
      ]
      const decoration = acceptanceSelection(
        secondBlockKey,
        secondSpanKey,
        0,
        secondBlockKey,
        secondSpanKey,
        3,
      )
      const harness =
        kind === 'prop'
          ? await createAcceptanceDecorationHarness({
              keyGenerator,
              initialValue,
              decoration,
            })
          : await createRegisteredDecorationHarness({
              keyGenerator,
              initialValue,
              decoration,
            })

      await userEvent.click(harness.locator)
      harness.editor.send({
        type: 'select',
        at: acceptanceSelection(
          firstBlockKey,
          firstSpanKey,
          3,
          secondBlockKey,
          secondSpanKey,
          3,
        ),
      })
      await userEvent.keyboard(key)

      await vi.waitFor(() => {
        expect(harness.getText()).toEqual(['foo'])
        expect(harness.getSelection()).toEqual(undefined)
        expect(harness.movedSelections).toEqual([null])
        expect(getDecoratedText()).toEqual([])
      })
    },
  )

  test('Scenario: typing repeated copies over a decoration does not revive it on the first copy', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const harness = await createAcceptanceDecorationHarness({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'a')],
      decoration: acceptanceSelection(
        blockKey,
        spanKey,
        0,
        blockKey,
        spanKey,
        1,
      ),
    })

    await userEvent.click(harness.locator)
    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(blockKey, spanKey, 0, blockKey, spanKey, 1),
    })
    await vi.waitFor(() => {
      expect(harness.editor.getSnapshot().context.selection).toEqual({
        ...acceptanceSelection(blockKey, spanKey, 0, blockKey, spanKey, 1),
        backward: false,
      })
    })
    harness.locator.element().dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'insertText',
        data: 'banana',
        bubbles: true,
        cancelable: true,
      }),
    )

    await vi.waitFor(() => {
      expect(harness.getText()).toEqual(['banana'])
      expect(harness.getSelection()).toEqual(undefined)
      expect(harness.movedSelections).toEqual([null])
      expect(getDecoratedText()).toEqual([])
    })
  })

  test.each([
    {name: 'one block', pastedTexts: ['foo']},
    {name: 'two blocks', pastedTexts: ['foo', 'bar']},
  ])(
    'Scenario: local paste of $name over decorated text removes the decoration',
    async ({pastedTexts}) => {
      const keyGenerator = createTestKeyGenerator()
      const firstBlockKey = keyGenerator()
      const firstSpanKey = keyGenerator()
      const secondBlockKey = keyGenerator()
      const secondSpanKey = keyGenerator()
      const thirdBlockKey = keyGenerator()
      const thirdSpanKey = keyGenerator()
      const blocks = pastedTexts.map((text) => {
        const pastedBlockKey = keyGenerator()
        const pastedSpanKey = keyGenerator()
        return acceptanceBlock(pastedBlockKey, pastedSpanKey, text)
      })
      const harness = await createAcceptanceDecorationHarness({
        keyGenerator,
        initialValue: [
          acceptanceBlock(firstBlockKey, firstSpanKey, 'hello'),
          acceptanceBlock(secondBlockKey, secondSpanKey, 'foo'),
          acceptanceBlock(thirdBlockKey, thirdSpanKey, 'bye'),
        ],
        decoration: acceptanceSelection(
          secondBlockKey,
          secondSpanKey,
          0,
          secondBlockKey,
          secondSpanKey,
          3,
        ),
      })
      harness.editor.send({
        type: 'select',
        at: acceptanceSelection(
          secondBlockKey,
          secondSpanKey,
          0,
          secondBlockKey,
          secondSpanKey,
          3,
        ),
      })
      harness.editor.send({
        type: 'insert.blocks',
        blocks,
        placement: 'auto',
      })

      await vi.waitFor(() => {
        expect(harness.getSelection()).toEqual(undefined)
        expect(harness.movedSelections).toEqual([null])
        expect(getDecoratedText()).toEqual([])
      })
    },
  )

  // `@portabletext/steps` emits this paste's `remove.text` before a `move.text` whose offsets are still pre-removal
  test.fails('Scenario: pasting two blocks inside a decoration stretches it over the pasted text', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const firstPastedBlockKey = keyGenerator()
    const firstPastedSpanKey = keyGenerator()
    const secondPastedBlockKey = keyGenerator()
    const secondPastedSpanKey = keyGenerator()
    const harness = await createAcceptanceDecorationHarness({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'ab foo')],
      decoration: acceptanceSelection(
        blockKey,
        spanKey,
        0,
        blockKey,
        spanKey,
        6,
      ),
    })
    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(blockKey, spanKey, 1, blockKey, spanKey, 2),
    })
    harness.editor.send({
      type: 'insert.blocks',
      blocks: [
        acceptanceBlock(firstPastedBlockKey, firstPastedSpanKey, 'x'),
        acceptanceBlock(secondPastedBlockKey, secondPastedSpanKey, 'y'),
      ],
      placement: 'auto',
    })

    await vi.waitFor(() => {
      expect(harness.getText()).toEqual(['ax', 'y foo'])
      expect(getDecoratedText()).toEqual(['ax', 'y foo'])
    })
  })

  // `@portabletext/steps` emits this paste's `remove.text` before a `move.text` whose offsets are still pre-removal
  test.fails('Scenario: pasting two blocks over text preserves a decoration on the unselected tail', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const firstPastedBlockKey = keyGenerator()
    const firstPastedSpanKey = keyGenerator()
    const secondPastedBlockKey = keyGenerator()
    const secondPastedSpanKey = keyGenerator()
    const harness = await createAcceptanceDecorationHarness({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'ab foo')],
      decoration: acceptanceSelection(
        blockKey,
        spanKey,
        3,
        blockKey,
        spanKey,
        6,
      ),
    })
    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(blockKey, spanKey, 1, blockKey, spanKey, 2),
    })
    harness.editor.send({
      type: 'insert.blocks',
      blocks: [
        acceptanceBlock(firstPastedBlockKey, firstPastedSpanKey, 'x'),
        acceptanceBlock(secondPastedBlockKey, secondPastedSpanKey, 'y'),
      ],
      placement: 'auto',
    })

    await vi.waitFor(() => {
      expect(harness.getText()).toEqual(['ax', 'y foo'])
      expect(harness.getSelection()).toEqual(
        acceptanceSelection(
          secondPastedBlockKey,
          secondPastedSpanKey,
          2,
          secondPastedBlockKey,
          secondPastedSpanKey,
          5,
        ),
      )
      expect(harness.movedSelections).toEqual([
        acceptanceSelection(
          secondPastedBlockKey,
          secondPastedSpanKey,
          2,
          secondPastedBlockKey,
          secondPastedSpanKey,
          5,
        ),
      ])
      expect(getDecoratedText()).toEqual(['foo'])
    })
  })

  test.each(['one', 'one\ntwo'])(
    'Scenario: plain-text paste of %s at the start of decorated text preserves the original words',
    async (text) => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const harness = await createAcceptanceDecorationHarness({
        keyGenerator,
        initialValue: [acceptanceBlock(blockKey, spanKey, 'hello foo bye')],
        decoration: acceptanceSelection(
          blockKey,
          spanKey,
          6,
          blockKey,
          spanKey,
          9,
        ),
      })

      pasteAcceptanceText(harness.editor, blockKey, spanKey, 6, text)

      await vi.waitFor(() => {
        expect(getDecoratedText()).toEqual(['foo'])
      })
    },
  )

  test('Scenario: typing reports one registered decoration mapping per keystroke', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const harness = await createRegisteredDecorationHarness({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'foo')],
      decoration: acceptanceSelection(
        blockKey,
        spanKey,
        1,
        blockKey,
        spanKey,
        3,
      ),
    })

    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(blockKey, spanKey, 0, blockKey, spanKey, 0),
    })
    harness.editor.send({type: 'insert.text', text: 'x'})
    harness.editor.send({type: 'insert.text', text: 'y'})

    expect(harness.movedSelections).toEqual([
      acceptanceSelection(blockKey, spanKey, 2, blockKey, spanKey, 4),
      acceptanceSelection(blockKey, spanKey, 3, blockKey, spanKey, 5),
    ])
  })

  test('Scenario: undo and redo of a split each report one registered decoration mapping', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const harness = await createRegisteredDecorationHarness({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'hello dolly')],
      decoration: acceptanceSelection(
        blockKey,
        spanKey,
        0,
        blockKey,
        spanKey,
        11,
      ),
    })

    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(blockKey, spanKey, 6, blockKey, spanKey, 6),
    })
    harness.editor.send({type: 'insert.break'})

    expect(harness.movedSelections).toEqual([
      acceptanceSelection(blockKey, spanKey, 0, 'k4', spanKey, 5),
    ])
    harness.movedSelections.length = 0

    harness.editor.send({type: 'history.undo'})

    expect(harness.movedSelections).toEqual([
      acceptanceSelection(blockKey, spanKey, 0, blockKey, spanKey, 11),
    ])
    harness.movedSelections.length = 0

    harness.editor.send({type: 'history.redo'})

    expect(harness.movedSelections).toEqual([
      acceptanceSelection(blockKey, spanKey, 0, 'k4', spanKey, 5),
    ])
  })

  test('Scenario: a controlled null prop decoration does not call `onMoved`', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const onMoved = vi.fn()

    function App() {
      const [rangeDecorations, setRangeDecorations] = useState<
        Array<RangeDecoration>
      >([
        {
          component: ({children}) => <span>{children}</span>,
          selection: null,
          onMoved: (details) => {
            onMoved(details)
            setRangeDecorations((decorations) => [...decorations])
          },
        },
      ])

      return (
        <EditorProvider
          initialConfig={{
            keyGenerator,
            schemaDefinition: defineSchema({}),
            initialValue: [
              acceptanceBlock(blockKey, spanKey, 'highlighted words'),
            ],
          }}
        >
          <PortableTextEditable rangeDecorations={rangeDecorations} />
        </EditorProvider>
      )
    }

    await render(<App />)
    await expect.element(page.getByRole('textbox')).toBeVisible()
    expect(onMoved).toHaveBeenCalledTimes(0)
  })

  test.each([
    {
      name: 'P1 text/plain single line pasted inside a decoration',
      text: 'XX',
      value: ['HeXXllo world'],
      expectedFocusKeys: undefined,
      expectedFocusOffset: 7,
      decoratedText: ['HeXXllo'],
    },
    {
      name: 'P2 text/plain single newline pasted inside a decoration',
      text: 'one\ntwo',
      value: ['Heone\ntwollo world'],
      expectedFocusKeys: undefined,
      expectedFocusOffset: 12,
      decoratedText: ['Heone\ntwollo'],
    },
    {
      name: 'P3 text/plain blank line pasted inside a decoration',
      text: 'a\n\nb',
      value: ['Hea', 'bllo world'],
      expectedFocusKeys: {blockKey: 'k10', spanKey: 'k8'},
      expectedFocusOffset: 4,
      decoratedText: ['Hea', 'bllo'],
    },
  ])(
    'Scenario: $name',
    async ({
      text,
      value,
      expectedFocusKeys,
      expectedFocusOffset,
      decoratedText,
    }) => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const focusKeys = expectedFocusKeys ?? {blockKey, spanKey}
      const harness = await createAcceptanceDecorationHarness({
        keyGenerator,
        initialValue: [acceptanceBlock(blockKey, spanKey, 'Hello world')],
        decoration: acceptanceSelection(
          blockKey,
          spanKey,
          0,
          blockKey,
          spanKey,
          5,
        ),
      })

      pasteAcceptanceText(harness.editor, blockKey, spanKey, 2, text)

      await vi.waitFor(() => {
        expect(harness.getText()).toEqual(value)
        expect(harness.movedSelections).toEqual([
          acceptanceSelection(
            blockKey,
            spanKey,
            0,
            focusKeys.blockKey,
            focusKeys.spanKey,
            expectedFocusOffset,
          ),
        ])
        expect(getDecoratedText()).toEqual(decoratedText)
      })
    },
  )

  test.each([
    {
      name: 'X1 typing over only a block break keeps a decoration in the second block',
      decorationStartsIn: 'second' as const,
      decorationOffsets: [0, 5],
      editOffsets: [5, 0],
      text: 'Z',
      value: ['AlphaZBravo charlie'],
      expectedOffsets: [6, 11],
      decoratedText: ['Bravo'],
      texts: ['Alpha', 'Bravo charlie'],
    },
    {
      name: 'X2 typing over text across a block break keeps a later decoration',
      decorationStartsIn: 'second' as const,
      decorationOffsets: [3, 8],
      editOffsets: [3, 2],
      text: 'Y',
      value: ['AlpYavo charlie'],
      expectedOffsets: [5, 10],
      decoratedText: ['vo ch'],
      texts: ['Alpha', 'Bravo charlie'],
    },
    {
      name: 'X3 typing inside a decoration across a block break preserves both tails',
      decorationStartsIn: 'first' as const,
      decorationOffsets: [6, 8],
      editOffsets: [10, 3],
      text: 'X',
      value: ['Bravo highXosses the line'],
      expectedOffsets: [6, 16],
      decoratedText: ['highXosses'],
      texts: ['Bravo highlight', ' crosses the line'],
    },
  ])('Scenario: $name', async (scenario) => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const decorationStart =
      scenario.decorationStartsIn === 'first'
        ? {blockKey: firstBlockKey, spanKey: firstSpanKey}
        : {blockKey: secondBlockKey, spanKey: secondSpanKey}
    const harness = await createAcceptanceDecorationHarness({
      keyGenerator,
      initialValue: [
        acceptanceBlock(firstBlockKey, firstSpanKey, scenario.texts[0]!),
        acceptanceBlock(secondBlockKey, secondSpanKey, scenario.texts[1]!),
      ],
      decoration: acceptanceSelection(
        decorationStart.blockKey,
        decorationStart.spanKey,
        scenario.decorationOffsets[0]!,
        secondBlockKey,
        secondSpanKey,
        scenario.decorationOffsets[1]!,
      ),
    })

    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(
        firstBlockKey,
        firstSpanKey,
        scenario.editOffsets[0]!,
        secondBlockKey,
        secondSpanKey,
        scenario.editOffsets[1]!,
      ),
    })
    harness.editor.send({type: 'insert.text', text: scenario.text})

    await vi.waitFor(() => {
      expect(harness.getText()).toEqual(scenario.value)
      expect(harness.movedSelections).toEqual([
        acceptanceSelection(
          firstBlockKey,
          firstSpanKey,
          scenario.expectedOffsets[0]!,
          firstBlockKey,
          firstSpanKey,
          scenario.expectedOffsets[1]!,
        ),
      ])
      expect(getDecoratedText()).toEqual(scenario.decoratedText)
    })
  })

  test.each([
    {
      name: 'X4 backspace over only a block break',
      direction: 'backward' as const,
      decorationOffsets: [0, 5],
      editOffsets: [5, 0],
      value: ['AlphaBravo charlie'],
      expectedOffsets: [5, 10],
      decoratedText: ['Bravo'],
    },
    {
      name: 'X4 delete over only a block break',
      direction: 'forward' as const,
      decorationOffsets: [0, 5],
      editOffsets: [5, 0],
      value: ['AlphaBravo charlie'],
      expectedOffsets: [5, 10],
      decoratedText: ['Bravo'],
    },
    {
      name: 'X4 backspace over text across a block break',
      direction: 'backward' as const,
      decorationOffsets: [3, 8],
      editOffsets: [3, 2],
      value: ['Alpavo charlie'],
      expectedOffsets: [4, 9],
      decoratedText: ['vo ch'],
    },
    {
      name: 'X4 delete over text across a block break',
      direction: 'forward' as const,
      decorationOffsets: [3, 8],
      editOffsets: [3, 2],
      value: ['Alpavo charlie'],
      expectedOffsets: [4, 9],
      decoratedText: ['vo ch'],
    },
  ])(
    'Scenario: $name keeps a decoration in the second block',
    async (scenario) => {
      const keyGenerator = createTestKeyGenerator()
      const firstBlockKey = keyGenerator()
      const firstSpanKey = keyGenerator()
      const secondBlockKey = keyGenerator()
      const secondSpanKey = keyGenerator()
      const harness = await createAcceptanceDecorationHarness({
        keyGenerator,
        initialValue: [
          acceptanceBlock(firstBlockKey, firstSpanKey, 'Alpha'),
          acceptanceBlock(secondBlockKey, secondSpanKey, 'Bravo charlie'),
        ],
        decoration: acceptanceSelection(
          secondBlockKey,
          secondSpanKey,
          scenario.decorationOffsets[0]!,
          secondBlockKey,
          secondSpanKey,
          scenario.decorationOffsets[1]!,
        ),
      })

      harness.editor.send({
        type: 'select',
        at: acceptanceSelection(
          firstBlockKey,
          firstSpanKey,
          scenario.editOffsets[0]!,
          secondBlockKey,
          secondSpanKey,
          scenario.editOffsets[1]!,
        ),
      })
      harness.editor.send({type: 'delete', direction: scenario.direction})

      await vi.waitFor(() => {
        expect(harness.getText()).toEqual(scenario.value)
        expect(harness.movedSelections).toEqual([
          acceptanceSelection(
            firstBlockKey,
            firstSpanKey,
            scenario.expectedOffsets[0]!,
            firstBlockKey,
            firstSpanKey,
            scenario.expectedOffsets[1]!,
          ),
        ])
        expect(getDecoratedText()).toEqual(scenario.decoratedText)
      })
    },
  )
})

function getDecoratedText() {
  return page
    .getByTestId('acceptance-decoration')
    .elements()
    .map((element) => element.textContent)
}

function acceptanceBlock(blockKey: string, spanKey: string, text: string) {
  return {
    _type: 'block',
    _key: blockKey,
    style: 'normal',
    children: [{_type: 'span', _key: spanKey, text, marks: []}],
    markDefs: [],
  }
}

function acceptanceSelection(
  anchorBlockKey: string,
  anchorSpanKey: string,
  anchorOffset: number,
  focusBlockKey: string,
  focusSpanKey: string,
  focusOffset: number,
) {
  return {
    anchor: {
      path: [
        {_key: anchorBlockKey},
        'children' as const,
        {_key: anchorSpanKey},
      ],
      offset: anchorOffset,
    },
    focus: {
      path: [{_key: focusBlockKey}, 'children' as const, {_key: focusSpanKey}],
      offset: focusOffset,
    },
  }
}

async function createAcceptanceDecorationHarness(args: {
  keyGenerator: ReturnType<typeof createTestKeyGenerator>
  initialValue: Array<ReturnType<typeof acceptanceBlock>>
  decoration: ReturnType<typeof acceptanceSelection>
}) {
  const movedSelections: Array<RangeDecorationOnMovedDetails['newSelection']> =
    []
  let rangeDecorations: Array<RangeDecoration> = [
    {
      component: ({children}) => (
        <span data-testid="acceptance-decoration">{children}</span>
      ),
      payload: {id: 'acceptance'},
      selection: args.decoration,
      onMoved: (details) => {
        movedSelections.push(details.newSelection)
        rangeDecorations = updateRangeDecorations({rangeDecorations, details})
      },
    },
  ]
  const result = await createTestEditor({
    keyGenerator: args.keyGenerator,
    initialValue: args.initialValue,
    editableProps: {rangeDecorations},
  })

  return {
    ...result,
    movedSelections,
    getSelection: () => rangeDecorations[0]?.selection,
    getText: () =>
      result.editor
        .getSnapshot()
        .context.value.map((block) =>
          isTextBlock(
            {schema: result.editor.getSnapshot().context.schema},
            block,
          )
            ? block.children
                .map((child) =>
                  isSpan(
                    {schema: result.editor.getSnapshot().context.schema},
                    child,
                  )
                    ? child.text
                    : '',
                )
                .join('')
            : '',
        ),
  }
}

function createSplitMergeDecorationHarness(args: {
  kind: 'prop' | 'registered'
  keyGenerator: ReturnType<typeof createTestKeyGenerator>
  blockKey: string
  spanKey: string
}) {
  const initialValue = [
    acceptanceBlock(args.blockKey, args.spanKey, 'highlighted words'),
  ]
  const decoration = acceptanceSelection(
    args.blockKey,
    args.spanKey,
    0,
    args.blockKey,
    args.spanKey,
    17,
  )
  return args.kind === 'registered'
    ? createRegisteredDecorationHarness({
        keyGenerator: args.keyGenerator,
        initialValue,
        decoration,
      })
    : createAcceptanceDecorationHarness({
        keyGenerator: args.keyGenerator,
        initialValue,
        decoration,
      })
}

async function createRegisteredDecorationHarness(args: {
  keyGenerator: ReturnType<typeof createTestKeyGenerator>
  initialValue: Array<ReturnType<typeof acceptanceBlock>>
  decoration: ReturnType<typeof acceptanceSelection>
}) {
  const result = await createTestEditor({
    keyGenerator: args.keyGenerator,
    initialValue: args.initialValue,
  })
  const movedSelections: Array<RangeDecorationOnMovedDetails['newSelection']> =
    []
  const registration = result.editor.registerDecorations({
    decorations: [
      {
        id: 'acceptance',
        type: 'range',
        render: ({children}) => (
          <span data-testid="acceptance-decoration">{children}</span>
        ),
        range: args.decoration,
      },
    ],
    onMapped: (mappings) => {
      for (const mapping of mappings) {
        movedSelections.push(mapping.newRange)
      }
    },
  })
  return {
    ...result,
    movedSelections,
    getSelection: () => registration.getDecorations()[0]?.range,
    getText: () =>
      result.editor
        .getSnapshot()
        .context.value.map((block) =>
          isTextBlock(
            {schema: result.editor.getSnapshot().context.schema},
            block,
          )
            ? block.children
                .map((child) =>
                  isSpan(
                    {schema: result.editor.getSnapshot().context.schema},
                    child,
                  )
                    ? child.text
                    : '',
                )
                .join('')
            : '',
        ),
  }
}

function pasteAcceptanceText(
  editor: Editor,
  blockKey: string,
  spanKey: string,
  offset: number,
  text: string,
) {
  const at = acceptanceSelection(
    blockKey,
    spanKey,
    offset,
    blockKey,
    spanKey,
    offset,
  )
  editor.send({type: 'select', at})
  const dataTransfer = new DataTransfer()
  dataTransfer.setData('text/plain', text)
  editor.send({
    type: 'clipboard.paste',
    originEvent: {dataTransfer},
    position: {selection: at},
  })
}

describe('RangeDecorations inside editable containers', () => {
  test('Scenario: Drawing a collapsed Range Decoration inside a callout', async () => {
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

    const calloutContainer = defineContainer({
      type: 'callout',
      arrayField: 'content',
    })

    // A collapsed range decoration whose path points inside a container.
    // `range-decorations-machine.ts` has a special branch for collapsed
    // ranges that matches by block key. With root-only path slicing
    // (`path.at(0)` = callout key) the inner text block iteration sees a
    // mismatch and the decoration never renders. Container-aware lookup
    // resolves the enclosing block at any depth.
    const rangeDecorations: Array<RangeDecoration> = [
      {
        component: (props) => (
          <span data-testid="range-decoration">{props.children}</span>
        ),
        selection: {
          anchor: {
            path: [
              {_key: 'callout1'},
              'content',
              {_key: 'inner1'},
              'children',
              {_key: 'span1'},
            ],
            offset: 6,
          },
          focus: {
            path: [
              {_key: 'callout1'},
              'content',
              {_key: 'inner1'},
              'children',
              {_key: 'span1'},
            ],
            offset: 6,
          },
        },
      },
    ]

    const {locator} = await createTestEditor({
      schemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'callout1',
          content: [
            {
              _type: 'block',
              _key: 'inner1',
              children: [
                {_type: 'span', _key: 'span1', text: 'Hello there world'},
              ],
              markDefs: [],
            },
          ],
        },
      ],
      editableProps: {
        rangeDecorations,
      },
      children: <NodePlugin nodes={[calloutContainer]} />,
    })

    await vi.waitFor(() =>
      expect
        .element(locator.getByTestId('range-decoration'))
        .toBeInTheDocument(),
    )
  })
})

describe('RangeDecorations: multiple PortableTextEditables under one provider', () => {
  test('Scenario: two PortableTextEditables under one provider each contribute decorations without stomping each other', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()

    const initialValue: Array<PortableTextBlock> = [
      {
        _type: 'block',
        _key: blockAKey,
        children: [{_type: 'span', _key: spanAKey, text: 'foo', marks: []}],
        markDefs: [],
      },
      {
        _type: 'block',
        _key: blockBKey,
        children: [{_type: 'span', _key: spanBKey, text: 'bar', marks: []}],
        markDefs: [],
      },
    ]

    const rangeDecorationsA: Array<RangeDecoration> = [
      {
        component: (props) => (
          <span data-testid="decoration-first">{props.children}</span>
        ),
        selection: {
          anchor: {
            path: [{_key: blockAKey}, 'children', {_key: spanAKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: blockAKey}, 'children', {_key: spanAKey}],
            offset: 3,
          },
        },
      },
    ]

    const rangeDecorationsB: Array<RangeDecoration> = [
      {
        component: (props) => (
          <span data-testid="decoration-second">{props.children}</span>
        ),
        selection: {
          anchor: {
            path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
            offset: 3,
          },
        },
      },
      {
        component: (props) => (
          <span data-testid="decoration-second-on-a">{props.children}</span>
        ),
        selection: {
          anchor: {
            path: [{_key: blockAKey}, 'children', {_key: spanAKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: blockAKey}, 'children', {_key: spanAKey}],
            offset: 3,
          },
        },
      },
    ]

    const extraDecorationForA: RangeDecoration = {
      component: (props) => (
        <span data-testid="decoration-first-extra">{props.children}</span>
      ),
      selection: {
        anchor: {
          path: [{_key: blockAKey}, 'children', {_key: spanAKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockAKey}, 'children', {_key: spanAKey}],
          offset: 1,
        },
      },
    }

    function App(props: {rangeDecorationsA: Array<RangeDecoration>}) {
      return (
        <EditorProvider
          initialConfig={{
            keyGenerator,
            schemaDefinition: defineSchema({}),
            initialValue,
          }}
        >
          <PortableTextEditable
            data-testid="editable-first"
            rangeDecorations={props.rangeDecorationsA}
          />
          <PortableTextEditable
            data-testid="editable-second"
            rangeDecorations={rangeDecorationsB}
          />
        </EditorProvider>
      )
    }

    // `createTestEditor` renders a single `PortableTextEditable`; this
    // scenario needs two under one provider, so it hand-rolls the render.
    const {rerender} = await render(
      <App rangeDecorationsA={rangeDecorationsA} />,
    )

    await vi.waitFor(() => {
      expect(
        document.querySelector('[data-testid="decoration-first"]'),
      ).not.toEqual(null)
      expect(
        document.querySelector('[data-testid="decoration-second"]'),
      ).not.toEqual(null)
    })

    // Both editables' props decorate the same span here: the first-mounted
    // editable's prop (`decoration-first`) nests outermost, the
    // second-mounted editable's prop (`decoration-second-on-a`) inside it.
    await vi.waitFor(() => {
      const firstEditable = document.querySelector(
        '[data-testid="editable-first"]',
      )
      expect(firstEditable).not.toEqual(null)
      expect(
        firstEditable!.querySelector(
          `[data-pt-path='[_key=="${blockAKey}"].children[_key=="${spanAKey}"]']`,
        )!.innerHTML,
      ).toEqual(
        [
          '<span data-testid="decoration-first">',
          '<span data-testid="decoration-second-on-a">',
          '<span data-pt-marks="true"><span data-pt-text="true">foo</span></span>',
          '</span>',
          '</span>',
        ].join(''),
      )
    })

    await rerender(
      <App rangeDecorationsA={[...rangeDecorationsA, extraDecorationForA]} />,
    )

    await vi.waitFor(() => {
      expect(
        document.querySelector('[data-testid="decoration-first-extra"]'),
      ).not.toEqual(null)
    })

    expect(
      document.querySelector('[data-testid="decoration-second"]'),
    ).not.toEqual(null)
  })

  test('Scenario: unmounting an editable removes its prop decorations but leaves a registered layer alone', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()

    const initialValue: Array<PortableTextBlock> = [
      {
        _type: 'block',
        _key: blockAKey,
        children: [{_type: 'span', _key: spanAKey, text: 'foo', marks: []}],
        markDefs: [],
      },
      {
        _type: 'block',
        _key: blockBKey,
        children: [{_type: 'span', _key: spanBKey, text: 'bar', marks: []}],
        markDefs: [],
      },
    ]

    const propDecoration: RangeDecoration = {
      component: (props) => (
        <span data-testid="prop-decoration">{props.children}</span>
      ),
      selection: {
        anchor: {
          path: [{_key: blockAKey}, 'children', {_key: spanAKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockAKey}, 'children', {_key: spanAKey}],
          offset: 3,
        },
      },
    }

    const registered: Array<Decoration> = [
      {
        id: 'registered',
        type: 'range',
        render: (props) => (
          <span data-testid="registered-decoration">{props.children}</span>
        ),
        range: {
          anchor: {
            path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
            offset: 3,
          },
        },
      },
    ]

    function RegisteredDecorationsProbe(props: {
      decorations: Array<Decoration>
    }) {
      const editor = useEditor()
      useState(() =>
        editor.registerDecorations({decorations: props.decorations}),
      )
      return null
    }

    function App(props: {showFirstEditable: boolean}) {
      return (
        <EditorProvider
          initialConfig={{
            keyGenerator,
            schemaDefinition: defineSchema({}),
            initialValue,
          }}
        >
          <RegisteredDecorationsProbe decorations={registered} />
          {props.showFirstEditable ? (
            <PortableTextEditable
              data-testid="editable-first"
              rangeDecorations={[propDecoration]}
            />
          ) : null}
          <PortableTextEditable data-testid="editable-second" />
        </EditorProvider>
      )
    }

    const {rerender} = await render(<App showFirstEditable />)

    await vi.waitFor(() => {
      expect(
        document.querySelectorAll('[data-testid="prop-decoration"]').length,
      ).toEqual(2)
      expect(
        document.querySelectorAll('[data-testid="registered-decoration"]')
          .length,
      ).toEqual(2)
    })

    await rerender(<App showFirstEditable={false} />)

    await vi.waitFor(() => {
      expect(document.querySelector('[data-testid="editable-first"]')).toEqual(
        null,
      )
    })

    expect(
      document.querySelectorAll('[data-testid="prop-decoration"]').length,
    ).toEqual(0)

    const survivingEditable = document.querySelector(
      '[data-testid="editable-second"]',
    )
    expect(survivingEditable).not.toEqual(null)
    expect(
      survivingEditable!.querySelectorAll(
        '[data-testid="registered-decoration"]',
      ).length,
    ).toEqual(1)
  })

  test('Scenario: registered decorations move synchronously with an edit', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children' as const, {_key: spanKey}]
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {_type: 'span', _key: spanKey, text: 'Hello world', marks: []},
          ],
          markDefs: [],
        },
      ],
    })
    const renderDecoration = (props: {children: ReactNode}) => (
      <span>{props.children}</span>
    )
    const registration = editor.registerDecorations({
      decorations: [
        {
          id: 'decoration',
          type: 'range',
          render: renderDecoration,
          range: {
            anchor: {path: spanPath, offset: 6},
            focus: {path: spanPath, offset: 11},
          },
        },
      ],
    })
    await vi.waitFor(() => {
      expect(registration.getDecorations()).toEqual([
        {
          id: 'decoration',
          range: {
            anchor: {path: spanPath, offset: 6},
            focus: {path: spanPath, offset: 11},
          },
        },
      ])
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 0},
        focus: {path: spanPath, offset: 0},
      },
    })
    editor.send({type: 'insert.text', text: 'XX'})

    expect(registration.getDecorations()[0]!.range).toEqual({
      anchor: {path: spanPath, offset: 8},
      focus: {path: spanPath, offset: 13},
    })
  })

  test('Scenario: updating a registered decoration after an edit does not move it twice', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const spanPath = [{_key: blockKey}, 'children' as const, {_key: spanKey}]
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {_type: 'span', _key: spanKey, text: 'Hello world', marks: []},
          ],
          markDefs: [],
        },
      ],
    })
    const renderDecoration = (props: {children: ReactNode}) => (
      <span>{props.children}</span>
    )
    const registration = editor.registerDecorations({
      decorations: [
        {
          id: 'decoration',
          type: 'range',
          render: renderDecoration,
          range: {
            anchor: {path: spanPath, offset: 6},
            focus: {path: spanPath, offset: 11},
          },
        },
      ],
    })
    await vi.waitFor(() => {
      expect(registration.getDecorations()[0]?.range).toEqual({
        anchor: {path: spanPath, offset: 6},
        focus: {path: spanPath, offset: 11},
      })
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 0},
        focus: {path: spanPath, offset: 0},
      },
    })
    editor.send({type: 'insert.text', text: 'XX'})
    registration.update([
      {
        id: 'decoration',
        type: 'range',
        render: renderDecoration,
        range: {
          anchor: {path: spanPath, offset: 8},
          focus: {path: spanPath, offset: 13},
        },
      },
    ])

    expect(registration.getDecorations()[0]!.range).toEqual({
      anchor: {path: spanPath, offset: 8},
      focus: {path: spanPath, offset: 13},
    })
  })
})

describe('RangeDecorations: collapsed decorations as remote carets', () => {
  test.each([{origin: 'local' as const}, {origin: 'remote' as const}])(
    'Scenario: a caret inside a split tail follows it for a $origin split',
    async ({origin}) => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const harness = await createCaretDecorationHarness({
        keyGenerator,
        initialValue: [acceptanceBlock(blockKey, spanKey, 'Hello world')],
        caret: caretSelection(blockKey, spanKey, 8),
      })

      if (origin === 'local') {
        harness.editor.send({
          type: 'select',
          at: caretSelection(blockKey, spanKey, 5),
        })
        harness.editor.send({type: 'insert.break'})

        await vi.waitFor(() => {
          expect(harness.getSelection()).toEqual(
            caretSelection('k4', spanKey, 3),
          )
        })
      } else {
        const remoteBlockKey = keyGenerator()
        const remoteSpanKey = keyGenerator()
        harness.editor.send({
          type: 'apply',
          patches: [
            diffMatchPatch('Hello world', 'Hello', [
              {_key: blockKey},
              'children',
              {_key: spanKey},
              'text',
            ]),
            {
              type: 'insert',
              path: [{_key: blockKey}],
              position: 'after',
              items: [acceptanceBlock(remoteBlockKey, remoteSpanKey, ' world')],
              origin: 'remote',
            },
          ],
        })

        await vi.waitFor(() => {
          expect(harness.getSelection()).toEqual(
            caretSelection(remoteBlockKey, remoteSpanKey, 3),
          )
        })
      }
    },
  )

  test('Scenario: a caret exactly at a split follows the local caret to the new block start', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const harness = await createCaretDecorationHarness({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'Hello world')],
      caret: caretSelection(blockKey, spanKey, 5),
    })

    harness.editor.send({
      type: 'select',
      at: caretSelection(blockKey, spanKey, 5),
    })
    harness.editor.send({type: 'insert.break'})

    await vi.waitFor(() => {
      expect(harness.getSelection()).toEqual(caretSelection('k4', spanKey, 0))
    })
  })

  test.each([
    {name: 'one-character', text: 'Hello x', offset: 7, splitOffset: 6},
    {
      name: 'ambiguous repeated-text',
      text: 'foo foo foo',
      offset: 9,
      splitOffset: 8,
    },
  ])(
    'Scenario: a caret in a $name split tail follows the moved text',
    async ({text, offset, splitOffset}) => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const harness = await createCaretDecorationHarness({
        keyGenerator,
        initialValue: [acceptanceBlock(blockKey, spanKey, text)],
        caret: caretSelection(blockKey, spanKey, offset),
      })

      harness.editor.send({
        type: 'select',
        at: caretSelection(blockKey, spanKey, splitOffset),
      })
      harness.editor.send({type: 'insert.break'})

      await vi.waitFor(() => {
        expect(harness.getSelection()).toEqual(caretSelection('k4', spanKey, 1))
      })
    },
  )

  test('Scenario: a caret in a merge donor lands at the merged offset', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const harness = await createCaretDecorationHarness({
      keyGenerator,
      initialValue: [
        acceptanceBlock(fooBlockKey, fooSpanKey, 'foo'),
        acceptanceBlock(barBlockKey, barSpanKey, 'bar'),
      ],
      caret: caretSelection(barBlockKey, barSpanKey, 2),
    })

    harness.editor.send({
      type: 'select',
      at: caretSelection(barBlockKey, barSpanKey, 0),
    })
    harness.editor.send({type: 'delete', direction: 'backward'})

    await vi.waitFor(() => {
      expect(harness.getSelection()).toEqual(
        caretSelection(fooBlockKey, fooSpanKey, 5),
      )
    })
  })

  // `@portabletext/steps` maps a point at a span boundary to the next span's start, not the preceding span's end
  test.fails('Scenario: a caret at a mark boundary uses the preceding span end', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const harness = await createCaretDecorationHarness({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue: [
        acceptanceBlock(fooBlockKey, fooSpanKey, 'foo'),
        {
          ...acceptanceBlock(barBlockKey, barSpanKey, 'bar'),
          children: [
            {_type: 'span', _key: barSpanKey, text: 'bar', marks: ['strong']},
          ],
        },
      ],
      caret: caretSelection(barBlockKey, barSpanKey, 0),
    })

    harness.editor.send({
      type: 'select',
      at: caretSelection(barBlockKey, barSpanKey, 0),
    })
    harness.editor.send({type: 'delete', direction: 'backward'})

    await vi.waitFor(() => {
      expect(harness.getSelection()).toEqual(
        caretSelection(fooBlockKey, fooSpanKey, 3),
      )
    })
  })

  test('Scenario: undoing a split returns a caret to its original point', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const harness = await createCaretDecorationHarness({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'Hello world')],
      caret: caretSelection(blockKey, spanKey, 8),
    })

    harness.editor.send({
      type: 'select',
      at: caretSelection(blockKey, spanKey, 5),
    })
    harness.editor.send({type: 'insert.break'})

    await vi.waitFor(() => {
      expect(harness.getSelection()).toEqual(caretSelection('k4', spanKey, 3))
    })

    harness.editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(harness.getSelection()).toEqual(
        caretSelection(blockKey, spanKey, 8),
      )
    })
  })

  test('Scenario: a remote batch moving the caret block keeps its keyed address', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const harness = await createCaretDecorationHarness({
      keyGenerator,
      initialValue: [
        acceptanceBlock(fooBlockKey, fooSpanKey, 'foo'),
        acceptanceBlock(barBlockKey, barSpanKey, 'bar'),
      ],
      caret: caretSelection(barBlockKey, barSpanKey, 2),
    })

    harness.editor.send({
      type: 'apply',
      patches: [
        {type: 'unset', path: [{_key: barBlockKey}], origin: 'remote'},
        {
          type: 'insert',
          path: [{_key: fooBlockKey}],
          position: 'before',
          items: [acceptanceBlock(barBlockKey, barSpanKey, 'bar')],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(harness.editor.getSnapshot().context.value).toEqual([
        acceptanceBlock(barBlockKey, barSpanKey, 'bar'),
        acceptanceBlock(fooBlockKey, fooSpanKey, 'foo'),
      ])
      expect(harness.getSelection()).toEqual(
        caretSelection(barBlockKey, barSpanKey, 2),
      )
    })
  })
})

function caretSelection(blockKey: string, spanKey: string, offset: number) {
  return acceptanceSelection(
    blockKey,
    spanKey,
    offset,
    blockKey,
    spanKey,
    offset,
  )
}

async function createCaretDecorationHarness(args: {
  keyGenerator: ReturnType<typeof createTestKeyGenerator>
  schemaDefinition?: ReturnType<typeof defineSchema>
  initialValue: Array<PortableTextBlock>
  caret: ReturnType<typeof caretSelection>
}) {
  let rangeDecorations: Array<RangeDecoration> = [
    {
      component: ({children}) => (
        <span data-testid="caret-decoration">{children}</span>
      ),
      payload: {id: 'caret'},
      selection: args.caret,
      onMoved: (details) => {
        rangeDecorations = updateRangeDecorations({rangeDecorations, details})
      },
    },
  ]
  const result = await createTestEditor({
    keyGenerator: args.keyGenerator,
    schemaDefinition: args.schemaDefinition,
    initialValue: args.initialValue,
    editableProps: {rangeDecorations},
  })

  return {...result, getSelection: () => rangeDecorations[0]?.selection}
}

describe('RangeDecorations: Block Split Operations', () => {
  test.each([
    {
      name: 'Scenario 1.1: Split block with decoration entirely after split point',
      scenario: (keyGenerator: () => string) => {
        const blockKey = keyGenerator()
        const spanKey = keyGenerator()
        return {
          initialValue: [
            acceptanceBlock(blockKey, spanKey, 'Hello there world'),
          ],
          selection: acceptanceSelection(
            blockKey,
            spanKey,
            12,
            blockKey,
            spanKey,
            17,
          ),
          splitAt: acceptanceSelection(
            blockKey,
            spanKey,
            5,
            blockKey,
            spanKey,
            5,
          ),
        }
      },
      expected: ['Hello', ' there world'],
      expectedDecoratedText: 'world',
    },
    {
      name: 'Scenario 1.2: Split with decoration spanning the entire line',
      scenario: (keyGenerator: () => string) => {
        const blockKey = keyGenerator()
        const spanKey = keyGenerator()
        return {
          initialValue: [acceptanceBlock(blockKey, spanKey, 'hello dolly')],
          selection: acceptanceSelection(
            blockKey,
            spanKey,
            0,
            blockKey,
            spanKey,
            11,
          ),
          splitAt: acceptanceSelection(
            blockKey,
            spanKey,
            6,
            blockKey,
            spanKey,
            6,
          ),
        }
      },
      expected: ['hello ', 'dolly'],
      expectedDecoratedText: 'hello dolly',
    },
    {
      name: 'Scenario 1.3: Split at exact decoration start boundary',
      scenario: (keyGenerator: () => string) => {
        const blockKey = keyGenerator()
        const spanKey = keyGenerator()
        return {
          initialValue: [
            acceptanceBlock(blockKey, spanKey, 'Hello there world'),
          ],
          selection: acceptanceSelection(
            blockKey,
            spanKey,
            6,
            blockKey,
            spanKey,
            11,
          ),
          splitAt: acceptanceSelection(
            blockKey,
            spanKey,
            6,
            blockKey,
            spanKey,
            6,
          ),
        }
      },
      expected: ['Hello ', 'there world'],
      expectedDecoratedText: 'there',
    },
    {
      name: 'Scenario 1.4: Split at end of first block in multi-block decoration',
      scenario: (keyGenerator: () => string) => {
        const firstBlockKey = keyGenerator()
        const firstSpanKey = keyGenerator()
        const secondBlockKey = keyGenerator()
        const secondSpanKey = keyGenerator()
        return {
          initialValue: [
            acceptanceBlock(firstBlockKey, firstSpanKey, 'Hello'),
            acceptanceBlock(secondBlockKey, secondSpanKey, 'world'),
          ],
          selection: acceptanceSelection(
            firstBlockKey,
            firstSpanKey,
            0,
            secondBlockKey,
            secondSpanKey,
            5,
          ),
          splitAt: acceptanceSelection(
            firstBlockKey,
            firstSpanKey,
            5,
            firstBlockKey,
            firstSpanKey,
            5,
          ),
        }
      },
      expected: ['Hello', '', 'world'],
      expectedDecoratedText: 'Helloworld',
    },
  ])('$name', async ({scenario, expected, expectedDecoratedText}) => {
    const keyGenerator = createTestKeyGenerator()
    const {initialValue, selection, splitAt} = scenario(keyGenerator)
    const harness = await createMovingRangeDecorationHarness({
      keyGenerator,
      initialValue,
      selection,
    })

    harness.editor.send({type: 'select', at: splitAt})
    harness.editor.send({type: 'insert.break'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual(expected)
    })

    await harness.rerender()

    await vi.waitFor(() => {
      const decoratedText = Array.from(
        document.querySelectorAll('[data-testid="split-merge-decoration"]'),
      )
        .map((element) => element.textContent)
        .join('')
        .replaceAll('﻿', '')
      expect(decoratedText).toEqual(expectedDecoratedText)
    })
  })
})

describe('RangeDecorations: Block Merge Operations', () => {
  test('Scenario 2.1: Backspace merge with decoration in second block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const harness = await createMovingRangeDecorationHarness({
      keyGenerator,
      initialValue: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'Hello'),
        acceptanceBlock(secondBlockKey, secondSpanKey, 'world'),
      ],
      selection: acceptanceSelection(
        secondBlockKey,
        secondSpanKey,
        0,
        secondBlockKey,
        secondSpanKey,
        5,
      ),
    })

    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(
        secondBlockKey,
        secondSpanKey,
        0,
        secondBlockKey,
        secondSpanKey,
        0,
      ),
    })
    harness.editor.send({type: 'delete', direction: 'backward'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual([
        'Helloworld',
      ])
    })
    await harness.rerender()
    await expect
      .element(harness.locator.getByTestId('split-merge-decoration'))
      .toHaveTextContent('world')
  })

  test('Scenario 2.2: Forward delete merge with decoration in first block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const harness = await createMovingRangeDecorationHarness({
      keyGenerator,
      initialValue: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'Hello'),
        acceptanceBlock(secondBlockKey, secondSpanKey, 'world'),
      ],
      selection: acceptanceSelection(
        firstBlockKey,
        firstSpanKey,
        0,
        firstBlockKey,
        firstSpanKey,
        5,
      ),
    })

    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(
        firstBlockKey,
        firstSpanKey,
        5,
        firstBlockKey,
        firstSpanKey,
        5,
      ),
    })
    harness.editor.send({type: 'delete', direction: 'forward'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual([
        'Helloworld',
      ])
    })
    await harness.rerender()
    await expect
      .element(harness.locator.getByTestId('split-merge-decoration'))
      .toHaveTextContent('Hello')
  })

  test('Scenario 2.3: Backspace merge with multi-span block and decoration on second child', async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const thirdSpanKey = keyGenerator()
    const harness = await createMovingRangeDecorationHarness({
      keyGenerator,
      initialValue: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'foo'),
        multiSpanBlock(secondBlockKey, [
          [secondSpanKey, 'bar '],
          [thirdSpanKey, 'baz'],
        ]),
      ],
      selection: acceptanceSelection(
        secondBlockKey,
        thirdSpanKey,
        0,
        secondBlockKey,
        thirdSpanKey,
        3,
      ),
    })

    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(
        secondBlockKey,
        secondSpanKey,
        0,
        secondBlockKey,
        secondSpanKey,
        0,
      ),
    })
    harness.editor.send({type: 'delete', direction: 'backward'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual([
        'foobar baz',
      ])
    })
    expect(harness.getSelection()).toEqual({
      anchor: {
        path: [{_key: firstBlockKey}, 'children', {_key: firstSpanKey}],
        offset: 7,
      },
      focus: {
        path: [{_key: firstBlockKey}, 'children', {_key: firstSpanKey}],
        offset: 10,
      },
    })
    await harness.rerender()
    await expect
      .element(harness.locator.getByTestId('split-merge-decoration'))
      .toHaveTextContent('baz')
  })

  test('Scenario 2.4: Sequential backspace merges 3 blocks into 1, decoration on last block survives', async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const thirdBlockKey = keyGenerator()
    const thirdSpanKey = keyGenerator()
    const harness = await createMovingRangeDecorationHarness({
      keyGenerator,
      initialValue: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'foo'),
        acceptanceBlock(secondBlockKey, secondSpanKey, 'bar'),
        acceptanceBlock(thirdBlockKey, thirdSpanKey, 'baz'),
      ],
      selection: acceptanceSelection(
        thirdBlockKey,
        thirdSpanKey,
        0,
        thirdBlockKey,
        thirdSpanKey,
        3,
      ),
    })

    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(
        thirdBlockKey,
        thirdSpanKey,
        0,
        thirdBlockKey,
        thirdSpanKey,
        0,
      ),
    })
    harness.editor.send({type: 'delete', direction: 'backward'})
    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual([
        'foo',
        'barbaz',
      ])
    })

    const secondBlock = harness.editor.getSnapshot().context.value[1]!
    const firstSpan = (
      secondBlock as PortableTextBlock & {
        children: Array<{_key: string}>
      }
    ).children[0]!
    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(
        secondBlock._key,
        firstSpan._key,
        0,
        secondBlock._key,
        firstSpan._key,
        0,
      ),
    })
    harness.editor.send({type: 'delete', direction: 'backward'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual([
        'foobarbaz',
      ])
    })
    await harness.rerender()
    await expect
      .element(harness.locator.getByTestId('split-merge-decoration'))
      .toHaveTextContent('baz')
  })
})

describe('RangeDecorations: Line Break at End of Block/Decoration', () => {
  test('Line break at end preserves the decoration on the original block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const harness = await createMovingRangeDecorationHarness({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'Hello')],
      selection: acceptanceSelection(
        blockKey,
        spanKey,
        0,
        blockKey,
        spanKey,
        5,
      ),
    })

    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(blockKey, spanKey, 5, blockKey, spanKey, 5),
    })
    harness.editor.send({type: 'insert.break'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual([
        'Hello',
        '',
      ])
    })
    await harness.rerender()
    await expect
      .element(harness.locator.getByTestId('split-merge-decoration'))
      .toHaveTextContent('Hello')
  })
})

describe('RangeDecorations: Block Merge (Decoration Preservation)', () => {
  test('Backspace at start of second block should preserve decoration in first block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const harness = await createMovingRangeDecorationHarness({
      keyGenerator,
      initialValue: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'Hello'),
        acceptanceBlock(secondBlockKey, secondSpanKey, ' world'),
      ],
      selection: acceptanceSelection(
        firstBlockKey,
        firstSpanKey,
        0,
        firstBlockKey,
        firstSpanKey,
        5,
      ),
    })
    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(
        secondBlockKey,
        secondSpanKey,
        0,
        secondBlockKey,
        secondSpanKey,
        0,
      ),
    })
    harness.editor.send({type: 'delete', direction: 'backward'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual([
        'Hello world',
      ])
    })
    await harness.rerender()
    await expect
      .element(harness.locator.getByTestId('split-merge-decoration'))
      .toHaveTextContent('Hello')
  })

  test('Delete at end of first block should preserve decoration in second block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const harness = await createMovingRangeDecorationHarness({
      keyGenerator,
      initialValue: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'Hello'),
        acceptanceBlock(secondBlockKey, secondSpanKey, ' world'),
      ],
      selection: acceptanceSelection(
        secondBlockKey,
        secondSpanKey,
        1,
        secondBlockKey,
        secondSpanKey,
        6,
      ),
    })
    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(
        firstBlockKey,
        firstSpanKey,
        5,
        firstBlockKey,
        firstSpanKey,
        5,
      ),
    })
    harness.editor.send({type: 'delete', direction: 'forward'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual([
        'Hello world',
      ])
    })
    await harness.rerender()
    await expect
      .element(harness.locator.getByTestId('split-merge-decoration'))
      .toHaveTextContent('world')
  })
})

describe('RangeDecorations: Split then Merge (cross-block)', () => {
  test('Decoration spanning 3 blocks survives split-then-merge of middle block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const thirdBlockKey = keyGenerator()
    const thirdSpanKey = keyGenerator()
    const harness = await createMovingRangeDecorationHarness({
      keyGenerator,
      initialValue: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'First block'),
        acceptanceBlock(secondBlockKey, secondSpanKey, 'Middle block content'),
        acceptanceBlock(thirdBlockKey, thirdSpanKey, 'Third block'),
      ],
      selection: acceptanceSelection(
        firstBlockKey,
        firstSpanKey,
        3,
        thirdBlockKey,
        thirdSpanKey,
        5,
      ),
    })
    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(
        secondBlockKey,
        secondSpanKey,
        7,
        secondBlockKey,
        secondSpanKey,
        7,
      ),
    })
    harness.editor.send({type: 'insert.break'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual([
        'First block',
        'Middle ',
        'block content',
        'Third block',
      ])
    })

    const splitBlock = harness.editor.getSnapshot().context.value[2] as {
      _key: string
      children: Array<{_key: string}>
    }
    harness.editor.send({
      type: 'select',
      at: acceptanceSelection(
        splitBlock._key,
        splitBlock.children[0]!._key,
        0,
        splitBlock._key,
        splitBlock.children[0]!._key,
        0,
      ),
    })
    harness.editor.send({type: 'delete', direction: 'backward'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual([
        'First block',
        'Middle block content',
        'Third block',
      ])
    })
    await harness.rerender()
    const decorations = await harness.locator
      .getByTestId('split-merge-decoration')
      .all()
    expect(decorations.length).toEqual(3)
  })
})

describe('RangeDecorations: Overlapping Decorations', () => {
  test('Split inside overlap fires onMoved on both decorations', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const movedA = vi.fn()
    const movedB = vi.fn()
    let rangeDecorations: Array<RangeDecoration> = [
      {
        component: ({children}) => <span>{children}</span>,
        payload: {id: 'a'},
        selection: acceptanceSelection(
          blockKey,
          spanKey,
          3,
          blockKey,
          spanKey,
          11,
        ),
        onMoved: (details) => {
          movedA(details)
          rangeDecorations = updateRestorableRangeDecorations({
            rangeDecorations,
            details,
          })
        },
      },
      {
        component: ({children}) => <span>{children}</span>,
        payload: {id: 'b'},
        selection: acceptanceSelection(
          blockKey,
          spanKey,
          6,
          blockKey,
          spanKey,
          9,
        ),
        onMoved: (details) => {
          movedB(details)
          rangeDecorations = updateRestorableRangeDecorations({
            rangeDecorations,
            details,
          })
        },
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [acceptanceBlock(blockKey, spanKey, 'Hello world end')],
      editableProps: {rangeDecorations},
    })

    editor.send({
      type: 'select',
      at: acceptanceSelection(blockKey, spanKey, 7, blockKey, spanKey, 7),
    })
    editor.send({type: 'insert.break'})

    await vi.waitFor(() => {
      expect(getTersePt(editor.getSnapshot().context)).toEqual([
        'Hello w',
        'orld end',
      ])
    })
    expect(movedA.mock.calls.at(-1)?.[0].newSelection).not.toEqual(null)
    expect(movedB.mock.calls.at(-1)?.[0].newSelection).not.toEqual(null)
  })
})

describe('RangeDecorations: Undo and Redo of Split and Merge', () => {
  test.each([
    {
      name: 'split with decoration after the split point',
      scenario: (keyGenerator: () => string) => {
        const blockKey = keyGenerator()
        const spanKey = keyGenerator()
        return {
          initialValue: [
            acceptanceBlock(blockKey, spanKey, 'Hello there world'),
          ],
          selection: acceptanceSelection(
            blockKey,
            spanKey,
            12,
            blockKey,
            spanKey,
            17,
          ),
          edit: (editor: Editor) => splitBlock(editor, blockKey, spanKey, 5),
          editedValue: ['Hello', ' there world'],
          editedSelection: acceptanceSelection(
            'k4',
            spanKey,
            7,
            'k4',
            spanKey,
            12,
          ),
          undoneSelection: acceptanceSelection(
            blockKey,
            spanKey,
            12,
            blockKey,
            spanKey,
            17,
          ),
        }
      },
    },
    {
      name: 'split inside the decoration',
      scenario: (keyGenerator: () => string) => {
        const blockKey = keyGenerator()
        const spanKey = keyGenerator()
        return {
          initialValue: [acceptanceBlock(blockKey, spanKey, 'hello dolly')],
          selection: acceptanceSelection(
            blockKey,
            spanKey,
            0,
            blockKey,
            spanKey,
            11,
          ),
          edit: (editor: Editor) => splitBlock(editor, blockKey, spanKey, 6),
          editedValue: ['hello ', 'dolly'],
          editedSelection: acceptanceSelection(
            blockKey,
            spanKey,
            0,
            'k4',
            spanKey,
            5,
          ),
          undoneSelection: acceptanceSelection(
            blockKey,
            spanKey,
            0,
            blockKey,
            spanKey,
            11,
          ),
        }
      },
    },
    {
      name: 'split at the decoration start',
      scenario: (keyGenerator: () => string) => {
        const blockKey = keyGenerator()
        const spanKey = keyGenerator()
        return {
          initialValue: [
            acceptanceBlock(blockKey, spanKey, 'Hello there world'),
          ],
          selection: acceptanceSelection(
            blockKey,
            spanKey,
            6,
            blockKey,
            spanKey,
            11,
          ),
          edit: (editor: Editor) => splitBlock(editor, blockKey, spanKey, 6),
          editedValue: ['Hello ', 'there world'],
          editedSelection: acceptanceSelection(
            'k4',
            spanKey,
            0,
            'k4',
            spanKey,
            5,
          ),
          undoneSelection: acceptanceSelection(
            blockKey,
            spanKey,
            6,
            blockKey,
            spanKey,
            11,
          ),
        }
      },
    },
    {
      name: 'split at the decoration end',
      scenario: (keyGenerator: () => string) => {
        const blockKey = keyGenerator()
        const spanKey = keyGenerator()
        return {
          initialValue: [
            acceptanceBlock(blockKey, spanKey, 'Hello there world'),
          ],
          selection: acceptanceSelection(
            blockKey,
            spanKey,
            0,
            blockKey,
            spanKey,
            5,
          ),
          edit: (editor: Editor) => splitBlock(editor, blockKey, spanKey, 5),
          editedValue: ['Hello', ' there world'],
          editedSelection: acceptanceSelection(
            blockKey,
            spanKey,
            0,
            blockKey,
            spanKey,
            5,
          ),
          undoneSelection: acceptanceSelection(
            blockKey,
            spanKey,
            0,
            blockKey,
            spanKey,
            5,
          ),
        }
      },
    },
    {
      name: 'split inside a multi-block decoration',
      scenario: (keyGenerator: () => string) => {
        const firstBlockKey = keyGenerator()
        const firstSpanKey = keyGenerator()
        const secondBlockKey = keyGenerator()
        const secondSpanKey = keyGenerator()
        const decoration = acceptanceSelection(
          firstBlockKey,
          firstSpanKey,
          0,
          secondBlockKey,
          secondSpanKey,
          5,
        )
        return {
          initialValue: [
            acceptanceBlock(firstBlockKey, firstSpanKey, 'Hello'),
            acceptanceBlock(secondBlockKey, secondSpanKey, 'world'),
          ],
          selection: decoration,
          edit: (editor: Editor) =>
            splitBlock(editor, firstBlockKey, firstSpanKey, 3),
          editedValue: ['Hel', 'lo', 'world'],
          editedSelection: decoration,
          undoneSelection: decoration,
        }
      },
    },
    {
      name: 'split before a decoration spanning marked spans',
      scenario: (keyGenerator: () => string) => {
        const blockKey = keyGenerator()
        const fooSpanKey = keyGenerator()
        const barSpanKey = keyGenerator()
        const bazSpanKey = keyGenerator()
        return {
          initialValue: [
            multiSpanBlock(blockKey, [
              [fooSpanKey, 'foo '],
              [barSpanKey, 'bar', ['strong']],
              [bazSpanKey, ' baz'],
            ]),
          ],
          selection: acceptanceSelection(
            blockKey,
            barSpanKey,
            1,
            blockKey,
            bazSpanKey,
            2,
          ),
          edit: (editor: Editor) => splitBlock(editor, blockKey, fooSpanKey, 2),
          editedValue: ['fo', 'o ,bar, baz'],
          editedSelection: acceptanceSelection(
            'k6',
            barSpanKey,
            1,
            'k6',
            bazSpanKey,
            2,
          ),
          undoneSelection: acceptanceSelection(
            blockKey,
            barSpanKey,
            1,
            blockKey,
            bazSpanKey,
            2,
          ),
        }
      },
    },
    {
      name: 'backspace merge with decoration in the second block',
      scenario: (keyGenerator: () => string) => {
        const firstBlockKey = keyGenerator()
        const firstSpanKey = keyGenerator()
        const secondBlockKey = keyGenerator()
        const secondSpanKey = keyGenerator()
        const decoration = acceptanceSelection(
          secondBlockKey,
          secondSpanKey,
          0,
          secondBlockKey,
          secondSpanKey,
          5,
        )
        return {
          initialValue: [
            acceptanceBlock(firstBlockKey, firstSpanKey, 'Hello'),
            acceptanceBlock(secondBlockKey, secondSpanKey, 'world'),
          ],
          selection: decoration,
          edit: (editor: Editor) =>
            deleteAt(editor, secondBlockKey, secondSpanKey, 0, 'backward'),
          editedValue: ['Helloworld'],
          editedSelection: acceptanceSelection(
            firstBlockKey,
            firstSpanKey,
            5,
            firstBlockKey,
            firstSpanKey,
            10,
          ),
          undoneSelection: decoration,
        }
      },
    },
    {
      name: 'forward delete merge with decoration in the second block',
      scenario: (keyGenerator: () => string) => {
        const firstBlockKey = keyGenerator()
        const firstSpanKey = keyGenerator()
        const secondBlockKey = keyGenerator()
        const secondSpanKey = keyGenerator()
        const decoration = acceptanceSelection(
          secondBlockKey,
          secondSpanKey,
          0,
          secondBlockKey,
          secondSpanKey,
          5,
        )
        return {
          initialValue: [
            acceptanceBlock(firstBlockKey, firstSpanKey, 'Hello'),
            acceptanceBlock(secondBlockKey, secondSpanKey, 'world'),
          ],
          selection: decoration,
          edit: (editor: Editor) =>
            deleteAt(editor, firstBlockKey, firstSpanKey, 5, 'forward'),
          editedValue: ['Helloworld'],
          editedSelection: acceptanceSelection(
            firstBlockKey,
            firstSpanKey,
            5,
            firstBlockKey,
            firstSpanKey,
            10,
          ),
          undoneSelection: decoration,
        }
      },
    },
    {
      name: 'backspace merge with decoration across the block boundary',
      scenario: (keyGenerator: () => string) => {
        const firstBlockKey = keyGenerator()
        const firstSpanKey = keyGenerator()
        const secondBlockKey = keyGenerator()
        const secondSpanKey = keyGenerator()
        const decoration = acceptanceSelection(
          firstBlockKey,
          firstSpanKey,
          2,
          secondBlockKey,
          secondSpanKey,
          3,
        )
        return {
          initialValue: [
            acceptanceBlock(firstBlockKey, firstSpanKey, 'Hello'),
            acceptanceBlock(secondBlockKey, secondSpanKey, 'world'),
          ],
          selection: decoration,
          edit: (editor: Editor) =>
            deleteAt(editor, secondBlockKey, secondSpanKey, 0, 'backward'),
          editedValue: ['Helloworld'],
          editedSelection: acceptanceSelection(
            firstBlockKey,
            firstSpanKey,
            2,
            firstBlockKey,
            firstSpanKey,
            8,
          ),
          undoneSelection: decoration,
        }
      },
    },
  ])('$name', async ({scenario: buildScenario}) => {
    const keyGenerator = createTestKeyGenerator()
    const scenario = buildScenario(keyGenerator)
    const harness = await createMovingRangeDecorationHarness({
      keyGenerator,
      initialValue: scenario.initialValue,
      selection: scenario.selection,
      schemaDefinition: {decorators: [{name: 'strong'}]},
    })
    const initialTersePt = getTersePt(harness.editor.getSnapshot().context)

    await userEvent.click(harness.locator)
    scenario.edit(harness.editor)

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual(
        scenario.editedValue,
      )
      expect(harness.getSelection()).toEqual(scenario.editedSelection)
    })

    harness.editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual(
        initialTersePt,
      )
      expect(harness.getSelection()).toEqual(scenario.undoneSelection)
    })

    harness.editor.send({type: 'history.redo'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual(
        scenario.editedValue,
      )
      expect(harness.getSelection()).toEqual(scenario.editedSelection)
    })

    harness.editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual(
        initialTersePt,
      )
      expect(harness.getSelection()).toEqual(scenario.undoneSelection)
    })
  })

  // `@portabletext/steps` maps a point at a span boundary to the next span's start, not the preceding span's end
  test.fails('Scenario: backspace merge with decoration on a marked second child', async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const scenario = {
      initialValue: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'foo'),
        multiSpanBlock(secondBlockKey, [
          [barSpanKey, 'bar '],
          [bazSpanKey, 'baz', ['strong']],
        ]),
      ],
      selection: acceptanceSelection(
        secondBlockKey,
        bazSpanKey,
        0,
        secondBlockKey,
        bazSpanKey,
        3,
      ),
      edit: (editor: Editor) =>
        deleteAt(editor, secondBlockKey, barSpanKey, 0, 'backward'),
      editedValue: ['foobar ,baz'],
      editedSelection: acceptanceSelection(
        firstBlockKey,
        firstSpanKey,
        7,
        firstBlockKey,
        bazSpanKey,
        3,
      ),
      undoneSelection: acceptanceSelection(
        secondBlockKey,
        barSpanKey,
        4,
        secondBlockKey,
        bazSpanKey,
        3,
      ),
    }
    const harness = await createMovingRangeDecorationHarness({
      keyGenerator,
      initialValue: scenario.initialValue,
      selection: scenario.selection,
      schemaDefinition: {decorators: [{name: 'strong'}]},
    })
    const initialTersePt = getTersePt(harness.editor.getSnapshot().context)

    await userEvent.click(harness.locator)
    scenario.edit(harness.editor)

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual(
        scenario.editedValue,
      )
      expect(harness.getSelection()).toEqual(scenario.editedSelection)
    })

    harness.editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual(
        initialTersePt,
      )
      expect(harness.getSelection()).toEqual(scenario.undoneSelection)
    })

    harness.editor.send({type: 'history.redo'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual(
        scenario.editedValue,
      )
      expect(harness.getSelection()).toEqual(scenario.editedSelection)
    })

    harness.editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual(
        initialTersePt,
      )
      expect(harness.getSelection()).toEqual(scenario.undoneSelection)
    })
  })
})

describe('Range Decorations spanning block objects', () => {
  test("Scenario: a highlight from 'brave' in block 1 across the image to 'new' in block 3 follows typing before, inside, and after it", async () => {
    const keyGenerator = createTestKeyGenerator()
    const fixture = imageFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: fixture.value,
      range: range(
        point(fixture.firstBlockKey, fixture.firstSpanKey, 6),
        point(fixture.lastBlockKey, fixture.lastSpanKey, 5),
      ),
    })

    insertText(
      harness.editor,
      point(fixture.firstBlockKey, fixture.firstSpanKey, 0),
      'very ',
    )
    await harness.expectDecoratedText('brave worlda new')
    insertText(
      harness.editor,
      point(fixture.firstBlockKey, fixture.firstSpanKey, 16),
      'ly',
    )
    await harness.expectDecoratedText('bravely worlda new')
    insertText(
      harness.editor,
      point(fixture.lastBlockKey, fixture.lastSpanKey, 9),
      '!',
    )
    await harness.expectDecoratedText('bravely worlda new')
  })

  test.each(['prop', 'registered'] as const)(
    "Scenario: a highlight from 'brave' in block 1 across the deleted image to 'new' in block 3 ($kind)",
    async (kind) => {
      const keyGenerator = createTestKeyGenerator()
      const fixture = imageFixture(keyGenerator)
      const harness = await createBlockObjectDecorationHarness({
        keyGenerator,
        value: fixture.value,
        range: range(
          point(fixture.firstBlockKey, fixture.firstSpanKey, 6),
          point(fixture.lastBlockKey, fixture.lastSpanKey, 5),
        ),
        kind,
      })

      harness.editor.send({
        type: 'delete.block',
        at: [{_key: fixture.imageKey}],
      })

      await harness.expectDecoratedText('brave worlda new')
    },
  )

  test("Scenario: a highlight from 'brave' in block 1 across a newly inserted image to 'new' in block 3", async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const lastBlockKey = keyGenerator()
    const lastSpanKey = keyGenerator()
    const insertedImageKey = keyGenerator()
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'hello brave world'),
        acceptanceBlock(lastBlockKey, lastSpanKey, 'a new day'),
      ],
      range: range(
        point(firstBlockKey, firstSpanKey, 6),
        point(lastBlockKey, lastSpanKey, 5),
      ),
    })

    harness.editor.send({
      type: 'insert.block',
      block: {_type: 'image', _key: insertedImageKey},
      placement: 'before',
      at: range(
        point(lastBlockKey, lastSpanKey, 0),
        point(lastBlockKey, lastSpanKey, 0),
      ),
    })

    await harness.expectDecoratedText('brave worlda new')
  })

  test("Scenario: a highlight from 'brave' in block 1 across an image moved after block 3 to 'new' in block 3", async () => {
    const keyGenerator = createTestKeyGenerator()
    const fixture = imageFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: fixture.value,
      range: range(
        point(fixture.firstBlockKey, fixture.firstSpanKey, 6),
        point(fixture.lastBlockKey, fixture.lastSpanKey, 5),
      ),
    })

    harness.editor.send({
      type: 'move.block',
      at: [{_key: fixture.imageKey}],
      to: [{_key: fixture.lastBlockKey}],
    })

    await harness.expectDecoratedText('brave worlda new')
  })

  test("Scenario: a highlight from 'brave' in block 1 to 'new' in block 3 gains a text block moved between its edges", async () => {
    // DECISION: A moved block landing between the surviving edges is inside the
    // highlight, consistent with preserving all text between those edges.
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const lastBlockKey = keyGenerator()
    const lastSpanKey = keyGenerator()
    const movedBlockKey = keyGenerator()
    const movedSpanKey = keyGenerator()
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'hello brave world'),
        acceptanceBlock(lastBlockKey, lastSpanKey, 'a new day'),
        acceptanceBlock(movedBlockKey, movedSpanKey, 'moved text'),
      ],
      range: range(
        point(firstBlockKey, firstSpanKey, 6),
        point(lastBlockKey, lastSpanKey, 5),
      ),
    })

    harness.editor.send({
      type: 'move.block',
      at: [{_key: movedBlockKey}],
      to: [{_key: lastBlockKey}],
    })

    await vi.waitFor(() => {
      expect(getTersePt(harness.editor.getSnapshot().context)).toEqual([
        'hello brave world',
        'moved text',
        'a new day',
      ])
    })
    await harness.expectDecoratedText('brave worldmoved texta new')
  })

  test("Scenario: a highlight from 'brave' in block 1 across the image to 'new' in block 3 shrinks after a partial selection is deleted", async () => {
    const keyGenerator = createTestKeyGenerator()
    const fixture = imageFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: fixture.value,
      range: range(
        point(fixture.firstBlockKey, fixture.firstSpanKey, 6),
        point(fixture.lastBlockKey, fixture.lastSpanKey, 5),
      ),
    })

    harness.editor.send({
      type: 'select',
      at: range(
        point(fixture.firstBlockKey, fixture.firstSpanKey, 12),
        point(fixture.lastBlockKey, fixture.lastSpanKey, 2),
      ),
    })
    harness.editor.send({type: 'delete', direction: 'forward'})

    await harness.expectDecoratedText('brave new')
  })

  test("Scenario: a highlight from 'brave' in block 1 across the image to 'new' in block 3 dies when the whole highlight is deleted", async () => {
    const keyGenerator = createTestKeyGenerator()
    const fixture = imageFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: fixture.value,
      range: range(
        point(fixture.firstBlockKey, fixture.firstSpanKey, 6),
        point(fixture.lastBlockKey, fixture.lastSpanKey, 5),
      ),
    })

    harness.editor.send({
      type: 'select',
      at: range(
        point(fixture.firstBlockKey, fixture.firstSpanKey, 6),
        point(fixture.lastBlockKey, fixture.lastSpanKey, 5),
      ),
    })
    harness.editor.send({type: 'delete', direction: 'forward'})

    await harness.expectDecoratedText(null)
  })

  test("Scenario: a highlight from 'brave' in block 1 across a pasted image to 'new' in block 3", async () => {
    const keyGenerator = createTestKeyGenerator()
    const firstBlockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const lastBlockKey = keyGenerator()
    const lastSpanKey = keyGenerator()
    const firstPastedBlockKey = keyGenerator()
    const firstPastedSpanKey = keyGenerator()
    const pastedImageKey = keyGenerator()
    const secondPastedBlockKey = keyGenerator()
    const secondPastedSpanKey = keyGenerator()
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: [
        acceptanceBlock(firstBlockKey, firstSpanKey, 'hello brave world'),
        acceptanceBlock(lastBlockKey, lastSpanKey, 'a new day'),
      ],
      range: range(
        point(firstBlockKey, firstSpanKey, 6),
        point(lastBlockKey, lastSpanKey, 5),
      ),
    })
    const at = range(
      point(firstBlockKey, firstSpanKey, 11),
      point(firstBlockKey, firstSpanKey, 11),
    )
    const dataTransfer = new DataTransfer()
    dataTransfer.setData(
      'application/x-portable-text',
      safeStringify([
        acceptanceBlock(firstPastedBlockKey, firstPastedSpanKey, 'one'),
        {_type: 'image', _key: pastedImageKey},
        acceptanceBlock(secondPastedBlockKey, secondPastedSpanKey, 'two'),
      ]),
    )
    harness.editor.send({type: 'select', at})
    harness.editor.send({
      type: 'clipboard.paste',
      originEvent: {dataTransfer},
      position: {selection: at},
    })

    await harness.expectDecoratedText('braveonetwo worlda new')
  })

  test("Scenario: a highlight from 'brave' before an image to 'new' after it survives Enter and Backspace at the image edges", async () => {
    const keyGenerator = createTestKeyGenerator()
    const fixture = imageFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: fixture.value,
      range: range(
        point(fixture.firstBlockKey, fixture.firstSpanKey, 6),
        point(fixture.lastBlockKey, fixture.lastSpanKey, 5),
      ),
    })

    select(
      harness.editor,
      point(fixture.firstBlockKey, fixture.firstSpanKey, 17),
    )
    harness.editor.send({type: 'insert.break'})
    await harness.expectDecoratedText('brave worlda new')
    select(harness.editor, point(fixture.lastBlockKey, fixture.lastSpanKey, 0))
    harness.editor.send({type: 'delete', direction: 'backward'})
    await harness.expectDecoratedText('brave worlda new')
  })

  test("Scenario: a highlight starting at the boundary after the image and ending at 'new' in block 3", async () => {
    const keyGenerator = createTestKeyGenerator()
    const fixture = imageFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: fixture.value,
      range: range(
        point(fixture.firstBlockKey, fixture.firstSpanKey, 17),
        point(fixture.lastBlockKey, fixture.lastSpanKey, 5),
      ),
    })

    harness.editor.send({
      type: 'move.block',
      at: [{_key: fixture.imageKey}],
      to: [{_key: fixture.firstBlockKey}],
    })

    await harness.expectDecoratedText('a new')
  })
})

describe('Range Decorations inside tables', () => {
  test.each(['prop', 'registered'] as const)(
    "Scenario: a highlight from 'ell' to 'text' inside one table cell follows typing ($kind)",
    async (kind) => {
      const keyGenerator = createTestKeyGenerator()
      const table = tableFixture(keyGenerator)
      const harness = await createBlockObjectDecorationHarness({
        keyGenerator,
        value: table.value,
        range: range(table.firstCellPoint(1), table.firstCellPoint(9)),
        kind,
      })

      insertText(harness.editor, table.firstCellPoint(4), 'X')

      await harness.expectDecoratedText('ellX text')
    },
  )

  test("Scenario: a highlight from 'one' in cell 1 to 'two' in cell 2 of the same row", async () => {
    const keyGenerator = createTestKeyGenerator()
    const table = tableFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: table.value,
      range: range(table.firstCellPoint(10), table.secondCellPoint(3)),
    })

    insertText(harness.editor, table.secondCellPoint(0), 'new ')

    await harness.expectDecoratedText('onenew two')
  })

  test("Scenario: a highlight from 'two' in row 1 to 'three' in row 2", async () => {
    const keyGenerator = createTestKeyGenerator()
    const table = tableFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: table.value,
      range: range(table.secondCellPoint(0), table.thirdCellPoint(5)),
    })

    insertText(harness.editor, table.thirdCellPoint(5), '!')

    await harness.expectDecoratedText('twothree')
  })

  test("Scenario: a highlight from 'before' before the table to 'one' in its first cell", async () => {
    const keyGenerator = createTestKeyGenerator()
    const table = tableFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: table.value,
      range: range(table.beforePoint(0), table.firstCellPoint(13)),
    })

    insertText(harness.editor, table.firstCellPoint(13), '!')

    await harness.expectDecoratedText('beforecell text one')
  })

  test("Scenario: a highlight from 'three' in the last table cell to 'after' after the table", async () => {
    const keyGenerator = createTestKeyGenerator()
    const table = tableFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: table.value,
      range: range(table.thirdCellPoint(0), table.afterPoint(5)),
    })

    insertText(harness.editor, table.afterPoint(5), '!')

    await harness.expectDecoratedText('threeoutsideafter')
  })

  test("Scenario: a highlight from 'two' in row 1 to 'three' in row 2 survives a row inserted inside and removed outside it", async () => {
    const keyGenerator = createTestKeyGenerator()
    const table = tableFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: table.value,
      range: range(table.secondCellPoint(0), table.thirdCellPoint(5)),
    })
    const row = tableRow(
      keyGenerator(),
      keyGenerator(),
      keyGenerator(),
      keyGenerator(),
      'middle',
    )

    harness.editor.send({
      type: 'apply',
      patches: [
        insert([row], 'before', [
          {_key: table.tableKey},
          'rows',
          {_key: table.secondRowKey},
        ]),
      ],
    })
    await harness.expectDecoratedText('twomiddlethree')
    harness.editor.send({
      type: 'apply',
      patches: [
        unset([{_key: table.tableKey}, 'rows', {_key: table.outsideRowKey}]),
      ],
    })
    await harness.expectDecoratedText('twomiddlethree')
  })

  test("Scenario: a highlight from 'ell' to 'one' in a table cell dies when the cell text is deleted", async () => {
    const keyGenerator = createTestKeyGenerator()
    const table = tableFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: table.value,
      range: range(table.firstCellPoint(1), table.firstCellPoint(13)),
    })

    harness.editor.send({
      type: 'select',
      at: range(table.firstCellPoint(0), table.firstCellPoint(13)),
    })
    harness.editor.send({type: 'delete', direction: 'forward'})

    await harness.expectDecoratedText(null)
  })

  // `@portabletext/steps` moves a range end in a removed node to the next span instead of shrinking the range inward
  test.fails("Scenario: a highlight from 'before' before the table to 'two' in a cell shrinks when the whole table is deleted", async () => {
    const keyGenerator = createTestKeyGenerator()
    const table = tableFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: table.value,
      range: range(table.beforePoint(0), table.secondCellPoint(3)),
    })

    harness.editor.send({type: 'delete.block', at: [{_key: table.tableKey}]})

    await vi.waitFor(() => {
      expect(harness.getRange()).toEqual(
        range(table.beforePoint(0), table.beforePoint(6)),
      )
    })
    await harness.expectDecoratedText('before')
  })

  test("Scenario: a highlight from 'ell' to 'one' in a table cell survives Enter and Backspace at its edges", async () => {
    const keyGenerator = createTestKeyGenerator()
    const table = tableFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: table.value,
      range: range(table.firstCellPoint(1), table.firstCellPoint(13)),
    })

    select(harness.editor, table.firstCellPoint(1))
    harness.editor.send({type: 'insert.break'})
    await harness.expectDecoratedText('ell text one')
    select(harness.editor, table.firstCellPoint(0))
    harness.editor.send({type: 'delete', direction: 'backward'})
    await harness.expectDecoratedText('ell text one')
  })

  test("Scenario: a remote image deletion preserves a highlight from 'brave' to 'new'", async () => {
    const keyGenerator = createTestKeyGenerator()
    const fixture = imageFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: fixture.value,
      range: range(
        point(fixture.firstBlockKey, fixture.firstSpanKey, 6),
        point(fixture.lastBlockKey, fixture.lastSpanKey, 5),
      ),
    })

    remote(harness.editor, [unset([{_key: fixture.imageKey}])])

    await harness.expectDecoratedText('brave worlda new')
  })

  test("Scenario: a remote row insertion preserves a highlight from 'two' in row 1 to 'three' in row 2", async () => {
    const keyGenerator = createTestKeyGenerator()
    const table = tableFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: table.value,
      range: range(table.secondCellPoint(0), table.thirdCellPoint(5)),
    })

    remote(harness.editor, [
      insert(
        [
          tableRow(
            keyGenerator(),
            keyGenerator(),
            keyGenerator(),
            keyGenerator(),
            'remote',
          ),
        ],
        'before',
        [{_key: table.tableKey}, 'rows', {_key: table.secondRowKey}],
      ),
    ])

    await harness.expectDecoratedText('tworemotethree')
  })

  test("Scenario: remote cross-cell typing preserves a highlight from 'one' in cell 1 to 'two' in cell 2", async () => {
    const keyGenerator = createTestKeyGenerator()
    const table = tableFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: table.value,
      range: range(table.firstCellPoint(10), table.secondCellPoint(3)),
    })

    remote(harness.editor, [
      diffMatchPatch('cell text one', 'cell text onXe', [
        ...table.firstCellPoint(0).path,
        'text',
      ]),
    ])

    await harness.expectDecoratedText('onXetwo')
  })

  // `@portabletext/steps` moves a range end in a removed node to the next span instead of shrinking the range inward
  test.fails("Scenario: a remote table deletion shrinks a highlight from 'before' to 'two' to its surviving text", async () => {
    const keyGenerator = createTestKeyGenerator()
    const table = tableFixture(keyGenerator)
    const harness = await createBlockObjectDecorationHarness({
      keyGenerator,
      value: table.value,
      range: range(table.beforePoint(0), table.secondCellPoint(3)),
    })

    remote(harness.editor, [unset([{_key: table.tableKey}])])

    await vi.waitFor(() => {
      expect(harness.getRange()).toEqual(
        range(table.beforePoint(0), table.beforePoint(6)),
      )
    })
    await harness.expectDecoratedText('before')
  })
})

function updateRestorableRangeDecorations({
  rangeDecorations,
  details,
}: {
  rangeDecorations: Array<RangeDecoration>
  details: RangeDecorationOnMovedDetails
}) {
  if (rangeDecorations.length === 0 && details.newSelection) {
    return [{...details.rangeDecoration, selection: details.newSelection}]
  }
  return updateRangeDecorations({rangeDecorations, details})
}

function multiSpanBlock(
  blockKey: string,
  spans: Array<[key: string, text: string, marks?: Array<string>]>,
): PortableTextBlock {
  return {
    _type: 'block',
    _key: blockKey,
    style: 'normal',
    children: spans.map(([key, text, marks]) => ({
      _type: 'span',
      _key: key,
      text,
      marks: marks ?? [],
    })),
    markDefs: [],
  }
}

async function createMovingRangeDecorationHarness(args: {
  keyGenerator: ReturnType<typeof createTestKeyGenerator>
  initialValue: Array<PortableTextBlock>
  selection: ReturnType<typeof acceptanceSelection>
  schemaDefinition?: NonNullable<
    Parameters<typeof createTestEditor>[0]
  >['schemaDefinition']
}) {
  let rangeDecorations: Array<RangeDecoration> = [
    {
      component: ({children}) => (
        <span data-testid="split-merge-decoration">{children}</span>
      ),
      payload: {id: 'split-merge'},
      selection: args.selection,
      onMoved: (details) => {
        rangeDecorations = updateRestorableRangeDecorations({
          rangeDecorations,
          details,
        })
      },
    },
  ]
  const result = await createTestEditor({
    keyGenerator: args.keyGenerator,
    initialValue: args.initialValue,
    editableProps: {rangeDecorations},
    schemaDefinition: args.schemaDefinition,
  })

  return {
    ...result,
    getSelection: () => rangeDecorations[0]?.selection,
    rerender: () =>
      result.rerender({
        initialValue: result.editor.getSnapshot().context.value,
        editableProps: {rangeDecorations},
      }),
  }
}

function splitBlock(
  editor: Editor,
  blockKey: string,
  spanKey: string,
  offset: number,
) {
  editor.send({
    type: 'select',
    at: acceptanceSelection(
      blockKey,
      spanKey,
      offset,
      blockKey,
      spanKey,
      offset,
    ),
  })
  editor.send({type: 'insert.break'})
}

function deleteAt(
  editor: Editor,
  blockKey: string,
  spanKey: string,
  offset: number,
  direction: 'backward' | 'forward',
) {
  editor.send({
    type: 'select',
    at: acceptanceSelection(
      blockKey,
      spanKey,
      offset,
      blockKey,
      spanKey,
      offset,
    ),
  })
  editor.send({type: 'delete', direction})
}

const blockObjectSchemaDefinition = defineSchema({
  blockObjects: [
    {name: 'image'},
    {
      name: 'table',
      fields: [
        {
          name: 'rows',
          type: 'array',
          of: [
            {
              name: 'row',
              type: 'object',
              fields: [
                {
                  name: 'cells',
                  type: 'array',
                  of: [
                    {
                      name: 'cell',
                      type: 'object',
                      fields: [
                        {
                          name: 'content',
                          type: 'array',
                          of: [{type: 'block'}, {type: 'image'}],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
})

const tableContainers = [
  defineContainer({type: 'table', arrayField: 'rows'}),
  defineContainer({type: 'row', arrayField: 'cells'}),
  defineContainer({type: 'cell', arrayField: 'content'}),
]

function imageFixture(keyGenerator: () => string) {
  const firstBlockKey = keyGenerator()
  const firstSpanKey = keyGenerator()
  const imageKey = keyGenerator()
  const lastBlockKey = keyGenerator()
  const lastSpanKey = keyGenerator()
  return {
    firstBlockKey,
    firstSpanKey,
    imageKey,
    lastBlockKey,
    lastSpanKey,
    value: [
      acceptanceBlock(firstBlockKey, firstSpanKey, 'hello brave world'),
      {_type: 'image', _key: imageKey},
      acceptanceBlock(lastBlockKey, lastSpanKey, 'a new day'),
    ],
  }
}

function tableFixture(keyGenerator: () => string) {
  const beforeBlockKey = keyGenerator()
  const beforeSpanKey = keyGenerator()
  const tableKey = keyGenerator()
  const firstRowKey = keyGenerator()
  const firstCellKey = keyGenerator()
  const firstCellBlockKey = keyGenerator()
  const firstCellSpanKey = keyGenerator()
  const secondCellKey = keyGenerator()
  const secondCellBlockKey = keyGenerator()
  const secondCellSpanKey = keyGenerator()
  const secondRowKey = keyGenerator()
  const thirdCellKey = keyGenerator()
  const thirdCellBlockKey = keyGenerator()
  const thirdCellSpanKey = keyGenerator()
  const outsideRowKey = keyGenerator()
  const outsideCellKey = keyGenerator()
  const outsideBlockKey = keyGenerator()
  const outsideSpanKey = keyGenerator()
  const afterBlockKey = keyGenerator()
  const afterSpanKey = keyGenerator()

  return {
    tableKey,
    secondRowKey,
    outsideRowKey,
    beforePoint: (offset: number) =>
      point(beforeBlockKey, beforeSpanKey, offset),
    afterPoint: (offset: number) => point(afterBlockKey, afterSpanKey, offset),
    firstCellPoint: (offset: number) =>
      cellPoint(
        tableKey,
        firstRowKey,
        firstCellKey,
        firstCellBlockKey,
        firstCellSpanKey,
        offset,
      ),
    secondCellPoint: (offset: number) =>
      cellPoint(
        tableKey,
        firstRowKey,
        secondCellKey,
        secondCellBlockKey,
        secondCellSpanKey,
        offset,
      ),
    thirdCellPoint: (offset: number) =>
      cellPoint(
        tableKey,
        secondRowKey,
        thirdCellKey,
        thirdCellBlockKey,
        thirdCellSpanKey,
        offset,
      ),
    value: [
      acceptanceBlock(beforeBlockKey, beforeSpanKey, 'before'),
      {
        _type: 'table',
        _key: tableKey,
        rows: [
          {
            _type: 'row',
            _key: firstRowKey,
            cells: [
              {
                _type: 'cell',
                _key: firstCellKey,
                content: [
                  acceptanceBlock(
                    firstCellBlockKey,
                    firstCellSpanKey,
                    'cell text one',
                  ),
                ],
              },
              {
                _type: 'cell',
                _key: secondCellKey,
                content: [
                  acceptanceBlock(secondCellBlockKey, secondCellSpanKey, 'two'),
                ],
              },
            ],
          },
          tableRow(
            secondRowKey,
            thirdCellKey,
            thirdCellBlockKey,
            thirdCellSpanKey,
            'three',
          ),
          tableRow(
            outsideRowKey,
            outsideCellKey,
            outsideBlockKey,
            outsideSpanKey,
            'outside',
          ),
        ],
      },
      acceptanceBlock(afterBlockKey, afterSpanKey, 'after'),
    ],
  }
}

function tableRow(
  rowKey: string,
  cellKey: string,
  blockKey: string,
  spanKey: string,
  text: string,
) {
  return {
    _type: 'row',
    _key: rowKey,
    cells: [
      {
        _type: 'cell',
        _key: cellKey,
        content: [acceptanceBlock(blockKey, spanKey, text)],
      },
    ],
  }
}

type TestPoint = {path: Path; offset: number}

function point(blockKey: string, spanKey: string, offset: number): TestPoint {
  return {
    path: [{_key: blockKey}, 'children' as const, {_key: spanKey}],
    offset,
  }
}

function cellPoint(
  tableKey: string,
  rowKey: string,
  cellKey: string,
  blockKey: string,
  spanKey: string,
  offset: number,
): TestPoint {
  return {
    path: [
      {_key: tableKey},
      'rows' as const,
      {_key: rowKey},
      'cells' as const,
      {_key: cellKey},
      'content' as const,
      {_key: blockKey},
      'children' as const,
      {_key: spanKey},
    ],
    offset,
  }
}

function range(anchor: TestPoint, focus: TestPoint) {
  return {anchor, focus}
}

async function createBlockObjectDecorationHarness(args: {
  keyGenerator: ReturnType<typeof createTestKeyGenerator>
  value: Array<PortableTextBlock>
  range: ReturnType<typeof range>
  kind?: 'prop' | 'registered'
}) {
  let rangeDecorations: Array<RangeDecoration> = [
    {
      component: ({children}) => (
        <span data-testid="block-object-decoration">{children}</span>
      ),
      payload: {id: 'block-object'},
      selection: args.range,
      onMoved: (details) => {
        rangeDecorations = updateRangeDecorations({rangeDecorations, details})
      },
    },
  ]
  const result = await createTestEditor({
    keyGenerator: args.keyGenerator,
    schemaDefinition: blockObjectSchemaDefinition,
    initialValue: args.value,
    editableProps: args.kind === 'registered' ? undefined : {rangeDecorations},
    children: <NodePlugin nodes={tableContainers} />,
  })
  const registration =
    args.kind === 'registered'
      ? result.editor.registerDecorations({
          decorations: [
            {
              id: 'block-object',
              type: 'range',
              range: args.range,
              render: ({children}) => (
                <span data-testid="block-object-decoration">{children}</span>
              ),
            },
          ],
        })
      : undefined

  return {
    ...result,
    getRange: () =>
      registration?.getDecorations()[0]?.range ??
      rangeDecorations[0]?.selection,
    expectDecoratedText: async (expected: string | null) => {
      if (registration === undefined) {
        await result.rerender({
          initialValue: result.editor.getSnapshot().context.value,
          editableProps: {rangeDecorations},
          children: <NodePlugin nodes={tableContainers} />,
        })
      }
      await vi.waitFor(() => {
        const text = Array.from(
          document.querySelectorAll('[data-testid="block-object-decoration"]'),
        )
          .map((element) => element.textContent)
          .join('')
          .replaceAll('﻿', '')
        expect(text === '' ? null : text).toEqual(expected)
      })
    },
  }
}

function select(editor: Editor, at: TestPoint) {
  editor.send({type: 'select', at: range(at, at)})
}

function insertText(editor: Editor, at: TestPoint, text: string) {
  select(editor, at)
  editor.send({type: 'insert.text', text})
}

function remote(
  editor: Editor,
  patches: Array<
    | ReturnType<typeof unset>
    | ReturnType<typeof insert>
    | ReturnType<typeof diffMatchPatch>
  >,
) {
  editor.send({
    type: 'apply',
    patches: patches.map((patch) => ({...patch, origin: 'remote' as const})),
  })
}

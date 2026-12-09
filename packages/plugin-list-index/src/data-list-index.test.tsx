import type {Editor, TextBlockRenderProps} from '@portabletext/editor'
import {
  defineContainer,
  defineTextBlock,
  EditorProvider,
  PortableTextEditable,
} from '@portabletext/editor'
import {EditorRefPlugin, NodePlugin} from '@portabletext/editor/plugins'
import {defineSchema, type PortableTextBlock} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {createRef} from 'react'
import {describe, expect, test, vi} from 'vitest'
import {render} from 'vitest-browser-react'
import {ListIndexProvider, useListIndex} from './plugin.list-index'

/**
 * Pins the consumer story end-to-end: a `defineTextBlock` render in the new
 * pipeline uses `useListIndex` to reproduce the `data-list-index` attribute
 * the engine's default text-block render emits in the legacy pipeline. This
 * is the exact shape Sanity's catch-all text-block render uses.
 */
describe('data-list-index in the new render pipeline', () => {
  test('Scenario: list items nested in a container number within their own array', async () => {
    await renderEditorWithListIndexRender(
      [
        {
          _type: 'callout',
          _key: 'cal1',
          content: [
            {
              _type: 'block',
              _key: 'a0',
              children: [
                {_type: 'span', _key: 'a0-span', text: 'a0', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
            {
              _type: 'block',
              _key: 'a1',
              children: [
                {_type: 'span', _key: 'a1-span', text: 'a1', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
            {
              _type: 'block',
              _key: 'a2',
              children: [
                {_type: 'span', _key: 'a2-span', text: 'a2', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
          ],
        } as unknown as PortableTextBlock,
        {
          _type: 'callout',
          _key: 'cal2',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [
                {_type: 'span', _key: 'b0-span', text: 'b0', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [
                {_type: 'span', _key: 'b1-span', text: 'b1', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
          ],
        } as unknown as PortableTextBlock,
      ],
      {
        schemaDefinition: defineSchema({
          lists: [{name: 'bullet'}, {name: 'number'}],
          blockObjects: [
            {
              name: 'callout',
              fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
            },
          ],
        }),
        nodes: [
          defineTextBlock({
            type: '*',
            render: (props) => <TextBlockWithListIndex {...props} />,
          }),
          defineContainer({type: 'callout', arrayField: 'content'}),
        ],
      },
    )

    // Each callout's content numbers within its own array; the second
    // callout's list restarts at 1.
    await vi.waitFor(() => {
      expect(
        document.querySelector('[data-testid="text-block-a0"]'),
      ).not.toBeNull()
      expect(
        document.querySelector('[data-testid="text-block-a1"]'),
      ).not.toBeNull()
      expect(
        document.querySelector('[data-testid="text-block-a2"]'),
      ).not.toBeNull()
      expect(
        document.querySelector('[data-testid="text-block-b0"]'),
      ).not.toBeNull()
      expect(
        document.querySelector('[data-testid="text-block-b1"]'),
      ).not.toBeNull()
      expect({
        a0: document
          .querySelector('[data-testid="text-block-a0"]')
          ?.getAttribute('data-list-index'),
        a1: document
          .querySelector('[data-testid="text-block-a1"]')
          ?.getAttribute('data-list-index'),
        a2: document
          .querySelector('[data-testid="text-block-a2"]')
          ?.getAttribute('data-list-index'),
        b0: document
          .querySelector('[data-testid="text-block-b0"]')
          ?.getAttribute('data-list-index'),
        b1: document
          .querySelector('[data-testid="text-block-b1"]')
          ?.getAttribute('data-list-index'),
      }).toEqual({a0: '1', a1: '2', a2: '3', b0: '1', b1: '2'})
    })
  })

  test('Scenario: a deep edit inside a container re-numbers that container', async () => {
    const editor = await renderEditorWithListIndexRender(
      [
        {
          _type: 'callout',
          _key: 'cal1',
          content: [
            {
              _type: 'block',
              _key: 'a0',
              children: [
                {_type: 'span', _key: 'a0-span', text: 'a0', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
            {
              _type: 'block',
              _key: 'a1',
              children: [
                {_type: 'span', _key: 'a1-span', text: 'a1', marks: []},
              ],
              markDefs: [],
              style: 'normal',
              listItem: 'number',
              level: 1,
            },
          ],
        } as unknown as PortableTextBlock,
      ],
      {
        schemaDefinition: defineSchema({
          lists: [{name: 'bullet'}, {name: 'number'}],
          blockObjects: [
            {
              name: 'callout',
              fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
            },
          ],
        }),
        nodes: [
          defineTextBlock({
            type: '*',
            render: (props) => <TextBlockWithListIndex {...props} />,
          }),
          defineContainer({type: 'callout', arrayField: 'content'}),
        ],
      },
    )

    await vi.waitFor(() => {
      expect(
        document.querySelector('[data-testid="text-block-a0"]'),
      ).not.toBeNull()
      expect(
        document.querySelector('[data-testid="text-block-a1"]'),
      ).not.toBeNull()
      expect({
        a0: document
          .querySelector('[data-testid="text-block-a0"]')
          ?.getAttribute('data-list-index'),
        a1: document
          .querySelector('[data-testid="text-block-a1"]')
          ?.getAttribute('data-list-index'),
      }).toEqual({a0: '1', a1: '2'})
    })

    // Split the first list item inside the callout (Enter mid-text). This is
    // a deep op (path inside `content`); the old `path.length > 2` gate
    // skipped it, so the new sibling shifted `a1` would never re-number.
    editor.send({type: 'focus'})
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: 'cal1'},
            'content',
            {_key: 'a0'},
            'children',
            {_key: 'a0-span'},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: 'cal1'},
            'content',
            {_key: 'a0'},
            'children',
            {_key: 'a0-span'},
          ],
          offset: 1,
        },
      },
    })
    editor.send({type: 'insert.break'})

    // A new list item now sits between `a0` and `a1`, so `a1` becomes the
    // third item.
    await vi.waitFor(() => {
      expect(
        document.querySelector('[data-testid="text-block-a0"]'),
      ).not.toBeNull()
      expect(
        document.querySelector('[data-testid="text-block-a1"]'),
      ).not.toBeNull()
      expect({
        a0: document
          .querySelector('[data-testid="text-block-a0"]')
          ?.getAttribute('data-list-index'),
        a1: document
          .querySelector('[data-testid="text-block-a1"]')
          ?.getAttribute('data-list-index'),
      }).toEqual({a0: '1', a1: '3'})
    })
  })
})

test('Scenario: A registered text-block render reproduces `data-list-index`', async () => {
  const editor = await renderEditorWithListIndexRender(
    [
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 'b0-span', text: 'b0', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 'b1-span', text: 'b1', marks: []}],
        markDefs: [],
        style: 'normal',
        listItem: 'number',
        level: 1,
      },
      {
        _type: 'block',
        _key: 'b2',
        children: [{_type: 'span', _key: 'b2-span', text: 'b2', marks: []}],
        markDefs: [],
        style: 'normal',
        listItem: 'number',
        level: 1,
      },
    ],
    {
      schemaDefinition: defineSchema({
        lists: [{name: 'bullet'}, {name: 'number'}],
      }),
      nodes: [
        defineTextBlock({
          type: '*',
          render: (props) => <TextBlockWithListIndex {...props} />,
        }),
      ],
    },
  )

  await vi.waitFor(() => {
    expect(
      document.querySelector('[data-testid="text-block-b0"]'),
    ).not.toBeNull()
    expect(
      document.querySelector('[data-testid="text-block-b1"]'),
    ).not.toBeNull()
    expect(
      document.querySelector('[data-testid="text-block-b2"]'),
    ).not.toBeNull()
    expect({
      b0: document
        .querySelector('[data-testid="text-block-b0"]')
        ?.getAttribute('data-list-index'),
      b1: document
        .querySelector('[data-testid="text-block-b1"]')
        ?.getAttribute('data-list-index'),
      b2: document
        .querySelector('[data-testid="text-block-b2"]')
        ?.getAttribute('data-list-index'),
    }).toEqual({b0: null, b1: '1', b2: '2'})
  })

  editor.send({
    type: 'apply',
    patches: [
      {
        type: 'insert',
        items: [
          {
            _type: 'block',
            _key: 'b3',
            children: [{_type: 'span', _key: 'b3-span', text: 'b3', marks: []}],
            markDefs: [],
            style: 'normal',
            listItem: 'number',
            level: 1,
          },
        ],
        position: 'before',
        path: [{_key: 'b1'}],
      },
    ],
  })

  await vi.waitFor(() => {
    expect(
      document.querySelector('[data-testid="text-block-b0"]'),
    ).not.toBeNull()
    expect(
      document.querySelector('[data-testid="text-block-b3"]'),
    ).not.toBeNull()
    expect(
      document.querySelector('[data-testid="text-block-b1"]'),
    ).not.toBeNull()
    expect(
      document.querySelector('[data-testid="text-block-b2"]'),
    ).not.toBeNull()
    expect({
      b0: document
        .querySelector('[data-testid="text-block-b0"]')
        ?.getAttribute('data-list-index'),
      b3: document
        .querySelector('[data-testid="text-block-b3"]')
        ?.getAttribute('data-list-index'),
      b1: document
        .querySelector('[data-testid="text-block-b1"]')
        ?.getAttribute('data-list-index'),
      b2: document
        .querySelector('[data-testid="text-block-b2"]')
        ?.getAttribute('data-list-index'),
    }).toEqual({b0: null, b3: '1', b1: '2', b2: '3'})
  })
})

function TextBlockWithListIndex(props: TextBlockRenderProps) {
  // The registered render returns this component rather than calling hooks
  // directly: the engine invokes `render` as a plain function, so hooks
  // belong in a component the render returns.
  const listIndex = useListIndex(props.path)

  return (
    <div
      {...props.attributes}
      data-testid={`text-block-${props.node._key}`}
      {...(listIndex === undefined ? {} : {'data-list-index': listIndex})}
    >
      {props.children}
    </div>
  )
}

/**
 * Hand-rolled render instead of `createTestEditor`: the harness mounts
 * `children` as siblings after `PortableTextEditable`, but this test needs
 * `ListIndexProvider` to wrap the editable so the registered render's
 * component can read the context.
 */
async function renderEditorWithListIndexRender(
  initialValue: Array<PortableTextBlock>,
  options: {
    schemaDefinition: ReturnType<typeof defineSchema>
    nodes: Parameters<typeof NodePlugin>[0]['nodes']
  },
): Promise<Editor> {
  const editorRef = createRef<Editor>()

  await render(
    <EditorProvider
      initialConfig={{
        schemaDefinition: options.schemaDefinition,
        initialValue,
        keyGenerator: createTestKeyGenerator(),
      }}
    >
      <EditorRefPlugin ref={editorRef} />
      <NodePlugin nodes={options.nodes} />
      <ListIndexProvider>
        <PortableTextEditable />
      </ListIndexProvider>
    </EditorProvider>,
  )

  await vi.waitFor(() => {
    expect(editorRef.current).not.toBeNull()
  })

  return editorRef.current as Editor
}

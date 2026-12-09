import {defineContainer, type Path} from '@portabletext/editor'
import {createTestEditor} from '@portabletext/editor/test/vitest'
import {defineSchema, type PortableTextBlock} from '@portabletext/schema'
import {describe, expect, test, vi} from 'vitest'
import {page} from 'vitest/browser'
import {ListIndexProvider, useListIndex} from './plugin.list-index'

describe(ListIndexProvider.name, () => {
  test('Scenario: Indices are correct on first render', async () => {
    await createTestEditor({
      schemaDefinition: defineSchema({
        lists: [{name: 'bullet'}, {name: 'number'}],
      }),
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [
            {_type: 'span', _key: 'b0-span', text: 'intro', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'b1',
          children: [{_type: 'span', _key: 'b1-span', text: 'one', marks: []}],
          markDefs: [],
          style: 'normal',
          listItem: 'number',
          level: 1,
        },
        {
          _type: 'block',
          _key: 'b2',
          children: [{_type: 'span', _key: 'b2-span', text: 'two', marks: []}],
          markDefs: [],
          style: 'normal',
          listItem: 'number',
          level: 1,
        },
      ],
      children: probes(['b0', 'b1', 'b2'], () => {}),
    })

    await vi.waitFor(() => {
      expect(page.getByTestId('probe-b0').element().textContent).toBe('none')
      expect(page.getByTestId('probe-b1').element().textContent).toBe('1')
      expect(page.getByTestId('probe-b2').element().textContent).toBe('2')
    })
  })

  test('Scenario: Typing inside a list item does not move indices', async () => {
    const renders: Array<string> = []
    const {editor} = await createTestEditor({
      schemaDefinition: defineSchema({
        lists: [{name: 'bullet'}, {name: 'number'}],
      }),
      initialValue: [
        {
          _type: 'block',
          _key: 'b1',
          children: [{_type: 'span', _key: 'b1-span', text: 'one', marks: []}],
          markDefs: [],
          style: 'normal',
          listItem: 'number',
          level: 1,
        },
        {
          _type: 'block',
          _key: 'b2',
          children: [{_type: 'span', _key: 'b2-span', text: 'two', marks: []}],
          markDefs: [],
          style: 'normal',
          listItem: 'number',
          level: 1,
        },
      ],
      children: probes(['b1', 'b2'], (blockKey) => renders.push(blockKey)),
    })

    await vi.waitFor(() => {
      expect(page.getByTestId('probe-b2').element().textContent).toBe('2')
    })
    renders.length = 0

    editor.send({type: 'focus'})
    editor.send({type: 'insert.text', text: ' more'})

    await vi.waitFor(() => {
      const snapshot = editor.getSnapshot()
      expect(JSON.stringify(snapshot.context.value)).toContain(' more')
    })

    expect(page.getByTestId('probe-b1').element().textContent).toBe('1')
    expect(page.getByTestId('probe-b2').element().textContent).toBe('2')
    expect(renders).toEqual([])
  })

  test('Scenario: Registering a container rebuilds indices after normalization repairs its list item', async () => {
    const {editor} = await createTestEditor({
      schemaDefinition: defineSchema({
        lists: [{name: 'number'}],
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'callout',
          _key: 'callout',
          content: [
            {
              _type: 'block',
              _key: 'nested',
              listItem: 'number',
              level: 1,
            },
          ],
        } as unknown as PortableTextBlock,
      ],
      children: (
        <ListIndexProvider>
          <ListIndexPathProbe
            path={[{_key: 'callout'}, 'content', {_key: 'nested'}]}
          />
        </ListIndexProvider>
      ),
    })

    await vi.waitFor(() => {
      expect(page.getByTestId('path-probe').element().textContent).toBe('none')
    })

    editor.registerNode({
      node: defineContainer({type: 'callout', arrayField: 'content'}),
    })

    await vi.waitFor(() => {
      expect(page.getByTestId('path-probe').element().textContent).toBe('1')
    })
  })
})

test('Scenario: Emptying the value removes indices', async () => {
  const {editor} = await createTestEditor({
    schemaDefinition: defineSchema({
      lists: [{name: 'bullet'}, {name: 'number'}],
    }),
    initialValue: [
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 'b1-span', text: 'one', marks: []}],
        markDefs: [],
        style: 'normal',
        listItem: 'number',
        level: 1,
      },
    ],
    children: probes(['b1'], () => {}),
  })

  await vi.waitFor(() => {
    expect(page.getByTestId('probe-b1').element().textContent).toBe('1')
  })

  editor.send({type: 'apply', patches: [{type: 'unset', path: [{_key: 'b1'}]}]})

  await vi.waitFor(() => {
    expect(page.getByTestId('probe-b1').element().textContent).toBe('none')
  })
})

test('Scenario: A structural change shifts indices, and only changed paths re-render', async () => {
  const renders: Array<string> = []
  const {editor} = await createTestEditor({
    schemaDefinition: defineSchema({
      lists: [{name: 'bullet'}, {name: 'number'}],
    }),
    initialValue: [
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 'b0-span', text: 'intro', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 'b1-span', text: 'one', marks: []}],
        markDefs: [],
        style: 'normal',
        listItem: 'number',
        level: 1,
      },
      {
        _type: 'block',
        _key: 'b2',
        children: [{_type: 'span', _key: 'b2-span', text: 'two', marks: []}],
        markDefs: [],
        style: 'normal',
        listItem: 'number',
        level: 1,
      },
    ],
    children: probes(['b0', 'b1', 'b2'], (blockKey) => renders.push(blockKey)),
  })

  await vi.waitFor(() => {
    expect(page.getByTestId('probe-b2').element().textContent).toBe('2')
  })
  renders.length = 0

  editor.send({
    type: 'apply',
    patches: [
      {
        type: 'insert',
        items: [
          {
            _type: 'block',
            _key: 'b3',
            children: [
              {_type: 'span', _key: 'b3-span', text: 'zero', marks: []},
            ],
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
    expect(page.getByTestId('probe-b1').element().textContent).toBe('2')
    expect(page.getByTestId('probe-b2').element().textContent).toBe('3')
  })

  expect(renders).not.toContain('b0')

  expect(renders.filter((blockKey) => blockKey === 'b1')).toHaveLength(1)
  expect(renders.filter((blockKey) => blockKey === 'b2')).toHaveLength(1)
})

function probes(
  probeKeys: Array<string>,
  onRender: (blockKey: string) => void,
) {
  return (
    <ListIndexProvider>
      {probeKeys.map((blockKey) => (
        <ListIndexProbe
          key={blockKey}
          blockKey={blockKey}
          onRender={onRender}
        />
      ))}
    </ListIndexProvider>
  )
}

function ListIndexProbe(props: {
  blockKey: string
  onRender: (blockKey: string) => void
}) {
  const path: Path = [{_key: props.blockKey}]
  const listIndex = useListIndex(path)
  props.onRender(props.blockKey)
  return (
    <div data-testid={`probe-${props.blockKey}`}>
      {listIndex === undefined ? 'none' : listIndex}
    </div>
  )
}

function ListIndexPathProbe(props: {path: Path}) {
  const listIndex = useListIndex(props.path)
  return <div data-testid="path-probe">{listIndex ?? 'none'}</div>
}

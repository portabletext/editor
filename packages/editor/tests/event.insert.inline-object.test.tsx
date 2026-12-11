import {defineSchema, type PortableTextTextBlock} from '@portabletext/schema'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {page, userEvent} from 'vitest/browser'
import type {EditorEmittedEvent} from '../src'
import {EventListenerPlugin} from '../src/plugins/plugin.event-listener'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'
import {isKeyedSegment} from '../src/utils'

const calloutContainer = defineContainer({
  type: 'callout',
  arrayField: 'content',
  render: ({attributes, children}) => (
    <div data-testid="callout" {...attributes}>
      {children}
    </div>
  ),
})

describe('event.insert.inline object', () => {
  test('Scenario: Inserting inline object without any initial fields', async () => {
    const {editor, locator} = await createTestEditor({
      schemaDefinition: defineSchema({
        inlineObjects: [
          {
            name: 'stock ticker',
            fields: [{type: 'string', name: 'symbol'}],
          },
        ],
      }),
    })

    await userEvent.click(locator)

    editor.send({
      type: 'insert.inline object',
      inlineObject: {name: 'stock ticker', value: {}},
    })

    await vi.waitFor(() => {
      expect({
        value: editor.getSnapshot().context.value,
        selection: editor.getSnapshot().context.selection,
      }).toEqual({
        value: [
          {
            _key: 'k0',
            _type: 'block',
            children: [
              {_key: 'k1', _type: 'span', text: '', marks: []},
              {_key: 'k2', _type: 'stock ticker'},
              {_key: 'k3', _type: 'span', text: '', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
        selection: {
          anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k2'}], offset: 0},
          focus: {path: [{_key: 'k0'}, 'children', {_key: 'k2'}], offset: 0},
          backward: false,
        },
      })
    })

    expect(
      Object.keys(
        (editor.getSnapshot().context.value![0] as PortableTextTextBlock)
          .children[1]!,
      ),
    ).toEqual(['_key', '_type'])
  })

  test('Scenario: Inserting an inline object as the first edit in an empty container field brackets it with spans', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [
          {
            name: 'stock ticker',
            fields: [{type: 'string', name: 'symbol'}],
          },
        ],
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      }),
      initialValue: [{_type: 'callout', _key: calloutKey, content: []}],
      children: <NodePlugin nodes={[calloutContainer]} />,
    })

    const calloutElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="callout"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(calloutElement)

    editor.send({
      type: 'insert.inline object',
      inlineObject: {name: 'stock ticker', value: {}},
    })

    await vi.waitFor(() => {
      expect({
        value: editor.getSnapshot().context.value,
        selection: editor.getSnapshot().context.selection,
      }).toEqual({
        value: [
          {
            _type: 'callout',
            _key: 'k0',
            content: [
              {
                _type: 'block',
                _key: 'k3',
                children: [
                  {_type: 'span', _key: 'k4', text: '', marks: []},
                  {_type: 'stock ticker', _key: 'k5'},
                  {_type: 'span', _key: 'k6', text: '', marks: []},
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
              {_key: 'k0'},
              'content',
              {_key: 'k3'},
              'children',
              {_key: 'k5'},
            ],
            offset: 0,
          },
          focus: {
            path: [
              {_key: 'k0'},
              'content',
              {_key: 'k3'},
              'children',
              {_key: 'k5'},
            ],
            offset: 0,
          },
          backward: false,
        },
      })
    })
  })

  test('Scenario: Inserting and focusing inline object', async () => {
    const focusEvents: Array<EditorEmittedEvent> = []

    let resolveInitialSelection: () => void
    const initialSelectionPromise = new Promise<void>((resolve) => {
      resolveInitialSelection = resolve
    })

    let resolveInlineObjectSelection: () => void
    const inlineObjectSelectionPromise = new Promise<void>((resolve) => {
      resolveInlineObjectSelection = resolve
    })
    const {editor, locator} = await createTestEditor({
      children: (
        <>
          <button
            data-testid="insert-stock-ticker"
            type="button"
            onClick={() => {
              editor.send({
                type: 'insert.inline object',
                inlineObject: {
                  name: 'stock ticker',
                  value: {
                    symbol: 'AAPL',
                  },
                },
              })
              editor.send({
                type: 'focus',
              })
            }}
          >
            Insert stock ticker
          </button>
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'focused') {
                focusEvents.push(event)
              }

              if (event.type === 'selection') {
                const childSegment = event.selection?.focus.path.at(2)

                if (
                  childSegment &&
                  isKeyedSegment(childSegment) &&
                  childSegment._key === 'k1'
                ) {
                  resolveInitialSelection()
                }

                if (
                  childSegment &&
                  isKeyedSegment(childSegment) &&
                  childSegment._key === 'k2'
                ) {
                  resolveInlineObjectSelection()
                }
              }
            }}
          />
        </>
      ),
      schemaDefinition: defineSchema({
        inlineObjects: [
          {
            name: 'stock ticker',
            fields: [{type: 'string', name: 'symbol'}],
          },
        ],
      }),
    })

    const insertStockTickerButton = page.getByTestId('insert-stock-ticker')
    await expect.element(insertStockTickerButton).toBeInTheDocument()

    await userEvent.click(locator)

    await vi.waitFor(() => {
      expect(focusEvents.length).toBeGreaterThanOrEqual(1)
    })

    await initialSelectionPromise

    const focusCountBeforeInsert = focusEvents.length

    await userEvent.click(insertStockTickerButton)

    await inlineObjectSelectionPromise

    await vi.waitFor(() => {
      expect(focusEvents.length).toBeGreaterThan(focusCountBeforeInsert)
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: 'k0',
          _type: 'block',
          children: [
            {_key: 'k1', _type: 'span', text: '', marks: []},
            {_key: 'k2', _type: 'stock ticker', symbol: 'AAPL'},
            {_key: 'k3', _type: 'span', text: '', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })

    // Allow the selection to settle after focus restoration before asserting.
    // WebKit may briefly place the selection on the preceding span before
    // moving it to the inline object.
    await vi.waitFor(
      () => {
        expect(editor.getSnapshot().context.selection).toEqual({
          anchor: {
            path: [{_key: 'k0'}, 'children', {_key: 'k2'}],
            offset: 0,
          },
          focus: {
            path: [{_key: 'k0'}, 'children', {_key: 'k2'}],
            offset: 0,
          },
          backward: false,
        })
      },
      {timeout: 5000, interval: 100},
    )

    await userEvent.keyboard('{ArrowRight}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 0,
        },
        focus: {
          path: [{_key: 'k0'}, 'children', {_key: 'k3'}],
          offset: 0,
        },
        backward: false,
      })
    })

    await userEvent.type(locator, 'foo')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: 'k0',
          _type: 'block',
          children: [
            {_key: 'k1', _type: 'span', text: '', marks: []},
            {_key: 'k2', _type: 'stock ticker', symbol: 'AAPL'},
            {_key: 'k3', _type: 'span', text: 'foo', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: Inserting inline object on block object', async () => {
    const keyGenerator = createTestKeyGenerator()
    const imageKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'image'}],
        inlineObjects: [
          {name: 'stock ticker', fields: [{name: 'symbol', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _type: 'image',
          _key: imageKey,
        },
      ],
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: [{_key: imageKey}], offset: 0},
        focus: {path: [{_key: imageKey}], offset: 0},
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: imageKey}], offset: 0},
        focus: {path: [{_key: imageKey}], offset: 0},
        backward: false,
      })
    })

    editor.send({
      type: 'insert.inline object',
      inlineObject: {
        name: 'stock ticker',
        value: {
          symbol: 'AAPL',
        },
      },
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        '{IMAGE}\nB: |{stock ticker symbol="AAPL"}',
      )
    })
  })
})

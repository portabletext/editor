import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer, defineTextBlock} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'

function normalizeInnerHTML(html: string): string {
  return html
    .replace(/outline: medium/g, 'outline: none')
    .replace(/ style="user-select: none;"/g, '')
}

describe('DOM structure', () => {
  test('Scenario: An empty placeholder block renders the expected DOM', async () => {
    await createTestEditor({
      schemaDefinition: defineSchema({}),
      initialValue: [
        {
          _key: 'b0',
          _type: 'block',
          children: [{_key: 's0', _type: 'span', text: '', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
    })
    await vi.waitFor(() => {
      const el = document.querySelector('[data-pt-editor]')
      expect(el).not.toEqual(null)
      expect(normalizeInnerHTML(el!.innerHTML)).toEqual(
        [
          '<div',
          ' data-pt-path="[_key==&quot;b0&quot;]"',
          ' data-pt-block="text">',
          '<div>',
          '<span',
          ' data-pt-path="[_key==&quot;b0&quot;].children[_key==&quot;s0&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-zero-width="true" data-pt-line-break="true">',
          '﻿',
          '<br>',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</div>',
        ].join(''),
      )
    })
  })

  test('Scenario: A root text block with spans and inline objects renders the expected DOM', async () => {
    await createTestEditor({
      schemaDefinition: defineSchema({
        inlineObjects: [{name: 'stock-ticker'}],
      }),
      initialValue: [
        {
          _key: 'b0',
          _type: 'block',
          children: [
            {_key: 's0', _type: 'span', text: 'hello ', marks: []},
            {_key: 'i0', _type: 'stock-ticker'},
            {_key: 's1', _type: 'span', text: ' world', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    })
    await vi.waitFor(() => {
      const el = document.querySelector('[data-pt-editor]')
      expect(el).not.toEqual(null)
      expect(normalizeInnerHTML(el!.innerHTML)).toEqual(
        [
          '<div',
          ' data-pt-path="[_key==&quot;b0&quot;]"',
          ' data-pt-block="text">',
          '<div>',
          '<span',
          ' data-pt-path="[_key==&quot;b0&quot;].children[_key==&quot;s0&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'hello ',
          '</span>',
          '</span>',
          '</span>',
          '<span',
          ' data-pt-path="[_key==&quot;b0&quot;].children[_key==&quot;i0&quot;]"',
          ' contenteditable="false"',
          ' data-pt-inline="object">',
          '<span',
          ' data-pt-spacer="true"',
          ' style="height: 0px; color: transparent; outline: none; position: absolute;">',
          '<span>',
          '<span data-pt-marks="true">',
          '<span data-pt-zero-width="true">',
          '﻿',
          '</span>',
          '</span>',
          '</span>',
          '</span>',
          '<span draggable="true">',
          '[stock-ticker: i0]',
          '</span>',
          '</span>',
          '<span',
          ' data-pt-path="[_key==&quot;b0&quot;].children[_key==&quot;s1&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          ' world',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</div>',
        ].join(''),
      )
    })
  })

  test('Scenario: A root void block object renders the expected DOM', async () => {
    await createTestEditor({
      schemaDefinition: defineSchema({
        blockObjects: [{name: 'image'}],
      }),
      initialValue: [
        {
          _key: 'b0',
          _type: 'block',
          children: [{_key: 's0', _type: 'span', text: 'hello', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {_key: 'img0', _type: 'image'},
      ],
    })
    await vi.waitFor(() => {
      const el = document.querySelector('[data-pt-editor]')
      expect(el).not.toEqual(null)
      expect(normalizeInnerHTML(el!.innerHTML)).toEqual(
        [
          '<div',
          ' data-pt-path="[_key==&quot;b0&quot;]"',
          ' data-pt-block="text">',
          '<div>',
          '<span',
          ' data-pt-path="[_key==&quot;b0&quot;].children[_key==&quot;s0&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'hello',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</div>',
          '<div',
          ' data-pt-path="[_key==&quot;img0&quot;]"',
          ' data-pt-block="object">',
          '<div',
          ' data-pt-spacer="true"',
          ' style="height: 0px; color: transparent; outline: none; position: absolute;">',
          '<span>',
          '<span data-pt-marks="true">',
          '<span data-pt-zero-width="true">',
          '﻿',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '<div contenteditable="false" draggable="true">',
          '[image: img0]',
          '</div>',
          '</div>',
        ].join(''),
      )
    })
  })

  test('Scenario: A gallery container with void leaf children renders the expected DOM', async () => {
    const gallerySchemaDefinition = defineSchema({
      blockObjects: [
        {
          name: 'gallery',
          fields: [{name: 'items', type: 'array', of: [{type: 'image'}]}],
        },
        {name: 'image'},
      ],
    })
    const galleryContainer = defineContainer({
      type: 'gallery',
      arrayField: 'items',
      render: ({attributes, children}) => (
        <div {...attributes} className="gallery">
          {children}
        </div>
      ),
    })
    await createTestEditor({
      schemaDefinition: gallerySchemaDefinition,
      initialValue: [
        {
          _key: 'g0',
          _type: 'gallery',
          items: [
            {_key: 'img0', _type: 'image'},
            {_key: 'img1', _type: 'image'},
          ],
        },
      ],
      children: <NodePlugin nodes={[galleryContainer]} />,
    })
    await vi.waitFor(() => {
      const el = document.querySelector('[data-pt-editor]')
      expect(el).not.toEqual(null)
      expect(normalizeInnerHTML(el!.innerHTML)).toEqual(
        [
          '<div data-pt-block="container" data-pt-path="[_key==&quot;g0&quot;]" class="gallery">',
          '<div',
          ' data-pt-path="[_key==&quot;g0&quot;].items[_key==&quot;img0&quot;]"',
          ' data-pt-block="object">',
          '<div',
          ' data-pt-spacer="true"',
          ' style="height: 0px; color: transparent; outline: none; position: absolute;">',
          '<span>',
          '<span data-pt-marks="true">',
          '<span data-pt-zero-width="true">',
          '﻿',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '<div contenteditable="false" draggable="true">',
          '[image: img0]',
          '</div>',
          '</div>',
          '<div',
          ' data-pt-path="[_key==&quot;g0&quot;].items[_key==&quot;img1&quot;]"',
          ' data-pt-block="object">',
          '<div',
          ' data-pt-spacer="true"',
          ' style="height: 0px; color: transparent; outline: none; position: absolute;">',
          '<span>',
          '<span data-pt-marks="true">',
          '<span data-pt-zero-width="true">',
          '﻿',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '<div contenteditable="false" draggable="true">',
          '[image: img1]',
          '</div>',
          '</div>',
          '</div>',
        ].join(''),
      )
    })
  })

  test('Scenario: A table > row > cell > text block > inline nesting renders the expected DOM', async () => {
    const tableSchemaDefinition = defineSchema({
      inlineObjects: [{name: 'stock-ticker'}],
      blockObjects: [
        {
          name: 'table',
          fields: [
            {
              name: 'rows',
              type: 'array',
              of: [
                {
                  type: 'object',
                  name: 'row',
                  fields: [
                    {
                      name: 'cells',
                      type: 'array',
                      of: [
                        {
                          type: 'object',
                          name: 'cell',
                          fields: [
                            {
                              name: 'content',
                              type: 'array',
                              of: [
                                {type: 'block', of: [{type: 'stock-ticker'}]},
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
        },
      ],
    })
    const tableContainer = defineContainer({
      type: 'table',
      arrayField: 'rows',
      render: ({attributes, children}) => (
        <table {...attributes}>
          <tbody>{children}</tbody>
        </table>
      ),
    })
    const rowContainer = defineContainer({
      type: 'row',
      arrayField: 'cells',
      render: ({attributes, children}) => <tr {...attributes}>{children}</tr>,
    })
    const cellContainer = defineContainer({
      type: 'cell',
      arrayField: 'content',
      render: ({attributes, children}) => <td {...attributes}>{children}</td>,
    })
    await createTestEditor({
      schemaDefinition: tableSchemaDefinition,
      initialValue: [
        {
          _key: 't0',
          _type: 'table',
          rows: [
            {
              _key: 'r0',
              _type: 'row',
              cells: [
                {
                  _key: 'c0',
                  _type: 'cell',
                  content: [
                    {
                      _key: 'b0',
                      _type: 'block',
                      children: [
                        {_key: 's0', _type: 'span', text: 'price: ', marks: []},
                        {_key: 'i0', _type: 'stock-ticker'},
                        {_key: 's1', _type: 'span', text: ' USD', marks: []},
                      ],
                      markDefs: [],
                      style: 'normal',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
      children: (
        <NodePlugin nodes={[tableContainer, rowContainer, cellContainer]} />
      ),
    })
    await vi.waitFor(() => {
      const el = document.querySelector('[data-pt-editor]')
      expect(el).not.toEqual(null)
      expect(normalizeInnerHTML(el!.innerHTML)).toEqual(
        [
          '<table data-pt-block="container" data-pt-path="[_key==&quot;t0&quot;]">',
          '<tbody>',
          '<tr data-pt-block="container" data-pt-path="[_key==&quot;t0&quot;].rows[_key==&quot;r0&quot;]">',
          '<td',
          ' data-pt-block="container"',
          ' data-pt-path="[_key==&quot;t0&quot;].rows[_key==&quot;r0&quot;].cells[_key==&quot;c0&quot;]">',
          '<div',
          ' data-pt-path="[_key==&quot;t0&quot;].rows[_key==&quot;r0&quot;].cells[_key==&quot;c0&quot;].content[_key==&quot;b0&quot;]"',
          ' data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;t0&quot;].rows[_key==&quot;r0&quot;].cells[_key==&quot;c0&quot;].content[_key==&quot;b0&quot;].children[_key==&quot;s0&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'price: ',
          '</span>',
          '</span>',
          '</span>',
          '<span',
          ' data-pt-path="[_key==&quot;t0&quot;].rows[_key==&quot;r0&quot;].cells[_key==&quot;c0&quot;].content[_key==&quot;b0&quot;].children[_key==&quot;i0&quot;]"',
          ' contenteditable="false"',
          ' data-pt-inline="object">',
          '<span',
          ' data-pt-spacer="true"',
          ' style="height: 0px; color: transparent; outline: none; position: absolute;">',
          '<span>',
          '<span data-pt-marks="true">',
          '<span data-pt-zero-width="true">',
          '﻿',
          '</span>',
          '</span>',
          '</span>',
          '</span>',
          '<span draggable="true">',
          '[stock-ticker: i0]',
          '</span>',
          '</span>',
          '<span',
          ' data-pt-path="[_key==&quot;t0&quot;].rows[_key==&quot;r0&quot;].cells[_key==&quot;c0&quot;].content[_key==&quot;b0&quot;].children[_key==&quot;s1&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          ' USD',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</td>',
          '</tr>',
          '</tbody>',
          '</table>',
        ].join(''),
      )
    })
  })

  test('Scenario: A code block container with text blocks renders the expected DOM', async () => {
    const codeSchemaDefinition = defineSchema({
      blockObjects: [
        {
          name: 'code',
          fields: [{name: 'lines', type: 'array', of: [{type: 'block'}]}],
        },
      ],
    })
    const codeContainer = defineContainer({
      type: 'code',
      arrayField: 'lines',
      render: ({attributes, children}) => (
        <pre {...attributes}>
          <code>{children}</code>
        </pre>
      ),
    })
    await createTestEditor({
      schemaDefinition: codeSchemaDefinition,
      initialValue: [
        {
          _key: 'c0',
          _type: 'code',
          lines: [
            {
              _key: 'l0',
              _type: 'block',
              children: [
                {_key: 's0', _type: 'span', text: 'const x = 1', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _key: 'l1',
              _type: 'block',
              children: [
                {_key: 's1', _type: 'span', text: 'const y = 2', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[codeContainer]} />,
    })
    await vi.waitFor(() => {
      const el = document.querySelector('[data-pt-editor]')
      expect(el).not.toEqual(null)
      expect(normalizeInnerHTML(el!.innerHTML)).toEqual(
        [
          '<pre data-pt-block="container" data-pt-path="[_key==&quot;c0&quot;]">',
          '<code>',
          '<div data-pt-path="[_key==&quot;c0&quot;].lines[_key==&quot;l0&quot;]" data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;c0&quot;].lines[_key==&quot;l0&quot;].children[_key==&quot;s0&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'const x = 1',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '<div data-pt-path="[_key==&quot;c0&quot;].lines[_key==&quot;l1&quot;]" data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;c0&quot;].lines[_key==&quot;l1&quot;].children[_key==&quot;s1&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'const y = 2',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
          '</code>',
          '</pre>',
        ].join(''),
      )
    })
  })

  test('Scenario: Container DOM does not contain any legacy attributes', async () => {
    const calloutSchemaDefinition = defineSchema({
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
                  styles: [{name: 'h1'}, {name: 'normal'}],
                  lists: [{name: 'bullet'}],
                },
                {type: 'image'},
              ],
            },
          ],
        },
        {name: 'image'},
      ],
    })
    const calloutContainer = defineContainer({
      type: 'callout',
      arrayField: 'content',
      render: ({attributes, children}) => (
        <div {...attributes} className="callout">
          {children}
        </div>
      ),
    })
    await createTestEditor({
      schemaDefinition: calloutSchemaDefinition,
      initialValue: [
        {
          _key: 'c0',
          _type: 'callout',
          content: [
            {
              _key: 'b0',
              _type: 'block',
              children: [{_key: 's0', _type: 'span', text: 'hello', marks: []}],
              markDefs: [],
              style: 'h1',
            },
            {_key: 'img0', _type: 'image'},
            {
              _key: 'b1',
              _type: 'block',
              children: [{_key: 's1', _type: 'span', text: 'item', marks: []}],
              level: 1,
              listItem: 'bullet',
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[calloutContainer]} />,
    })
    await vi.waitFor(() => {
      const calloutEl = document.querySelector('.callout')
      expect(calloutEl).not.toEqual(null)
      expect(calloutEl!.innerHTML.match(/(?<!pt-)data-block-type/g)).toEqual(
        null,
      )
      expect(calloutEl!.innerHTML.match(/(?<!pt-)data-child-type/g)).toEqual(
        null,
      )
      expect(calloutEl!.innerHTML.match(/data-style/g)).toEqual(null)
      expect(calloutEl!.innerHTML.match(/data-list-item/g)).toEqual(null)
      expect(calloutEl!.innerHTML.match(/data-level/g)).toEqual(null)
      expect(calloutEl!.innerHTML.match(/data-list-index/g)).toEqual(null)
      expect(calloutEl!.innerHTML.match(/data-block-key/g)).toEqual(null)
      expect(calloutEl!.innerHTML.match(/data-block-name/g)).toEqual(null)
      expect(calloutEl!.innerHTML.match(/data-child-key/g)).toEqual(null)
      expect(calloutEl!.innerHTML.match(/data-child-name/g)).toEqual(null)
    })
  })

  test('Scenario: A text block rendered via `defineTextBlock` inside a container emits `data-pt-block="text"`', async () => {
    const calloutSchemaDefinition = defineSchema({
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
      render: ({attributes, children}) => (
        <div {...attributes} className="callout">
          {children}
        </div>
      ),
      of: [
        defineTextBlock({
          type: 'block',
          render: ({attributes, children}) => (
            <p {...attributes} className="callout-paragraph">
              {children}
            </p>
          ),
        }),
      ],
    })
    await createTestEditor({
      schemaDefinition: calloutSchemaDefinition,
      initialValue: [
        {
          _key: 'c0',
          _type: 'callout',
          content: [
            {
              _key: 'b0',
              _type: 'block',
              children: [{_key: 's0', _type: 'span', text: 'hello', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[calloutContainer]} />,
    })
    await vi.waitFor(() => {
      const paragraph = document.querySelector('.callout-paragraph')
      expect(paragraph).not.toEqual(null)
      expect(paragraph!.getAttribute('data-pt-block')).toEqual('text')
    })
  })

  test('Scenario: A text block with RTL content gets a `dir="rtl"` attribute', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({}),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: spanKey, _type: 'span', text: 'אבג', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
    })
    await vi.waitFor(() => {
      const el = document.querySelector(
        `[data-pt-path="[_key==\\"${blockKey}\\"]"]`,
      )
      expect(el).not.toEqual(null)
      expect(el!.getAttribute('dir')).toEqual('rtl')
    })
  })

  test('Scenario: A text block with LTR content has no `dir` attribute', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({}),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
    })
    await vi.waitFor(() => {
      const el = document.querySelector(
        `[data-pt-path="[_key==\\"${blockKey}\\"]"]`,
      )
      expect(el).not.toEqual(null)
      expect(el!.getAttribute('dir')).toEqual(null)
    })
  })

  test('Scenario: A text block with LTR spans and an inline object carrying RTL `text` has no `dir` attribute', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const tokenKey = keyGenerator()
    const spanKey = keyGenerator()
    await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        inlineObjects: [
          {name: 'token', fields: [{name: 'text', type: 'string'}]},
        ],
      }),
      initialValue: [
        {
          _key: blockKey,
          _type: 'block',
          children: [
            {_key: tokenKey, _type: 'token', text: 'אבג'},
            {_key: spanKey, _type: 'span', text: 'foo', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
    })
    await vi.waitFor(() => {
      const el = document.querySelector(
        `[data-pt-path="[_key==\\"${blockKey}\\"]"]`,
      )
      expect(el).not.toEqual(null)
      expect(el!.getAttribute('dir')).toEqual(null)
    })
  })

  test('Scenario: A root text block rendered via a `defineTextBlock` catch-all omits `data-child-*` on spans and inline objects', async () => {
    await createTestEditor({
      schemaDefinition: defineSchema({
        inlineObjects: [{name: 'stock-ticker'}],
      }),
      initialValue: [
        {
          _key: 'b0',
          _type: 'block',
          children: [
            {_key: 's0', _type: 'span', text: 'hello ', marks: []},
            {_key: 'i0', _type: 'stock-ticker'},
            {_key: 's1', _type: 'span', text: ' world', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineTextBlock({
              type: '*',
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
            }),
          ]}
        />
      ),
    })
    await vi.waitFor(() => {
      const el = document.querySelector('[data-pt-editor]')
      expect(el).not.toEqual(null)
      expect(normalizeInnerHTML(el!.innerHTML)).toEqual(
        [
          '<div',
          ' data-pt-path="[_key==&quot;b0&quot;]"',
          ' data-pt-block="text">',
          '<span',
          ' data-pt-path="[_key==&quot;b0&quot;].children[_key==&quot;s0&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          'hello ',
          '</span>',
          '</span>',
          '</span>',
          '<span',
          ' data-pt-path="[_key==&quot;b0&quot;].children[_key==&quot;i0&quot;]"',
          ' contenteditable="false"',
          ' data-pt-inline="object">',
          '<span',
          ' data-pt-spacer="true"',
          ' style="height: 0px; color: transparent; outline: none; position: absolute;">',
          '<span>',
          '<span data-pt-marks="true">',
          '<span data-pt-zero-width="true">',
          '\uFEFF',
          '</span>',
          '</span>',
          '</span>',
          '</span>',
          '<span draggable="true">',
          '[stock-ticker: i0]',
          '</span>',
          '</span>',
          '<span',
          ' data-pt-path="[_key==&quot;b0&quot;].children[_key==&quot;s1&quot;]"',
          ' data-pt-inline="span">',
          '<span data-pt-marks="true">',
          '<span data-pt-text="true">',
          ' world',
          '</span>',
          '</span>',
          '</span>',
          '</div>',
        ].join(''),
      )
    })
  })
})

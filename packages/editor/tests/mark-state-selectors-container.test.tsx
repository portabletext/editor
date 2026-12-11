import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {userEvent} from 'vitest/browser'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer, defineTextBlock} from '../src/renderers/renderer.types'
import {getActiveAnnotations} from '../src/selectors/selector.get-active-annotations'
import {getActiveDecorators} from '../src/selectors/selector.get-active-decorators'
import {getActiveListItem} from '../src/selectors/selector.get-active-list-item'
import {getActiveStyle} from '../src/selectors/selector.get-active-style'
import {getMarkState} from '../src/selectors/selector.get-mark-state'
import {isActiveAnnotation} from '../src/selectors/selector.is-active-annotation'
import {isActiveDecorator} from '../src/selectors/selector.is-active-decorator'
import {createTestEditor} from '../src/test/vitest'

const schemaDefinition = defineSchema({
  decorators: [{name: 'strong'}, {name: 'em'}],
  annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
  blockObjects: [
    {
      name: 'code-block',
      fields: [{name: 'lines', type: 'array', of: [{type: 'block'}]}],
    },
  ],
})

const codeBlockContainer = defineContainer({
  type: 'code-block',
  arrayField: 'lines',
  render: ({attributes, children}) => (
    <pre data-testid="code-block" {...attributes}>
      {children}
    </pre>
  ),
})

describe('mark-state selectors (container awareness)', () => {
  test('Scenario: `getMarkState` reports decorator marks of the focused span inside a container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const codeBlockKey = keyGenerator()
    const lineKey = keyGenerator()
    const plainSpanKey = keyGenerator()
    const strongSpanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'code-block',
          _key: codeBlockKey,
          lines: [
            {
              _type: 'block',
              _key: lineKey,
              children: [
                {
                  _type: 'span',
                  _key: plainSpanKey,
                  text: 'plain ',
                  marks: [],
                },
                {
                  _type: 'span',
                  _key: strongSpanKey,
                  text: 'bold',
                  marks: ['strong'],
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[codeBlockContainer]} />,
    })

    await userEvent.click(locator)

    const insideStrong = {
      path: [
        {_key: codeBlockKey},
        'lines',
        {_key: lineKey},
        'children',
        {_key: strongSpanKey},
      ],
      offset: 2,
    }

    editor.send({
      type: 'select',
      at: {anchor: insideStrong, focus: insideStrong},
    })

    const snapshot = editor.getSnapshot()

    expect(getMarkState(snapshot)).toEqual({
      state: 'unchanged',
      marks: ['strong'],
    })
    expect(getActiveDecorators(snapshot)).toEqual(['strong'])
    expect(isActiveDecorator('strong')(snapshot)).toEqual(true)
    expect(isActiveDecorator('em')(snapshot)).toEqual(false)
  })

  test('Scenario: `getActiveAnnotations` and `isActiveAnnotation` see annotations inside a container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const codeBlockKey = keyGenerator()
    const lineKey = keyGenerator()
    const linkedSpanKey = keyGenerator()
    const linkKey = 'link-1'
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'code-block',
          _key: codeBlockKey,
          lines: [
            {
              _type: 'block',
              _key: lineKey,
              children: [
                {
                  _type: 'span',
                  _key: linkedSpanKey,
                  text: 'clickme',
                  marks: [linkKey],
                },
              ],
              markDefs: [
                {_type: 'link', _key: linkKey, href: 'https://example.com'},
              ],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[codeBlockContainer]} />,
    })

    await userEvent.click(locator)

    const insideLink = {
      path: [
        {_key: codeBlockKey},
        'lines',
        {_key: lineKey},
        'children',
        {_key: linkedSpanKey},
      ],
      offset: 3,
    }

    editor.send({
      type: 'select',
      at: {anchor: insideLink, focus: insideLink},
    })

    const snapshot = editor.getSnapshot()

    expect(getActiveAnnotations(snapshot)).toEqual([
      {_type: 'link', _key: linkKey, href: 'https://example.com'},
    ])
    expect(isActiveAnnotation('link')(snapshot)).toEqual(true)
  })
})

describe('mark-state selectors in a container that renames its text block', () => {
  test('Scenario: Style, list item and annotation of a text block renamed by the field are active', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const linkKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
        lists: [{name: 'bullet'}],
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
        blockObjects: [
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block', name: 'paragraph'}],
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: [linkKey]},
              ],
              markDefs: [
                {_type: 'link', _key: linkKey, href: 'https://example.com'},
              ],
              style: 'h1',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'callout',
              arrayField: 'content',
              of: [defineTextBlock({type: 'paragraph'})],
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
            }),
          ]}
        />
      ),
    })

    await userEvent.click(locator)

    const insideLink = {
      path: [
        {_key: calloutKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ],
      offset: 1,
    }

    editor.send({
      type: 'select',
      at: {anchor: insideLink, focus: insideLink},
    })

    const snapshot = editor.getSnapshot()

    expect({
      activeStyle: getActiveStyle(snapshot),
      activeListItem: getActiveListItem(snapshot),
      activeAnnotations: getActiveAnnotations(snapshot),
      isActiveAnnotation: isActiveAnnotation('link')(snapshot),
    }).toEqual({
      activeStyle: 'h1',
      activeListItem: 'bullet',
      activeAnnotations: [
        {_type: 'link', _key: 'k3', href: 'https://example.com'},
      ],
      isActiveAnnotation: true,
    })
  })

  test('Scenario: `getMarkState` clears a partially covered annotation across spans of a text block renamed by the field', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const linkedSpanKey = keyGenerator()
    const plainSpanKey = keyGenerator()
    const linkKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
        blockObjects: [
          {
            name: 'callout',
            fields: [
              {
                name: 'content',
                type: 'array',
                of: [{type: 'block', name: 'paragraph'}],
              },
            ],
          },
        ],
      }),
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: blockKey,
              children: [
                {
                  _type: 'span',
                  _key: linkedSpanKey,
                  text: 'foo',
                  marks: [linkKey],
                },
                {
                  _type: 'span',
                  _key: plainSpanKey,
                  text: 'bar',
                  marks: [],
                },
              ],
              markDefs: [
                {_type: 'link', _key: linkKey, href: 'https://example.com'},
              ],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'callout',
              arrayField: 'content',
              of: [defineTextBlock({type: 'paragraph'})],
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
            }),
          ]}
        />
      ),
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: linkedSpanKey},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: blockKey},
            'children',
            {_key: plainSpanKey},
          ],
          offset: 1,
        },
      },
    })

    const snapshot = editor.getSnapshot()

    expect({
      markState: getMarkState(snapshot),
      activeAnnotations: getActiveAnnotations(snapshot),
      isActiveAnnotation: isActiveAnnotation('link')(snapshot),
    }).toEqual({
      markState: {state: 'unchanged', marks: []},
      activeAnnotations: [],
      isActiveAnnotation: false,
    })
  })

  test('Scenario: Style, list item and annotation of a text block the root renames are active in a container whose field does not rename it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const linkKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        block: {name: 'text'},
        styles: [{name: 'normal'}, {name: 'h1'}],
        lists: [{name: 'bullet'}],
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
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
          _key: calloutKey,
          content: [
            {
              _type: 'text',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: [linkKey]},
              ],
              markDefs: [
                {_type: 'link', _key: linkKey, href: 'https://example.com'},
              ],
              style: 'h1',
              listItem: 'bullet',
              level: 1,
            },
          ],
        },
      ],
      children: (
        <NodePlugin
          nodes={[
            defineContainer({
              type: 'callout',
              arrayField: 'content',
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
            }),
          ]}
        />
      ),
    })

    await userEvent.click(locator)

    const insideLink = {
      path: [
        {_key: calloutKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ],
      offset: 1,
    }

    editor.send({
      type: 'select',
      at: {anchor: insideLink, focus: insideLink},
    })

    const snapshot = editor.getSnapshot()

    expect({
      activeStyle: getActiveStyle(snapshot),
      activeListItem: getActiveListItem(snapshot),
      activeAnnotations: getActiveAnnotations(snapshot),
      isActiveAnnotation: isActiveAnnotation('link')(snapshot),
    }).toEqual({
      activeStyle: 'h1',
      activeListItem: 'bullet',
      activeAnnotations: [
        {_type: 'link', _key: 'k3', href: 'https://example.com'},
      ],
      isActiveAnnotation: true,
    })
  })
})

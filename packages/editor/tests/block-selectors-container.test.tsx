import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test} from 'vitest'
import {userEvent} from 'vitest/browser'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer, defineTextBlock} from '../src/renderers/renderer.types'
import {resolveContainers} from '../src/schema/resolve-containers'
import {getAnchorBlock} from '../src/selectors/selector.get-anchor-block'
import {getAnchorTextBlock} from '../src/selectors/selector.get-anchor-text-block'
import {getFirstBlock} from '../src/selectors/selector.get-first-block'
import {getFocusBlock} from '../src/selectors/selector.get-focus-block'
import {getFocusBlockObject} from '../src/selectors/selector.get-focus-block-object'
import {getFocusListBlock} from '../src/selectors/selector.get-focus-list-block'
import {getFocusTextBlock} from '../src/selectors/selector.get-focus-text-block'
import {getLastBlock} from '../src/selectors/selector.get-last-block'
import {getNextBlock} from '../src/selectors/selector.get-next-block'
import {getPreviousBlock} from '../src/selectors/selector.get-previous-block'
import {getSelectionEndBlock} from '../src/selectors/selector.get-selection-end-block'
import {getSelectionStartBlock} from '../src/selectors/selector.get-selection-start-block'
import {createTestEditor} from '../src/test/vitest'
import {createTestSnapshot} from '../test-utils/create-test-snapshot'

const schemaDefinition = defineSchema({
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

describe('block selectors (container awareness)', () => {
  test('Scenario: `getFocusBlock` returns the innermost block when focus is inside a container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const codeBlockKey = keyGenerator()
    const line1Key = keyGenerator()
    const line1SpanKey = keyGenerator()
    const line2Key = keyGenerator()
    const line2SpanKey = keyGenerator()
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
              _key: line1Key,
              children: [
                {_type: 'span', _key: line1SpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: line2Key,
              children: [
                {_type: 'span', _key: line2SpanKey, text: 'bar', marks: []},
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

    const line2Point = {
      path: [
        {_key: codeBlockKey},
        'lines',
        {_key: line2Key},
        'children',
        {_key: line2SpanKey},
      ],
      offset: 1,
    }

    editor.send({
      type: 'select',
      at: {anchor: line2Point, focus: line2Point},
    })

    const snapshot = editor.getSnapshot()
    const block = getFocusBlock(snapshot)

    expect(block?.node._key).toEqual(line2Key)
    expect(block?.path).toEqual([
      {_key: codeBlockKey},
      'lines',
      {_key: line2Key},
    ])

    const textBlock = getFocusTextBlock(snapshot)
    expect(textBlock?.node._key).toEqual(line2Key)
    expect(textBlock?.path).toEqual([
      {_key: codeBlockKey},
      'lines',
      {_key: line2Key},
    ])

    const blockObject = getFocusBlockObject(snapshot)
    expect(blockObject).toEqual(undefined)
  })

  test('Scenario: `getAnchorBlock` and `getAnchorTextBlock` resolve the anchor block inside a container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const codeBlockKey = keyGenerator()
    const line1Key = keyGenerator()
    const line1SpanKey = keyGenerator()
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
              _key: line1Key,
              children: [
                {_type: 'span', _key: line1SpanKey, text: 'hello', marks: []},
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

    const line1Point = {
      path: [
        {_key: codeBlockKey},
        'lines',
        {_key: line1Key},
        'children',
        {_key: line1SpanKey},
      ],
      offset: 2,
    }

    editor.send({
      type: 'select',
      at: {anchor: line1Point, focus: line1Point},
    })

    const snapshot = editor.getSnapshot()

    const anchorBlock = getAnchorBlock(snapshot)
    expect(anchorBlock?.node._key).toEqual(line1Key)
    expect(anchorBlock?.path).toEqual([
      {_key: codeBlockKey},
      'lines',
      {_key: line1Key},
    ])

    const anchorTextBlock = getAnchorTextBlock(snapshot)
    expect(anchorTextBlock?.node._key).toEqual(line1Key)

    const startBlock = getSelectionStartBlock(snapshot)
    expect(startBlock?.node._key).toEqual(line1Key)

    const endBlock = getSelectionEndBlock(snapshot)
    expect(endBlock?.node._key).toEqual(line1Key)
  })

  test('Scenario: `getNextBlock` and `getPreviousBlock` walk container siblings and stay within scope', async () => {
    const keyGenerator = createTestKeyGenerator()
    const codeBlockKey = keyGenerator()
    const line1Key = keyGenerator()
    const line1SpanKey = keyGenerator()
    const line2Key = keyGenerator()
    const line2SpanKey = keyGenerator()
    const line3Key = keyGenerator()
    const line3SpanKey = keyGenerator()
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
              _key: line1Key,
              children: [
                {_type: 'span', _key: line1SpanKey, text: 'a', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: line2Key,
              children: [
                {_type: 'span', _key: line2SpanKey, text: 'b', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: line3Key,
              children: [
                {_type: 'span', _key: line3SpanKey, text: 'c', marks: []},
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

    const line2Point = {
      path: [
        {_key: codeBlockKey},
        'lines',
        {_key: line2Key},
        'children',
        {_key: line2SpanKey},
      ],
      offset: 0,
    }

    editor.send({
      type: 'select',
      at: {anchor: line2Point, focus: line2Point},
    })

    const snapshot = editor.getSnapshot()

    const next = getNextBlock(snapshot)
    expect(next?.node._key).toEqual(line3Key)
    expect(next?.path).toEqual([
      {_key: codeBlockKey},
      'lines',
      {_key: line3Key},
    ])

    const previous = getPreviousBlock(snapshot)
    expect(previous?.node._key).toEqual(line1Key)
    expect(previous?.path).toEqual([
      {_key: codeBlockKey},
      'lines',
      {_key: line1Key},
    ])
  })

  test('Scenario: `getNextBlock` returns undefined at the last line of a container instead of crossing its boundary', async () => {
    const keyGenerator = createTestKeyGenerator()
    const codeBlockKey = keyGenerator()
    const lineKey = keyGenerator()
    const lineSpanKey = keyGenerator()
    const trailingBlockKey = keyGenerator()
    const trailingSpanKey = keyGenerator()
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
                {_type: 'span', _key: lineSpanKey, text: 'only', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
        {
          _type: 'block',
          _key: trailingBlockKey,
          children: [
            {_type: 'span', _key: trailingSpanKey, text: 'after', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: <NodePlugin nodes={[codeBlockContainer]} />,
    })

    await userEvent.click(locator)

    const linePoint = {
      path: [
        {_key: codeBlockKey},
        'lines',
        {_key: lineKey},
        'children',
        {_key: lineSpanKey},
      ],
      offset: 0,
    }

    editor.send({
      type: 'select',
      at: {anchor: linePoint, focus: linePoint},
    })

    const snapshot = editor.getSnapshot()

    expect(getNextBlock(snapshot)).toEqual(undefined)
    expect(getPreviousBlock(snapshot)).toEqual(undefined)
  })

  test('Scenario: `getFirstBlock` and `getLastBlock` return the first and last block of the enclosing container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const codeBlockKey = keyGenerator()
    const line1Key = keyGenerator()
    const line1SpanKey = keyGenerator()
    const line2Key = keyGenerator()
    const line2SpanKey = keyGenerator()
    const line3Key = keyGenerator()
    const line3SpanKey = keyGenerator()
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
              _key: line1Key,
              children: [
                {_type: 'span', _key: line1SpanKey, text: 'a', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: line2Key,
              children: [
                {_type: 'span', _key: line2SpanKey, text: 'b', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: line3Key,
              children: [
                {_type: 'span', _key: line3SpanKey, text: 'c', marks: []},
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

    const line2Point = {
      path: [
        {_key: codeBlockKey},
        'lines',
        {_key: line2Key},
        'children',
        {_key: line2SpanKey},
      ],
      offset: 0,
    }

    editor.send({
      type: 'select',
      at: {anchor: line2Point, focus: line2Point},
    })

    const snapshot = editor.getSnapshot()

    const first = getFirstBlock(snapshot)
    expect(first?.node._key).toEqual(line1Key)
    expect(first?.path).toEqual([
      {_key: codeBlockKey},
      'lines',
      {_key: line1Key},
    ])

    const last = getLastBlock(snapshot)
    expect(last?.node._key).toEqual(line3Key)
    expect(last?.path).toEqual([
      {_key: codeBlockKey},
      'lines',
      {_key: line3Key},
    ])
  })

  test('Scenario: `getFirstBlock` and `getLastBlock` fall back to document scope when focus is at root', async () => {
    const rootSchemaDefinition = defineSchema({})
    const keyGenerator = createTestKeyGenerator()
    const block1Key = keyGenerator()
    const span1Key = keyGenerator()
    const block2Key = keyGenerator()
    const span2Key = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: rootSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: block1Key,
          children: [{_type: 'span', _key: span1Key, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: block2Key,
          children: [{_type: 'span', _key: span2Key, text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: block1Key}, 'children', {_key: span1Key}],
          offset: 0,
        },
        focus: {
          path: [{_key: block1Key}, 'children', {_key: span1Key}],
          offset: 0,
        },
      },
    })

    const snapshot = editor.getSnapshot()

    const first = getFirstBlock(snapshot)
    expect(first?.node._key).toEqual(block1Key)
    expect(first?.path).toEqual([{_key: block1Key}])

    const last = getLastBlock(snapshot)
    expect(last?.node._key).toEqual(block2Key)
    expect(last?.path).toEqual([{_key: block2Key}])
  })
})

describe('block selectors at a field point', () => {
  test('Scenario: At a root field point every block selector returns `undefined`', () => {
    const schema = compileSchema(schemaDefinition)
    const snapshot = createTestSnapshot({
      context: {
        schema,
        containers: resolveContainers(schema, [codeBlockContainer]),
        value: [],
        selection: {
          anchor: {path: [], offset: 0},
          focus: {path: [], offset: 0},
          backward: false,
        },
      },
    })

    expect({
      focusBlock: getFocusBlock(snapshot),
      focusTextBlock: getFocusTextBlock(snapshot),
      focusBlockObject: getFocusBlockObject(snapshot),
      focusListBlock: getFocusListBlock(snapshot),
      anchorBlock: getAnchorBlock(snapshot),
      anchorTextBlock: getAnchorTextBlock(snapshot),
      firstBlock: getFirstBlock(snapshot),
      lastBlock: getLastBlock(snapshot),
      nextBlock: getNextBlock(snapshot),
      previousBlock: getPreviousBlock(snapshot),
      selectionStartBlock: getSelectionStartBlock(snapshot),
      selectionEndBlock: getSelectionEndBlock(snapshot),
    }).toEqual({
      focusBlock: undefined,
      focusTextBlock: undefined,
      focusBlockObject: undefined,
      focusListBlock: undefined,
      anchorBlock: undefined,
      anchorTextBlock: undefined,
      firstBlock: undefined,
      lastBlock: undefined,
      nextBlock: undefined,
      previousBlock: undefined,
      selectionStartBlock: undefined,
      selectionEndBlock: undefined,
    })
  })

  test('Scenario: At a container field point the block selectors resolve the container that owns the field', () => {
    const keyGenerator = createTestKeyGenerator()
    const codeBlockKey = keyGenerator()
    const schema = compileSchema(schemaDefinition)
    const snapshot = createTestSnapshot({
      context: {
        keyGenerator,
        schema,
        containers: resolveContainers(schema, [codeBlockContainer]),
        value: [{_type: 'code-block', _key: codeBlockKey, lines: []}],
        selection: {
          anchor: {path: [{_key: codeBlockKey}, 'lines'], offset: 0},
          focus: {path: [{_key: codeBlockKey}, 'lines'], offset: 0},
          backward: false,
        },
      },
    })

    expect({
      focusBlock: getFocusBlock(snapshot),
      focusTextBlock: getFocusTextBlock(snapshot),
      focusBlockObject: getFocusBlockObject(snapshot),
      focusListBlock: getFocusListBlock(snapshot),
      anchorBlock: getAnchorBlock(snapshot),
      anchorTextBlock: getAnchorTextBlock(snapshot),
      firstBlock: getFirstBlock(snapshot),
      lastBlock: getLastBlock(snapshot),
      nextBlock: getNextBlock(snapshot),
      previousBlock: getPreviousBlock(snapshot),
      selectionStartBlock: getSelectionStartBlock(snapshot),
      selectionEndBlock: getSelectionEndBlock(snapshot),
    }).toEqual({
      focusBlock: {
        node: {_type: 'code-block', _key: 'k0', lines: []},
        path: [{_key: 'k0'}],
      },
      focusTextBlock: undefined,
      focusBlockObject: undefined,
      focusListBlock: undefined,
      anchorBlock: {
        node: {_type: 'code-block', _key: 'k0', lines: []},
        path: [{_key: 'k0'}],
      },
      anchorTextBlock: undefined,
      firstBlock: {
        node: {_type: 'code-block', _key: 'k0', lines: []},
        path: [{_key: 'k0'}],
      },
      lastBlock: {
        node: {_type: 'code-block', _key: 'k0', lines: []},
        path: [{_key: 'k0'}],
      },
      nextBlock: undefined,
      previousBlock: undefined,
      selectionStartBlock: {
        node: {_type: 'code-block', _key: 'k0', lines: []},
        path: [{_key: 'k0'}],
      },
      selectionEndBlock: {
        node: {_type: 'code-block', _key: 'k0', lines: []},
        path: [{_key: 'k0'}],
      },
    })
  })
})

describe('text block selectors in a container that renames its text block', () => {
  test('Scenario: `getFocusTextBlock` and `getAnchorTextBlock` resolve a text block renamed by the field', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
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
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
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

    const point = {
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
      at: {anchor: point, focus: point},
    })

    const snapshot = editor.getSnapshot()

    expect({
      focusTextBlock: getFocusTextBlock(snapshot),
      anchorTextBlock: getAnchorTextBlock(snapshot),
      focusBlockObject: getFocusBlockObject(snapshot),
    }).toEqual({
      focusTextBlock: {
        node: {
          _type: 'paragraph',
          _key: 'k1',
          children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
      },
      anchorTextBlock: {
        node: {
          _type: 'paragraph',
          _key: 'k1',
          children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
      },
      focusBlockObject: undefined,
    })
  })

  test('Scenario: `getFocusTextBlock` and `getAnchorTextBlock` resolve an unrenamed text block in a container', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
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
              _type: 'block',
              _key: blockKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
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
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
            }),
          ]}
        />
      ),
    })

    await userEvent.click(locator)

    const point = {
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
      at: {anchor: point, focus: point},
    })

    const snapshot = editor.getSnapshot()

    expect({
      focusTextBlock: getFocusTextBlock(snapshot),
      anchorTextBlock: getAnchorTextBlock(snapshot),
      focusBlockObject: getFocusBlockObject(snapshot),
    }).toEqual({
      focusTextBlock: {
        node: {
          _type: 'block',
          _key: 'k1',
          children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
      },
      anchorTextBlock: {
        node: {
          _type: 'block',
          _key: 'k1',
          children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
      },
      focusBlockObject: undefined,
    })
  })

  test('Scenario: `getFocusTextBlock` and `getAnchorTextBlock` resolve a text block the root renames in a container whose field does not rename it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        block: {name: 'text'},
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
                {_type: 'span', _key: spanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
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
              render: ({attributes, children}) => (
                <div {...attributes}>{children}</div>
              ),
            }),
          ]}
        />
      ),
    })

    await userEvent.click(locator)

    const point = {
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
      at: {anchor: point, focus: point},
    })

    const snapshot = editor.getSnapshot()

    expect({
      focusTextBlock: getFocusTextBlock(snapshot),
      anchorTextBlock: getAnchorTextBlock(snapshot),
      focusBlockObject: getFocusBlockObject(snapshot),
    }).toEqual({
      focusTextBlock: {
        node: {
          _type: 'text',
          _key: 'k1',
          children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
      },
      anchorTextBlock: {
        node: {
          _type: 'text',
          _key: 'k1',
          children: [{_type: 'span', _key: 'k2', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k0'}, 'content', {_key: 'k1'}],
      },
      focusBlockObject: undefined,
    })
  })

  test('Scenario: `getFocusBlockObject` ignores a malformed root text block without `children` and returns a root `block` in a paragraph-only field', () => {
    const keyGenerator = createTestKeyGenerator()
    const malformedRootBlockKey = keyGenerator()
    const calloutKey = keyGenerator()
    const malformedNestedBlockKey = keyGenerator()
    const misplacedBlockKey = keyGenerator()
    const spanKey = keyGenerator()
    const schema = compileSchema(
      defineSchema({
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
    )
    const containers = resolveContainers(schema, [
      defineContainer({type: 'callout', arrayField: 'content'}),
    ])
    const value = [
      {
        _type: 'block',
        _key: malformedRootBlockKey,
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'callout',
        _key: calloutKey,
        content: [
          {
            _type: 'paragraph',
            _key: malformedNestedBlockKey,
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: misplacedBlockKey,
            children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ]

    const malformedRootPoint = {
      path: [{_key: malformedRootBlockKey}],
      offset: 0,
    }
    const malformedRootSnapshot = createTestSnapshot({
      context: {
        schema,
        containers,
        value,
        selection: {anchor: malformedRootPoint, focus: malformedRootPoint},
      },
    })

    const malformedNestedPoint = {
      path: [{_key: calloutKey}, 'content', {_key: malformedNestedBlockKey}],
      offset: 0,
    }
    const malformedNestedSnapshot = createTestSnapshot({
      context: {
        schema,
        containers,
        value,
        selection: {anchor: malformedNestedPoint, focus: malformedNestedPoint},
      },
    })

    const misplacedPoint = {
      path: [{_key: calloutKey}, 'content', {_key: misplacedBlockKey}],
      offset: 0,
    }
    const misplacedSnapshot = createTestSnapshot({
      context: {
        schema,
        containers,
        value,
        selection: {anchor: misplacedPoint, focus: misplacedPoint},
      },
    })

    expect({
      malformedRoot: getFocusBlockObject(malformedRootSnapshot),
      malformedNested: getFocusBlockObject(malformedNestedSnapshot),
      misplaced: getFocusBlockObject(misplacedSnapshot),
    }).toEqual({
      malformedRoot: undefined,
      malformedNested: undefined,
      misplaced: {
        node: {
          _type: 'block',
          _key: 'k3',
          children: [{_type: 'span', _key: 'k4', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        path: [{_key: 'k1'}, 'content', {_key: 'k3'}],
      },
    })
  })
})

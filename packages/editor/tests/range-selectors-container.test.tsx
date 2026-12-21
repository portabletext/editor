import {compileSchema, defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {raise} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer, defineTextBlock} from '../src/renderers/renderer.types'
import {resolveContainers} from '../src/schema/resolve-containers'
import {getFragment} from '../src/selectors/selector.get-fragment'
import {getSelectedBlocks} from '../src/selectors/selector.get-selected-blocks'
import {getSelectedChildren} from '../src/selectors/selector.get-selected-children'
import {getSelectedSpans} from '../src/selectors/selector.get-selected-spans'
import {getSelectedTextBlocks} from '../src/selectors/selector.get-selected-text-blocks'
import {getSelectedValue} from '../src/selectors/selector.get-selected-value'
import {getSelectionEndPoint} from '../src/selectors/selector.get-selection-end-point'
import {getSelectionStartPoint} from '../src/selectors/selector.get-selection-start-point'
import {getSelectionText} from '../src/selectors/selector.get-selection-text'
import {isSelectingEntireBlocks} from '../src/selectors/selector.is-selecting-entire-blocks'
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

describe('range selectors (container awareness)', () => {
  test('Scenario: Range selectors resolve at the correct depth when the selection is inside a container', async () => {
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
                {_type: 'span', _key: line1SpanKey, text: 'aaa', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: line2Key,
              children: [
                {_type: 'span', _key: line2SpanKey, text: 'bbb', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: line3Key,
              children: [
                {_type: 'span', _key: line3SpanKey, text: 'ccc', marks: []},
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

    const anchor = {
      path: [
        {_key: codeBlockKey},
        'lines',
        {_key: line1Key},
        'children',
        {_key: line1SpanKey},
      ],
      offset: 1,
    }
    const focus = {
      path: [
        {_key: codeBlockKey},
        'lines',
        {_key: line3Key},
        'children',
        {_key: line3SpanKey},
      ],
      offset: 2,
    }

    editor.send({
      type: 'select',
      at: {anchor, focus},
    })

    const snapshot = editor.getSnapshot()

    const blocks = getSelectedBlocks(snapshot)
    expect(blocks.map((b) => b.node._key)).toEqual([codeBlockKey])
    expect(blocks[0]?.path).toEqual([{_key: codeBlockKey}])

    const textBlocks = getSelectedTextBlocks(snapshot)
    expect(textBlocks.map((b) => b.node._key)).toEqual([
      line1Key,
      line2Key,
      line3Key,
    ])

    const spans = getSelectedSpans(snapshot)
    expect(spans.map((s) => s.node._key)).toEqual([
      line1SpanKey,
      line2SpanKey,
      line3SpanKey,
    ])
    expect(spans[0]?.path).toEqual([
      {_key: codeBlockKey},
      'lines',
      {_key: line1Key},
      'children',
      {_key: line1SpanKey},
    ])

    const children = getSelectedChildren()(snapshot)
    expect(children.map((c) => c.node._key)).toEqual([
      line1SpanKey,
      line2SpanKey,
      line3SpanKey,
    ])
  })

  test('Scenario: `getSelectedValue` preserves the container when the selection is wholly inside it', async () => {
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
                {_type: 'span', _key: line1SpanKey, text: 'hello', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: line2Key,
              children: [
                {_type: 'span', _key: line2SpanKey, text: 'world', marks: []},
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

    const anchor = {
      path: [
        {_key: codeBlockKey},
        'lines',
        {_key: line1Key},
        'children',
        {_key: line1SpanKey},
      ],
      offset: 2,
    }
    const focus = {
      path: [
        {_key: codeBlockKey},
        'lines',
        {_key: line2Key},
        'children',
        {_key: line2SpanKey},
      ],
      offset: 3,
    }

    editor.send({
      type: 'select',
      at: {anchor, focus},
    })

    const snapshot = editor.getSnapshot()

    const value = getSelectedValue(snapshot)
    expect(value).toEqual([
      {
        _type: 'code-block',
        _key: codeBlockKey,
        lines: [
          {
            _type: 'block',
            _key: line1Key,
            children: [
              {_type: 'span', _key: line1SpanKey, text: 'llo', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: line2Key,
            children: [
              {_type: 'span', _key: line2SpanKey, text: 'wor', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
  })

  test("Scenario: `getSelectedChildren` in a guard returns every child in the range right after a block takes an earlier sibling's key", async () => {
    const keyGenerator = createTestKeyGenerator()
    const spanZ = {_key: keyGenerator(), _type: 'span', text: 'z', marks: []}
    const spanA = {_key: keyGenerator(), _type: 'span', text: 'a', marks: []}
    const spanB = {_key: keyGenerator(), _type: 'span', text: 'b', marks: []}
    const spanC = {_key: keyGenerator(), _type: 'span', text: 'c', marks: []}
    const blockZ = {
      _key: keyGenerator(),
      _type: 'block',
      children: [spanZ],
      markDefs: [],
      style: 'normal',
    }
    const blockA = {
      _key: keyGenerator(),
      _type: 'block',
      children: [spanA],
      markDefs: [],
      style: 'normal',
    }
    const blockB = {
      _key: keyGenerator(),
      _type: 'block',
      children: [spanB],
      markDefs: [],
      style: 'normal',
    }
    const blockC = {
      _key: keyGenerator(),
      _type: 'block',
      children: [spanC],
      markDefs: [],
      style: 'normal',
    }
    const selectedChildren: Array<
      ReturnType<ReturnType<typeof getSelectedChildren>>
    > = []
    const {editor} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'custom.rename and inspect',
              actions: [
                () => [
                  raise({
                    type: 'block.set',
                    at: [{_key: blockB._key}],
                    props: {_key: blockZ._key},
                  }),
                  raise({type: 'custom.inspect'}),
                ],
              ],
            }),
            defineBehavior({
              on: 'custom.inspect',
              guard: ({snapshot}) => {
                selectedChildren.push(getSelectedChildren()(snapshot))
                return false
              },
              actions: [],
            }),
          ]}
        />
      ),
      keyGenerator,
      initialValue: [blockZ, blockA, blockB, blockC],
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        blockZ,
        blockA,
        blockB,
        blockC,
      ])
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: blockA._key}, 'children', {_key: spanA._key}],
          offset: 0,
        },
        focus: {
          path: [{_key: blockC._key}, 'children', {_key: spanC._key}],
          offset: 1,
        },
      },
    })
    editor.send({type: 'custom.rename and inspect'})

    await vi.waitFor(() => {
      return expect(selectedChildren).toEqual([
        [
          {
            node: spanA,
            path: [{_key: blockA._key}, 'children', {_key: spanA._key}],
          },
          {
            node: spanB,
            path: [{_key: 'k10'}, 'children', {_key: spanB._key}],
          },
          {
            node: spanC,
            path: [{_key: blockC._key}, 'children', {_key: spanC._key}],
          },
        ],
      ])
    })
  })
})

describe('range selectors at a field point', () => {
  test('Scenario: At a root field point every range selector is empty', () => {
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
      selectedBlocks: getSelectedBlocks(snapshot),
      selectedChildren: getSelectedChildren()(snapshot),
      selectedSpans: getSelectedSpans(snapshot),
      selectedTextBlocks: getSelectedTextBlocks(snapshot),
      selectedValue: getSelectedValue(snapshot),
      fragment: getFragment(snapshot),
      selectionText: getSelectionText(snapshot),
      selectionStartPoint: getSelectionStartPoint(snapshot),
      selectionEndPoint: getSelectionEndPoint(snapshot),
    }).toEqual({
      selectedBlocks: [],
      selectedChildren: [],
      selectedSpans: [],
      selectedTextBlocks: [],
      selectedValue: [],
      fragment: [],
      selectionText: '',
      selectionStartPoint: {path: [], offset: 0},
      selectionEndPoint: {path: [], offset: 0},
    })
  })

  test('Scenario: At a container field point the range selectors cover the container that owns the field', () => {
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
      selectedBlocks: getSelectedBlocks(snapshot),
      selectedChildren: getSelectedChildren()(snapshot),
      selectedSpans: getSelectedSpans(snapshot),
      selectedTextBlocks: getSelectedTextBlocks(snapshot),
      selectedValue: getSelectedValue(snapshot),
      fragment: getFragment(snapshot),
      selectionText: getSelectionText(snapshot),
      selectionStartPoint: getSelectionStartPoint(snapshot),
      selectionEndPoint: getSelectionEndPoint(snapshot),
    }).toEqual({
      selectedBlocks: [
        {
          node: {_type: 'code-block', _key: 'k0', lines: []},
          path: [{_key: 'k0'}],
        },
      ],
      selectedChildren: [],
      selectedSpans: [],
      selectedTextBlocks: [],
      selectedValue: [{_type: 'code-block', _key: 'k0', lines: []}],
      fragment: [
        {
          node: {_type: 'code-block', _key: 'k0', lines: []},
          path: [{_key: 'k0'}],
        },
      ],
      selectionText: '',
      selectionStartPoint: {path: [{_key: 'k0'}, 'lines'], offset: 0},
      selectionEndPoint: {path: [{_key: 'k0'}, 'lines'], offset: 0},
    })
  })

  test.fails('Scenario: A selection from the start to the end of a text block that the container field renames selects the entire block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const paragraphKey = keyGenerator()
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
              _key: paragraphKey,
              children: [
                {_type: 'span', _key: spanKey, text: 'foo bar', marks: []},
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

    const spanPath = [
      {_key: calloutKey},
      'content',
      {_key: paragraphKey},
      'children',
      {_key: spanKey},
    ]

    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 0},
        focus: {path: spanPath, offset: 7},
      },
    })
    expect(isSelectingEntireBlocks(editor.getSnapshot())).toEqual(true)

    editor.send({
      type: 'select',
      at: {
        anchor: {path: spanPath, offset: 1},
        focus: {path: spanPath, offset: 7},
      },
    })
    expect(isSelectingEntireBlocks(editor.getSnapshot())).toEqual(false)
  })
})

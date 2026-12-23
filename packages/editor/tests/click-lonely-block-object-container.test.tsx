import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {defineBlockObject, defineContainer, defineSchema} from '../src'
import type {RegisteredContainer} from '../src'
import {defineBehavior, raise} from '../src/behaviors'
import {BehaviorPlugin, NodePlugin} from '../src/plugins'
import {isSelectionCollapsed} from '../src/selectors'
import {createTestEditor} from '../src/test/vitest'
import {
  getAncestors,
  getContainerChildren,
  getNode,
  getSibling,
  isLeafObject,
} from '../src/traversal'

const schemaDefinition = defineSchema({
  blockObjects: [
    {name: 'image', fields: [{name: 'src', type: 'string'}]},
    {
      name: 'vault',
      fields: [{name: 'content', type: 'array', of: [{type: 'image'}]}],
    },
    {
      name: 'box',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block'}, {type: 'image'}],
        },
      ],
    },
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block'}, {type: 'image'}, {type: 'box'}],
        },
      ],
    },
  ],
})

const imageBlockObject = defineBlockObject({
  type: 'image',
  render: ({attributes, children, node}) => (
    <div {...attributes} data-testid={node._key} style={{marginBottom: 24}}>
      {children}
      <div contentEditable={false} style={{height: 40}}>
        image
      </div>
    </div>
  ),
})

const vaultContainer = defineContainer({
  type: 'vault',
  arrayField: 'content',
  render: ({attributes, children}) => (
    <div {...attributes} style={{padding: 24}}>
      {children}
    </div>
  ),
})

const paddedBoxContainer = defineContainer({
  type: 'box',
  arrayField: 'content',
  render: ({attributes, children, node}) => (
    <div
      {...attributes}
      data-testid={node._key}
      style={{padding: 24, marginBottom: 24}}
    >
      {children}
    </div>
  ),
})

const paddedCalloutContainer = defineContainer({
  type: 'callout',
  arrayField: 'content',
  render: ({attributes, children}) => (
    <div {...attributes} style={{padding: 24}}>
      {children}
    </div>
  ),
})

const clickBetweenObjects = defineBehavior({
  on: 'mouse.click',
  guard: ({snapshot, event}) => {
    const {position} = event

    if (snapshot.context.readOnly) {
      return false
    }

    if (snapshot.context.selection && !isSelectionCollapsed(snapshot)) {
      return false
    }

    const clickedPath = position.isEditor
      ? position.selection.focus.path.slice(0, 1)
      : position.isContainer
        ? position.selection.focus.path
        : undefined

    if (!clickedPath) {
      return false
    }

    const clicked = getNode(snapshot, clickedPath)

    if (!clicked || !isLeafObject(snapshot, clicked.node, clicked.path)) {
      return false
    }

    const placement =
      position.block === 'start' ? ('before' as const) : ('after' as const)
    const sibling = getSibling(snapshot, clicked.path, {
      direction: placement === 'before' ? 'previous' : 'next',
    })

    if (!sibling || !isLeafObject(snapshot, sibling.node, sibling.path)) {
      return false
    }

    let container: RegisteredContainer | undefined

    for (const ancestor of getAncestors(snapshot, clicked.path).reverse()) {
      const resolved = getContainerChildren(
        snapshot.context.containers,
        ancestor.node,
        container,
      )

      if (!resolved) {
        return false
      }

      container = resolved.container
    }

    if (
      container &&
      !container.field.of.some(
        (member) => member.type === snapshot.context.schema.block.name,
      )
    ) {
      return false
    }

    return {clickedPath: clicked.path, placement}
  },
  actions: [
    ({snapshot}, {clickedPath, placement}) => [
      raise({
        type: 'insert.block',
        block: {_type: snapshot.context.schema.block.name},
        at: {
          anchor: {path: clickedPath, offset: 0},
          focus: {path: clickedPath, offset: 0},
        },
        placement,
        select: 'start',
      }),
    ],
  ],
})

describe('click above/below lonely block object in containers', () => {
  test('Scenario: clicking below a lonely block object inside a container inserts a text block after it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const imageKey = keyGenerator()

    const {locator, editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {
              _key: imageKey,
              _type: 'image',
              src: 'https://example.com/pic.png',
            },
          ],
        },
      ],
      children: (
        <NodePlugin nodes={[paddedCalloutContainer, imageBlockObject]} />
      ),
    })

    await userEvent.click(locator, {
      position: {
        x: 20,
        y: locator.element().getBoundingClientRect().height - 8,
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {
              _key: imageKey,
              _type: 'image',
              src: 'https://example.com/pic.png',
            },
            {
              _key: 'k4',
              _type: 'block',
              children: [
                {
                  _key: 'k5',
                  _type: 'span',
                  marks: [],
                  text: '',
                },
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: clicking above a lonely block object inside a container inserts a text block before it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const imageKey = keyGenerator()

    const {locator, editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {
              _key: imageKey,
              _type: 'image',
              src: 'https://example.com/pic.png',
            },
          ],
        },
      ],
      children: (
        <NodePlugin nodes={[paddedCalloutContainer, imageBlockObject]} />
      ),
    })

    await userEvent.click(locator, {position: {x: 20, y: 8}})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {
              _key: 'k4',
              _type: 'block',
              children: [
                {
                  _key: 'k5',
                  _type: 'span',
                  marks: [],
                  text: '',
                },
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _key: imageKey,
              _type: 'image',
              src: 'https://example.com/pic.png',
            },
          ],
        },
      ])
    })
  })
})

describe('click beside block objects with a click Behavior', () => {
  test('Scenario: clicking the gap between the first and second object at the root types into a new text block there', async () => {
    const fixtureKey = createTestKeyGenerator('fixture-')
    const firstImageKey = fixtureKey()
    const secondImageKey = fixtureKey()
    const thirdImageKey = fixtureKey()
    const expectedKey = createTestKeyGenerator()
    expectedKey()
    expectedKey()
    const blockKey = expectedKey()
    const spanKey = expectedKey()
    const {locator, editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition,
      initialValue: [
        {_key: firstImageKey, _type: 'image', src: 'foo'},
        {_key: secondImageKey, _type: 'image', src: 'foo'},
        {_key: thirdImageKey, _type: 'image', src: 'foo'},
      ],
      children: (
        <>
          <NodePlugin nodes={[imageBlockObject]} />
          <BehaviorPlugin behaviors={[clickBetweenObjects]} />
        </>
      ),
    })

    await userEvent.click(
      locator,
      gapPosition(locator, firstImageKey, secondImageKey),
    )
    await userEvent.keyboard('foo')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_key: firstImageKey, _type: 'image', src: 'foo'},
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: spanKey, _type: 'span', marks: [], text: 'foo'}],
          markDefs: [],
          style: 'normal',
        },
        {_key: secondImageKey, _type: 'image', src: 'foo'},
        {_key: thirdImageKey, _type: 'image', src: 'foo'},
      ])
    })
  })

  test('Scenario: clicking the gap between the second and third object at the root types into a new text block there', async () => {
    const fixtureKey = createTestKeyGenerator('fixture-')
    const firstImageKey = fixtureKey()
    const secondImageKey = fixtureKey()
    const thirdImageKey = fixtureKey()
    const expectedKey = createTestKeyGenerator()
    expectedKey()
    expectedKey()
    const blockKey = expectedKey()
    const spanKey = expectedKey()
    const {locator, editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition,
      initialValue: [
        {_key: firstImageKey, _type: 'image', src: 'foo'},
        {_key: secondImageKey, _type: 'image', src: 'foo'},
        {_key: thirdImageKey, _type: 'image', src: 'foo'},
      ],
      children: (
        <>
          <NodePlugin nodes={[imageBlockObject]} />
          <BehaviorPlugin behaviors={[clickBetweenObjects]} />
        </>
      ),
    })

    await userEvent.click(
      locator,
      gapPosition(locator, secondImageKey, thirdImageKey),
    )
    await userEvent.keyboard('foo')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_key: firstImageKey, _type: 'image', src: 'foo'},
        {_key: secondImageKey, _type: 'image', src: 'foo'},
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: spanKey, _type: 'span', marks: [], text: 'foo'}],
          markDefs: [],
          style: 'normal',
        },
        {_key: thirdImageKey, _type: 'image', src: 'foo'},
      ])
    })
  })

  test('Scenario: clicking the gap between the first and second object in a container types into a new text block there', async () => {
    const fixtureKey = createTestKeyGenerator('fixture-')
    const calloutKey = fixtureKey()
    const firstImageKey = fixtureKey()
    const secondImageKey = fixtureKey()
    const thirdImageKey = fixtureKey()
    const expectedKey = createTestKeyGenerator()
    expectedKey()
    expectedKey()
    const blockKey = expectedKey()
    const spanKey = expectedKey()
    const {locator, editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition,
      initialValue: [
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {_key: firstImageKey, _type: 'image', src: 'foo'},
            {_key: secondImageKey, _type: 'image', src: 'foo'},
            {_key: thirdImageKey, _type: 'image', src: 'foo'},
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={[paddedCalloutContainer, imageBlockObject]} />
          <BehaviorPlugin behaviors={[clickBetweenObjects]} />
        </>
      ),
    })

    await userEvent.click(
      locator,
      gapPosition(locator, firstImageKey, secondImageKey),
    )
    await userEvent.keyboard('foo')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {_key: firstImageKey, _type: 'image', src: 'foo'},
            {
              _key: blockKey,
              _type: 'block',
              children: [
                {_key: spanKey, _type: 'span', marks: [], text: 'foo'},
              ],
              markDefs: [],
              style: 'normal',
            },
            {_key: secondImageKey, _type: 'image', src: 'foo'},
            {_key: thirdImageKey, _type: 'image', src: 'foo'},
          ],
        },
      ])
    })
  })

  test('Scenario: clicking the gap between the second and third object in a container types into a new text block there', async () => {
    const fixtureKey = createTestKeyGenerator('fixture-')
    const calloutKey = fixtureKey()
    const firstImageKey = fixtureKey()
    const secondImageKey = fixtureKey()
    const thirdImageKey = fixtureKey()
    const expectedKey = createTestKeyGenerator()
    expectedKey()
    expectedKey()
    const blockKey = expectedKey()
    const spanKey = expectedKey()
    const {locator, editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition,
      initialValue: [
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {_key: firstImageKey, _type: 'image', src: 'foo'},
            {_key: secondImageKey, _type: 'image', src: 'foo'},
            {_key: thirdImageKey, _type: 'image', src: 'foo'},
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={[paddedCalloutContainer, imageBlockObject]} />
          <BehaviorPlugin behaviors={[clickBetweenObjects]} />
        </>
      ),
    })

    await userEvent.click(
      locator,
      gapPosition(locator, secondImageKey, thirdImageKey),
    )
    await userEvent.keyboard('foo')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {_key: firstImageKey, _type: 'image', src: 'foo'},
            {_key: secondImageKey, _type: 'image', src: 'foo'},
            {
              _key: blockKey,
              _type: 'block',
              children: [
                {_key: spanKey, _type: 'span', marks: [], text: 'foo'},
              ],
              markDefs: [],
              style: 'normal',
            },
            {_key: thirdImageKey, _type: 'image', src: 'foo'},
          ],
        },
      ])
    })
  })

  test('Scenario: clicking above a lone object at the root types into a new text block there', async () => {
    const fixtureKey = createTestKeyGenerator('fixture-')
    const firstImageKey = fixtureKey()
    const expectedKey = createTestKeyGenerator()
    expectedKey()
    expectedKey()
    const blockKey = expectedKey()
    const spanKey = expectedKey()
    const {locator, editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition,
      editableProps: {style: {padding: '24px 0'}},
      initialValue: [{_key: firstImageKey, _type: 'image', src: 'foo'}],
      children: (
        <>
          <NodePlugin nodes={[imageBlockObject]} />
          <BehaviorPlugin behaviors={[clickBetweenObjects]} />
        </>
      ),
    })

    await userEvent.click(locator, {position: {x: 20, y: 8}})
    await userEvent.keyboard('foo')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: spanKey, _type: 'span', marks: [], text: 'foo'}],
          markDefs: [],
          style: 'normal',
        },
        {_key: firstImageKey, _type: 'image', src: 'foo'},
      ])
    })
  })

  test('Scenario: clicking below a lone object at the root types into a new text block there', async () => {
    const fixtureKey = createTestKeyGenerator('fixture-')
    const firstImageKey = fixtureKey()
    const expectedKey = createTestKeyGenerator()
    expectedKey()
    expectedKey()
    const blockKey = expectedKey()
    const spanKey = expectedKey()
    const {locator, editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition,
      editableProps: {style: {padding: '24px 0'}},
      initialValue: [{_key: firstImageKey, _type: 'image', src: 'foo'}],
      children: (
        <>
          <NodePlugin nodes={[imageBlockObject]} />
          <BehaviorPlugin behaviors={[clickBetweenObjects]} />
        </>
      ),
    })

    await userEvent.click(locator, belowPosition(locator))
    await userEvent.keyboard('foo')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {_key: firstImageKey, _type: 'image', src: 'foo'},
        {
          _key: blockKey,
          _type: 'block',
          children: [{_key: spanKey, _type: 'span', marks: [], text: 'foo'}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: clicking above a lone object in a container types into a new text block there', async () => {
    const fixtureKey = createTestKeyGenerator('fixture-')
    const calloutKey = fixtureKey()
    const firstImageKey = fixtureKey()
    const expectedKey = createTestKeyGenerator()
    expectedKey()
    expectedKey()
    const blockKey = expectedKey()
    const spanKey = expectedKey()
    const {locator, editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition,
      initialValue: [
        {
          _key: calloutKey,
          _type: 'callout',
          content: [{_key: firstImageKey, _type: 'image', src: 'foo'}],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={[paddedCalloutContainer, imageBlockObject]} />
          <BehaviorPlugin behaviors={[clickBetweenObjects]} />
        </>
      ),
    })

    await userEvent.click(locator, {position: {x: 20, y: 8}})
    await userEvent.keyboard('foo')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {
              _key: blockKey,
              _type: 'block',
              children: [
                {_key: spanKey, _type: 'span', marks: [], text: 'foo'},
              ],
              markDefs: [],
              style: 'normal',
            },
            {_key: firstImageKey, _type: 'image', src: 'foo'},
          ],
        },
      ])
    })
  })

  test('Scenario: clicking below a lone object in a container types into a new text block there', async () => {
    const fixtureKey = createTestKeyGenerator('fixture-')
    const calloutKey = fixtureKey()
    const firstImageKey = fixtureKey()
    const expectedKey = createTestKeyGenerator()
    expectedKey()
    expectedKey()
    const blockKey = expectedKey()
    const spanKey = expectedKey()
    const {locator, editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition,
      initialValue: [
        {
          _key: calloutKey,
          _type: 'callout',
          content: [{_key: firstImageKey, _type: 'image', src: 'foo'}],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={[paddedCalloutContainer, imageBlockObject]} />
          <BehaviorPlugin behaviors={[clickBetweenObjects]} />
        </>
      ),
    })

    await userEvent.click(locator, belowPosition(locator))
    await userEvent.keyboard('foo')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {_key: firstImageKey, _type: 'image', src: 'foo'},
            {
              _key: blockKey,
              _type: 'block',
              children: [
                {_key: spanKey, _type: 'span', marks: [], text: 'foo'},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ])
    })
  })
})

const nestedChildren = (
  <>
    <NodePlugin
      nodes={[paddedCalloutContainer, paddedBoxContainer, imageBlockObject]}
    />
    <BehaviorPlugin behaviors={[clickBetweenObjects]} />
  </>
)

describe('click in a gap without a click Behavior or in a restricted field', () => {
  test('Scenario: clicking the gap between two block objects in a container inserts nothing without a Behavior', async () => {
    const fixtureKey = createTestKeyGenerator('fixture-')
    const calloutKey = fixtureKey()
    const firstImageKey = fixtureKey()
    const secondImageKey = fixtureKey()
    const thirdImageKey = fixtureKey()
    const value = [
      {
        _key: calloutKey,
        _type: 'callout',
        content: [
          {_key: firstImageKey, _type: 'image', src: 'foo'},
          {_key: secondImageKey, _type: 'image', src: 'foo'},
          {_key: thirdImageKey, _type: 'image', src: 'foo'},
        ],
      },
    ]
    const {locator, editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition,
      initialValue: value,
      children: (
        <NodePlugin nodes={[paddedCalloutContainer, imageBlockObject]} />
      ),
    })

    await userEvent.click(
      locator,
      gapPosition(locator, firstImageKey, secondImageKey),
    )

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).not.toBeNull()
    })
    expect(editor.getSnapshot().context.value).toEqual(value)
  })

  test('Scenario: clicking the gap between two block objects in a field without text blocks inserts nothing', async () => {
    const fixtureKey = createTestKeyGenerator('fixture-')
    const vaultKey = fixtureKey()
    const firstImageKey = fixtureKey()
    const secondImageKey = fixtureKey()
    const value = [
      {
        _key: vaultKey,
        _type: 'vault',
        content: [
          {_key: firstImageKey, _type: 'image', src: 'foo'},
          {_key: secondImageKey, _type: 'image', src: 'foo'},
        ],
      },
    ]
    const {locator, editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition,
      initialValue: value,
      children: (
        <>
          <NodePlugin nodes={[vaultContainer, imageBlockObject]} />
          <BehaviorPlugin behaviors={[clickBetweenObjects]} />
        </>
      ),
    })

    await userEvent.click(
      locator,
      gapPosition(locator, firstImageKey, secondImageKey),
    )

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).not.toBeNull()
    })
    expect(editor.getSnapshot().context.value).toEqual(value)
  })

  test('Scenario: clicking the gap between two objects of a nested container inserts a text block in the inner container', async () => {
    const fixtureKey = createTestKeyGenerator('fixture-')
    const calloutKey = fixtureKey()
    const boxKey = fixtureKey()
    const firstImageKey = fixtureKey()
    const secondImageKey = fixtureKey()
    const thirdImageKey = fixtureKey()
    const expectedKey = createTestKeyGenerator()
    expectedKey()
    expectedKey()
    const blockKey = expectedKey()
    const spanKey = expectedKey()
    const nestedValue = [
      {
        _key: calloutKey,
        _type: 'callout',
        content: [
          {
            _key: boxKey,
            _type: 'box',
            content: [
              {_key: firstImageKey, _type: 'image', src: 'foo'},
              {_key: secondImageKey, _type: 'image', src: 'foo'},
            ],
          },
          {_key: thirdImageKey, _type: 'image', src: 'foo'},
        ],
      },
    ]
    const {locator, editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition,
      initialValue: nestedValue,
      children: nestedChildren,
    })

    await userEvent.click(
      locator,
      gapPosition(locator, firstImageKey, secondImageKey, 36),
    )
    await userEvent.keyboard('foo')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {
              _key: boxKey,
              _type: 'box',
              content: [
                {_key: firstImageKey, _type: 'image', src: 'foo'},
                {
                  _key: blockKey,
                  _type: 'block',
                  children: [
                    {_key: spanKey, _type: 'span', marks: [], text: 'foo'},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
                {_key: secondImageKey, _type: 'image', src: 'foo'},
              ],
            },
            {_key: thirdImageKey, _type: 'image', src: 'foo'},
          ],
        },
      ])
    })
  })

  test('Scenario: clicking the gap between a nested container and its sibling reports that child and its side and inserts nothing', async () => {
    const fixtureKey = createTestKeyGenerator('fixture-')
    const calloutKey = fixtureKey()
    const boxKey = fixtureKey()
    const firstImageKey = fixtureKey()
    const secondImageKey = fixtureKey()
    const thirdImageKey = fixtureKey()
    const positions: Array<unknown> = []
    const nestedValue = [
      {
        _key: calloutKey,
        _type: 'callout',
        content: [
          {
            _key: boxKey,
            _type: 'box',
            content: [
              {_key: firstImageKey, _type: 'image', src: 'foo'},
              {_key: secondImageKey, _type: 'image', src: 'foo'},
            ],
          },
          {_key: thirdImageKey, _type: 'image', src: 'foo'},
        ],
      },
    ]
    const {locator, editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition,
      initialValue: nestedValue,
      children: (
        <>
          <NodePlugin
            nodes={[
              paddedCalloutContainer,
              paddedBoxContainer,
              imageBlockObject,
            ]}
          />
          <BehaviorPlugin
            behaviors={[
              clickBetweenObjects,
              defineBehavior({
                on: 'mouse.click',
                guard: ({event}) => {
                  positions.push(event.position)
                  return false
                },
                actions: [],
              }),
            ]}
          />
        </>
      ),
    })

    await userEvent.click(
      locator,
      gapPosition(locator, boxKey, thirdImageKey, 12),
    )

    await vi.waitFor(() => {
      expect(positions).toEqual([
        {
          block: 'start',
          isEditor: false,
          isContainer: true,
          selection: {
            anchor: {
              path: [{_key: calloutKey}, 'content', {_key: thirdImageKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: calloutKey}, 'content', {_key: thirdImageKey}],
              offset: 0,
            },
          },
        },
      ])
    })
    expect(editor.getSnapshot().context.value).toEqual(nestedValue)
  })
})

function gapPosition(
  locator: ElementLocator,
  upperKey: string,
  lowerKey: string,
  x = 20,
) {
  const editableRect = locator.element().getBoundingClientRect()
  const upperRect = locator
    .element()
    .querySelector(`[data-testid="${upperKey}"]`)!
    .getBoundingClientRect()
  const lowerRect = locator
    .element()
    .querySelector(`[data-testid="${lowerKey}"]`)!
    .getBoundingClientRect()

  return {
    position: {
      x,
      y: (upperRect.bottom + lowerRect.top) / 2 - editableRect.top,
    },
  }
}

function belowPosition(locator: ElementLocator) {
  return {
    position: {x: 20, y: locator.element().getBoundingClientRect().height - 8},
  }
}

type ElementLocator = {element: () => Element}

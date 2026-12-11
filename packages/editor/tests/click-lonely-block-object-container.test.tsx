import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {defineContainer, defineSchema} from '../src'
import {NodePlugin} from '../src/plugins'
import {defineTextBlock} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'

const schemaDefinition = defineSchema({
  blockObjects: [
    {name: 'image', fields: [{name: 'src', type: 'string'}]},
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block'}, {type: 'image'}],
        },
      ],
    },
  ],
})

const calloutContainer = defineContainer({
  type: 'callout',
  arrayField: 'content',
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
      children: <NodePlugin nodes={[calloutContainer]} />,
    })

    await userEvent.click(locator)

    const imageSelection = {
      anchor: {
        path: [{_key: calloutKey}, 'content', {_key: imageKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: calloutKey}, 'content', {_key: imageKey}],
        offset: 0,
      },
    }

    editor.send({type: 'select', at: imageSelection})

    editor.send({
      type: 'mouse.click',
      position: {
        block: 'end',
        isEditor: false,
        isContainer: true,
        selection: {
          anchor: {path: [{_key: calloutKey}], offset: 0},
          focus: {path: [{_key: calloutKey}], offset: 0},
        },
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
      children: <NodePlugin nodes={[calloutContainer]} />,
    })

    await userEvent.click(locator)

    const imageSelection = {
      anchor: {
        path: [{_key: calloutKey}, 'content', {_key: imageKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: calloutKey}, 'content', {_key: imageKey}],
        offset: 0,
      },
    }

    editor.send({type: 'select', at: imageSelection})

    editor.send({
      type: 'mouse.click',
      position: {
        block: 'start',
        isEditor: false,
        isContainer: true,
        selection: {
          anchor: {path: [{_key: calloutKey}], offset: 0},
          focus: {path: [{_key: calloutKey}], offset: 0},
        },
      },
    })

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

const renamedSchemaDefinition = defineSchema({
  blockObjects: [
    {name: 'image', fields: [{name: 'src', type: 'string'}]},
    {
      name: 'callout',
      fields: [
        {
          name: 'content',
          type: 'array',
          of: [{type: 'block', name: 'paragraph'}, {type: 'image'}],
        },
      ],
    },
  ],
})

const renamedCalloutContainer = defineContainer({
  type: 'callout',
  arrayField: 'content',
  of: [defineTextBlock({type: 'paragraph'})],
})

describe('click above/below lonely block object in a container that renames its text block', () => {
  test('Scenario: clicking below a lonely block object inside a renaming container inserts a renamed text block after it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const imageKey = keyGenerator()

    const {locator, editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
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
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: calloutKey}, 'content', {_key: imageKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: calloutKey}, 'content', {_key: imageKey}],
          offset: 0,
        },
      },
    })

    editor.send({
      type: 'mouse.click',
      position: {
        block: 'end',
        isEditor: false,
        isContainer: true,
        selection: {
          anchor: {path: [{_key: calloutKey}], offset: 0},
          focus: {path: [{_key: calloutKey}], offset: 0},
        },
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
              _type: 'paragraph',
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

  test('Scenario: clicking above a lonely block object inside a renaming container inserts a renamed text block before it', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const imageKey = keyGenerator()

    const {locator, editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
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
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: calloutKey}, 'content', {_key: imageKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: calloutKey}, 'content', {_key: imageKey}],
          offset: 0,
        },
      },
    })

    editor.send({
      type: 'mouse.click',
      position: {
        block: 'start',
        isEditor: false,
        isContainer: true,
        selection: {
          anchor: {path: [{_key: calloutKey}], offset: 0},
          focus: {path: [{_key: calloutKey}], offset: 0},
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {
              _key: 'k4',
              _type: 'paragraph',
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

describe('click above/below a renamed text block at a container edge', () => {
  test('Scenario: clicking below a renamed text block inside a renaming container inserts nothing', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const paragraphKey = keyGenerator()
    const spanKey = keyGenerator()

    const {locator, editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {
              _key: paragraphKey,
              _type: 'paragraph',
              children: [
                {_key: spanKey, _type: 'span', marks: [], text: 'foo'},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: paragraphKey},
            'children',
            {_key: spanKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: paragraphKey},
            'children',
            {_key: spanKey},
          ],
          offset: 0,
        },
      },
    })

    editor.send({
      type: 'mouse.click',
      position: {
        block: 'end',
        isEditor: false,
        isContainer: true,
        selection: {
          anchor: {path: [{_key: calloutKey}], offset: 0},
          focus: {path: [{_key: calloutKey}], offset: 0},
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {
              _key: paragraphKey,
              _type: 'paragraph',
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

  test('Scenario: clicking above a renamed text block inside a renaming container inserts nothing', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const paragraphKey = keyGenerator()
    const spanKey = keyGenerator()

    const {locator, editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: renamedSchemaDefinition,
      initialValue: [
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {
              _key: paragraphKey,
              _type: 'paragraph',
              children: [
                {_key: spanKey, _type: 'span', marks: [], text: 'foo'},
              ],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: <NodePlugin nodes={[renamedCalloutContainer]} />,
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: paragraphKey},
            'children',
            {_key: spanKey},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: calloutKey},
            'content',
            {_key: paragraphKey},
            'children',
            {_key: spanKey},
          ],
          offset: 0,
        },
      },
    })

    editor.send({
      type: 'mouse.click',
      position: {
        block: 'start',
        isEditor: false,
        isContainer: true,
        selection: {
          anchor: {path: [{_key: calloutKey}], offset: 0},
          focus: {path: [{_key: calloutKey}], offset: 0},
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _key: calloutKey,
          _type: 'callout',
          content: [
            {
              _key: paragraphKey,
              _type: 'paragraph',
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

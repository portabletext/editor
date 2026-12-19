import {defineContainer, defineSchema} from '@portabletext/editor'
import {NodePlugin} from '@portabletext/editor/plugins'
import {createTestEditor} from '@portabletext/editor/test/vitest'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {MarkdownShortcutsPlugin} from './plugin.markdown-shortcuts'

describe('Markdown shortcuts and the sub-schema at the focus', () => {
  test('Scenario: `defaultStyle` is only queried when backspace can clear a style', async () => {
    const schemaDefinition = defineSchema({
      styles: [{name: 'normal'}, {name: 'h1'}],
    })
    const defaultStyle = vi.fn(
      ({
        context,
      }: {
        context: {schema: {styles: ReadonlyArray<{name: string}>}}
      }) => context.schema.styles[0]?.name,
    )
    const {editor, locator} = await createTestEditor({
      schemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'b1',
          children: [{_type: 'span', _key: 's1', text: 'heading', marks: []}],
          markDefs: [],
          style: 'h1',
        },
      ],
      children: <MarkdownShortcutsPlugin defaultStyle={defaultStyle} />,
    })
    await userEvent.click(locator)

    // Mid-block: the style cannot clear here, so the consumer callback
    // is never consulted.
    const midPoint = {
      path: [{_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 7,
    }
    editor.send({type: 'select', at: {anchor: midPoint, focus: midPoint}})
    expect(editor.getSnapshot().context.selection?.focus.offset).toBe(7)
    // The semantic event the behavior listens on, dispatched directly:
    // physical keystrokes after programmatic selection moves are flaky on
    // webkit, and input plumbing is not what this pin is about.
    editor.send({type: 'delete.backward', unit: 'character'})
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 's1', text: 'headin', marks: []}],
        markDefs: [],
        style: 'h1',
      },
    ])
    expect(defaultStyle).not.toHaveBeenCalled()

    // At the block's start it is consulted, and the style clears.
    const startPoint = {
      path: [{_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 0,
    }
    editor.send({type: 'select', at: {anchor: startPoint, focus: startPoint}})
    expect(editor.getSnapshot().context.selection?.focus.offset).toBe(0)
    editor.send({type: 'delete.backward', unit: 'character'})
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 's1', text: 'headin', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(defaultStyle).toHaveBeenCalled()
  })

  test('Scenario: typing `# ` inside a code-block-line does not consume the keystroke', async () => {
    const schemaDefinition = defineSchema({
      decorators: [{name: 'strong'}, {name: 'em'}],
      styles: [{name: 'normal'}, {name: 'h1'}, {name: 'h2'}, {name: 'h3'}],
      lists: [{name: 'bullet'}, {name: 'number'}],
      blockObjects: [
        {
          name: 'code-block',
          fields: [
            {
              name: 'lines',
              type: 'array',
              of: [
                {
                  type: 'block',
                  decorators: [{name: 'code'}],
                  styles: [{name: 'code'}],
                  lists: [],
                  annotations: [],
                  inlineObjects: [],
                },
              ],
            },
          ],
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

    const initialValue = [
      {
        _type: 'code-block',
        _key: 'cb1',
        lines: [
          {
            _type: 'block',
            _key: 'l1',
            children: [{_type: 'span', _key: 's1', text: '', marks: []}],
            markDefs: [],
            style: 'code',
          },
        ],
      },
    ]

    const {editor} = await createTestEditor({
      schemaDefinition,
      initialValue,
      children: (
        <>
          <NodePlugin nodes={[codeBlockContainer]} />
          <MarkdownShortcutsPlugin
            defaultStyle={({context}) => context.schema.styles[0]?.name}
            headingStyle={({context, props}) =>
              context.schema.styles.find(
                (style) => style.name === `h${props.level}`,
              )?.name
            }
            blockquoteStyle={({context}) =>
              context.schema.styles.find((style) => style.name === 'blockquote')
                ?.name
            }
            unorderedList={({context}) =>
              context.schema.lists.find((list) => list.name === 'bullet')?.name
            }
            orderedList={({context}) =>
              context.schema.lists.find((list) => list.name === 'number')?.name
            }
          />
        </>
      ),
    })

    const codeBlockElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="code-block"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(codeBlockElement)
    await userEvent.keyboard('# ')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'code-block',
          _key: 'cb1',
          lines: [
            {
              _type: 'block',
              _key: 'l1',
              children: [{_type: 'span', _key: 's1', text: '# ', marks: []}],
              markDefs: [],
              style: 'code',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: typing `- ` inside a code-block-line does not consume the keystroke', async () => {
    const schemaDefinition = defineSchema({
      styles: [{name: 'normal'}],
      lists: [{name: 'bullet'}, {name: 'number'}],
      blockObjects: [
        {
          name: 'code-block',
          fields: [
            {
              name: 'lines',
              type: 'array',
              of: [
                {
                  type: 'block',
                  decorators: [{name: 'code'}],
                  styles: [{name: 'code'}],
                  lists: [],
                  annotations: [],
                  inlineObjects: [],
                },
              ],
            },
          ],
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

    const {editor} = await createTestEditor({
      schemaDefinition,
      initialValue: [
        {
          _type: 'code-block',
          _key: 'cb1',
          lines: [
            {
              _type: 'block',
              _key: 'l1',
              children: [{_type: 'span', _key: 's1', text: '', marks: []}],
              markDefs: [],
              style: 'code',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={[codeBlockContainer]} />
          <MarkdownShortcutsPlugin
            defaultStyle={({context}) => context.schema.styles[0]?.name}
            unorderedList={({context}) =>
              context.schema.lists.find((list) => list.name === 'bullet')?.name
            }
            orderedList={({context}) =>
              context.schema.lists.find((list) => list.name === 'number')?.name
            }
          />
        </>
      ),
    })

    const codeBlockElement = await vi.waitFor(() => {
      const element = document.querySelector('[data-testid="code-block"]')
      expect(element).not.toEqual(null)
      return element!
    })

    await userEvent.click(codeBlockElement)
    await userEvent.keyboard('- ')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'code-block',
          _key: 'cb1',
          lines: [
            {
              _type: 'block',
              _key: 'l1',
              children: [{_type: 'span', _key: 's1', text: '- ', marks: []}],
              markDefs: [],
              style: 'code',
            },
          ],
        },
      ])
    })
  })

  test('Scenario: typing a markdown link when no link annotation is declared does not consume the keystroke or move the caret', async () => {
    const schemaDefinition = defineSchema({
      decorators: [{name: 'strong'}],
      styles: [{name: 'normal'}],
      // No link annotation declared.
      annotations: [],
    })

    const {editor, locator} = await createTestEditor({
      schemaDefinition,
      children: (
        <MarkdownShortcutsPlugin
          defaultStyle={({context}) => context.schema.styles[0]?.name}
          linkObject={({context, props}) => {
            const link = context.schema.annotations.find(
              (annotation) => annotation.name === 'link',
            )
            if (!link) {
              return undefined
            }
            return {_type: link.name, href: props.href}
          }}
        />
      ),
    })

    await userEvent.click(locator)
    await userEvent.keyboard('[[foo](bar)')

    await vi.waitFor(() => {
      const value = editor.getSnapshot().context.value
      expect(value).toHaveLength(1)
      const block = value[0] as {
        children: Array<{text: string}>
        markDefs: Array<unknown>
      }
      expect(block.children[0].text).toEqual('[foo](bar)')
      expect(block.markDefs).toEqual([])

      const selection = editor.getSnapshot().context.selection
      expect(selection?.anchor.offset).toEqual(10)
      expect(selection?.focus.offset).toEqual(10)
    })
  })

  test('Scenario: backspace at the start of a renamed text block clears its style', async () => {
    const schemaDefinition = defineSchema({
      styles: [{name: 'normal'}, {name: 'h1'}],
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
                  name: 'paragraph',
                  styles: [{name: 'normal'}, {name: 'h1'}],
                },
              ],
            },
          ],
        },
      ],
    })

    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: fooBlockKey,
              children: [
                {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: barBlockKey,
              children: [
                {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
              ],
              markDefs: [],
              style: 'h1',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin
            nodes={[defineContainer({type: 'callout', arrayField: 'content'})]}
          />
          <MarkdownShortcutsPlugin
            defaultStyle={({context}) => context.schema.styles[0]?.name}
          />
        </>
      ),
    })

    const point = {
      path: [
        {_key: calloutKey},
        'content',
        {_key: barBlockKey},
        'children',
        {_key: barSpanKey},
      ],
      offset: 0,
    }
    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: point, focus: point}})
    editor.send({type: 'delete.backward', unit: 'character'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'callout',
          _key: calloutKey,
          content: [
            {
              _type: 'paragraph',
              _key: fooBlockKey,
              children: [
                {_type: 'span', _key: fooSpanKey, text: 'foo', marks: []},
              ],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'paragraph',
              _key: barBlockKey,
              children: [
                {_type: 'span', _key: barSpanKey, text: 'bar', marks: []},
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

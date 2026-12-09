import {defineSchema} from '@portabletext/editor'
import {parameterTypes} from '@portabletext/editor/test'
import {
  createTestEditor,
  stepDefinitions,
  type Context,
} from '@portabletext/editor/test/vitest'
import {InputRulePlugin} from '@portabletext/plugin-input-rule'
import {Before} from 'racejar'
import {Feature} from 'racejar/vitest'
import {expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {createMarkdownLinkRule} from './rule.markdown-link'
import markdownLinkFeature from './rule.markdown-link.feature?raw'

const markdownLinkRule = createMarkdownLinkRule({
  linkObject: ({props}) => ({
    _type: 'link',
    href: props.href,
  }),
})

Feature({
  hooks: [
    Before(async (context: Context) => {
      const {editor, locator} = await createTestEditor({
        children: (
          <>
            <InputRulePlugin rules={[markdownLinkRule]} />
          </>
        ),
        schemaDefinition: defineSchema({
          decorators: [{name: 'strong'}, {name: 'em'}],
          annotations: [{name: 'link'}, {name: 'comment'}],
          inlineObjects: [{name: 'stock-ticker'}],
        }),
      })

      context.locator = locator
      context.editor = editor
    }),
  ],
  featureText: markdownLinkFeature,
  stepDefinitions,
  parameterTypes,
})

test.each([
  ['[[foo](<bar baz>)', 'bar baz'],
  ['[[foo](<bar\\>baz>)', 'bar\\>baz'],
  ['[[foo](<bar\\<baz>)', 'bar\\<baz'],
  ['[[foo](bar<baz)', 'bar<baz'],
  ['[[foo](bar>baz)', 'bar>baz'],
  ['[[foo](bar\u00a0baz)', 'bar\u00a0baz'],
])(
  'Scenario: typing %s links to the CommonMark destination',
  async (typed, href) => {
    const {editor, locator} = await createTestEditor({
      children: <InputRulePlugin rules={[markdownLinkRule]} />,
      schemaDefinition: defineSchema({
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      }),
    })

    await userEvent.click(locator)
    await userEvent.type(locator, typed)

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k4', text: 'foo', marks: ['k2']}],
          markDefs: [{_type: 'link', _key: 'k2', href}],
          style: 'normal',
        },
      ])
    })
  },
)

test('Scenario: link text with a soft break stays as typed', async () => {
  const {editor, locator} = await createTestEditor({
    children: <InputRulePlugin rules={[markdownLinkRule]} />,
    schemaDefinition: defineSchema({
      annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
    }),
  })

  await userEvent.click(locator)
  await userEvent.type(locator, '[[foo{Shift>}{Enter}{/Shift}bar](baz)')

  await vi.waitFor(() => {
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'k0',
        children: [
          {_type: 'span', _key: 'k1', text: '[foo\nbar](baz)', marks: []},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])
  })
})

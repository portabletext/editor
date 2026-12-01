import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {execute} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {createTestEditor} from '../src/test/vitest'
import {
  getSelectionAfterText,
  getTextSelection,
} from '../test-utils/text-selection'

describe('event.annotation.add', () => {
  describe('Adding annotation to part of text', () => {
    test('Scenario: Adding an annotation at `at` without a selection annotates the text', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          annotations: [
            {name: 'link', fields: [{name: 'href', type: 'string'}]},
          ],
        }),
        initialValue: [
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: spanKey, text: 'foo bar baz', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'annotation.add',
        at: getTextSelection(editor.getSnapshot().context, 'bar'),
        annotation: {
          name: 'link',
          value: {
            href: 'https://sanity.io',
          },
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {
                _type: 'span',
                _key: spanKey,
                text: 'foo ',
                marks: [],
              },
              {
                _type: 'span',
                _key: 'k6',
                text: 'bar',
                marks: ['k4'],
              },
              {
                _type: 'span',
                _key: 'k5',
                text: ' baz',
                marks: [],
              },
            ],
            markDefs: [{_key: 'k4', _type: 'link', href: 'https://sanity.io'}],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: Adding an annotation at `at` with a selection annotates the text', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          annotations: [
            {name: 'link', fields: [{name: 'href', type: 'string'}]},
          ],
        }),
        initialValue: [
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: spanKey, text: 'foo bar baz', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'select',
        at: getTextSelection(editor.getSnapshot().context, 'foo'),
      })

      editor.send({
        type: 'annotation.add',
        at: getTextSelection(editor.getSnapshot().context, 'bar'),
        annotation: {
          name: 'link',
          value: {
            href: 'https://sanity.io',
          },
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {
                _type: 'span',
                _key: spanKey,
                text: 'foo ',
                marks: [],
              },
              {
                _type: 'span',
                _key: 'k6',
                text: 'bar',
                marks: ['k4'],
              },
              {
                _type: 'span',
                _key: 'k5',
                text: ' baz',
                marks: [],
              },
            ],
            markDefs: [{_key: 'k4', _type: 'link', href: 'https://sanity.io'}],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: Adding an annotation without `at` annotates the selected text', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          annotations: [
            {name: 'link', fields: [{name: 'href', type: 'string'}]},
          ],
        }),
        initialValue: [
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: spanKey, text: 'foo bar baz', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'select',
        at: getTextSelection(editor.getSnapshot().context, 'bar'),
      })

      editor.send({
        type: 'annotation.add',
        annotation: {
          name: 'link',
          value: {
            href: 'https://sanity.io',
          },
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: spanKey, text: 'foo ', marks: []},
              {_type: 'span', _key: 'k6', text: 'bar', marks: ['k4']},
              {_type: 'span', _key: 'k5', text: ' baz', marks: []},
            ],
            markDefs: [{_key: 'k4', _type: 'link', href: 'https://sanity.io'}],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: Adding an annotation without `at` or a selection changes nothing', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          annotations: [
            {name: 'link', fields: [{name: 'href', type: 'string'}]},
          ],
        }),
        initialValue: [
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: spanKey, text: 'foo bar baz', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'annotation.add',
        annotation: {
          name: 'link',
          value: {
            href: 'https://sanity.io',
          },
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {
                _type: 'span',
                _key: spanKey,
                text: 'foo bar baz',
                marks: [],
              },
            ],
            markDefs: [],
            style: 'normal',
          },
        ])
      })
    })
  })

  describe('Adding annotation across multiple blocks', () => {
    test('Scenario: Adding an annotation with `at` spanning two blocks annotates the text in both blocks', async () => {
      const keyGenerator = createTestKeyGenerator()
      const block1Key = keyGenerator()
      const span1Key = keyGenerator()
      const block2Key = keyGenerator()
      const span2Key = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          annotations: [
            {name: 'link', fields: [{name: 'href', type: 'string'}]},
          ],
        }),
        initialValue: [
          {
            _type: 'block',
            _key: block1Key,
            children: [
              {_type: 'span', _key: span1Key, text: 'foo bar', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: block2Key,
            children: [
              {_type: 'span', _key: span2Key, text: 'baz qux', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'annotation.add',
        at: {
          anchor: {
            path: [{_key: block1Key}, 'children', {_key: span1Key}],
            offset: 4,
          },
          focus: {
            path: [{_key: block2Key}, 'children', {_key: span2Key}],
            offset: 3,
          },
        },
        annotation: {
          name: 'link',
          value: {
            href: 'https://sanity.io',
          },
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: block1Key,
            children: [
              {_type: 'span', _key: span1Key, text: 'foo ', marks: []},
              {_type: 'span', _key: 'k8', text: 'bar', marks: ['k6']},
            ],
            markDefs: [{_key: 'k6', _type: 'link', href: 'https://sanity.io'}],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: block2Key,
            children: [
              {_type: 'span', _key: span2Key, text: 'baz', marks: ['k9']},
              {_type: 'span', _key: 'k7', text: ' qux', marks: []},
            ],
            markDefs: [{_key: 'k9', _type: 'link', href: 'https://sanity.io'}],
            style: 'normal',
          },
        ])
      })
    })
  })

  describe('Collapsed selection word expansion', () => {
    test('Scenario: Adding an annotation with a collapsed `at` inside a word annotates the whole word', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          annotations: [
            {name: 'link', fields: [{name: 'href', type: 'string'}]},
          ],
        }),
        initialValue: [
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: spanKey, text: 'foo bar baz', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'annotation.add',
        at: getSelectionAfterText(editor.getSnapshot().context, 'ba'),
        annotation: {
          name: 'link',
          value: {
            href: 'https://sanity.io',
          },
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: spanKey, text: 'foo ', marks: []},
              {_type: 'span', _key: 'k6', text: 'bar', marks: ['k4']},
              {_type: 'span', _key: 'k5', text: ' baz', marks: []},
            ],
            markDefs: [{_key: 'k4', _type: 'link', href: 'https://sanity.io'}],
            style: 'normal',
          },
        ])
      })
    })
  })

  describe('Overlapping annotations', () => {
    test('Scenario: Adding a link at `at` over an existing link without a selection replaces the existing link', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const span1Key = keyGenerator()
      const span2Key = keyGenerator()
      const span3Key = keyGenerator()
      const linkKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          annotations: [
            {name: 'link', fields: [{name: 'href', type: 'string'}]},
          ],
        }),
        initialValue: [
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: span1Key, text: 'foo ', marks: []},
              {_type: 'span', _key: span2Key, text: 'bar', marks: [linkKey]},
              {_type: 'span', _key: span3Key, text: ' baz', marks: []},
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://old-url.com'},
            ],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'annotation.add',
        at: getTextSelection(editor.getSnapshot().context, 'bar'),
        annotation: {
          name: 'link',
          value: {
            href: 'https://new-url.com',
          },
        },
      })

      await vi.waitFor(() => {
        const value = editor.getSnapshot().context.value
        expect(value).toEqual([
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: span1Key, text: 'foo ', marks: []},
              {_type: 'span', _key: span2Key, text: 'bar', marks: ['k7']},
              {_type: 'span', _key: span3Key, text: ' baz', marks: []},
            ],
            markDefs: [
              {_key: 'k7', _type: 'link', href: 'https://new-url.com'},
            ],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: Adding a link at `at` over an existing link with a selection replaces the existing link', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const span1Key = keyGenerator()
      const span2Key = keyGenerator()
      const span3Key = keyGenerator()
      const linkKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          annotations: [
            {name: 'link', fields: [{name: 'href', type: 'string'}]},
          ],
        }),
        initialValue: [
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: span1Key, text: 'foo ', marks: []},
              {_type: 'span', _key: span2Key, text: 'bar', marks: [linkKey]},
              {_type: 'span', _key: span3Key, text: ' baz', marks: []},
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://old-url.com'},
            ],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'select',
        at: getTextSelection(editor.getSnapshot().context, 'foo'),
      })

      editor.send({
        type: 'annotation.add',
        at: getTextSelection(editor.getSnapshot().context, 'bar'),
        annotation: {
          name: 'link',
          value: {
            href: 'https://new-url.com',
          },
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: span1Key, text: 'foo ', marks: []},
              {_type: 'span', _key: span2Key, text: 'bar', marks: ['k7']},
              {_type: 'span', _key: span3Key, text: ' baz', marks: []},
            ],
            markDefs: [
              {_key: 'k7', _type: 'link', href: 'https://new-url.com'},
            ],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: Adding a link without `at` over a selected existing link replaces the existing link', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const span1Key = keyGenerator()
      const span2Key = keyGenerator()
      const span3Key = keyGenerator()
      const linkKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          annotations: [
            {name: 'link', fields: [{name: 'href', type: 'string'}]},
          ],
        }),
        initialValue: [
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: span1Key, text: 'foo ', marks: []},
              {_type: 'span', _key: span2Key, text: 'bar', marks: [linkKey]},
              {_type: 'span', _key: span3Key, text: ' baz', marks: []},
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://old-url.com'},
            ],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'select',
        at: getTextSelection(editor.getSnapshot().context, 'bar'),
      })

      editor.send({
        type: 'annotation.add',
        annotation: {
          name: 'link',
          value: {
            href: 'https://new-url.com',
          },
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: span1Key, text: 'foo ', marks: []},
              {_type: 'span', _key: span2Key, text: 'bar', marks: ['k7']},
              {_type: 'span', _key: span3Key, text: ' baz', marks: []},
            ],
            markDefs: [
              {_key: 'k7', _type: 'link', href: 'https://new-url.com'},
            ],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: Adding a link without `at` or a selection keeps the existing link', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const span1Key = keyGenerator()
      const span2Key = keyGenerator()
      const span3Key = keyGenerator()
      const linkKey = keyGenerator()
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          annotations: [
            {name: 'link', fields: [{name: 'href', type: 'string'}]},
          ],
        }),
        initialValue: [
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: span1Key, text: 'foo ', marks: []},
              {_type: 'span', _key: span2Key, text: 'bar', marks: [linkKey]},
              {_type: 'span', _key: span3Key, text: ' baz', marks: []},
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://old-url.com'},
            ],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'annotation.add',
        annotation: {
          name: 'link',
          value: {
            href: 'https://new-url.com',
          },
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: span1Key, text: 'foo ', marks: []},
              {_type: 'span', _key: span2Key, text: 'bar', marks: [linkKey]},
              {_type: 'span', _key: span3Key, text: ' baz', marks: []},
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://old-url.com'},
            ],
            style: 'normal',
          },
        ])
      })
    })
  })

  test('Scenario: Adding an annotation at an explicit range keeps a decorator toggled on at the caret', async () => {
    const keyGenerator = createTestKeyGenerator()
    const spanKey = keyGenerator()
    const blockKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        decorators: [{name: 'em'}],
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      }),
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foobar', marks: []}],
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
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 5,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 5,
        },
      },
    })

    editor.send({type: 'decorator.toggle', decorator: 'em'})

    editor.send({
      type: 'annotation.add',
      at: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 1,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 4,
        },
      },
      annotation: {name: 'link', value: {href: 'https://sanity.io'}},
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: f[@link href="https://sanity.io":oob]a|r',
      )
    })

    await userEvent.keyboard('baz')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {_type: 'span', _key: spanKey, text: 'f', marks: []},
            {_type: 'span', _key: 'k6', text: 'oob', marks: ['k4']},
            {_type: 'span', _key: 'k5', text: 'a', marks: []},
            {_type: 'span', _key: 'k7', text: 'baz', marks: ['em']},
            {_type: 'span', _key: 'k8', text: 'r', marks: []},
          ],
          markDefs: [{_key: 'k4', _type: 'link', href: 'https://sanity.io'}],
          style: 'normal',
        },
      ])
    })
  })

  test("Scenario: Adding an annotation right after a block takes an earlier sibling's key annotates that block", async () => {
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
    const {editor} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'custom.rename and link',
              actions: [
                () => [
                  execute({
                    type: 'block.set',
                    at: [{_key: blockB._key}],
                    props: {_key: blockZ._key},
                  }),
                  execute({
                    type: 'annotation.add',
                    annotation: {
                      name: 'link',
                      value: {href: 'https://sanity.io'},
                    },
                    at: {
                      anchor: {
                        path: [
                          {_key: blockA._key},
                          'children',
                          {_key: spanA._key},
                        ],
                        offset: 0,
                      },
                      focus: {
                        path: [
                          {_key: blockC._key},
                          'children',
                          {_key: spanC._key},
                        ],
                        offset: 1,
                      },
                    },
                  }),
                ],
              ],
            }),
          ]}
        />
      ),
      keyGenerator,
      schemaDefinition: defineSchema({
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      }),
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

    editor.send({type: 'custom.rename and link'})

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        blockZ,
        {
          ...blockA,
          children: [{...spanA, marks: ['k10']}],
          markDefs: [{_key: 'k10', _type: 'link', href: 'https://sanity.io'}],
        },
        {
          ...blockB,
          _key: 'k13',
          children: [{...spanB, marks: ['k11']}],
          markDefs: [{_key: 'k11', _type: 'link', href: 'https://sanity.io'}],
        },
        {
          ...blockC,
          children: [{...spanC, marks: ['k12']}],
          markDefs: [{_key: 'k12', _type: 'link', href: 'https://sanity.io'}],
        },
      ])
    })
  })
})

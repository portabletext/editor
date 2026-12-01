import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {execute} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {createTestEditor} from '../src/test/vitest'
import {
  getSelectionAfterText,
  getTextSelection,
} from '../test-utils/text-selection'

describe('event.annotation.remove', () => {
  describe('Removing annotation from part of annotated text', () => {
    test('Scenario: Removing annotation from part of annotated text with `at` and no selection', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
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
              {
                _type: 'span',
                _key: spanKey,
                text: 'foo bar baz',
                marks: [linkKey],
              },
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://sanity.io'},
            ],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'annotation.remove',
        at: getTextSelection(editor.getSnapshot().context, 'bar'),
        annotation: {
          name: 'link',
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
                marks: [linkKey],
              },
              {
                _type: 'span',
                _key: 'k6',
                text: 'bar',
                marks: [],
              },
              {
                _type: 'span',
                _key: 'k5',
                text: ' baz',
                marks: [linkKey],
              },
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://sanity.io'},
            ],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: Removing annotation from part of annotated text with `at` and a selection', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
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
              {
                _type: 'span',
                _key: spanKey,
                text: 'foo bar baz',
                marks: [linkKey],
              },
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://sanity.io'},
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
        type: 'annotation.remove',
        at: getTextSelection(editor.getSnapshot().context, 'bar'),
        annotation: {
          name: 'link',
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
                marks: [linkKey],
              },
              {
                _type: 'span',
                _key: 'k6',
                text: 'bar',
                marks: [],
              },
              {
                _type: 'span',
                _key: 'k5',
                text: ' baz',
                marks: [linkKey],
              },
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://sanity.io'},
            ],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: Removing annotation from part of annotated text with a selection and no `at`', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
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
              {
                _type: 'span',
                _key: spanKey,
                text: 'foo bar baz',
                marks: [linkKey],
              },
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://sanity.io'},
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
        type: 'annotation.remove',
        annotation: {
          name: 'link',
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: spanKey, text: 'foo ', marks: [linkKey]},
              {_type: 'span', _key: 'k6', text: 'bar', marks: []},
              {_type: 'span', _key: 'k5', text: ' baz', marks: [linkKey]},
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://sanity.io'},
            ],
            style: 'normal',
          },
        ])
      })
    })

    test('Scenario: Removing annotation without `at` or a selection is a noop', async () => {
      const keyGenerator = createTestKeyGenerator()
      const blockKey = keyGenerator()
      const spanKey = keyGenerator()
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
              {
                _type: 'span',
                _key: spanKey,
                text: 'foo bar baz',
                marks: [linkKey],
              },
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://sanity.io'},
            ],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'annotation.remove',
        annotation: {
          name: 'link',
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
                marks: [linkKey],
              },
            ],
            markDefs: [
              {_key: linkKey, _type: 'link', href: 'https://sanity.io'},
            ],
            style: 'normal',
          },
        ])
      })
    })
  })

  describe('Collapsed selection removes entire annotation', () => {
    test('Scenario: A collapsed `at` inside an annotated span removes the entire annotation', async () => {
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
              {_key: linkKey, _type: 'link', href: 'https://sanity.io'},
            ],
            style: 'normal',
          },
        ],
      })

      editor.send({
        type: 'annotation.remove',
        at: getSelectionAfterText(editor.getSnapshot().context, 'ba'),
        annotation: {
          name: 'link',
        },
      })

      await vi.waitFor(() => {
        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: blockKey,
            children: [
              {_type: 'span', _key: span1Key, text: 'foo bar baz', marks: []},
            ],
            markDefs: [],
            style: 'normal',
          },
        ])
      })
    })
  })

  test("Scenario: Removing an annotation right after a block takes an earlier sibling's key removes it from that block", async () => {
    const keyGenerator = createTestKeyGenerator()
    const linkZ = {
      _key: keyGenerator(),
      _type: 'link',
      href: 'https://sanity.io',
    }
    const linkA = {
      _key: keyGenerator(),
      _type: 'link',
      href: 'https://sanity.io',
    }
    const linkB = {
      _key: keyGenerator(),
      _type: 'link',
      href: 'https://sanity.io',
    }
    const linkC = {
      _key: keyGenerator(),
      _type: 'link',
      href: 'https://sanity.io',
    }
    const spanZ = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'z',
      marks: [linkZ._key],
    }
    const spanA = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'a',
      marks: [linkA._key],
    }
    const spanB = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'b',
      marks: [linkB._key],
    }
    const spanC = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'c',
      marks: [linkC._key],
    }
    const blockZ = {
      _key: keyGenerator(),
      _type: 'block',
      children: [spanZ],
      markDefs: [linkZ],
      style: 'normal',
    }
    const blockA = {
      _key: keyGenerator(),
      _type: 'block',
      children: [spanA],
      markDefs: [linkA],
      style: 'normal',
    }
    const blockB = {
      _key: keyGenerator(),
      _type: 'block',
      children: [spanB],
      markDefs: [linkB],
      style: 'normal',
    }
    const blockC = {
      _key: keyGenerator(),
      _type: 'block',
      children: [spanC],
      markDefs: [linkC],
      style: 'normal',
    }
    const {editor} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'custom.rename and unlink',
              actions: [
                () => [
                  execute({
                    type: 'block.set',
                    at: [{_key: blockB._key}],
                    props: {_key: blockZ._key},
                  }),
                  execute({
                    type: 'annotation.remove',
                    annotation: {name: 'link'},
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

    editor.send({type: 'custom.rename and unlink'})

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        blockZ,
        {...blockA, children: [{...spanA, marks: []}], markDefs: []},
        {
          ...blockB,
          _key: 'k14',
          children: [{...spanB, marks: []}],
          markDefs: [],
        },
        {...blockC, children: [{...spanC, marks: []}], markDefs: []},
      ])
    })
  })
})

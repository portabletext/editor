import {defineSchema, type PortableTextChild} from '@portabletext/schema'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {execute} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {createTestEditor} from '../src/test/vitest'

describe('event.decorator.add', () => {
  test('Scenario: Adding a decorator without a selection or `at` is a noop', async () => {
    const keyGenerator = createTestKeyGenerator()
    const foo = {_key: keyGenerator(), _type: 'span', text: 'foo', marks: []}
    const block = {
      _key: keyGenerator(),
      _type: 'block',
      children: [foo],
      markDefs: [],
      style: 'normal',
    }
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue: [block],
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([block])
    })

    editor.send({
      type: 'decorator.add',
      decorator: 'strong',
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([block])
    })
  })

  test('Scenario: Adding a decorator without `at` applies it to the selection', async () => {
    const keyGenerator = createTestKeyGenerator()
    const foo = {_key: keyGenerator(), _type: 'span', text: 'foo', marks: []}
    const block = {
      _key: keyGenerator(),
      _type: 'block',
      children: [foo],
      markDefs: [],
      style: 'normal',
    }
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue: [block],
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([block])
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: block._key}, 'children', {_key: foo._key}],
          offset: 0,
        },
        focus: {
          path: [{_key: block._key}, 'children', {_key: foo._key}],
          offset: 3,
        },
      },
    })

    editor.send({
      type: 'decorator.add',
      decorator: 'strong',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {...block, children: [{...foo, marks: ['strong']}]},
      ])
    })
  })

  test('Scenario: Adding a decorator with `at` and no selection applies it at `at`', async () => {
    const keyGenerator = createTestKeyGenerator()
    const foo = {_key: keyGenerator(), _type: 'span', text: 'foo', marks: []}
    const block = {
      _key: keyGenerator(),
      _type: 'block',
      children: [foo],
      markDefs: [],
      style: 'normal',
    }
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue: [block],
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([block])
    })

    editor.send({
      type: 'decorator.add',
      decorator: 'strong',
      at: {
        anchor: {
          path: [{_key: block._key}, 'children', {_key: foo._key}],
          offset: 0,
        },
        focus: {
          path: [{_key: block._key}, 'children', {_key: foo._key}],
          offset: 3,
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {...block, children: [{...foo, marks: ['strong']}]},
      ])
    })
  })

  test('Scenario: Adding a decorator with both a selection and `at` applies it at `at`', async () => {
    const keyGenerator = createTestKeyGenerator()
    const foo = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'foo',
      marks: ['em'],
    }
    const bar = {_key: keyGenerator(), _type: 'span', text: 'bar', marks: []}
    const block = {
      _key: keyGenerator(),
      _type: 'block',
      children: [foo, bar],
      markDefs: [],
      style: 'normal',
    }
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}, {name: 'em'}],
      }),
      initialValue: [block],
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([block])
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: block._key}, 'children', {_key: foo._key}],
          offset: 0,
        },
        focus: {
          path: [{_key: block._key}, 'children', {_key: foo._key}],
          offset: 3,
        },
      },
    })

    editor.send({
      type: 'decorator.add',
      decorator: 'strong',
      at: {
        anchor: {
          path: [{_key: block._key}, 'children', {_key: bar._key}],
          offset: 0,
        },
        focus: {
          path: [{_key: block._key}, 'children', {_key: bar._key}],
          offset: 3,
        },
      },
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {...block, children: [foo, {...bar, marks: ['strong']}]},
      ])
    })
  })

  test('Scenario: Adding a decorator at an explicit range keeps a decorator toggled on at the caret', async () => {
    const keyGenerator = createTestKeyGenerator()
    const spanKey = keyGenerator()
    const blockKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}, {name: 'em'}],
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
      type: 'decorator.add',
      decorator: 'strong',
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
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: f[strong:oob]a|r',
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
            {_type: 'span', _key: 'k5', text: 'oob', marks: ['strong']},
            {_type: 'span', _key: 'k4', text: 'a', marks: []},
            {_type: 'span', _key: 'k6', text: 'baz', marks: ['em']},
            {_type: 'span', _key: 'k7', text: 'r', marks: []},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  describe('manual offsets', () => {
    const keyGenerator = createTestKeyGenerator()

    const foo = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'foo',
      marks: [],
    }
    const stockTicker = {
      _key: keyGenerator(),
      _type: 'stock-ticker',
      value: 'AAPL',
    }
    const empty = {
      _key: keyGenerator(),
      _type: 'span',
      text: '',
      marks: [],
    }
    function createBlock(children: Array<PortableTextChild>) {
      return {
        _key: keyGenerator(),
        _type: 'block',
        children,
        markDefs: [],
        style: 'normal',
      }
    }
    function createSpan(text: string) {
      return {
        _key: keyGenerator(),
        _type: 'span',
        text,
        marks: [],
      }
    }

    test('Scenario: Adding decorator with inline object at the end', async () => {
      const block = createBlock([foo, stockTicker, empty])
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          decorators: [{name: 'strong'}],
          inlineObjects: [{name: 'stock-ticker'}],
        }),
        initialValue: [block],
      })

      await vi.waitFor(() => {
        return expect(editor.getSnapshot().context.value).toEqual([block])
      })

      editor.send({
        type: 'decorator.add',
        decorator: 'strong',
        at: {
          anchor: {
            path: [{_key: block._key}],
            offset: 0,
          },
          focus: {
            path: [{_key: block._key}],
            offset: 3,
          },
        },
      })

      expect(editor.getSnapshot().context.value).toEqual([
        {
          ...block,
          children: [
            {
              ...foo,
              marks: ['strong'],
            },
            stockTicker,
            empty,
          ],
        },
      ])
    })

    test('Scenario: Adding decorator between two block edges', async () => {
      const foo = createSpan('foo')
      const block1 = createBlock([foo])
      const bar = createSpan('bar')
      const block2 = createBlock([bar])
      const baz = createSpan('baz')
      const block3 = createBlock([baz])
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          decorators: [{name: 'strong'}],
        }),
        initialValue: [block1, block2, block3],
      })

      await vi.waitFor(() => {
        return expect(editor.getSnapshot().context.value).toEqual([
          block1,
          block2,
          block3,
        ])
      })

      editor.send({
        type: 'select',
        at: {
          anchor: {
            path: [{_key: block1._key}, 'children', {_key: foo._key}],
            offset: 3,
          },
          focus: {
            path: [{_key: block3._key}, 'children', {_key: baz._key}],
            offset: 0,
          },
        },
      })

      editor.send({
        type: 'decorator.add',
        decorator: 'strong',
      })

      expect(editor.getSnapshot().context.value).toEqual([
        block1,
        {
          ...block2,
          children: [{...bar, marks: ['strong']}],
        },
        block3,
      ])
    })

    test('Scenario: Adding decorator between two block edges with manual offsets', async () => {
      const foo = createSpan('foo')
      const block1 = createBlock([foo])
      const bar = createSpan('bar')
      const block2 = createBlock([bar])
      const baz = createSpan('baz')
      const block3 = createBlock([baz])
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          decorators: [{name: 'strong'}],
        }),
        initialValue: [block1, block2, block3],
      })

      await vi.waitFor(() => {
        return expect(editor.getSnapshot().context.value).toEqual([
          block1,
          block2,
          block3,
        ])
      })

      editor.send({
        type: 'decorator.add',
        decorator: 'strong',
        at: {
          anchor: {
            path: [{_key: block1._key}],
            offset: 3,
          },
          focus: {
            path: [{_key: block3._key}],
            offset: 0,
          },
        },
      })

      expect(editor.getSnapshot().context.value).toEqual([
        block1,
        {
          ...block2,
          children: [{...bar, marks: ['strong']}],
        },
        block3,
      ])
    })

    test('Scenario: Adding decorator at the end of span', async () => {
      const keyGenerator = createTestKeyGenerator()
      const fooBar = {
        _key: keyGenerator(),
        _type: 'span',
        text: 'foo bar',
        marks: [],
      }
      const block = {
        _key: keyGenerator(),
        _type: 'block',
        children: [fooBar],
        markDefs: [],
        style: 'normal',
      }
      const {editor} = await createTestEditor({
        keyGenerator,
        schemaDefinition: defineSchema({
          decorators: [{name: 'strong'}],
          inlineObjects: [{name: 'stock-ticker'}],
        }),
        initialValue: [block],
      })

      await vi.waitFor(() => {
        return expect(editor.getSnapshot().context.value).toEqual([block])
      })

      editor.send({
        type: 'decorator.add',
        decorator: 'strong',
        at: {
          anchor: {
            path: [{_key: block._key}],
            offset: 4,
          },
          focus: {
            path: [{_key: block._key}],
            offset: 7,
          },
        },
      })

      expect(editor.getSnapshot().context.value).toEqual([
        {
          ...block,
          children: [
            {
              ...fooBar,
              text: 'foo ',
            },
            {
              _key: 'k4',
              _type: 'span',
              text: 'bar',
              marks: ['strong'],
            },
          ],
        },
      ])
    })
  })
  test("Scenario: Adding a decorator right after a block takes an earlier sibling's key decorates that block", async () => {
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
              on: 'custom.rename and bold',
              actions: [
                () => [
                  execute({
                    type: 'block.set',
                    at: [{_key: blockB._key}],
                    props: {_key: blockZ._key},
                  }),
                  execute({
                    type: 'decorator.add',
                    decorator: 'strong',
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
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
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

    editor.send({type: 'custom.rename and bold'})

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        blockZ,
        {...blockA, children: [{...spanA, marks: ['strong']}]},
        {...blockB, _key: 'k10', children: [{...spanB, marks: ['strong']}]},
        {...blockC, children: [{...spanC, marks: ['strong']}]},
      ])
    })
  })

  test("Scenario: Adding a decorator right after a block takes an earlier sibling's key decorates every block in the range", async () => {
    const keyGenerator = createTestKeyGenerator()
    const spanA = {_key: keyGenerator(), _type: 'span', text: 'foo', marks: []}
    const spanB = {_key: keyGenerator(), _type: 'span', text: 'bar', marks: []}
    const spanC = {_key: keyGenerator(), _type: 'span', text: 'baz', marks: []}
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
              on: 'custom.rename and bold',
              actions: [
                () => [
                  execute({
                    type: 'block.set',
                    at: [{_key: blockB._key}],
                    props: {_key: blockA._key},
                  }),
                  execute({
                    type: 'decorator.add',
                    decorator: 'strong',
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
                        offset: 3,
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
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue: [blockA, blockB, blockC],
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        blockA,
        blockB,
        blockC,
      ])
    })

    editor.send({type: 'custom.rename and bold'})

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        {...blockA, children: [{...spanA, marks: ['strong']}]},
        {
          ...blockB,
          _key: 'k8',
          children: [{...spanB, marks: ['strong']}],
        },
        {...blockC, children: [{...spanC, marks: ['strong']}]},
      ])
    })
  })
})

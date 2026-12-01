import {defineSchema, type PortableTextTextBlock} from '@portabletext/schema'
import {createTestKeyGenerator} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {execute} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {createTestEditor} from '../src/test/vitest'

describe('event.decorator.remove', () => {
  test('Scenario: Removing a decorator without a selection or `at` is a noop', async () => {
    const keyGenerator = createTestKeyGenerator()
    const foo = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'foo',
      marks: ['strong'],
    }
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
      type: 'decorator.remove',
      decorator: 'strong',
    })

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([block])
    })
  })

  test('Scenario: Removing a decorator without `at` removes it from the selection', async () => {
    const keyGenerator = createTestKeyGenerator()
    const foo = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'foo',
      marks: ['strong'],
    }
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
      type: 'decorator.remove',
      decorator: 'strong',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {...block, children: [{...foo, marks: []}]},
      ])
    })
  })

  test('Scenario: Removing a decorator with `at` and no selection removes it at `at`', async () => {
    const keyGenerator = createTestKeyGenerator()
    const foo = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'foo',
      marks: ['strong'],
    }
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
      type: 'decorator.remove',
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
        {...block, children: [{...foo, marks: []}]},
      ])
    })
  })

  test('Scenario: Removing a decorator with both a selection and `at` removes it at `at`', async () => {
    const keyGenerator = createTestKeyGenerator()
    const foo = {_key: keyGenerator(), _type: 'span', text: 'foo', marks: []}
    const bar = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'bar',
      marks: ['strong'],
    }
    const block = {
      _key: keyGenerator(),
      _type: 'block',
      children: [foo, bar],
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
      type: 'decorator.remove',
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
        {...block, children: [{...foo, text: 'foobar', marks: []}]},
      ])
    })
  })

  test('Scenario: Removing a decorator from part of decorated text splits the span', async () => {
    const keyGenerator = createTestKeyGenerator()
    const span = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'foobar',
      marks: ['strong'],
    }
    const block = {
      _key: keyGenerator(),
      _type: 'block',
      children: [span],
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
      type: 'decorator.remove',
      decorator: 'strong',
      at: {
        anchor: {
          path: [{_key: block._key}, 'children', {_key: span._key}],
          offset: 1,
        },
        focus: {
          path: [{_key: block._key}, 'children', {_key: span._key}],
          offset: 4,
        },
      },
    })

    await vi.waitFor(() => {
      const value = editor.getSnapshot().context.value!
      const children = (value[0] as PortableTextTextBlock).children
      expect(children).toHaveLength(3)
      expect(children[0]).toEqual({
        _key: span._key,
        _type: 'span',
        text: 'f',
        marks: ['strong'],
      })
      expect(children[1]).toEqual({
        _key: children[1]!._key,
        _type: 'span',
        text: 'oob',
        marks: [],
      })
      expect(children[2]).toEqual({
        _key: children[2]!._key,
        _type: 'span',
        text: 'ar',
        marks: ['strong'],
      })
    })
  })

  test('Scenario: Removing a decorator at a collapsed selection on an empty decorated span clears its marks', async () => {
    const keyGenerator = createTestKeyGenerator()
    const span = {
      _key: keyGenerator(),
      _type: 'span',
      text: '',
      marks: ['strong'],
    }
    const block = {
      _key: keyGenerator(),
      _type: 'block',
      children: [span],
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
          path: [{_key: block._key}, 'children', {_key: span._key}],
          offset: 0,
        },
        focus: {
          path: [{_key: block._key}, 'children', {_key: span._key}],
          offset: 0,
        },
      },
    })

    editor.send({
      type: 'decorator.remove',
      decorator: 'strong',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {...block, children: [{...span, marks: []}]},
      ])
    })
  })

  test("Scenario: Removing a decorator right after a block takes an earlier sibling's key removes it from that block", async () => {
    const keyGenerator = createTestKeyGenerator()
    const spanZ = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'z',
      marks: ['strong'],
    }
    const spanA = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'a',
      marks: ['strong'],
    }
    const spanB = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'b',
      marks: ['strong'],
    }
    const spanC = {
      _key: keyGenerator(),
      _type: 'span',
      text: 'c',
      marks: ['strong'],
    }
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
              on: 'custom.rename and unbold',
              actions: [
                () => [
                  execute({
                    type: 'block.set',
                    at: [{_key: blockB._key}],
                    props: {_key: blockZ._key},
                  }),
                  execute({
                    type: 'decorator.remove',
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

    editor.send({type: 'custom.rename and unbold'})

    await vi.waitFor(() => {
      return expect(editor.getSnapshot().context.value).toEqual([
        blockZ,
        {...blockA, children: [{...spanA, marks: []}]},
        {...blockB, _key: 'k10', children: [{...spanB, marks: []}]},
        {...blockC, children: [{...spanC, marks: []}]},
      ])
    })
  })
})

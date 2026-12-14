import {applyAll, type Patch} from '@portabletext/patches'
import {defineSchema} from '@portabletext/schema'
import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import React from 'react'
import {describe, expect, onTestFinished, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {
  effect,
  execute,
  forward,
  raise,
} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import {IS_MAC} from '../src/internal-utils/is-hotkey'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {EventListenerPlugin} from '../src/plugins/plugin.event-listener'
import {InternalEditorEngineRefPlugin} from '../src/plugins/plugin.internal.editor-engine-ref'
import {getFirstBlock, getFocusBlock} from '../src/selectors'
import {createTestEditor} from '../src/test/vitest'
import type {EditorSelection} from '../src/types/editor'
import type {PortableTextEditorEngine} from '../src/types/editor-engine'

const childrenFieldSchemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'gallery',
      fields: [
        {name: 'title', type: 'string'},
        {
          name: 'children',
          type: 'array',
          of: [
            {
              type: 'object',
              name: 'item',
              fields: [{name: 'label', type: 'string'}],
            },
          ],
        },
      ],
    },
  ],
})

describe('event.history.undo', () => {
  test('Scenario: Undoing action sets', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'x',
              actions: [
                // The 'x' is inserted in its own undo step
                ({event}) => [execute(event)],
                // And then deleted again and replaced with 'y*' in another undo step
                () => [
                  execute({type: 'delete.backward', unit: 'character'}),
                  execute({type: 'insert.text', text: 'y'}),
                  execute({type: 'insert.text', text: '*'}),
                ],
                // And finally 'z' gets its own undo step as well
                () => [execute({type: 'insert.text', text: 'z'})],
              ],
            }),
          ]}
        />
      ),
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
    })

    await userEvent.type(locator, 'x')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: y*z|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: y*|')

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: x|')

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
  })

  test('Scenario: Undoing one-action action sets', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [
                () => [raise({type: 'insert.text', text: 'b'})],
                () => [raise({type: 'insert.text', text: 'c'})],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: bc|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: b|')
  })

  test('Scenario: Undoing `insert.text` after `delete`', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({snapshot, event}) => {
                if (event.text !== 'c') {
                  return false
                }

                const focusBlock = getFocusBlock(snapshot)

                if (!focusBlock) {
                  return false
                }

                return {focusBlock}
              },
              actions: [
                ({event}) => [forward(event)],
                (_, {focusBlock}) => [
                  raise({
                    type: 'delete',
                    at: {
                      anchor: {
                        path: focusBlock.path,
                        offset: 0,
                      },
                      focus: {
                        path: focusBlock.path,
                        offset: 3,
                      },
                    },
                  }),
                ],
                () => [raise({type: 'insert.text', text: 'd'})],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')
    await userEvent.type(locator, 'b')
    await userEvent.type(locator, 'c')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: d|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: abc|')
  })

  test('Scenario: Undoing raised action sets', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'x',
              actions: [
                // This gets its own undo step
                () => [execute({type: 'insert.text', text: 'y'})],
                // And this also gets its own undo step
                () => [execute({type: 'insert.text', text: 'z'})],
              ],
            }),
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [
                // Since this Behavior doesn't do any `execute` actions,
                // it will not squash the undo stack
                () => [raise({type: 'insert.text', text: 'x'})],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: yz|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: y|')
  })

  test('Scenario: Undoing recursive raises', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'b',
              actions: [() => [raise({type: 'insert.text', text: 'B'})]],
            }),
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [
                () => [
                  raise({type: 'insert.text', text: 'b'}),
                  raise({type: 'insert.break'}),
                  raise({type: 'insert.text', text: 'c'}),
                ],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        ['B: B', 'B: c|'].join('\n'),
      )
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
  })

  test('Scenario: A lonely `forward` action does not squash the recursive undo stack', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [({event}) => [forward(event)]],
            }),
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [
                // 'A' is inserted in its own undo step
                () => [execute({type: 'insert.text', text: 'A'})],
                // 'B' is inserted in its own undo step
                () => [execute({type: 'insert.text', text: 'B'})],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: AB|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: A|')
  })

  describe('Scenario Outline: Custom events', () => {
    test('Scenario: execute', async () => {
      const {editor} = await createTestEditor({
        children: (
          <BehaviorPlugin
            behaviors={[
              defineBehavior<{text: string}>({
                on: 'custom.insert block',
                actions: [
                  ({event}) => [
                    execute({
                      type: 'insert.block',
                      block: {
                        _type: 'block',
                        children: [
                          {
                            _type: 'span',
                            text: event.text,
                          },
                        ],
                      },
                      placement: 'auto',
                      select: 'end',
                    }),
                  ],
                ],
              }),
            ]}
          />
        ),
      })

      editor.send({type: 'custom.insert block', text: 'foo'})
      editor.send({type: 'custom.insert block', text: 'bar'})

      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foobar|')

      editor.send({type: 'history.undo'})

      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo|')
    })

    test('Scenario: forward', async () => {
      const {editor} = await createTestEditor({
        children: (
          <BehaviorPlugin
            behaviors={[
              defineBehavior<{text: string}>({
                on: 'custom.insert block',
                actions: [
                  ({event}) => [
                    forward({
                      type: 'insert.block',
                      block: {
                        _type: 'block',
                        children: [
                          {
                            _type: 'span',
                            text: event.text,
                          },
                        ],
                      },
                      placement: 'auto',
                      select: 'end',
                    }),
                  ],
                ],
              }),
            ]}
          />
        ),
      })

      editor.send({type: 'custom.insert block', text: 'foo'})
      editor.send({type: 'custom.insert block', text: 'bar'})

      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foobar|')

      editor.send({type: 'history.undo'})

      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo|')
    })

    test('Scenario: raise', async () => {
      const {editor} = await createTestEditor({
        children: (
          <BehaviorPlugin
            behaviors={[
              defineBehavior<{text: string}>({
                on: 'custom.insert block',
                actions: [
                  ({event}) => [
                    raise({
                      type: 'insert.block',
                      block: {
                        _type: 'block',
                        children: [
                          {
                            _type: 'span',
                            text: event.text,
                          },
                        ],
                      },
                      placement: 'auto',
                      select: 'end',
                    }),
                  ],
                ],
              }),
            ]}
          />
        ),
      })

      editor.send({type: 'custom.insert block', text: 'foo'})
      editor.send({type: 'custom.insert block', text: 'bar'})

      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foobar|')

      editor.send({type: 'history.undo'})

      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo|')
    })
  })

  test('Scenario: An empty `remove.text` starting an action set keeps its undo boundary', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({styles: [{name: 'h1'}, {name: 'h2'}]}),
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'custom.set h1',
              actions: [
                () => [
                  execute({
                    type: 'block.set',
                    at: [{_key: blockKey}],
                    props: {style: 'h1'},
                  }),
                ],
              ],
            }),
            defineBehavior({
              on: 'custom.set h2',
              actions: [
                () => [
                  execute({
                    type: 'remove.text',
                    at: [{_key: blockKey}, 'children', {_key: spanKey}],
                    offset: 0,
                    text: '',
                  }),
                  execute({
                    type: 'block.set',
                    at: [{_key: blockKey}],
                    props: {style: 'h2'},
                  }),
                ],
              ],
            }),
          ]}
        />
      ),
    })

    editor.send({type: 'custom.set h1'})
    editor.send({type: 'custom.set h2'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'h2',
      },
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'h1',
      },
    ])
  })

  test('Scenario: `forward` in one step, `raise` in another', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [
                ({event}) => [forward(event)],
                () => [
                  raise({type: 'delete.backward', unit: 'character'}),
                  raise({type: 'insert.text', text: 'b'}),
                ],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: b|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: a|')
  })

  test('Scenario: `forward` twice in same step', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [({event}) => [forward(event), forward(event)]],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: aa|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
  })

  test('Scenario: `forward` twice in separate steps', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [
                ({event}) => [forward(event)],
                ({event}) => [forward(event)],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: aa|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: a|')
  })

  test('Scenario: two `forward`s in separate steps does not squash the undo stack', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [
                ({event}) => [forward(event)],
                ({event}) => [forward(event)],
              ],
            }),
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [
                // 'A' is inserted in its own undo step
                () => [raise({type: 'insert.text', text: 'A'})],
                // 'B' is inserted in its own undo step
                () => [raise({type: 'insert.text', text: 'B'})],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: ABAB|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: ABA|')

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: AB|')

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: A|')

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
  })

  test('Scenario: Undo after moving cursor after ended Behavior', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [
                ({event}) => [forward(event)],
                () => [
                  raise({type: 'delete.backward', unit: 'character'}),
                  raise({type: 'insert.text', text: 'b'}),
                ],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: b|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: a|')

    await userEvent.keyboard('{ArrowLeft}')

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
  })

  test('Scenario: Forwarding `insert.text` preserves undo batching', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({snapshot}) => {
                const focusBlock = getFocusBlock(snapshot)

                if (!focusBlock) {
                  return false
                }

                return {focusBlock}
              },
              actions: [({event}) => [forward(event)], () => []],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'hello')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: hello|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
  })

  test('Scenario: Forwarding `insert.text` with side effect preserves undo batching', async () => {
    const sideEffectLog: Array<string> = []

    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({snapshot}) => {
                const focusBlock = getFocusBlock(snapshot)

                if (!focusBlock) {
                  return false
                }

                return {focusBlock}
              },
              actions: [
                ({event}) => [forward(event)],
                () => [
                  effect(() => {
                    sideEffectLog.push('observed')
                  }),
                ],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'hello')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: hello|')
      expect(sideEffectLog).toHaveLength(5)
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
  })

  test('Scenario: Forwarding `insert.text` with `raise` preserves undo batching', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event, snapshot}) => {
                if (event.text === '!') {
                  return false
                }

                const focusBlock = getFocusBlock(snapshot)

                if (!focusBlock) {
                  return false
                }

                return {focusBlock}
              },
              actions: [
                ({event}) => [forward(event)],
                () => [raise({type: 'insert.text', text: '!'})],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'hi')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: h!i!|')
    })

    // First undo reverts the second raise ('!' after 'i')
    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: h!i|')

    // Second undo reverts the forwarded 'i' and the first raise ('!' after 'h')
    // These merge because the raise's insert.text is adjacent to the forward's
    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: h|')
  })

  test('Scenario: Undo after sending `select` after ended Behavior', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [
                ({event}) => [forward(event)],
                () => [
                  raise({type: 'delete.backward', unit: 'character'}),
                  raise({type: 'insert.text', text: 'b'}),
                ],
              ],
            }),
            defineBehavior<{
              at: EditorSelection
            }>({
              on: 'custom.select',
              actions: [({event}) => [raise({type: 'select', at: event.at})]],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: b|')
    })

    editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: a|')
    })

    const firstBlock = getFirstBlock(editor.getSnapshot())

    if (!firstBlock) {
      throw new Error('First block not found')
    }

    // Provoke the creation of a new undo step
    editor.send({
      type: 'custom.select',
      at: {
        anchor: {path: firstBlock.path, offset: 0},
        focus: {path: firstBlock.path, offset: 0},
      },
    })

    editor.send({type: 'history.undo'})

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
    })
  })

  test('Scenario: Undoing decorator add across a range', async () => {
    const keyGenerator = createTestKeyGenerator()
    const spanKey = keyGenerator()
    const blockKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foobar', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue,
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })

    // Select "oob" (offset 1 to 4)
    editor.send({
      type: 'select',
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

    editor.send({
      type: 'decorator.add',
      decorator: 'strong',
    })

    // After adding: "f" + "oob" (strong) + "ar" — three spans
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: f[strong:^oob|]ar',
      )
    })

    editor.send({type: 'history.undo'})

    // After undo: back to original value
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })
  })

  test('Scenario: Undoing annotation add across a range', async () => {
    const keyGenerator = createTestKeyGenerator()
    const spanKey = keyGenerator()
    const blockKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foobar', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ]

    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}],
        annotations: [{name: 'link'}],
      }),
      initialValue,
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })

    // Select "oob" (offset 1 to 4)
    editor.send({
      type: 'select',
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

    const annotationKey = keyGenerator()

    editor.send({
      type: 'annotation.add',
      annotation: {
        name: 'link',
        _key: annotationKey,
        value: {href: 'https://example.com'},
      },
    })

    // After adding: "f" + "oob" (link) + "ar" — three spans
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: f[@link:^oob|]ar',
      )
    })

    editor.send({type: 'history.undo'})

    // After undo: back to original value
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
    })
  })

  test('Scenario: Undoing a bold shortcut over part of a span restores the selection', async () => {
    const keyGenerator = createTestKeyGenerator()
    const spanKey = keyGenerator()
    const blockKey = keyGenerator()
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foobar', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue,
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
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

    await userEvent.keyboard(
      IS_MAC ? '{Meta>}b{/Meta}' : '{Control>}b{/Control}',
    )

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: f[strong:^oob|]ar',
      )
    })

    await userEvent.keyboard(
      IS_MAC ? '{Meta>}z{/Meta}' : '{Control>}z{/Control}',
    )

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(initialValue)
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 1,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 4,
        },
        backward: false,
      })
    })
  })

  test('Scenario: forward-only behavior merges consecutive typing into one undo step', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [({event}) => [forward(event)]],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')
    await userEvent.type(locator, 'b')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: ab|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
  })

  test('Scenario: Remote-fallout normalization is not undoable', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const initialBlock = {
      _type: 'block',
      _key: blockKey,
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
    }
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [initialBlock],
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
    })

    // A remote insert lands a second span with the same key as the first,
    // firing the engine's duplicate-key fix during remote processing. The
    // fix reports `origin: 'normalization'`, not `'remote'`, so the
    // history subscriber must skip it by the remote frame on the operation
    // event, or the remote-triggered `set` becomes a local undo step.
    const duplicateSpan = {
      _type: 'span',
      _key: spanKey,
      text: 'bar',
      marks: ['strong'],
    }
    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          position: 'after',
          items: [duplicateSpan],
          origin: 'remote',
        },
      ],
    })

    const repairedValue = [
      {
        ...initialBlock,
        children: [initialBlock.children[0], {...duplicateSpan, _key: 'k4'}],
      },
    ]

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual(repairedValue)
    })

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual(repairedValue)
  })

  test('Scenario: Undo after a collaborator replaces the edited span with one reusing its key', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        },
      ],
    })
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const end = {path: spanPath, offset: 3}

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: end, focus: end}})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: end,
        focus: end,
        backward: false,
      })
    })

    editor.send({type: 'insert.text', text: 'x'})

    await vi.waitFor(() => {
      expect(getFirstBlock(editor.getSnapshot())?.node).toEqual({
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foox', marks: []}],
      })
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: spanPath,
          position: 'replace',
          items: [{_type: 'span', _key: spanKey, text: 'barbaz', marks: []}],
          origin: 'remote',
        },
      ],
    })

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'barbaz', marks: []}],
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: spanPath, offset: 3},
      focus: {path: spanPath, offset: 3},
      backward: false,
    })
  })

  test('Scenario: Undo after a collaborator inserts a span after the edited one reusing its key', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        },
      ],
    })
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const end = {path: spanPath, offset: 3}

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: end, focus: end}})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: end,
        focus: end,
        backward: false,
      })
    })

    editor.send({type: 'insert.text', text: 'x'})

    await vi.waitFor(() => {
      expect(getFirstBlock(editor.getSnapshot())?.node).toEqual({
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foox', marks: []}],
      })
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: spanPath,
          position: 'after',
          items: [{_type: 'span', _key: spanKey, text: 'barbaz', marks: []}],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          style: 'normal',
          markDefs: [],
          children: [
            {_type: 'span', _key: spanKey, text: 'foox', marks: []},
            {_type: 'span', _key: 'k4', text: 'barbaz', marks: []},
          ],
        },
      ])
    })

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foobarbaz', marks: []},
        ],
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: spanPath, offset: 3},
      focus: {path: spanPath, offset: 3},
      backward: false,
    })
  })

  describe.each([
    {
      position: 'before' as const,
      freshKeyIndex: 0,
      arrivedChildren: (spanKey: string) => [
        {_type: 'span', _key: 'k4', text: 'barbaz', marks: []},
        {_type: 'span', _key: spanKey, text: 'foox', marks: ['strong']},
      ],
      undoneChildren: (spanKey: string) => [
        {_type: 'span', _key: 'k4', text: 'barbaz', marks: []},
        {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
      ],
    },
    {
      position: 'after' as const,
      freshKeyIndex: 1,
      arrivedChildren: (spanKey: string) => [
        {_type: 'span', _key: spanKey, text: 'foox', marks: ['strong']},
        {_type: 'span', _key: 'k4', text: 'barbaz', marks: []},
      ],
      undoneChildren: (spanKey: string) => [
        {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
        {_type: 'span', _key: 'k4', text: 'barbaz', marks: []},
      ],
    },
  ])(
    'a collaborator inserts a span $position the edited one reusing its key',
    ({position, freshKeyIndex, arrivedChildren, undoneChildren}) => {
      test('Scenario: the arriving span takes a fresh key, undo removes only the local edit', async () => {
        const keyGenerator = createTestKeyGenerator()
        const blockKey = keyGenerator()
        const spanKey = keyGenerator()
        const patches: Array<Patch> = []
        const {editor} = await createTestEditor({
          keyGenerator,
          schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
          initialValue: [
            {
              _type: 'block',
              _key: blockKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
              ],
            },
          ],
          children: (
            <EventListenerPlugin
              on={(event) => {
                if (event.type === 'change' && event.origin === 'local') {
                  for (const changePatch of event.patches) {
                    patches.push(changePatch)
                  }
                }
              }}
            />
          ),
        })
        const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
        const end = {path: spanPath, offset: 3}

        editor.send({type: 'focus'})
        editor.send({type: 'select', at: {anchor: end, focus: end}})

        await vi.waitFor(() => {
          expect(editor.getSnapshot().context.selection).toEqual({
            anchor: end,
            focus: end,
            backward: false,
          })
        })

        editor.send({type: 'insert.text', text: 'x'})

        await vi.waitFor(() => {
          expect(getFirstBlock(editor.getSnapshot())?.node).toEqual({
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: spanKey, text: 'foox', marks: ['strong']},
            ],
          })
        })

        const afterLocalEdit = [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: spanKey, text: 'foox', marks: ['strong']},
            ],
          },
        ]
        const incoming: Array<Patch> = [
          {
            type: 'insert',
            path: spanPath,
            position,
            items: [{_type: 'span', _key: spanKey, text: 'barbaz', marks: []}],
            origin: 'remote',
          },
        ]

        editor.send({type: 'apply', patches: incoming})

        await vi.waitFor(() => {
          expect({
            value: editor.getSnapshot().context.value,
            patches,
            replayed: applyAll(
              applyAll(afterLocalEdit, incoming),
              patches.slice(1),
            ),
          }).toEqual({
            value: [
              {
                _type: 'block',
                _key: blockKey,
                style: 'normal',
                markDefs: [],
                children: arrivedChildren(spanKey),
              },
            ],
            patches: [
              {
                type: 'diffMatchPatch',
                path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
                value: '@@ -1,3 +1,4 @@\n foo\n+x\n',
                origin: 'local',
              },
              {
                type: 'set',
                path: [0, 'children', freshKeyIndex, '_key'],
                value: 'k4',
                origin: 'local',
              },
            ],
            replayed: [
              {
                _type: 'block',
                _key: blockKey,
                style: 'normal',
                markDefs: [],
                children: arrivedChildren(spanKey),
              },
            ],
          })
        })

        editor.send({type: 'history.undo'})

        expect(editor.getSnapshot().context.value).toEqual([
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: undoneChildren(spanKey),
          },
        ])
      })
    },
  )

  test('Scenario: Undo after a collaborator replaces another span with one reusing the edited span key', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const replacedKey = keyGenerator()
    const spanKey = keyGenerator()
    const patches: Array<Patch> = []
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}, {name: 'em'}],
      }),
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          style: 'normal',
          markDefs: [],
          children: [
            {_type: 'span', _key: replacedKey, text: 'baz', marks: ['em']},
            {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
          ],
        },
      ],
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const end = {path: spanPath, offset: 3}

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: end, focus: end}})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: end,
        focus: end,
        backward: false,
      })
    })

    editor.send({type: 'insert.text', text: 'x'})

    await vi.waitFor(() => {
      expect(getFirstBlock(editor.getSnapshot())?.node).toEqual({
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: replacedKey, text: 'baz', marks: ['em']},
          {_type: 'span', _key: spanKey, text: 'foox', marks: ['strong']},
        ],
      })
    })

    const afterLocalEdit = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: replacedKey, text: 'baz', marks: ['em']},
          {_type: 'span', _key: spanKey, text: 'foox', marks: ['strong']},
        ],
      },
    ]
    const incoming: Array<Patch> = [
      {
        type: 'insert',
        path: [{_key: blockKey}, 'children', {_key: replacedKey}],
        position: 'replace',
        items: [{_type: 'span', _key: spanKey, text: 'bar', marks: []}],
        origin: 'remote',
      },
    ]

    editor.send({type: 'apply', patches: incoming})

    await vi.waitFor(() => {
      expect({
        value: editor.getSnapshot().context.value,
        patches,
        replayed: applyAll(
          applyAll(afterLocalEdit, incoming),
          patches.slice(1),
        ),
      }).toEqual({
        value: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: 'k5', text: 'bar', marks: []},
              {_type: 'span', _key: spanKey, text: 'foox', marks: ['strong']},
            ],
          },
        ],
        patches: [
          {
            type: 'diffMatchPatch',
            path: [{_key: blockKey}, 'children', {_key: spanKey}, 'text'],
            value: '@@ -1,3 +1,4 @@\n foo\n+x\n',
            origin: 'local',
          },
          {
            type: 'set',
            path: [0, 'children', 0, '_key'],
            value: 'k5',
            origin: 'local',
          },
        ],
        replayed: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: 'k5', text: 'bar', marks: []},
              {_type: 'span', _key: spanKey, text: 'foox', marks: ['strong']},
            ],
          },
        ],
      })
    })

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: 'k5', text: 'bar', marks: []},
          {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
        ],
      },
    ])
  })

  test('Scenario: Undo after a collaborator replaces the span whose key it reuses keeps the arriving key', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const patches: Array<Patch> = []
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
        ],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })
    const incoming: Array<Patch> = [
      {
        type: 'insert',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        position: 'replace',
        items: [{_type: 'span', _key: spanKey, text: 'bar', marks: []}],
        origin: 'remote',
      },
    ]

    editor.send({type: 'apply', patches: incoming})

    await vi.waitFor(() => {
      expect({
        value: editor.getSnapshot().context.value,
        patches,
        replayed: applyAll(applyAll(initialValue, incoming), patches),
      }).toEqual({
        value: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: spanKey, text: 'bar', marks: []}],
          },
        ],
        patches: [],
        replayed: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: spanKey, text: 'bar', marks: []}],
          },
        ],
      })
    })
  })

  test('Scenario: A later remote key set in the same batch leaves the editor nothing to emit', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const finalKey = keyGenerator()
    const patches: Array<Patch> = []
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
        ],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })
    const incoming: Array<Patch> = [
      {
        type: 'insert',
        path: [{_key: blockKey}, 'children', 0],
        position: 'before',
        items: [{_type: 'span', _key: spanKey, text: 'bar', marks: []}],
        origin: 'remote',
      },
      {
        type: 'set',
        path: [{_key: blockKey}, 'children', 0, '_key'],
        value: finalKey,
        origin: 'remote',
      },
    ]

    editor.send({type: 'apply', patches: incoming})

    await vi.waitFor(() => {
      expect({
        value: editor.getSnapshot().context.value,
        patches,
        replayed: applyAll(applyAll(initialValue, incoming), patches),
      }).toEqual({
        value: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: finalKey, text: 'bar', marks: []},
              {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
            ],
          },
        ],
        patches: [],
        replayed: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: finalKey, text: 'bar', marks: []},
              {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
            ],
          },
        ],
      })
    })
  })

  test('Scenario: A removal later in the batch moves the emitted key set onto the index the node ends at', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const patches: Array<Patch> = []
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
        ],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })
    const incoming: Array<Patch> = [
      {
        type: 'set',
        path: [],
        value: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: spanKey, text: 'baz', marks: []}],
          },
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
            ],
          },
        ],
        origin: 'remote',
      },
      {
        type: 'insert',
        path: [1, 'children', 0],
        position: 'before',
        items: [{_type: 'span', _key: spanKey, text: 'bar', marks: []}],
        origin: 'remote',
      },
      {type: 'unset', path: [0], origin: 'remote'},
    ]

    editor.send({type: 'apply', patches: incoming})

    await vi.waitFor(() => {
      expect({
        value: editor.getSnapshot().context.value,
        patches,
        replayed: applyAll(applyAll(initialValue, incoming), patches),
      }).toEqual({
        value: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: 'k4', text: 'bar', marks: []},
              {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
            ],
          },
        ],
        patches: [
          {
            type: 'set',
            path: [0, 'children', 0, '_key'],
            value: 'k4',
            origin: 'local',
          },
        ],
        replayed: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: 'k4', text: 'bar', marks: []},
              {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
            ],
          },
        ],
      })
    })
  })

  test('Scenario: A fresh key colliding with another sibling is generated again so that sibling keeps its key', async () => {
    const generator = createTestKeyGenerator()
    const blockKey = generator()
    const firstKey = generator()
    const secondKey = generator()
    let collide = false
    const keyGenerator = () => {
      if (collide) {
        collide = false
        return secondKey
      }
      return generator()
    }
    const patches: Array<Patch> = []
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: firstKey, text: 'foo', marks: ['strong']},
          {_type: 'span', _key: secondKey, text: 'baz', marks: ['em']},
        ],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}, {name: 'em'}],
      }),
      initialValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })

    collide = true
    const incoming: Array<Patch> = [
      {
        type: 'insert',
        path: [{_key: blockKey}, 'children', 0],
        position: 'before',
        items: [{_type: 'span', _key: firstKey, text: 'bar', marks: []}],
        origin: 'remote',
      },
    ]

    editor.send({type: 'apply', patches: incoming})

    await vi.waitFor(() => {
      expect({
        value: editor.getSnapshot().context.value,
        patches,
        replayed: applyAll(applyAll(initialValue, incoming), patches),
      }).toEqual({
        value: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: 'k5', text: 'bar', marks: []},
              {_type: 'span', _key: firstKey, text: 'foo', marks: ['strong']},
              {_type: 'span', _key: secondKey, text: 'baz', marks: ['em']},
            ],
          },
        ],
        patches: [
          {
            type: 'set',
            path: [0, 'children', 0, '_key'],
            value: 'k5',
            origin: 'local',
          },
        ],
        replayed: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: 'k5', text: 'bar', marks: []},
              {_type: 'span', _key: firstKey, text: 'foo', marks: ['strong']},
              {_type: 'span', _key: secondKey, text: 'baz', marks: ['em']},
            ],
          },
        ],
      })
    })
  })

  test('Scenario: A multi-item insert whose first item reuses a sibling key lands whole and in order', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const lastSpanKey = keyGenerator()
    const patches: Array<Patch> = []
    const initialValue = [
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
        ],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}, {name: 'em'}],
      }),
      initialValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })
    const incoming: Array<Patch> = [
      {
        type: 'insert',
        path: [{_key: blockKey}, 'children', {_key: spanKey}],
        position: 'before',
        items: [
          {_type: 'span', _key: spanKey, text: 'bar', marks: []},
          {_type: 'span', _key: lastSpanKey, text: 'baz', marks: ['em']},
        ],
        origin: 'remote',
      },
    ]

    editor.send({type: 'apply', patches: incoming})

    await vi.waitFor(() => {
      expect({
        value: editor.getSnapshot().context.value,
        patches,
        replayed: applyAll(applyAll(initialValue, incoming), patches),
      }).toEqual({
        value: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: 'k5', text: 'bar', marks: []},
              {_type: 'span', _key: lastSpanKey, text: 'baz', marks: ['em']},
              {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
            ],
          },
        ],
        patches: [
          {
            type: 'set',
            path: [0, 'children', 0, '_key'],
            value: 'k5',
            origin: 'local',
          },
        ],
        replayed: [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: 'k5', text: 'bar', marks: []},
              {_type: 'span', _key: lastSpanKey, text: 'baz', marks: ['em']},
              {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
            ],
          },
        ],
      })
    })
  })

  test('Scenario: A fresh key another block holds is generated again so the emitted set names the arrival alone', async () => {
    const generator = createTestKeyGenerator()
    const firstBlockKey = generator()
    const firstSpanKey = generator()
    const secondBlockKey = generator()
    const secondSpanKey = generator()
    let collide = false
    const keyGenerator = () => {
      if (collide) {
        collide = false
        return firstSpanKey
      }
      return generator()
    }
    const patches: Array<Patch> = []
    const initialValue = [
      {
        _type: 'block',
        _key: firstBlockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: firstSpanKey, text: 'baz', marks: ['em']},
        ],
      },
      {
        _type: 'block',
        _key: secondBlockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: secondSpanKey, text: 'foo', marks: ['strong']},
        ],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({
        decorators: [{name: 'strong'}, {name: 'em'}],
      }),
      initialValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })

    collide = true
    const incoming: Array<Patch> = [
      {
        type: 'insert',
        path: [{_key: secondBlockKey}, 'children', 0],
        position: 'before',
        items: [{_type: 'span', _key: secondSpanKey, text: 'bar', marks: []}],
        origin: 'remote',
      },
    ]

    editor.send({type: 'apply', patches: incoming})

    await vi.waitFor(() => {
      expect({
        value: editor.getSnapshot().context.value,
        patches,
        replayed: applyAll(applyAll(initialValue, incoming), patches),
      }).toEqual({
        value: [
          {
            _type: 'block',
            _key: firstBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: firstSpanKey, text: 'baz', marks: ['em']},
            ],
          },
          {
            _type: 'block',
            _key: secondBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: 'k6', text: 'bar', marks: []},
              {
                _type: 'span',
                _key: secondSpanKey,
                text: 'foo',
                marks: ['strong'],
              },
            ],
          },
        ],
        patches: [
          {
            type: 'set',
            path: [1, 'children', 0, '_key'],
            value: 'k6',
            origin: 'local',
          },
        ],
        replayed: [
          {
            _type: 'block',
            _key: firstBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: firstSpanKey, text: 'baz', marks: ['em']},
            ],
          },
          {
            _type: 'block',
            _key: secondBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: 'k6', text: 'bar', marks: []},
              {
                _type: 'span',
                _key: secondSpanKey,
                text: 'foo',
                marks: ['strong'],
              },
            ],
          },
        ],
      })
    })
  })

  test('Scenario: A fresh key a descendant of another arriving item holds is generated again so the emitted set names the arrival alone', async () => {
    const generator = createTestKeyGenerator()
    const localBlockKey = generator()
    const localSpanKey = generator()
    const firstArrivalKey = generator()
    const firstArrivalSpanKey = generator()
    const secondArrivalSpanKey = generator()
    let collide = false
    const keyGenerator = () => {
      if (collide) {
        collide = false
        return firstArrivalSpanKey
      }
      return generator()
    }
    const patches: Array<Patch> = []
    const initialValue = [
      {
        _type: 'block',
        _key: localBlockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: localSpanKey, text: 'foo', marks: []}],
      },
    ]
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })

    collide = true
    const incoming: Array<Patch> = [
      {
        type: 'insert',
        path: [0],
        position: 'before',
        items: [
          {
            _type: 'block',
            _key: firstArrivalKey,
            style: 'normal',
            markDefs: [],
            children: [
              {
                _type: 'span',
                _key: firstArrivalSpanKey,
                text: 'bar',
                marks: [],
              },
            ],
          },
          {
            _type: 'block',
            _key: localBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {
                _type: 'span',
                _key: secondArrivalSpanKey,
                text: 'baz',
                marks: [],
              },
            ],
          },
        ],
        origin: 'remote',
      },
    ]

    editor.send({type: 'apply', patches: incoming})

    await vi.waitFor(() => {
      expect({
        value: editor.getSnapshot().context.value,
        patches,
        replayed: applyAll(applyAll(initialValue, incoming), patches),
      }).toEqual({
        value: [
          {
            _type: 'block',
            _key: firstArrivalKey,
            style: 'normal',
            markDefs: [],
            children: [
              {
                _type: 'span',
                _key: firstArrivalSpanKey,
                text: 'bar',
                marks: [],
              },
            ],
          },
          {
            _type: 'block',
            _key: 'k7',
            style: 'normal',
            markDefs: [],
            children: [
              {
                _type: 'span',
                _key: secondArrivalSpanKey,
                text: 'baz',
                marks: [],
              },
            ],
          },
          {
            _type: 'block',
            _key: localBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: localSpanKey, text: 'foo', marks: []},
            ],
          },
        ],
        patches: [
          {
            type: 'set',
            path: [1, '_key'],
            value: 'k7',
            origin: 'local',
          },
        ],
        replayed: [
          {
            _type: 'block',
            _key: firstArrivalKey,
            style: 'normal',
            markDefs: [],
            children: [
              {
                _type: 'span',
                _key: firstArrivalSpanKey,
                text: 'bar',
                marks: [],
              },
            ],
          },
          {
            _type: 'block',
            _key: 'k7',
            style: 'normal',
            markDefs: [],
            children: [
              {
                _type: 'span',
                _key: secondArrivalSpanKey,
                text: 'baz',
                marks: [],
              },
            ],
          },
          {
            _type: 'block',
            _key: localBlockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: localSpanKey, text: 'foo', marks: []},
            ],
          },
        ],
      })
    })
  })

  describe.each([{failingCall: 1}, {failingCall: 2}])(
    'the key generator fails on arrival $failingCall of a two-item remote insert',
    ({failingCall}) => {
      test('Scenario: the whole insert stays out and nothing is emitted', async () => {
        const generator = createTestKeyGenerator()
        const blockKey = generator()
        const spanKey = generator()
        let arrivalKeyCalls = 0
        let arrivalKeysWanted = false
        const keyGenerator = () => {
          if (arrivalKeysWanted) {
            arrivalKeyCalls++
            if (arrivalKeyCalls === failingCall) {
              throw new Error('key generator failure')
            }
          }
          return generator()
        }
        const patches: Array<Patch> = []
        const initialValue = [
          {
            _type: 'block',
            _key: blockKey,
            style: 'normal',
            markDefs: [],
            children: [
              {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
            ],
          },
        ]
        const {editor} = await createTestEditor({
          keyGenerator,
          schemaDefinition: defineSchema({
            decorators: [{name: 'strong'}, {name: 'em'}],
          }),
          initialValue,
          children: (
            <EventListenerPlugin
              on={(event) => {
                if (event.type === 'change' && event.origin === 'local') {
                  for (const changePatch of event.patches) {
                    patches.push(changePatch)
                  }
                }
              }}
            />
          ),
        })
        const consoleError = vi
          .spyOn(console, 'error')
          .mockImplementation(() => {})
        onTestFinished(() => {
          consoleError.mockRestore()
        })

        arrivalKeysWanted = true
        editor.send({
          type: 'apply',
          patches: [
            {
              type: 'insert',
              path: [{_key: blockKey}, 'children', 0],
              position: 'before',
              items: [
                {_type: 'span', _key: spanKey, text: 'bar', marks: []},
                {_type: 'span', _key: spanKey, text: 'baz', marks: ['em']},
              ],
              origin: 'remote',
            },
          ],
        })

        await vi.waitFor(() => {
          expect(arrivalKeyCalls).toEqual(failingCall)
        })
        arrivalKeysWanted = false

        expect({
          value: editor.getSnapshot().context.value,
          patches,
        }).toEqual({
          value: [
            {
              _type: 'block',
              _key: blockKey,
              style: 'normal',
              markDefs: [],
              children: [
                {_type: 'span', _key: spanKey, text: 'foo', marks: ['strong']},
              ],
            },
          ],
          patches: [],
        })
      })
    },
  )

  test('Scenario: Undo after a collaborator replaces the edited span with a new one', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const newSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        },
      ],
    })
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]
    const end = {path: spanPath, offset: 3}

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: end, focus: end}})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: end,
        focus: end,
        backward: false,
      })
    })

    editor.send({type: 'insert.text', text: 'x'})

    await vi.waitFor(() => {
      expect(getFirstBlock(editor.getSnapshot())?.node).toEqual({
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: spanKey, text: 'foox', marks: []}],
      })
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: spanPath,
          position: 'replace',
          items: [{_type: 'span', _key: newSpanKey, text: 'barbaz', marks: []}],
          origin: 'remote',
        },
      ],
    })

    const consoleError = vi.spyOn(console, 'error')

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        style: 'normal',
        markDefs: [],
        children: [
          {_type: 'span', _key: newSpanKey, text: 'barbaz', marks: []},
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    consoleError.mockRestore()
  })

  test('Scenario: Undo after a collaborator removes the edited block by key and another block takes its key', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(barKey, barSpanKey, 'bar'),
      ],
    })
    const fooEnd = {
      path: [{_key: fooKey}, 'children', {_key: fooSpanKey}],
      offset: 3,
    }
    const barEnd = {
      path: [{_key: barKey}, 'children', {_key: barSpanKey}],
      offset: 3,
    }

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: fooEnd, focus: fooEnd}})
    editor.send({type: 'insert.text', text: 'x'})
    editor.send({type: 'select', at: {anchor: barEnd, focus: barEnd}})
    editor.send({type: 'insert.text', text: 'y'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foox'),
        textBlock(barKey, barSpanKey, 'bary'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        {type: 'unset', path: [{_key: barKey}], origin: 'remote'},
        {
          type: 'insert',
          path: [{_key: fooKey}],
          position: 'after',
          items: [textBlock(barKey, barSpanKey, 'bazqux')],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foox'),
        textBlock(barKey, barSpanKey, 'bazqux'),
      ])
    })

    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })

    editor.send({type: 'history.undo'})
    editor.send({type: 'history.undo'})

    expect({
      value: editor.getSnapshot().context.value,
      consoleErrors: consoleError.mock.calls,
    }).toEqual({
      value: [
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(barKey, barSpanKey, 'bazqux'),
      ],
      consoleErrors: [],
    })
  })

  test('Scenario: Undo after a collaborator removes the edited block by index and another block takes its key', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(barKey, barSpanKey, 'bar'),
      ],
    })
    const fooEnd = {
      path: [{_key: fooKey}, 'children', {_key: fooSpanKey}],
      offset: 3,
    }
    const barEnd = {
      path: [{_key: barKey}, 'children', {_key: barSpanKey}],
      offset: 3,
    }

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: fooEnd, focus: fooEnd}})
    editor.send({type: 'insert.text', text: 'x'})
    editor.send({type: 'select', at: {anchor: barEnd, focus: barEnd}})
    editor.send({type: 'insert.text', text: 'y'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foox'),
        textBlock(barKey, barSpanKey, 'bary'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        {type: 'unset', path: [1], origin: 'remote'},
        {
          type: 'insert',
          path: [{_key: fooKey}],
          position: 'after',
          items: [textBlock(barKey, barSpanKey, 'bazqux')],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foox'),
        textBlock(barKey, barSpanKey, 'bazqux'),
      ])
    })

    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })

    editor.send({type: 'history.undo'})
    editor.send({type: 'history.undo'})

    expect({
      value: editor.getSnapshot().context.value,
      consoleErrors: consoleError.mock.calls,
    }).toEqual({
      value: [
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(barKey, barSpanKey, 'bazqux'),
      ],
      consoleErrors: [],
    })
  })

  test('Scenario: Undo after a collaborator inserts a block with the edited block key and removes it by index', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [textBlock(fooKey, fooSpanKey, 'foo')],
    })
    const fooEnd = {
      path: [{_key: fooKey}, 'children', {_key: fooSpanKey}],
      offset: 3,
    }

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: fooEnd, focus: fooEnd}})
    editor.send({type: 'insert.text', text: 'x'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foox'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [0],
          position: 'before',
          items: [textBlock(fooKey, barSpanKey, 'bar')],
          origin: 'remote',
        },
        {type: 'unset', path: [0], origin: 'remote'},
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foox'),
      ])
    })

    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })

    editor.send({type: 'history.undo'})

    expect({
      value: editor.getSnapshot().context.value,
      consoleErrors: consoleError.mock.calls,
    }).toEqual({
      value: [textBlock(fooKey, fooSpanKey, 'foo')],
      consoleErrors: [],
    })
  })

  test('Scenario: Undo after a collaborator inserts a block with `replace` at the edited block index', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [textBlock(fooKey, fooSpanKey, 'foo')],
    })
    const fooEnd = {
      path: [{_key: fooKey}, 'children', {_key: fooSpanKey}],
      offset: 3,
    }

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: fooEnd, focus: fooEnd}})
    editor.send({type: 'insert.text', text: 'x'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foox'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [0],
          position: 'replace',
          items: [textBlock(barKey, barSpanKey, 'bar')],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(barKey, barSpanKey, 'bar'),
      ])
    })

    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })

    editor.send({type: 'history.undo'})

    expect({
      value: editor.getSnapshot().context.value,
      consoleErrors: consoleError.mock.calls,
    }).toEqual({
      value: [textBlock(barKey, barSpanKey, 'bar')],
      consoleErrors: [],
    })
  })

  test('Scenario: Undo after a collaborator replaces the edited block at an index range and inserts a block reusing its key', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(barKey, barSpanKey, 'bar'),
      ],
    })
    const barEnd = {
      path: [{_key: barKey}, 'children', {_key: barSpanKey}],
      offset: 3,
    }

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: barEnd, focus: barEnd}})
    editor.send({type: 'insert.text', text: 'baz'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(barKey, barSpanKey, 'barbaz'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [[1, 2]],
          position: 'replace',
          items: [textBlock(bazKey, bazSpanKey, 'baz')],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(bazKey, bazSpanKey, 'baz'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [1],
          position: 'after',
          items: [textBlock(barKey, barSpanKey, 'foobar')],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(bazKey, bazSpanKey, 'baz'),
        textBlock(barKey, barSpanKey, 'foobar'),
      ])
    })

    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })

    editor.send({type: 'history.undo'})

    expect({
      value: editor.getSnapshot().context.value,
      consoleErrors: consoleError.mock.calls,
    }).toEqual({
      value: [
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(bazKey, bazSpanKey, 'baz'),
        textBlock(barKey, barSpanKey, 'foobar'),
      ],
      consoleErrors: [],
    })
  })

  test('Scenario: Undo after a collaborator replaces the edited block at an index range with a block reusing its key', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(barKey, barSpanKey, 'bar'),
      ],
    })
    const barEnd = {
      path: [{_key: barKey}, 'children', {_key: barSpanKey}],
      offset: 3,
    }

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: barEnd, focus: barEnd}})
    editor.send({type: 'insert.text', text: 'baz'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(barKey, barSpanKey, 'barbaz'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [[1, 2]],
          position: 'replace',
          items: [textBlock(barKey, barSpanKey, 'foobar')],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(barKey, barSpanKey, 'foobar'),
      ])
    })

    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })

    editor.send({type: 'history.undo'})

    expect({
      value: editor.getSnapshot().context.value,
      consoleErrors: consoleError.mock.calls,
    }).toEqual({
      value: [
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(barKey, barSpanKey, 'foobar'),
      ],
      consoleErrors: [],
    })
  })

  test('Scenario: Undo after a collaborator replaces two blocks at an index range with a block reusing the key of the second', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const bazKey = keyGenerator()
    const bazSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(barKey, barSpanKey, 'bar'),
        textBlock(bazKey, bazSpanKey, 'baz'),
      ],
    })
    const bazEnd = {
      path: [{_key: bazKey}, 'children', {_key: bazSpanKey}],
      offset: 3,
    }

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: bazEnd, focus: bazEnd}})
    editor.send({type: 'insert.text', text: 'foo'})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(barKey, barSpanKey, 'bar'),
        textBlock(bazKey, bazSpanKey, 'bazfoo'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        {
          type: 'insert',
          path: [[1, 3]],
          position: 'replace',
          items: [textBlock(bazKey, bazSpanKey, 'foobar')],
          origin: 'remote',
        },
      ],
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(bazKey, bazSpanKey, 'foobar'),
      ])
    })

    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })

    editor.send({type: 'history.undo'})

    expect({
      value: editor.getSnapshot().context.value,
      consoleErrors: consoleError.mock.calls,
    }).toEqual({
      value: [
        textBlock(fooKey, fooSpanKey, 'foo'),
        textBlock(bazKey, bazSpanKey, 'foobar'),
      ],
      consoleErrors: [],
    })
  })

  test('Scenario: Undoing gallery deletion restores its children', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const galleryKey = keyGenerator()
    const itemKey = keyGenerator()
    const barKey = keyGenerator()
    const barSpanKey = keyGenerator()

    const initialValue = [
      textBlock(fooKey, fooSpanKey, 'foo'),
      gallery(galleryKey, itemKey, 'a'),
      textBlock(barKey, barSpanKey, 'bar'),
    ]
    const patches: Array<Patch> = []
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: childrenFieldSchemaDefinition,
      initialValue,
      children: (
        <EventListenerPlugin
          on={(event) => {
            if (event.type === 'change' && event.origin === 'local') {
              for (const changePatch of event.patches) {
                patches.push(changePatch)
              }
            }
          }}
        />
      ),
    })

    editor.send({type: 'delete.block', at: [{_key: galleryKey}]})
    await vi.waitFor(() => {
      expect(applyAll(initialValue, patches)).toEqual([
        {
          _type: 'block',
          _key: fooKey,
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: barKey,
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: fooKey,
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: barKey,
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
    editor.send({type: 'history.undo'})
    await vi.waitFor(() => {
      expect(applyAll(initialValue, patches)).toEqual([
        {
          _type: 'block',
          _key: fooKey,
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'gallery',
          _key: galleryKey,
          title: 'T',
          children: [{_type: 'item', _key: itemKey, label: 'a'}],
        },
        {
          _type: 'block',
          _key: barKey,
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: fooKey,
          children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'gallery',
          _key: galleryKey,
          title: 'T',
          children: [{_type: 'item', _key: itemKey, label: 'a'}],
        },
        {
          _type: 'block',
          _key: barKey,
          children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  test('Scenario: Undoing and redoing a step whose selection moves from the root field point keeps the history and restores the field point', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [textBlock(blockKey, spanKey, 'foo')],
      children: <InternalEditorEngineRefPlugin ref={editorEngineRef} />,
    })

    const spanPoint = {
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 3,
    }
    const rootPoint = {path: [], offset: 0}

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: {anchor: spanPoint, focus: spanPoint}})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: spanPoint,
        focus: spanPoint,
        backward: false,
      })
    })

    const editorEngine = editorEngineRef.current!
    editorEngine.history.undos.push({
      timestamp: new Date(),
      operations: [
        {
          type: 'set.selection',
          properties: {anchor: rootPoint, focus: rootPoint},
          newProperties: {anchor: spanPoint, focus: spanPoint},
        },
      ],
    })

    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })

    editor.send({type: 'history.undo'})

    expect({
      selection: editor.getSnapshot().context.selection,
      undosLength: editorEngine.history.undos.length,
      redosLength: editorEngine.history.redos.length,
      consoleErrors: consoleError.mock.calls,
    }).toEqual({
      selection: {anchor: rootPoint, focus: rootPoint, backward: false},
      undosLength: 1,
      redosLength: 1,
      consoleErrors: [],
    })

    editor.send({type: 'history.redo'})

    expect({
      selection: editor.getSnapshot().context.selection,
      undosLength: editorEngine.history.undos.length,
      redosLength: editorEngine.history.redos.length,
      consoleErrors: consoleError.mock.calls,
    }).toEqual({
      selection: {anchor: spanPoint, focus: spanPoint, backward: false},
      undosLength: 2,
      redosLength: 0,
      consoleErrors: [],
    })
  })
})

function textBlock(blockKey: string, spanKey: string, text: string) {
  return {
    _type: 'block',
    _key: blockKey,
    children: [{_type: 'span', _key: spanKey, text, marks: []}],
    markDefs: [],
    style: 'normal',
  }
}

function gallery(key: string, itemKey: string, label: string) {
  return {
    _type: 'gallery',
    _key: key,
    title: 'T',
    children: [{_type: 'item', _key: itemKey, label}],
  }
}

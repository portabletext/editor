import {applyAll, diffMatchPatch, type Patch} from '@portabletext/patches'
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
import {UNDO_STEP_LIMIT} from '../src/history'
import {buildIndexMaps} from '../src/internal-utils/build-index-maps'
import {IS_MAC} from '../src/internal-utils/is-hotkey'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {EventListenerPlugin} from '../src/plugins/plugin.event-listener'
import {InternalEditorEngineRefPlugin} from '../src/plugins/plugin.internal.editor-engine-ref'
import {getFirstBlock, getFocusBlock} from '../src/selectors'
import {createTestEditor} from '../src/test/vitest'
import type {EditorSelection} from '../src/types/editor'
import type {PortableTextEditorEngine} from '../src/types/editor-engine'

describe('history at an empty field point', () => {
  test('Scenario: Cancellation preserves redo history and the next edit has one step', async () => {
    const engine = React.createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({event}) => event.text === 'foo',
                actions: [],
              }),
            ]}
          />
        </>
      ),
    })
    const current = engine.current!
    current.snapshot.context.value = []
    current.snapshot.context.selection = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})
    const redos = [{operations: [], timestamp: new Date(0)}]
    current.history = structuredClone({undos: [], redos})
    editor.send({type: 'insert.text', text: 'foo'})
    expect(current.history).toEqual({undos: [], redos})
    expect(editor.getSnapshot().context.value).toEqual([])
    editor.send({type: 'insert.text', text: 'bar'})
    expect(current.history.redos).toEqual([])
    expect(current.history.undos.slice(0, -1)).toEqual([])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'k4',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k5', text: 'bar', marks: []}],
      },
    ])
  })

  test('Scenario: Cancellation preserves full undo history and the next edit has one step', async () => {
    const engine = React.createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({event}) => event.text === 'foo',
                actions: [],
              }),
            ]}
          />
        </>
      ),
    })
    const current = engine.current!
    current.snapshot.context.value = []
    current.snapshot.context.selection = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})
    const undos = Array.from({length: UNDO_STEP_LIMIT}, (_, index) => ({
      operations: [],
      timestamp: new Date(index),
    }))
    current.history = structuredClone({undos, redos: []})
    editor.send({type: 'insert.text', text: 'foo'})
    expect(current.history).toEqual({undos, redos: []})
    expect(editor.getSnapshot().context.value).toEqual([])
    editor.send({type: 'insert.text', text: 'bar'})
    expect(current.history.redos).toEqual([])
    expect(current.history.undos.slice(0, -1)).toEqual(undos.slice(1))
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'k4',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k5', text: 'bar', marks: []}],
      },
    ])
  })

  test('Scenario: Undo removes the first executed edit and its paragraph before correction refills the field', async () => {
    const engine = React.createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                actions: [({event}) => [execute(event)]],
              }),
            ]}
          />
        </>
      ),
    })
    const current = engine.current!
    current.snapshot.context.value = []
    current.snapshot.context.selection = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    }
    buildIndexMaps(current.snapshot.context, {indexMap: current.indexMap})
    editor.send({type: 'insert.text', text: 'foo'})
    expect(current.history.undos.length).toEqual(1)
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'k2',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k3', text: 'foo', marks: []}],
      },
    ])
    editor.send({type: 'history.undo'})
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'k4',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k5', text: '', marks: []}],
      },
    ])
  })
})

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

  test('Scenario: Two Backspaces in separate flushes undo together', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
    })

    editor.send({type: 'focus'})
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      },
    })

    await userEvent.keyboard('{Backspace}')
    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: fo|')

    await userEvent.keyboard('{Backspace}')
    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: f|')

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo|')
  })

  test('Scenario: Typing `foo bar` through a forwarding Behavior undoes in two steps split at the space', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              actions: [({event}) => [forward(event)]],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'foo bar')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo bar|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo|')

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
  })

  test('Scenario: Forwarded `remove.text` at non-adjacent offsets undoes one removal at a time', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'abcdef', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'remove.text',
              actions: [({event}) => [forward(event)]],
            }),
          ]}
        />
      ),
    })

    editor.send({
      type: 'remove.text',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 5,
      text: 'f',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'abcde', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
    editor.send({
      type: 'remove.text',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 2,
      text: 'c',
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'abde', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'abcde', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
  })

  test('Scenario: Forwarded `remove.text` in another span undoes one removal at a time', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {_type: 'span', _key: firstSpanKey, text: 'ab', marks: []},
            {_type: 'span', _key: secondSpanKey, text: 'cd', marks: ['strong']},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'remove.text',
              actions: [({event}) => [forward(event)]],
            }),
          ]}
        />
      ),
    })

    editor.send({
      type: 'remove.text',
      at: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
      offset: 1,
      text: 'd',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {_type: 'span', _key: firstSpanKey, text: 'ab', marks: []},
            {_type: 'span', _key: secondSpanKey, text: 'c', marks: ['strong']},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
    editor.send({
      type: 'remove.text',
      at: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
      offset: 0,
      text: 'a',
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {_type: 'span', _key: firstSpanKey, text: 'b', marks: []},
          {_type: 'span', _key: secondSpanKey, text: 'c', marks: ['strong']},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {_type: 'span', _key: firstSpanKey, text: 'ab', marks: []},
          {_type: 'span', _key: secondSpanKey, text: 'c', marks: ['strong']},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])
  })

  test('Scenario: Forwarded `insert.text` at non-adjacent offsets undoes one insertion at a time', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'abc', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              actions: [({event}) => [forward(event)]],
            }),
          ]}
        />
      ),
    })

    editor.send({
      type: 'insert.text',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 0,
      text: 'x',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: 'xabc', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
    editor.send({
      type: 'insert.text',
      at: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 4,
      text: 'y',
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'xabcy', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'xabc', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
  })

  test('Scenario: Forwarded `insert.text` in another span undoes one insertion at a time', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const firstSpanKey = keyGenerator()
    const secondSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {_type: 'span', _key: firstSpanKey, text: 'ab', marks: []},
            {_type: 'span', _key: secondSpanKey, text: 'cd', marks: ['strong']},
          ],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              actions: [({event}) => [forward(event)]],
            }),
          ]}
        />
      ),
    })

    editor.send({
      type: 'insert.text',
      at: [{_key: blockKey}, 'children', {_key: firstSpanKey}],
      offset: 0,
      text: 'x',
    })

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: blockKey,
          children: [
            {_type: 'span', _key: firstSpanKey, text: 'xab', marks: []},
            {_type: 'span', _key: secondSpanKey, text: 'cd', marks: ['strong']},
          ],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
    editor.send({
      type: 'insert.text',
      at: [{_key: blockKey}, 'children', {_key: secondSpanKey}],
      offset: 1,
      text: 'y',
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {_type: 'span', _key: firstSpanKey, text: 'xab', marks: []},
          {_type: 'span', _key: secondSpanKey, text: 'cyd', marks: ['strong']},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])

    editor.send({type: 'history.undo'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        children: [
          {_type: 'span', _key: firstSpanKey, text: 'xab', marks: []},
          {_type: 'span', _key: secondSpanKey, text: 'cd', marks: ['strong']},
        ],
        markDefs: [],
        style: 'normal',
      },
    ])
  })

  test('Scenario: Undoing an edit whose span merge runs after a nested action set restores the text', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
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
              on: 'custom.append',
              actions: [
                () => [
                  raise({type: 'custom.insert span'}),
                  raise({type: 'custom.noop'}),
                ],
              ],
            }),
            defineBehavior({
              on: 'custom.insert span',
              actions: [
                () => [
                  execute({
                    type: 'insert.child',
                    child: {_type: 'span', text: 'bar', marks: []},
                  }),
                ],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.click(locator)
    await userEvent.keyboard('{End}')

    editor.send({type: 'custom.append'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foobar|')

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo|')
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

  test.fails("Scenario: Undoing an older entry after a remote insert before it keeps the collaborator's text", async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue: [textBlock(blockKey, spanKey, 'hello world')],
    })
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]

    editor.send({type: 'focus'})
    const atSix = {path: spanPath, offset: 6}
    editor.send({type: 'select', at: {anchor: atSix, focus: atSix}})
    await userEvent.type(locator, 'X')
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(blockKey, spanKey, 'hello Xworld'),
      ])
    })
    const atZero = {path: spanPath, offset: 0}
    editor.send({type: 'select', at: {anchor: atZero, focus: atZero}})
    await userEvent.type(locator, 'ab')
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(blockKey, spanKey, 'abhello Xworld'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        diffMatchPatch('abhello Xworld', 'abhello! Xworld', [
          ...spanPath,
          'text',
        ]),
      ],
    })
    const afterRemote = editor.getSnapshot().context.value
    editor.send({type: 'history.undo'})
    const afterFirstUndo = editor.getSnapshot().context.value
    editor.send({type: 'history.undo'})
    const afterSecondUndo = editor.getSnapshot().context.value

    expect({afterRemote, afterFirstUndo, afterSecondUndo}).toEqual({
      afterRemote: [textBlock(blockKey, spanKey, 'abhello! Xworld')],
      afterFirstUndo: [textBlock(blockKey, spanKey, 'hello! Xworld')],
      afterSecondUndo: [textBlock(blockKey, spanKey, 'hello! world')],
    })
  })

  test.fails("Scenario: Undoing an older entry after a remote insert right before it keeps the collaborator's text", async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue: [textBlock(blockKey, spanKey, 'hello world')],
    })
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]

    editor.send({type: 'focus'})
    const atSix = {path: spanPath, offset: 6}
    editor.send({type: 'select', at: {anchor: atSix, focus: atSix}})
    await userEvent.type(locator, 'X')
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(blockKey, spanKey, 'hello Xworld'),
      ])
    })
    const atZero = {path: spanPath, offset: 0}
    editor.send({type: 'select', at: {anchor: atZero, focus: atZero}})
    await userEvent.type(locator, 'ab')
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(blockKey, spanKey, 'abhello Xworld'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        diffMatchPatch('abhello Xworld', 'abhello !Xworld', [
          ...spanPath,
          'text',
        ]),
      ],
    })
    const afterRemote = editor.getSnapshot().context.value
    editor.send({type: 'history.undo'})
    const afterFirstUndo = editor.getSnapshot().context.value
    editor.send({type: 'history.undo'})
    const afterSecondUndo = editor.getSnapshot().context.value

    expect({afterRemote, afterFirstUndo, afterSecondUndo}).toEqual({
      afterRemote: [textBlock(blockKey, spanKey, 'abhello !Xworld')],
      afterFirstUndo: [textBlock(blockKey, spanKey, 'hello !Xworld')],
      afterSecondUndo: [textBlock(blockKey, spanKey, 'hello !world')],
    })
  })

  test.fails("Scenario: Undoing an older entry after a remote delete of a newer entry's text removes only the older entry's text", async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue: [textBlock(blockKey, spanKey, 'hello world')],
    })
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]

    editor.send({type: 'focus'})
    const atSix = {path: spanPath, offset: 6}
    editor.send({type: 'select', at: {anchor: atSix, focus: atSix}})
    await userEvent.type(locator, 'X')
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(blockKey, spanKey, 'hello Xworld'),
      ])
    })
    const atZero = {path: spanPath, offset: 0}
    editor.send({type: 'select', at: {anchor: atZero, focus: atZero}})
    await userEvent.type(locator, 'ab')
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(blockKey, spanKey, 'abhello Xworld'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        diffMatchPatch('abhello Xworld', 'hello Xworld', [...spanPath, 'text']),
      ],
    })
    const afterRemote = editor.getSnapshot().context.value
    editor.send({type: 'history.undo'})
    const afterFirstUndo = editor.getSnapshot().context.value
    editor.send({type: 'history.undo'})
    const afterSecondUndo = editor.getSnapshot().context.value

    expect({afterRemote, afterFirstUndo, afterSecondUndo}).toEqual({
      afterRemote: [textBlock(blockKey, spanKey, 'hello Xworld')],
      afterFirstUndo: [textBlock(blockKey, spanKey, 'hello world')],
      afterSecondUndo: [textBlock(blockKey, spanKey, 'hello world')],
    })
  })

  test.fails("Scenario: Redoing an older entry after a remote insert before it restores the text and keeps the collaborator's text", async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue: [textBlock(blockKey, spanKey, 'hello world')],
    })
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]

    editor.send({type: 'focus'})
    const atSix = {path: spanPath, offset: 6}
    editor.send({type: 'select', at: {anchor: atSix, focus: atSix}})
    await userEvent.type(locator, 'X')
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(blockKey, spanKey, 'hello Xworld'),
      ])
    })
    const atZero = {path: spanPath, offset: 0}
    editor.send({type: 'select', at: {anchor: atZero, focus: atZero}})
    await userEvent.type(locator, 'ab')
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(blockKey, spanKey, 'abhello Xworld'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        diffMatchPatch('abhello Xworld', 'abhello! Xworld', [
          ...spanPath,
          'text',
        ]),
      ],
    })
    const afterRemote = editor.getSnapshot().context.value
    editor.send({type: 'history.undo'})
    const afterFirstUndo = editor.getSnapshot().context.value
    editor.send({type: 'history.undo'})
    const afterSecondUndo = editor.getSnapshot().context.value
    editor.send({type: 'history.redo'})
    const afterRedo = editor.getSnapshot().context.value

    expect({afterRemote, afterFirstUndo, afterSecondUndo, afterRedo}).toEqual({
      afterRemote: [textBlock(blockKey, spanKey, 'abhello! Xworld')],
      afterFirstUndo: [textBlock(blockKey, spanKey, 'hello! Xworld')],
      afterSecondUndo: [textBlock(blockKey, spanKey, 'hello! world')],
      afterRedo: [textBlock(blockKey, spanKey, 'hello! Xworld')],
    })
  })

  test.fails("Scenario: Undoing a split after a collaborator edits the second block rejoins the blocks and keeps the collaborator's text", async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [textBlock(blockKey, spanKey, 'foo bar')],
    })

    editor.send({type: 'focus'})
    const caret = {
      path: [{_key: blockKey}, 'children', {_key: spanKey}],
      offset: 4,
    }
    editor.send({type: 'select', at: {anchor: caret, focus: caret}})
    editor.send({type: 'insert.break'})
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        'B: foo\\s\nB: |bar',
      )
    })

    editor.send({
      type: 'apply',
      patches: [
        diffMatchPatch('bar', 'baXr', [
          {_key: 'k4'},
          'children',
          {_key: spanKey},
          'text',
        ]),
      ],
    })
    const afterRemote = editor.getSnapshot().context.value
    editor.send({type: 'history.undo'})
    const afterUndo = editor.getSnapshot().context.value

    expect({afterRemote, afterUndo}).toEqual({
      afterRemote: [
        textBlock(blockKey, spanKey, 'foo '),
        textBlock('k4', spanKey, 'baXr'),
      ],
      afterUndo: [textBlock(blockKey, spanKey, 'foo baXr')],
    })
  })

  test.fails("Scenario: Undoing a merge after a collaborator edits the merged block splits the blocks again and keeps the collaborator's text", async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        textBlock(fooBlockKey, fooSpanKey, 'foo'),
        textBlock(barBlockKey, barSpanKey, 'bar'),
      ],
    })

    editor.send({type: 'focus'})
    const caret = {
      path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
      offset: 0,
    }
    editor.send({type: 'select', at: {anchor: caret, focus: caret}})
    editor.send({type: 'delete.backward', unit: 'character'})
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(fooBlockKey, fooSpanKey, 'foobar'),
      ])
    })

    editor.send({
      type: 'apply',
      patches: [
        diffMatchPatch('foobar', 'foXobar', [
          {_key: fooBlockKey},
          'children',
          {_key: fooSpanKey},
          'text',
        ]),
      ],
    })
    const afterRemote = editor.getSnapshot().context.value
    editor.send({type: 'history.undo'})
    const afterUndo = editor.getSnapshot().context.value

    expect({afterRemote, afterUndo}).toEqual({
      afterRemote: [textBlock(fooBlockKey, fooSpanKey, 'foXobar')],
      afterUndo: [
        textBlock(fooBlockKey, fooSpanKey, 'foXo'),
        textBlock(barBlockKey, barSpanKey, 'bar'),
      ],
    })
  })

  test.fails('Scenario: Undoing typing inside text a collaborator splits off removes the typed text from the new block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue: [textBlock(blockKey, spanKey, 'foo bar')],
    })
    const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]

    editor.send({type: 'focus'})
    const caret = {path: spanPath, offset: 5}
    editor.send({type: 'select', at: {anchor: caret, focus: caret}})
    await userEvent.type(locator, 'Z')
    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.value).toEqual([
        textBlock(blockKey, spanKey, 'foo bZar'),
      ])
    })

    const remoteBlockKey = keyGenerator()
    const remoteSpanKey = keyGenerator()
    editor.send({
      type: 'apply',
      patches: [
        diffMatchPatch('foo bZar', 'foo ', [...spanPath, 'text']),
        {
          type: 'insert',
          path: [{_key: blockKey}],
          position: 'after',
          items: [textBlock(remoteBlockKey, remoteSpanKey, 'bZar')],
          origin: 'remote',
        },
      ],
    })
    expect({remoteBlockKey, remoteSpanKey}).toEqual({
      remoteBlockKey: 'k4',
      remoteSpanKey: 'k5',
    })
    const afterRemote = editor.getSnapshot().context.value
    editor.send({type: 'history.undo'})
    const afterUndo = editor.getSnapshot().context.value

    expect({afterRemote, afterUndo}).toEqual({
      afterRemote: [
        textBlock(blockKey, spanKey, 'foo '),
        textBlock(remoteBlockKey, remoteSpanKey, 'bZar'),
      ],
      afterUndo: [
        textBlock(blockKey, spanKey, 'foo '),
        textBlock(remoteBlockKey, remoteSpanKey, 'bar'),
      ],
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

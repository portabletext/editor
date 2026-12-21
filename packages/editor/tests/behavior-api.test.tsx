import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {getNode} from '@portabletext/traversal'
import {createRef} from 'react'
import {describe, expect, onTestFinished, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {defineSchema, type EditorEmittedEvent} from '../src'
import type {BehaviorEvent} from '../src/behaviors'
import {
  effect,
  execute,
  forward,
  raise,
} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {EventListenerPlugin} from '../src/plugins/plugin.event-listener'
import {InternalEditorEngineRefPlugin} from '../src/plugins/plugin.internal.editor-engine-ref'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer, defineTextBlock} from '../src/renderers/renderer.types'
import {createTestEditor} from '../src/test/vitest'
import type {PortableTextEditorEngine} from '../src/types/editor-engine'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../test-utils/text-block-depths'
import {getSelectionAfterText} from '../test-utils/text-selection'

describe('Behavior API', () => {
  for (const action of [
    'no actions',
    'empty actions',
    'effect',
    'throwing guard',
    'throwing action',
    'throwing effect',
    'reselect',
    'deselect',
  ] as const) {
    test(`Scenario: The first insert.text guard cannot veto paragraph creation with ${action}`, async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      onTestFinished(() => {
        error.mockRestore()
      })
      const {editor} = await createTestEditor({
        keyGenerator: createTestKeyGenerator(),
        children: (
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: () => {
                  if (action === 'throwing guard') {
                    throw new Error('foo')
                  }
                  return true
                },
                actions:
                  action === 'no actions'
                    ? []
                    : [
                        ({snapshot}) => {
                          switch (action) {
                            case 'throwing action':
                              throw new Error('foo')
                            case 'throwing effect':
                              return [
                                effect(() => {
                                  throw new Error('foo')
                                }),
                              ]
                            case 'effect':
                              return [effect(() => {})]
                            case 'reselect':
                              return [
                                raise({
                                  type: 'select',
                                  at: snapshot.context.selection,
                                }),
                              ]
                            case 'deselect':
                              return [raise({type: 'select', at: null})]
                            default:
                              return []
                          }
                        },
                      ],
              }),
            ]}
          />
        ),
      })
      const {context} = editor.getSnapshot()
      context.value = []
      context.selection = {
        anchor: {path: [], offset: 0},
        focus: {path: [], offset: 0},
        backward: false,
      }
      context.keyGenerator = createTestKeyGenerator('edit')
      editor.send({type: 'insert.text', text: 'foo'})
      const key = createTestKeyGenerator('edit')
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: key(),
          style: 'normal',
          markDefs: [],
          children: [
            {
              _type: 'span',
              _key: key(),
              text: action === 'throwing guard' ? 'foo' : '',
              marks: [],
            },
          ],
        },
      ])
      expect(error.mock.calls.length).toEqual(
        action.startsWith('throwing') ? 1 : 0,
      )
    })
  }

  test('Scenario: The first insert.text guard sees the empty paragraph exactly once', async () => {
    const selections: unknown[] = []
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({snapshot}) => {
                selections.push(snapshot.context.selection)
                return false
              },
              actions: [],
            }),
          ]}
        />
      ),
    })
    const {context} = editor.getSnapshot()
    context.value = []
    context.selection = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    }
    context.keyGenerator = createTestKeyGenerator('edit')
    editor.send({type: 'insert.text', text: 'f'})
    const key = createTestKeyGenerator('edit')
    const path = [{_key: key()}, 'children', {_key: key()}]
    expect(selections).toEqual([
      {anchor: {path, offset: 0}, focus: {path, offset: 0}, backward: false},
    ])
  })

  for (const mode of [
    'raise',
    'execute',
    'forward',
    'successive actions',
  ] as const) {
    test(`Scenario: ${mode} adds no extra undo step for the first paragraph`, async () => {
      const ref = createRef<PortableTextEditorEngine>()
      const {editor} = await createTestEditor({
        keyGenerator: createTestKeyGenerator(),
        children: (
          <>
            <InternalEditorEngineRefPlugin ref={ref} />
            <BehaviorPlugin
              behaviors={[
                defineBehavior({
                  on: 'custom.foo',
                  actions:
                    mode === 'successive actions'
                      ? [
                          () => [execute({type: 'insert.text', text: 'foo'})],
                          () => [execute({type: 'insert.text', text: 'bar'})],
                        ]
                      : [
                          () => {
                            const dispatch =
                              mode === 'raise'
                                ? raise
                                : mode === 'forward'
                                  ? forward
                                  : execute
                            return [
                              dispatch({type: 'insert.text', text: 'foo'}),
                              dispatch({type: 'insert.text', text: 'bar'}),
                            ]
                          },
                        ],
                }),
              ]}
            />
          </>
        ),
      })
      const {context} = editor.getSnapshot()
      context.value = []
      context.selection = {
        anchor: {path: [], offset: 0},
        focus: {path: [], offset: 0},
        backward: false,
      }
      context.keyGenerator = createTestKeyGenerator('edit')
      editor.send({type: 'custom.foo'})
      const key = createTestKeyGenerator('edit')
      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: key(),
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: key(), text: 'foobar', marks: []}],
        },
      ])
      expect(ref.current!.history.undos.length).toEqual(
        mode === 'successive actions' ? 2 : 1,
      )
    })
  }

  test('Scenario: A Behavior executing the first typed character shares one undo step with the paragraph', async () => {
    const ref = createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={ref} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                actions: [
                  ({event}) => [
                    execute({type: 'insert.text', text: event.text}),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })
    const {context} = editor.getSnapshot()
    context.value = []
    context.selection = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    }
    context.keyGenerator = createTestKeyGenerator('edit')
    editor.send({type: 'insert.text', text: 'b'})
    const key = createTestKeyGenerator('edit')
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: key(),
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: key(), text: 'b', marks: []}],
      },
    ])
    expect(ref.current!.history.undos.length).toEqual(1)
    editor.send({type: 'history.undo'})
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: key(),
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: key(), text: '', marks: []}],
      },
    ])
  })

  test.fails('Scenario: A later action set executing the first typed character is undone together with the paragraph', async () => {
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              actions: [() => [], ({event}) => [execute(event)]],
            }),
          ]}
        />
      ),
    })
    const {context} = editor.getSnapshot()
    context.value = []
    context.selection = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    }
    context.keyGenerator = createTestKeyGenerator('edit')
    editor.send({type: 'insert.text', text: 'b'})
    editor.send({type: 'history.undo'})
    expect(editor.getSnapshot().context.value).toEqual([])
  })

  test.fails('Scenario: An effect-only action set before executing the first typed character is undone together with the paragraph', async () => {
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              actions: [
                () => [effect(() => {})],
                ({event}) => [execute(event)],
              ],
            }),
          ]}
        />
      ),
    })
    const {context} = editor.getSnapshot()
    context.value = []
    context.selection = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    }
    context.keyGenerator = createTestKeyGenerator('edit')
    editor.send({type: 'insert.text', text: 'b'})
    editor.send({type: 'history.undo'})
    expect(editor.getSnapshot().context.value).toEqual([])
  })

  test.fails('Scenario: A raised event executing the first typed character is undone together with the paragraph', async () => {
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              actions: [() => [raise({type: 'custom.foo'})]],
            }),
            defineBehavior({
              on: 'custom.foo',
              actions: [() => [execute({type: 'insert.text', text: 'b'})]],
            }),
          ]}
        />
      ),
    })
    const {context} = editor.getSnapshot()
    context.value = []
    context.selection = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    }
    context.keyGenerator = createTestKeyGenerator('edit')
    editor.send({type: 'insert.text', text: 'b'})
    editor.send({type: 'history.undo'})
    expect(editor.getSnapshot().context.value).toEqual([])
  })

  test('Scenario: Sending the first typed character leaves no undo step open', async () => {
    const ref = createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: <InternalEditorEngineRefPlugin ref={ref} />,
    })
    const {context} = editor.getSnapshot()
    context.value = []
    context.selection = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    }
    context.keyGenerator = createTestKeyGenerator('edit')
    editor.send({type: 'insert.text', text: 'f'})
    expect(ref.current!.undoStepId).toEqual(undefined)
  })

  test('Scenario: Forwarding the first typed character leaves no undo step open', async () => {
    const ref = createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={ref} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                actions: [({event}) => [forward(event)]],
              }),
            ]}
          />
        </>
      ),
    })
    const {context} = editor.getSnapshot()
    context.value = []
    context.selection = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    }
    context.keyGenerator = createTestKeyGenerator('edit')
    editor.send({type: 'insert.text', text: 'f'})
    expect(ref.current!.undoStepId).toEqual(undefined)
  })

  test('Scenario: Suppressing raised events while executing', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'b',
              // The insertion of 'a' is executed, which means the event
              // doesn't trigger any other Behavior from this point.
              // Hence, no infinite loop is created.
              actions: [() => [execute({type: 'insert.text', text: 'a'})]],
            }),
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [() => [raise({type: 'insert.text', text: 'b'})]],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: a|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
  })

  test('Scenario: Raising one custom event as the result of raising another', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              // Raising `custom.a`
              actions: [() => [raise({type: 'custom.a'})]],
            }),
            defineBehavior({
              on: 'custom.a',
              // Raises `custom.b`
              actions: [() => [raise({type: 'custom.b'})]],
            }),
            defineBehavior({
              on: 'custom.b',
              // Which ends up executing this
              actions: [() => [execute({type: 'insert.text', text: 'b'})]],
            }),
            defineBehavior({
              on: 'custom.b',
              // But not this, of course
              actions: [() => [execute({type: 'insert.text', text: 'c'})]],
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

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
  })

  test('Scenario: Sending custom events', async () => {
    const {locator, editor} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'custom.hello world',
              actions: [
                () => [execute({type: 'insert.text', text: 'Hello, world!'})],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.click(locator)

    editor.send({type: 'custom.hello world'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      'B: Hello, world!|',
    )
  })

  test('Scenario: Raised events default to their default action', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'custom.hello world',
              actions: [
                // No Behavior listens for this event, so it ends up being
                // executed.
                () => [raise({type: 'insert.text', text: 'Hello, world!'})],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.click(locator)

    editor.send({type: 'custom.hello world'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      'B: Hello, world!|',
    )
  })

  test('Scenario: `forward`ing all events', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: '*',
              actions: [({event}) => [forward(event)]],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: a|')
    })

    editor.send({type: 'history.undo'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
  })

  test('Scenario: `forward`ing all events combined with an `effect`', async () => {
    const sideEffect = vi.fn()

    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: '*',
              actions: [({event}) => [effect(sideEffect), forward(event)]],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: a|')
    })

    expect(sideEffect).toHaveBeenCalled()
  })

  test('Scenario: `effect` can be combined with `forward` to not alter the chain of events', async () => {
    const sideEffectA = vi.fn()
    const sideEffectB = vi.fn()

    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [
                ({event}) => [
                  // A side effect is performed
                  effect(sideEffectA),
                  // And the event is forwarded
                  forward(event),
                ],
              ],
            }),
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'b',
              actions: [
                () => [
                  // A side effect is performed without forwarding the event
                  effect(sideEffectB),
                ],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: a|')
    })

    expect(sideEffectA).toHaveBeenCalled()
    expect(sideEffectB).not.toHaveBeenCalled()

    await userEvent.type(locator, 'b')
    await userEvent.type(locator, 'c')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: ac|')
    })

    expect(sideEffectB).toHaveBeenCalled()
  })

  test('Scenario: later action sets see the normalization fallout of previous sets', async () => {
    let firstSetValue: unknown
    let secondSetValue: unknown

    const {editor, locator} = await createTestEditor({
      schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
      initialValue: [
        {
          _key: 'b0',
          _type: 'block',
          style: 'normal',
          markDefs: [],
          children: [
            {_key: 's0', _type: 'span', text: 'foo', marks: ['strong']},
            {_key: 's1', _type: 'span', text: 'bar', marks: []},
          ],
        },
      ],
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'custom.clear formatting',
              actions: [
                ({snapshot}) => {
                  firstSetValue = snapshot.context.value
                  // Stripping `strong` from `s0` leaves two adjacent spans
                  // with equal `marks`, the shape the cosmetic same-mark
                  // merge canonicalizes as fallout of local edits.
                  return [
                    raise({type: 'decorator.remove', decorator: 'strong'}),
                  ]
                },
                ({snapshot}) => {
                  secondSetValue = snapshot.context.value
                  return []
                },
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.click(locator)
    editor.send({
      type: 'select',
      at: {
        anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 0},
        focus: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 3},
      },
    })
    editor.send({type: 'custom.clear formatting'})

    // The first set reads the guard-time world: both spans, `strong`
    // intact.
    expect(firstSetValue).toEqual([
      {
        _key: 'b0',
        _type: 'block',
        style: 'normal',
        markDefs: [],
        children: [
          {_key: 's0', _type: 'span', text: 'foo', marks: ['strong']},
          {_key: 's1', _type: 'span', text: 'bar', marks: []},
        ],
      },
    ])
    // The second set's snapshot is created after the first set's
    // operations and their normalization flushed: the spans arrive
    // already merged.
    expect(secondSetValue).toEqual([
      {
        _key: 'b0',
        _type: 'block',
        style: 'normal',
        markDefs: [],
        children: [{_key: 's0', _type: 'span', text: 'foobar', marks: []}],
      },
    ])
    // The editor itself agrees with what the second set saw.
    expect(editor.getSnapshot().context.value).toEqual(secondSetValue)
  })

  test('Scenario: Empty action sets stop event propagation', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              // Typing 'a' is swallowed
              actions: [],
            }),
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [() => [execute({type: 'insert.text', text: 'b'})]],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')
    await userEvent.type(locator, 'b')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: b|')
    })
  })

  test('Scenario: `forward` forwards an event to succeeding Behaviors', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [({event}) => [effect(() => {}), forward(event)]],
            }),
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [() => [execute({type: 'insert.text', text: 'b'})]],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: b|')
    })
  })

  test('Scenario: `forward`ing twice', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [
                ({event}) => [effect(() => {}), forward(event), forward(event)],
              ],
            }),
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [() => [execute({type: 'insert.text', text: 'b'})]],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: bb|')
    })
  })

  test('Scenario: Empty actions cancel the chain of events', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [],
            }),
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [() => [execute({type: 'insert.text', text: 'b'})]],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')
    await userEvent.type(locator, 'c')
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: c|')
    })
  })

  test('Scenario: A lonely `forward` action does not alter the default action', async () => {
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

    await userEvent.type(locator, 'a')
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: a|')
    })
  })

  test('Scenario: `forward`ing a native event does not cancel it', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'keyboard.keydown',
              actions: [({event}) => [forward(event)]],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: a|')
    })
  })

  test('Scenario: no action set cancels a native event', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'keyboard.keydown',
              actions: [],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')
    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |')
    })
  })

  test('Scenario: no `forward` action cancels a native event', async () => {
    const events: Array<BehaviorEvent['type']> = []
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'keyboard.keydown',
              actions: [
                () => [
                  effect(() => {}),
                  raise({
                    type: 'insert.text',
                    text: 'b',
                  }),
                ],
              ],
            }),
            defineBehavior({
              on: '*',
              actions: [
                ({event}) => [
                  forward(event),
                  effect(() => {
                    events.push(event.type)
                  }),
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
    await vi.waitFor(() => {
      expect(events.includes('keyboard.keyup')).toBe(true)
      expect(events.includes('keyboard.keydown')).toBe(false)
    })
  })

  test('Scenario: `effect` can be used to `send` a `focus` event', async () => {
    const focusedBlurredEvents: Array<EditorEmittedEvent['type']> = []
    let resolveEditorBlurred: () => void
    const editorBlurredPromise = new Promise<void>((resolve) => {
      resolveEditorBlurred = resolve
    })

    const {editor, locator} = await createTestEditor({
      children: (
        <>
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'focused') {
                focusedBlurredEvents.push(event.type)
              }

              if (event.type === 'blurred') {
                resolveEditorBlurred()
                focusedBlurredEvents.push(event.type)
              }
            }}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.focus',
                actions: [
                  () => [
                    effect(async ({send}) => {
                      await editorBlurredPromise
                      send({type: 'focus'})
                    }),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })

    await userEvent.click(locator)

    await vi.waitFor(() => {
      expect(focusedBlurredEvents.slice(0, 1)).toEqual(['focused'])
    })

    editor.send({type: 'custom.focus'})
    editor.send({type: 'blur'})

    await editorBlurredPromise

    await vi.waitFor(() => {
      expect(focusedBlurredEvents.slice(1, 3)).toEqual(['blurred', 'focused'])
    })
  })

  test('Scenario: `effect` can be used to `send` a `blur` event', async () => {
    const focusedBlurredEvents: Array<EditorEmittedEvent['type']> = []

    const {locator} = await createTestEditor({
      children: (
        <>
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'focused' || event.type === 'blurred') {
                focusedBlurredEvents.push(event.type)
              }
            }}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                actions: [
                  ({event}) => [
                    effect(({send}) => {
                      setTimeout(() => {
                        send({type: 'blur'})
                      }, 100)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })

    await userEvent.click(locator)

    await vi.waitFor(() => {
      expect(focusedBlurredEvents.slice(0, 1)).toEqual(['focused'])
    })

    await userEvent.type(locator, 'a')

    await vi.waitFor(() => {
      expect(focusedBlurredEvents.at(-1)).toEqual('blurred')
    })
  })

  test('Scenario: `execute` suppresses `raise`', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.break',
              actions: [() => [execute({type: 'insert.break'})]],
            }),
            defineBehavior({
              on: 'split',
              actions: [],
            }),
          ]}
        />
      ),
      initialValue: [
        {
          _type: 'block',
          _key: keyGenerator(),
          children: [{_type: 'span', _key: keyGenerator(), text: 'foo bar'}],
        },
      ],
    })

    editor.send({
      type: 'select',
      at: getSelectionAfterText(editor.getSnapshot().context, 'foo'),
    })

    editor.send({type: 'insert.break'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      ['B: foo', 'B: | bar'].join('\n'),
    )
  })

  test('Scenario: `forward` triggering `execute`', async () => {
    const keyGenerator = createTestKeyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.break',
              actions: [() => [forward({type: 'insert.break'})]],
            }),
            defineBehavior({
              on: 'insert.break',
              actions: [() => [execute({type: 'insert.break'})]],
            }),
            defineBehavior({
              on: 'split',
              actions: [() => []],
            }),
          ]}
        />
      ),
      initialValue: [
        {
          _type: 'block',
          _key: keyGenerator(),
          children: [{_type: 'span', _key: keyGenerator(), text: 'foo bar'}],
        },
      ],
    })

    editor.send({
      type: 'select',
      at: getSelectionAfterText(editor.getSnapshot().context, 'foo'),
    })

    editor.send({type: 'insert.break'})

    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      ['B: foo', 'B: | bar'].join('\n'),
    )
  })

  test('Scenario: Typing on expanded selection causes two `insert.text` event', async () => {
    const insertTextEvents: Array<BehaviorEvent['type']> = []
    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _type: 'block',
          _key: blockKey,
          children: [{_type: 'span', _key: spanKey, text: '(cf'}],
        },
      ],
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              actions: [
                ({event}) => [
                  effect(() => {
                    insertTextEvents.push(event.type)
                  }),
                  forward(event),
                ],
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 2,
        },
        focus: {
          path: [{_key: blockKey}, 'children', {_key: spanKey}],
          offset: 3,
        },
      },
    })

    await userEvent.type(locator, ')')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: (c)|')
    })

    expect(insertTextEvents).toEqual(['insert.text', 'insert.text'])
  })

  describe('`forward`', () => {
    test('Scenario: `forward` of a different event type', async () => {
      const {editor} = await createTestEditor({
        children: (
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'clipboard.paste',
                actions: [
                  ({event}) => {
                    const text =
                      event.originEvent.dataTransfer?.getData('text/plain')
                    return text
                      ? [forward({type: 'insert.text', text: text.trim()})]
                      : []
                  },
                ],
              }),
            ]}
          />
        ),
      })

      const dataTransfer = new DataTransfer()
      dataTransfer.setData('text/plain', ' foo ')

      editor.send({
        type: 'clipboard.paste',
        originEvent: {dataTransfer},
        position: {
          selection: editor.getSnapshot().context.selection!,
        },
      })

      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo|')
    })

    test('Scenario: cross-type `forward` does not trigger user-defined Behaviors', async () => {
      const {editor, locator} = await createTestEditor({
        schemaDefinition: defineSchema({
          decorators: [{name: 'strong'}],
        }),
        children: (
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'clipboard.paste',
                actions: [
                  ({event}) => {
                    const text =
                      event.originEvent.dataTransfer?.getData('text/plain')
                    return text
                      ? [forward({type: 'insert.text', text: text.trim()})]
                      : []
                  },
                ],
              }),
              defineBehavior({
                on: 'insert.text',
                actions: [
                  ({event}) => [
                    raise({
                      type: 'insert.child',
                      child: {
                        _type: 'span',
                        text: event.text,
                        marks: ['strong'],
                      },
                    }),
                  ],
                ],
              }),
            ]}
          />
        ),
      })

      await userEvent.click(locator)

      const dataTransfer = new DataTransfer()
      dataTransfer.setData('text/plain', ' foo ')

      editor.send({
        type: 'clipboard.paste',
        originEvent: {dataTransfer},
        position: {
          selection: editor.getSnapshot().context.selection!,
        },
      })

      expect(editor.getSnapshot().context.value).toEqual([
        {
          _type: 'block',
          _key: 'k0',
          children: [{_type: 'span', _key: 'k1', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ])
    })
  })

  describe('Chained `delete` and `insert.block` from a custom event', () => {
    test('Scenario: Slash-command pattern inside an editable container lands the new block inside, not after', async () => {
      const schemaDefinition = defineSchema({
        blockObjects: [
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
          {name: 'image'},
        ],
      })

      const calloutContainer = defineContainer({
        type: 'callout',
        arrayField: 'content',
        render: ({attributes, children}) => (
          <div {...attributes}>{children}</div>
        ),
        of: [
          // Positioned text-block override: text blocks inside callout
          // render as <p>.
          defineTextBlock({
            type: 'block',
            render: ({attributes, children}) => (
              <p {...attributes}>{children}</p>
            ),
          }),
        ],
      })

      const calloutKey = 'callout'
      const blockKey = 'block'
      const spanKey = 'span'
      const spanPath = [
        {_key: calloutKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ]

      const {editor} = await createTestEditor({
        keyGenerator: createTestKeyGenerator(),
        schemaDefinition,
        initialValue: [
          {
            _type: 'callout',
            _key: calloutKey,
            content: [
              {
                _type: 'block',
                _key: blockKey,
                children: [
                  {_type: 'span', _key: spanKey, text: '/im', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
        children: (
          <>
            <NodePlugin nodes={[calloutContainer]} />
            <BehaviorPlugin
              behaviors={[
                defineBehavior({
                  on: 'custom.slash-command',
                  actions: [
                    () => [
                      raise({
                        type: 'delete',
                        at: {
                          anchor: {path: spanPath, offset: 0},
                          focus: {path: spanPath, offset: 3},
                        },
                      }),
                      raise({
                        type: 'insert.block',
                        block: {_type: 'image'},
                        placement: 'auto',
                        select: 'end',
                      }),
                    ],
                  ],
                }),
              ]}
            />
          </>
        ),
      })

      editor.send({type: 'custom.slash-command'})

      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        ['CALLOUT:', '  ^{IMAGE}|'].join('\n'),
      )
    })

    test('Scenario: Replacing the entire span text inside an editable container in one batch lands the replacement in the surviving block', async () => {
      const schemaDefinition = defineSchema({
        blockObjects: [
          {
            name: 'callout',
            fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
          },
        ],
      })

      const calloutContainer = defineContainer({
        type: 'callout',
        arrayField: 'content',
        render: ({attributes, children}) => (
          <div {...attributes}>{children}</div>
        ),
        of: [
          // Positioned text-block override: text blocks inside callout
          // render as <p>.
          defineTextBlock({
            type: 'block',
            render: ({attributes, children}) => (
              <p {...attributes}>{children}</p>
            ),
          }),
        ],
      })

      const calloutKey = 'callout'
      const blockKey = 'block'
      const spanKey = 'span'
      const spanPath = [
        {_key: calloutKey},
        'content',
        {_key: blockKey},
        'children',
        {_key: spanKey},
      ]

      const {editor} = await createTestEditor({
        keyGenerator: createTestKeyGenerator(),
        schemaDefinition,
        initialValue: [
          {
            _type: 'callout',
            _key: calloutKey,
            content: [
              {
                _type: 'block',
                _key: blockKey,
                children: [
                  {_type: 'span', _key: spanKey, text: ':foo', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
        children: (
          <>
            <NodePlugin nodes={[calloutContainer]} />
            <BehaviorPlugin
              behaviors={[
                defineBehavior({
                  on: 'custom.replace-with-emoji',
                  actions: [
                    () => [
                      raise({
                        type: 'delete',
                        at: {
                          anchor: {path: spanPath, offset: 0},
                          focus: {path: spanPath, offset: 4},
                        },
                      }),
                      raise({type: 'insert.text', text: '👣'}),
                    ],
                  ],
                }),
              ]}
            />
          </>
        ),
      })

      editor.send({type: 'custom.replace-with-emoji'})

      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        ['CALLOUT:', '  B: 👣|'].join('\n'),
      )
    })
  })
})

describe('Behavior API with a compact path at the root', () => {
  test('Scenario: Behaviors never see a raised event at a compact path (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'b1',
          children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    raise({
                      type: 'insert.text',
                      at: [0, 0],
                      offset: 3,
                      text: 'baz',
                    }),
                    raise({type: 'set', at: [0, 0, 'text'], value: 'baz'}),
                    raise({
                      type: 'select',
                      at: {
                        anchor: {path: [0, 0], offset: 0},
                        focus: {path: [0, 0], offset: 0},
                      },
                    }),
                    raise({
                      type: 'insert.text',
                      at: [{_key: 'b0'}, 'children', {_key: 's0'}],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foobaz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(seenEvents).toEqual([
      {type: 'custom.edit'},
      {
        type: 'insert.text',
        at: [{_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual(null)
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact path inside a callout', () => {
  test('Scenario: Behaviors never see a raised event at a compact path (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    raise({
                      type: 'insert.text',
                      at: [0, 'content', 0, 0],
                      offset: 3,
                      text: 'baz',
                    }),
                    raise({
                      type: 'set',
                      at: [0, 'content', 0, 0, 'text'],
                      value: 'baz',
                    }),
                    raise({
                      type: 'select',
                      at: {
                        anchor: {path: [0, 'content', 0, 0], offset: 0},
                        focus: {path: [0, 'content', 0, 0], offset: 0},
                      },
                    }),
                    raise({
                      type: 'insert.text',
                      at: [
                        {_key: 'c0'},
                        'content',
                        {_key: 'b0'},
                        'children',
                        {_key: 's0'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foobaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {type: 'custom.edit'},
      {
        type: 'insert.text',
        at: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual(null)
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact path inside a callout inside a callout', () => {
  test('Scenario: Behaviors never see a raised event at a compact path (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'callout',
              _key: 'c1',
              content: [
                {
                  _type: 'block',
                  _key: 'b0',
                  children: [
                    {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
                {
                  _type: 'block',
                  _key: 'b1',
                  children: [
                    {_type: 'span', _key: 's1', text: 'bar', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    raise({
                      type: 'insert.text',
                      at: [0, 'content', 0, 'content', 0, 0],
                      offset: 3,
                      text: 'baz',
                    }),
                    raise({
                      type: 'set',
                      at: [0, 'content', 0, 'content', 0, 0, 'text'],
                      value: 'baz',
                    }),
                    raise({
                      type: 'select',
                      at: {
                        anchor: {
                          path: [0, 'content', 0, 'content', 0, 0],
                          offset: 0,
                        },
                        focus: {
                          path: [0, 'content', 0, 'content', 0, 0],
                          offset: 0,
                        },
                      },
                    }),
                    raise({
                      type: 'insert.text',
                      at: [
                        {_key: 'c0'},
                        'content',
                        {_key: 'c1'},
                        'content',
                        {_key: 'b0'},
                        'children',
                        {_key: 's0'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foobaz', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
              {
                _type: 'block',
                _key: 'b1',
                children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {type: 'custom.edit'},
      {
        type: 'insert.text',
        at: [
          {_key: 'c0'},
          'content',
          {_key: 'c1'},
          'content',
          {_key: 'b0'},
          'children',
          {_key: 's0'},
        ],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual(null)
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact path inside a field with its own sub-schema', () => {
  test('Scenario: Behaviors never see a raised event at a compact path (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'note',
          _key: 'n0',
          body: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    raise({
                      type: 'insert.text',
                      at: [0, 'body', 0, 0],
                      offset: 3,
                      text: 'baz',
                    }),
                    raise({
                      type: 'set',
                      at: [0, 'body', 0, 0, 'text'],
                      value: 'baz',
                    }),
                    raise({
                      type: 'select',
                      at: {
                        anchor: {path: [0, 'body', 0, 0], offset: 0},
                        focus: {path: [0, 'body', 0, 0], offset: 0},
                      },
                    }),
                    raise({
                      type: 'insert.text',
                      at: [
                        {_key: 'n0'},
                        'body',
                        {_key: 'b0'},
                        'children',
                        {_key: 's0'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foobaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {type: 'custom.edit'},
      {
        type: 'insert.text',
        at: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual(null)
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact path at the root', () => {
  test('Scenario: Behaviors after a `forward` never see the forwarded event at a compact path (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    forward({
                      type: 'insert.text',
                      at: [0, 0],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})
    editor.send({
      type: 'insert.text',
      at: [{_key: 'b0'}, 'children', {_key: 's0'}],
      offset: 3,
      text: 'baz',
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foobaz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [{_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [{_key: 'b0'}, 'children', {_key: 's0'}],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [{_key: 'b0'}, 'children', {_key: 's0'}, 'text'],
            value: '@@ -1,3 +1,6 @@\n foo\n+baz\n',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact path inside a callout', () => {
  test('Scenario: Behaviors after a `forward` never see the forwarded event at a compact path (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    forward({
                      type: 'insert.text',
                      at: [0, 'content', 0, 0],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})
    editor.send({
      type: 'insert.text',
      at: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
      offset: 3,
      text: 'baz',
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foobaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n foo\n+baz\n',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact path inside a callout inside a callout', () => {
  test('Scenario: Behaviors after a `forward` never see the forwarded event at a compact path (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'callout',
              _key: 'c1',
              content: [
                {
                  _type: 'block',
                  _key: 'b0',
                  children: [
                    {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    forward({
                      type: 'insert.text',
                      at: [0, 'content', 0, 'content', 0, 0],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})
    editor.send({
      type: 'insert.text',
      at: [
        {_key: 'c0'},
        'content',
        {_key: 'c1'},
        'content',
        {_key: 'b0'},
        'children',
        {_key: 's0'},
      ],
      offset: 3,
      text: 'baz',
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foobaz', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [
          {_key: 'c0'},
          'content',
          {_key: 'c1'},
          'content',
          {_key: 'b0'},
          'children',
          {_key: 's0'},
        ],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n foo\n+baz\n',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact path inside a field with its own sub-schema', () => {
  test('Scenario: Behaviors after a `forward` never see the forwarded event at a compact path (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'note',
          _key: 'n0',
          body: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    forward({
                      type: 'insert.text',
                      at: [0, 'body', 0, 0],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})
    editor.send({
      type: 'insert.text',
      at: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
      offset: 3,
      text: 'baz',
    })

    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foobaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n foo\n+baz\n',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact address on a native or synthetic event at the root', () => {
  test('Scenario: Behaviors never see a `move.block` with a valid `at` and a compact `to` (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'b1',
          children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'move.block', at: [{_key: 'b1'}], to: [0, 0]})
    editor.send({
      type: 'insert.text',
      at: [{_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact address on a native or synthetic event inside a callout', () => {
  test('Scenario: Behaviors never see a `move.block` with a valid `at` and a compact `to` (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({
      type: 'move.block',
      at: [{_key: 'c0'}, 'content', {_key: 'b1'}],
      to: [0, 'content', 0, 0],
    })
    editor.send({
      type: 'insert.text',
      at: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact address on a native or synthetic event inside a callout inside a callout', () => {
  test('Scenario: Behaviors never see a `move.block` with a valid `at` and a compact `to` (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'callout',
              _key: 'c1',
              content: [
                {
                  _type: 'block',
                  _key: 'b0',
                  children: [
                    {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
                {
                  _type: 'block',
                  _key: 'b1',
                  children: [
                    {_type: 'span', _key: 's1', text: 'bar', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({
      type: 'move.block',
      at: [{_key: 'c0'}, 'content', {_key: 'c1'}, 'content', {_key: 'b1'}],
      to: [0, 'content', 0, 'content', 0, 0],
    })
    editor.send({
      type: 'insert.text',
      at: [
        {_key: 'c0'},
        'content',
        {_key: 'c1'},
        'content',
        {_key: 'b1'},
        'children',
        {_key: 's1'},
      ],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [
          {_key: 'c0'},
          'content',
          {_key: 'c1'},
          'content',
          {_key: 'b1'},
          'children',
          {_key: 's1'},
        ],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
                markDefs: [],
                style: 'normal',
              },
              {
                _type: 'block',
                _key: 'b1',
                children: [
                  {_type: 'span', _key: 's1', text: 'barbaz', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact address on a native or synthetic event inside a field with its own sub-schema', () => {
  test('Scenario: Behaviors never see a `move.block` with a valid `at` and a compact `to` (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'note',
          _key: 'n0',
          body: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({
      type: 'move.block',
      at: [{_key: 'n0'}, 'body', {_key: 'b1'}],
      to: [0, 'body', 0, 0],
    })
    editor.send({
      type: 'insert.text',
      at: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact address on a native or synthetic event at the root', () => {
  test('Scenario: Behaviors never see a `clipboard.paste` at a compact `position` (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'b1',
          children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    const dataTransfer = new DataTransfer()
    dataTransfer.setData('text/plain', 'baz')
    editor.send({
      type: 'clipboard.paste',
      originEvent: {dataTransfer},
      position: {
        selection: {
          anchor: {path: [0, 0], offset: 3},
          focus: {path: [0, 0], offset: 3},
        },
      },
    })
    editor.send({
      type: 'insert.text',
      at: [{_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact address on a native or synthetic event inside a callout', () => {
  test('Scenario: Behaviors never see a `clipboard.paste` at a compact `position` (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    const dataTransfer = new DataTransfer()
    dataTransfer.setData('text/plain', 'baz')
    editor.send({
      type: 'clipboard.paste',
      originEvent: {dataTransfer},
      position: {
        selection: {
          anchor: {path: [0, 'content', 0, 0], offset: 3},
          focus: {path: [0, 'content', 0, 0], offset: 3},
        },
      },
    })
    editor.send({
      type: 'insert.text',
      at: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact address on a native or synthetic event inside a callout inside a callout', () => {
  test('Scenario: Behaviors never see a `clipboard.paste` at a compact `position` (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'callout',
              _key: 'c1',
              content: [
                {
                  _type: 'block',
                  _key: 'b0',
                  children: [
                    {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
                {
                  _type: 'block',
                  _key: 'b1',
                  children: [
                    {_type: 'span', _key: 's1', text: 'bar', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    const dataTransfer = new DataTransfer()
    dataTransfer.setData('text/plain', 'baz')
    editor.send({
      type: 'clipboard.paste',
      originEvent: {dataTransfer},
      position: {
        selection: {
          anchor: {path: [0, 'content', 0, 'content', 0, 0], offset: 3},
          focus: {path: [0, 'content', 0, 'content', 0, 0], offset: 3},
        },
      },
    })
    editor.send({
      type: 'insert.text',
      at: [
        {_key: 'c0'},
        'content',
        {_key: 'c1'},
        'content',
        {_key: 'b1'},
        'children',
        {_key: 's1'},
      ],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [
          {_key: 'c0'},
          'content',
          {_key: 'c1'},
          'content',
          {_key: 'b1'},
          'children',
          {_key: 's1'},
        ],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
                markDefs: [],
                style: 'normal',
              },
              {
                _type: 'block',
                _key: 'b1',
                children: [
                  {_type: 'span', _key: 's1', text: 'barbaz', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact address on a native or synthetic event inside a field with its own sub-schema', () => {
  test('Scenario: Behaviors never see a `clipboard.paste` at a compact `position` (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'note',
          _key: 'n0',
          body: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    const dataTransfer = new DataTransfer()
    dataTransfer.setData('text/plain', 'baz')
    editor.send({
      type: 'clipboard.paste',
      originEvent: {dataTransfer},
      position: {
        selection: {
          anchor: {path: [0, 'body', 0, 0], offset: 3},
          focus: {path: [0, 'body', 0, 0], offset: 3},
        },
      },
    })
    editor.send({
      type: 'insert.text',
      at: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact address on a native or synthetic event at the root', () => {
  test('Scenario: Behaviors never see a `drag.drop` with a valid destination and a compact `dragOrigin` (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'b1',
          children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    const dataTransfer = new DataTransfer()
    dataTransfer.setData('text/plain', 'oo')
    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {
        selection: {
          anchor: {path: [0, 0], offset: 1},
          focus: {path: [0, 0], offset: 3},
        },
      },
      position: {
        block: 'end',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 3},
          focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 3},
        },
      },
    })
    editor.send({
      type: 'insert.text',
      at: [{_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [{_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact address on a native or synthetic event inside a callout', () => {
  test('Scenario: Behaviors never see a `drag.drop` with a valid destination and a compact `dragOrigin` (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    const dataTransfer = new DataTransfer()
    dataTransfer.setData('text/plain', 'oo')
    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {
        selection: {
          anchor: {path: [0, 'content', 0, 0], offset: 1},
          focus: {path: [0, 'content', 0, 0], offset: 3},
        },
      },
      position: {
        block: 'end',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
          },
          focus: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
          },
        },
      },
    })
    editor.send({
      type: 'insert.text',
      at: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact address on a native or synthetic event inside a callout inside a callout', () => {
  test('Scenario: Behaviors never see a `drag.drop` with a valid destination and a compact `dragOrigin` (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'callout',
              _key: 'c1',
              content: [
                {
                  _type: 'block',
                  _key: 'b0',
                  children: [
                    {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
                {
                  _type: 'block',
                  _key: 'b1',
                  children: [
                    {_type: 'span', _key: 's1', text: 'bar', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    const dataTransfer = new DataTransfer()
    dataTransfer.setData('text/plain', 'oo')
    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {
        selection: {
          anchor: {path: [0, 'content', 0, 'content', 0, 0], offset: 1},
          focus: {path: [0, 'content', 0, 'content', 0, 0], offset: 3},
        },
      },
      position: {
        block: 'end',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
          },
          focus: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
          },
        },
      },
    })
    editor.send({
      type: 'insert.text',
      at: [
        {_key: 'c0'},
        'content',
        {_key: 'c1'},
        'content',
        {_key: 'b1'},
        'children',
        {_key: 's1'},
      ],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [
          {_key: 'c0'},
          'content',
          {_key: 'c1'},
          'content',
          {_key: 'b1'},
          'children',
          {_key: 's1'},
        ],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
                markDefs: [],
                style: 'normal',
              },
              {
                _type: 'block',
                _key: 'b1',
                children: [
                  {_type: 'span', _key: 's1', text: 'barbaz', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact address on a native or synthetic event inside a field with its own sub-schema', () => {
  test('Scenario: Behaviors never see a `drag.drop` with a valid destination and a compact `dragOrigin` (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'note',
          _key: 'n0',
          body: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    const dataTransfer = new DataTransfer()
    dataTransfer.setData('text/plain', 'oo')
    editor.send({
      type: 'drag.drop',
      originEvent: {dataTransfer},
      dragOrigin: {
        selection: {
          anchor: {path: [0, 'body', 0, 0], offset: 1},
          focus: {path: [0, 'body', 0, 0], offset: 3},
        },
      },
      position: {
        block: 'end',
        isEditor: false,
        isContainer: false,
        selection: {
          anchor: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
          },
          focus: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
          },
        },
      },
    })
    editor.send({
      type: 'insert.text',
      at: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'insert.text',
        at: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact native origin at the root', () => {
  test('Scenario: `deserialization.success` whose native origin is at a compact path changes nothing (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 0},
        focus: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 3},
      },
    })
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 0},
      focus: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 3},
      backward: false,
    })

    editor.send({
      type: 'deserialization.success',
      mimeType: 'text/plain',
      data: [
        {
          _type: 'block',
          _key: 'b9',
          children: [{_type: 'span', _key: 's9', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      originEvent: {
        type: 'clipboard.paste',
        originEvent: {dataTransfer: new DataTransfer()},
        position: {
          selection: {
            anchor: {path: [0, 0], offset: 0},
            focus: {path: [0, 0], offset: 3},
            backward: false,
          },
        },
      },
    })
    editor.send({
      type: 'insert.text',
      at: [{_key: 'b0'}, 'children', {_key: 's0'}],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [{_key: 'b0'}, 'children', {_key: 's0'}],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [{_key: 'b0'}, 'children', {_key: 's0'}, 'text'],
            value: '@@ -1,3 +1,6 @@\n foo\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'select',
        at: {
          anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 0},
          focus: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 3},
        },
      },
      {
        type: 'insert.text',
        at: [{_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foobaz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 0},
      focus: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 6},
      backward: false,
    })
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact native origin inside a callout', () => {
  test('Scenario: `deserialization.success` whose native origin is at a compact path changes nothing (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: 'c0'},
            'content',
            {_key: 'b0'},
            'children',
            {_key: 's0'},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: 'c0'},
            'content',
            {_key: 'b0'},
            'children',
            {_key: 's0'},
          ],
          offset: 3,
        },
      },
    })
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 3,
      },
      backward: false,
    })

    editor.send({
      type: 'deserialization.success',
      mimeType: 'text/plain',
      data: [
        {
          _type: 'block',
          _key: 'b9',
          children: [{_type: 'span', _key: 's9', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      originEvent: {
        type: 'clipboard.paste',
        originEvent: {dataTransfer: new DataTransfer()},
        position: {
          selection: {
            anchor: {path: [0, 'content', 0, 0], offset: 0},
            focus: {path: [0, 'content', 0, 0], offset: 3},
            backward: false,
          },
        },
      },
    })
    editor.send({
      type: 'insert.text',
      at: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n foo\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'select',
        at: {
          anchor: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 0,
          },
          focus: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 3,
          },
        },
      },
      {
        type: 'insert.text',
        at: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foobaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 6,
      },
      backward: false,
    })
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact native origin inside a callout inside a callout', () => {
  test('Scenario: `deserialization.success` whose native origin is at a compact path changes nothing (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'callout',
              _key: 'c1',
              content: [
                {
                  _type: 'block',
                  _key: 'b0',
                  children: [
                    {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: 'c0'},
            'content',
            {_key: 'c1'},
            'content',
            {_key: 'b0'},
            'children',
            {_key: 's0'},
          ],
          offset: 0,
        },
        focus: {
          path: [
            {_key: 'c0'},
            'content',
            {_key: 'c1'},
            'content',
            {_key: 'b0'},
            'children',
            {_key: 's0'},
          ],
          offset: 3,
        },
      },
    })
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [
          {_key: 'c0'},
          'content',
          {_key: 'c1'},
          'content',
          {_key: 'b0'},
          'children',
          {_key: 's0'},
        ],
        offset: 0,
      },
      focus: {
        path: [
          {_key: 'c0'},
          'content',
          {_key: 'c1'},
          'content',
          {_key: 'b0'},
          'children',
          {_key: 's0'},
        ],
        offset: 3,
      },
      backward: false,
    })

    editor.send({
      type: 'deserialization.success',
      mimeType: 'text/plain',
      data: [
        {
          _type: 'block',
          _key: 'b9',
          children: [{_type: 'span', _key: 's9', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      originEvent: {
        type: 'clipboard.paste',
        originEvent: {dataTransfer: new DataTransfer()},
        position: {
          selection: {
            anchor: {path: [0, 'content', 0, 'content', 0, 0], offset: 0},
            focus: {path: [0, 'content', 0, 'content', 0, 0], offset: 3},
            backward: false,
          },
        },
      },
    })
    editor.send({
      type: 'insert.text',
      at: [
        {_key: 'c0'},
        'content',
        {_key: 'c1'},
        'content',
        {_key: 'b0'},
        'children',
        {_key: 's0'},
      ],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n foo\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'select',
        at: {
          anchor: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 0,
          },
          focus: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 3,
          },
        },
      },
      {
        type: 'insert.text',
        at: [
          {_key: 'c0'},
          'content',
          {_key: 'c1'},
          'content',
          {_key: 'b0'},
          'children',
          {_key: 's0'},
        ],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [
                  {_type: 'span', _key: 's0', text: 'foobaz', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [
          {_key: 'c0'},
          'content',
          {_key: 'c1'},
          'content',
          {_key: 'b0'},
          'children',
          {_key: 's0'},
        ],
        offset: 0,
      },
      focus: {
        path: [
          {_key: 'c0'},
          'content',
          {_key: 'c1'},
          'content',
          {_key: 'b0'},
          'children',
          {_key: 's0'},
        ],
        offset: 6,
      },
      backward: false,
    })
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API with a compact native origin inside a field with its own sub-schema', () => {
  test('Scenario: `deserialization.success` whose native origin is at a compact path changes nothing (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const seenEvents: Array<BehaviorEvent> = []
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'note',
          _key: 'n0',
          body: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: '*',
                actions: [
                  ({event}) => [
                    effect(() => {
                      seenEvents.push(event)
                    }),
                    forward(event),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 0,
        },
        focus: {
          path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 3,
        },
      },
    })
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 3,
      },
      backward: false,
    })

    editor.send({
      type: 'deserialization.success',
      mimeType: 'text/plain',
      data: [
        {
          _type: 'block',
          _key: 'b9',
          children: [{_type: 'span', _key: 's9', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      originEvent: {
        type: 'clipboard.paste',
        originEvent: {dataTransfer: new DataTransfer()},
        position: {
          selection: {
            anchor: {path: [0, 'body', 0, 0], offset: 0},
            focus: {path: [0, 'body', 0, 0], offset: 3},
            backward: false,
          },
        },
      },
    })
    editor.send({
      type: 'insert.text',
      at: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
      offset: 3,
      text: 'baz',
    })

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n foo\n+baz\n',
          },
        ],
      },
    ])
    expect(seenEvents).toEqual([
      {
        type: 'select',
        at: {
          anchor: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 0,
          },
          focus: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b0'},
              'children',
              {_key: 's0'},
            ],
            offset: 3,
          },
        },
      },
      {
        type: 'insert.text',
        at: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 3,
        text: 'baz',
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foobaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 6,
      },
      backward: false,
    })
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path at the root', () => {
  test('Scenario: an executed `set` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'b1',
          children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({type: 'set', at: [0, 0, 'text'], value: 'baz'}),
                    execute({
                      type: 'insert.text',
                      at: [{_key: 'b1'}, 'children', {_key: 's1'}],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a callout', () => {
  test('Scenario: an executed `set` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'set',
                      at: [0, 'content', 0, 0, 'text'],
                      value: 'baz',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'c0'},
                        'content',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a callout inside a callout', () => {
  test('Scenario: an executed `set` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'callout',
              _key: 'c1',
              content: [
                {
                  _type: 'block',
                  _key: 'b0',
                  children: [
                    {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
                {
                  _type: 'block',
                  _key: 'b1',
                  children: [
                    {_type: 'span', _key: 's1', text: 'bar', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'set',
                      at: [0, 'content', 0, 'content', 0, 0, 'text'],
                      value: 'baz',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'c0'},
                        'content',
                        {_key: 'c1'},
                        'content',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
                markDefs: [],
                style: 'normal',
              },
              {
                _type: 'block',
                _key: 'b1',
                children: [
                  {_type: 'span', _key: 's1', text: 'barbaz', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a field with its own sub-schema', () => {
  test('Scenario: an executed `set` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'note',
          _key: 'n0',
          body: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'set',
                      at: [0, 'body', 0, 0, 'text'],
                      value: 'baz',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'n0'},
                        'body',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path at the root', () => {
  test('Scenario: an executed `unset` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'b1',
          children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({type: 'unset', at: [0, 0]}),
                    execute({
                      type: 'insert.text',
                      at: [{_key: 'b1'}, 'children', {_key: 's1'}],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a callout', () => {
  test('Scenario: an executed `unset` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({type: 'unset', at: [0, 'content', 0, 0]}),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'c0'},
                        'content',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a callout inside a callout', () => {
  test('Scenario: an executed `unset` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'callout',
              _key: 'c1',
              content: [
                {
                  _type: 'block',
                  _key: 'b0',
                  children: [
                    {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
                {
                  _type: 'block',
                  _key: 'b1',
                  children: [
                    {_type: 'span', _key: 's1', text: 'bar', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'unset',
                      at: [0, 'content', 0, 'content', 0, 0],
                    }),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'c0'},
                        'content',
                        {_key: 'c1'},
                        'content',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
                markDefs: [],
                style: 'normal',
              },
              {
                _type: 'block',
                _key: 'b1',
                children: [
                  {_type: 'span', _key: 's1', text: 'barbaz', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a field with its own sub-schema', () => {
  test('Scenario: an executed `unset` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'note',
          _key: 'n0',
          body: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({type: 'unset', at: [0, 'body', 0, 0]}),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'n0'},
                        'body',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path at the root', () => {
  test('Scenario: an executed `insert` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'b1',
          children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'insert',
                      at: [0, 0],
                      value: {
                        _key: 'i0',
                        _type: 'span',
                        text: 'baz',
                        marks: [],
                      },
                      position: 'after',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [{_key: 'b1'}, 'children', {_key: 's1'}],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a callout', () => {
  test('Scenario: an executed `insert` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'insert',
                      at: [0, 'content', 0, 0],
                      value: {
                        _key: 'i0',
                        _type: 'span',
                        text: 'baz',
                        marks: [],
                      },
                      position: 'after',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'c0'},
                        'content',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a callout inside a callout', () => {
  test('Scenario: an executed `insert` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'callout',
              _key: 'c1',
              content: [
                {
                  _type: 'block',
                  _key: 'b0',
                  children: [
                    {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
                {
                  _type: 'block',
                  _key: 'b1',
                  children: [
                    {_type: 'span', _key: 's1', text: 'bar', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'insert',
                      at: [0, 'content', 0, 'content', 0, 0],
                      value: {
                        _key: 'i0',
                        _type: 'span',
                        text: 'baz',
                        marks: [],
                      },
                      position: 'after',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'c0'},
                        'content',
                        {_key: 'c1'},
                        'content',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
                markDefs: [],
                style: 'normal',
              },
              {
                _type: 'block',
                _key: 'b1',
                children: [
                  {_type: 'span', _key: 's1', text: 'barbaz', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a field with its own sub-schema', () => {
  test('Scenario: an executed `insert` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'note',
          _key: 'n0',
          body: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'insert',
                      at: [0, 'body', 0, 0],
                      value: {
                        _key: 'i0',
                        _type: 'span',
                        text: 'baz',
                        marks: [],
                      },
                      position: 'after',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'n0'},
                        'body',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path at the root', () => {
  test('Scenario: an executed `insert.text` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'b1',
          children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'insert.text',
                      at: [0, 0],
                      offset: 3,
                      text: 'baz',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [{_key: 'b1'}, 'children', {_key: 's1'}],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a callout', () => {
  test('Scenario: an executed `insert.text` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'insert.text',
                      at: [0, 'content', 0, 0],
                      offset: 3,
                      text: 'baz',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'c0'},
                        'content',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a callout inside a callout', () => {
  test('Scenario: an executed `insert.text` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'callout',
              _key: 'c1',
              content: [
                {
                  _type: 'block',
                  _key: 'b0',
                  children: [
                    {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
                {
                  _type: 'block',
                  _key: 'b1',
                  children: [
                    {_type: 'span', _key: 's1', text: 'bar', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'insert.text',
                      at: [0, 'content', 0, 'content', 0, 0],
                      offset: 3,
                      text: 'baz',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'c0'},
                        'content',
                        {_key: 'c1'},
                        'content',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
                markDefs: [],
                style: 'normal',
              },
              {
                _type: 'block',
                _key: 'b1',
                children: [
                  {_type: 'span', _key: 's1', text: 'barbaz', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a field with its own sub-schema', () => {
  test('Scenario: an executed `insert.text` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'note',
          _key: 'n0',
          body: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'insert.text',
                      at: [0, 'body', 0, 0],
                      offset: 3,
                      text: 'baz',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'n0'},
                        'body',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path at the root', () => {
  test('Scenario: an executed `remove.text` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'block',
          _key: 'b0',
          children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
          markDefs: [],
          style: 'normal',
        },
        {
          _type: 'block',
          _key: 'b1',
          children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
          markDefs: [],
          style: 'normal',
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'remove.text',
                      at: [0, 0],
                      offset: 1,
                      text: 'oo',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [{_key: 'b1'}, 'children', {_key: 's1'}],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [{_key: 'b1'}, 'children', {_key: 's1'}, 'text'],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'b0',
        children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
      {
        _type: 'block',
        _key: 'b1',
        children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a callout', () => {
  test('Scenario: an executed `remove.text` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'remove.text',
                      at: [0, 'content', 0, 0],
                      offset: 1,
                      text: 'oo',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'c0'},
                        'content',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a callout inside a callout', () => {
  test('Scenario: an executed `remove.text` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'callout',
          _key: 'c0',
          content: [
            {
              _type: 'callout',
              _key: 'c1',
              content: [
                {
                  _type: 'block',
                  _key: 'b0',
                  children: [
                    {_type: 'span', _key: 's0', text: 'foo', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
                {
                  _type: 'block',
                  _key: 'b1',
                  children: [
                    {_type: 'span', _key: 's1', text: 'bar', marks: []},
                  ],
                  markDefs: [],
                  style: 'normal',
                },
              ],
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'remove.text',
                      at: [0, 'content', 0, 'content', 0, 0],
                      offset: 1,
                      text: 'oo',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'c0'},
                        'content',
                        {_key: 'c1'},
                        'content',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'c1'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'callout',
        _key: 'c0',
        content: [
          {
            _type: 'callout',
            _key: 'c1',
            content: [
              {
                _type: 'block',
                _key: 'b0',
                children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
                markDefs: [],
                style: 'normal',
              },
              {
                _type: 'block',
                _key: 'b1',
                children: [
                  {_type: 'span', _key: 's1', text: 'barbaz', marks: []},
                ],
                markDefs: [],
                style: 'normal',
              },
            ],
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('Behavior API executing an edit at a compact path inside a field with its own sub-schema', () => {
  test('Scenario: an executed `remove.text` at a compact span path changes nothing and emits no `change` for it (indexed)', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')
    onTestFinished(() => {
      consoleError.mockRestore()
      consoleWarn.mockRestore()
    })
    const events: Array<EditorEmittedEvent> = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [
        {
          _type: 'note',
          _key: 'n0',
          body: [
            {
              _type: 'block',
              _key: 'b0',
              children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
              markDefs: [],
              style: 'normal',
            },
            {
              _type: 'block',
              _key: 'b1',
              children: [{_type: 'span', _key: 's1', text: 'bar', marks: []}],
              markDefs: [],
              style: 'normal',
            },
          ],
        },
      ],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.edit',
                actions: [
                  () => [
                    execute({
                      type: 'remove.text',
                      at: [0, 'body', 0, 0],
                      offset: 1,
                      text: 'oo',
                    }),
                    execute({
                      type: 'insert.text',
                      at: [
                        {_key: 'n0'},
                        'body',
                        {_key: 'b1'},
                        'children',
                        {_key: 's1'},
                      ],
                      offset: 3,
                      text: 'baz',
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'change') {
                events.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({type: 'custom.edit'})

    expect(events).toEqual([
      {
        type: 'change',
        origin: 'local',
        operations: [
          {
            type: 'insert.text',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 3,
            text: 'baz',
          },
        ],
        patches: [
          {
            origin: 'local',
            type: 'diffMatchPatch',
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
              'text',
            ],
            value: '@@ -1,3 +1,6 @@\n bar\n+baz\n',
          },
        ],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'note',
        _key: 'n0',
        body: [
          {
            _type: 'block',
            _key: 'b0',
            children: [{_type: 'span', _key: 's0', text: 'foo', marks: []}],
            markDefs: [],
            style: 'normal',
          },
          {
            _type: 'block',
            _key: 'b1',
            children: [{_type: 'span', _key: 's1', text: 'barbaz', marks: []}],
            markDefs: [],
            style: 'normal',
          },
        ],
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })
})

describe('event chain depth backstop', () => {
  test('Scenario: A cyclic Behavior fails loudly instead of overflowing the call stack', async () => {
    const consoleErrors: Array<string> = []
    const errorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation((...args: Array<unknown>) => {
        consoleErrors.push(
          args
            .map((arg) => (arg instanceof Error ? arg.message : String(arg)))
            .join(' '),
        )
      })

    const keyGenerator = createTestKeyGenerator()
    const blockKey = keyGenerator()
    const spanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'custom.loop',
              actions: [() => [raise({type: 'custom.loop'})]],
            }),
          ]}
        />
      ),
      schemaDefinition: defineSchema({}),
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

    editor.send({type: 'custom.loop'})

    errorSpy.mockRestore()

    expect(
      consoleErrors.some((message) => message.includes('exceeded a depth')),
    ).toBe(true)
    expect(
      consoleErrors.some((message) => message.includes('Maximum call stack')),
    ).toBe(false)

    // The editor is still intact and usable
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: blockKey,
        children: [{_type: 'span', _key: spanKey, text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ])
  })
})

const initialValue = [
  {
    _type: 'block',
    _key: 'k0',
    children: [{_type: 'span', _key: 'k1', text: 'foo'}],
  },
]

/**
 * Records `defaultPrevented` for the first Tab keydown that reaches `document`.
 * Listening on `document` in the bubble phase means the editor's own handler on
 * the editable element has already run by the time this fires.
 */
function recordTabPrevented() {
  const seen: Array<boolean> = []

  function listener(event: KeyboardEvent) {
    if (event.key === 'Tab') {
      seen.push(event.defaultPrevented)
    }
  }

  document.addEventListener('keydown', listener)

  return {
    seen,
    stop: () => document.removeEventListener('keydown', listener),
  }
}

describe('claiming the native event', () => {
  test('Scenario: an empty `actions` array claims the native event', async () => {
    const {locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'keyboard.keydown',
              guard: ({event}) => event.originEvent.key === 'Tab',
              actions: [],
            }),
          ]}
        />
      ),
      initialValue,
    })

    await userEvent.click(locator)

    const recorder = recordTabPrevented()
    await userEvent.keyboard('{Tab}')
    recorder.stop()

    expect(recorder.seen).toEqual([true])
  })

  test('Scenario: an action set returning no actions claims the native event', async () => {
    const {locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'keyboard.keydown',
              guard: ({event}) => event.originEvent.key === 'Tab',
              actions: [() => []],
            }),
          ]}
        />
      ),
      initialValue,
    })

    await userEvent.click(locator)

    const recorder = recordTabPrevented()
    await userEvent.keyboard('{Tab}')
    recorder.stop()

    expect(recorder.seen).toEqual([true])
  })

  test('Scenario: a `forward`-only action set leaves the native event unclaimed', async () => {
    // Passes even without the guard-time claim; it exists to catch fixes
    // that flip `forward`'s abstention into a claim.
    const {locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'keyboard.keydown',
              guard: ({event}) => event.originEvent.key === 'Tab',
              actions: [({event}) => [forward(event)]],
            }),
          ]}
        />
      ),
      initialValue,
    })

    await userEvent.click(locator)

    const recorder = recordTabPrevented()
    await userEvent.keyboard('{Tab}')
    recorder.stop()

    expect(recorder.seen).toEqual([false])
  })

  test('Scenario: a throwing action set keeps the claim on the native event', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => consoleError.mockRestore())

    const {locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'keyboard.keydown',
              guard: ({event}) => event.originEvent.key === 'Tab',
              actions: [
                () => {
                  throw new Error('action set crashed')
                },
              ],
            }),
          ]}
        />
      ),
      initialValue,
    })

    await userEvent.click(locator)

    const recorder = recordTabPrevented()
    await userEvent.keyboard('{Tab}')
    recorder.stop()

    // The guard claimed the event; the crash is reported through
    // `console.error`, not used as a reason to hand the keystroke back
    // to the browser.
    expect(recorder.seen).toEqual([true])
    expect(consoleError).toHaveBeenCalledWith(
      new Error(
        'Evaluating actions for "keyboard.keydown" failed due to: action set crashed',
      ),
    )
  })
})

/**
 * Behaviors are the consumer-facing extension surface. The snapshot they
 * receive must not expose internal engine state. Capture the actual
 * snapshot object that lands inside a guard and an action, then assert
 * the exact set of own keys.
 */
describe('Snapshot leak surface', () => {
  test('Scenario: guard receives a snapshot with the expected keys', async () => {
    const captured: Array<object> = []

    const {locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({snapshot, event}) => {
                if (event.text === 'a') {
                  captured.push(snapshot)
                }
                return true
              },
              actions: [],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')

    await vi.waitFor(() => {
      expect(captured.length).toBeGreaterThan(0)
    })

    const snapshot = captured[0]! as {context: object}

    expect(Object.keys(snapshot).sort()).toEqual([
      'context',
      'decoratorState',
      'indexMap',
    ])
    expect(Object.keys(snapshot.context).sort()).toEqual([
      'containers',
      'converters',
      'keyGenerator',
      'readOnly',
      'schema',
      'selection',
      'value',
    ])
  })

  test('Scenario: action receives a snapshot with the expected keys', async () => {
    const captured: Array<object> = []

    const {locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'insert.text',
              guard: ({event}) => event.text === 'a',
              actions: [
                ({snapshot}) => {
                  captured.push(snapshot)
                  return []
                },
              ],
            }),
          ]}
        />
      ),
    })

    await userEvent.type(locator, 'a')

    await vi.waitFor(() => {
      expect(captured.length).toBeGreaterThan(0)
    })

    const snapshot = captured[0]! as {context: object}

    expect(Object.keys(snapshot).sort()).toEqual([
      'context',
      'decoratorState',
      'indexMap',
    ])
    expect(Object.keys(snapshot.context).sort()).toEqual([
      'containers',
      'converters',
      'keyGenerator',
      'readOnly',
      'schema',
      'selection',
      'value',
    ])
  })
})

test('Scenario: a Behavior group sees an inserted keyless node keyed before its next action', async () => {
  const keyGenerator = createTestKeyGenerator()
  const blockKey = keyGenerator()
  const spanKey = keyGenerator()
  const seen: Array<ReturnType<typeof getNode>> = []
  const {editor} = await createTestEditor({
    keyGenerator,
    schemaDefinition: defineSchema({blockObjects: [{name: 'image'}]}),
    initialValue: [
      {
        _key: blockKey,
        _type: 'block',
        children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
        markDefs: [],
        style: 'normal',
      },
    ],
    children: (
      <BehaviorPlugin
        behaviors={[
          defineBehavior({
            on: 'custom.validity',
            actions: [
              () => [
                raise({
                  type: 'insert',
                  at: [0],
                  position: 'after',
                  value: {_type: 'image'} as never,
                }),
                raise({type: 'custom.validity.follow'}),
              ],
            ],
          }),
          defineBehavior({
            on: 'custom.validity.follow',
            actions: [
              ({snapshot}) => {
                const entry = getNode(snapshot, [1])
                seen.push(entry)
                return entry
                  ? [
                      execute({
                        type: 'set',
                        at: [...entry.path, 'title'],
                        value: 'bar',
                      }),
                    ]
                  : []
              },
            ],
          }),
        ]}
      />
    ),
  })
  editor.send({type: 'custom.validity'})
  expect(editor.getSnapshot().context.value).toEqual([
    {
      _key: blockKey,
      _type: 'block',
      children: [{_key: spanKey, _type: 'span', text: 'foo', marks: []}],
      markDefs: [],
      style: 'normal',
    },
    {_key: 'k4', _type: 'image', title: 'bar'},
  ])
  expect(seen).toEqual([
    {node: {_key: 'k4', _type: 'image'}, path: [{_key: 'k4'}]},
  ])
})

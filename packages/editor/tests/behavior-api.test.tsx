import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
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
import {buildIndexMaps} from '../src/internal-utils/build-index-maps'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {EventListenerPlugin} from '../src/plugins/plugin.event-listener'
import {InternalEditorEngineRefPlugin} from '../src/plugins/plugin.internal.editor-engine-ref'
import {NodePlugin} from '../src/plugins/plugin.node'
import {defineContainer, defineTextBlock} from '../src/renderers/renderer.types'
import {getFocusTextBlock} from '../src/selectors'
import {createTestEditor} from '../src/test/vitest'
import type {PortableTextEditorEngine} from '../src/types/editor-engine'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../test-utils/text-block-depths'
import {getSelectionAfterText} from '../test-utils/text-selection'

describe('Behaviors at an empty field point', () => {
  test('Scenario: Only the guard and action see the paragraph before a keyed write', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const views: unknown[] = []
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      schemaDefinition: defineSchema({
        styles: [{name: 'normal'}, {name: 'h1'}],
      }),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot}) => {
                  const {value, selection} = snapshot.context
                  views.push({value, selection})
                  return getFocusTextBlock(snapshot) ?? false
                },
                actions: [
                  ({snapshot}, block) => {
                    const {value, selection} = snapshot.context
                    views.push({value, selection})
                    const live = editor.getSnapshot()
                    views.push({
                      value: live.context.value,
                      selection: live.context.selection,
                      index: [...live.indexMap],
                    })
                    return [
                      raise({
                        type: 'block.set',
                        at: block.path,
                        props: {style: 'h1'},
                      }),
                    ]
                  },
                ],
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
    editor.send({type: 'insert.text', text: '😀'})
    expect(views).toEqual([
      {
        value: [
          {
            _type: 'block',
            _key: 'k2',
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: 'k3', text: '', marks: []}],
          },
        ],
        selection: {
          anchor: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 0},
          focus: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 0},
          backward: false,
        },
      },
      {
        value: [
          {
            _type: 'block',
            _key: 'k2',
            style: 'normal',
            markDefs: [],
            children: [{_type: 'span', _key: 'k3', text: '', marks: []}],
          },
        ],
        selection: {
          anchor: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 0},
          focus: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 0},
          backward: false,
        },
      },
      {
        value: [],
        selection: {
          anchor: {path: [], offset: 0},
          focus: {path: [], offset: 0},
          backward: false,
        },
        index: [],
      },
    ])
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'k2',
        style: 'h1',
        markDefs: [],
        children: [{_type: 'span', _key: 'k3', text: '', marks: []}],
      },
    ])
  })

  test('Scenario: A Behavior with no actions does not publish a paragraph', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const events: EditorEmittedEvent[] = []
    const keys: unknown[] = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'operation' || event.type === 'change') {
                events.push(event)
              }
            }}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot}) => {
                  keys.push(snapshot.context.selection?.focus.path)
                  return true
                },
                actions: [],
              }),
              defineBehavior({on: 'insert.text', actions: []}),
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
    expect(events).toEqual([])
    expect(editor.getSnapshot().context.value).toEqual([])
    expect(current.history).toEqual({undos: [], redos: []})

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    })
    editor.send({type: 'insert.text', text: 'bar'})
    expect(keys).toEqual([
      [{_key: 'k2'}, 'children', {_key: 'k3'}],
      [{_key: 'k4'}, 'children', {_key: 'k5'}],
    ])
  })

  test('Scenario: Returning an empty action list does not publish a paragraph', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const events: EditorEmittedEvent[] = []
    const keys: unknown[] = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'operation' || event.type === 'change') {
                events.push(event)
              }
            }}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot}) => {
                  keys.push(snapshot.context.selection?.focus.path)
                  return true
                },
                actions: [
                  () => {
                    return []
                  },
                ],
              }),
              defineBehavior({on: 'insert.text', actions: []}),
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
    expect(events).toEqual([])
    expect(editor.getSnapshot().context.value).toEqual([])
    expect(current.history).toEqual({undos: [], redos: []})

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    })
    editor.send({type: 'insert.text', text: 'bar'})
    expect(keys).toEqual([
      [{_key: 'k2'}, 'children', {_key: 'k3'}],
      [{_key: 'k4'}, 'children', {_key: 'k5'}],
    ])
  })

  test('Scenario: Running only an effect does not publish a paragraph', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const events: EditorEmittedEvent[] = []
    const keys: unknown[] = []
    let effects = 0
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'operation' || event.type === 'change') {
                events.push(event)
              }
            }}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot}) => {
                  keys.push(snapshot.context.selection?.focus.path)
                  return true
                },
                actions: [
                  () => {
                    return [
                      effect(() => {
                        effects++
                      }),
                    ]
                  },
                ],
              }),
              defineBehavior({on: 'insert.text', actions: []}),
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
    expect(events).toEqual([])
    expect(editor.getSnapshot().context.value).toEqual([])
    expect(current.history).toEqual({undos: [], redos: []})
    expect(effects).toEqual(1)
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    })
    editor.send({type: 'insert.text', text: 'bar'})
    expect(keys).toEqual([
      [{_key: 'k2'}, 'children', {_key: 'k3'}],
      [{_key: 'k4'}, 'children', {_key: 'k5'}],
    ])
  })

  test('Scenario: A throwing guard does not publish a paragraph', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const events: EditorEmittedEvent[] = []
    const keys: unknown[] = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'operation' || event.type === 'change') {
                events.push(event)
              }
            }}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot}) => {
                  keys.push(snapshot.context.selection?.focus.path)
                  throw new Error('guard')
                },
                actions: [],
              }),
              defineBehavior({on: 'insert.text', actions: []}),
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
    expect(events).toEqual([])
    expect(editor.getSnapshot().context.value).toEqual([])
    expect(current.history).toEqual({undos: [], redos: []})

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    })
    editor.send({type: 'insert.text', text: 'bar'})
    expect(keys).toEqual([
      [{_key: 'k2'}, 'children', {_key: 'k3'}],
      [{_key: 'k4'}, 'children', {_key: 'k5'}],
    ])
  })

  test('Scenario: A throwing action does not publish a paragraph', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const events: EditorEmittedEvent[] = []
    const keys: unknown[] = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'operation' || event.type === 'change') {
                events.push(event)
              }
            }}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot}) => {
                  keys.push(snapshot.context.selection?.focus.path)
                  return true
                },
                actions: [
                  () => {
                    throw new Error('action')
                  },
                ],
              }),
              defineBehavior({on: 'insert.text', actions: []}),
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
    expect(events).toEqual([])
    expect(editor.getSnapshot().context.value).toEqual([])
    expect(current.history).toEqual({undos: [], redos: []})

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    })
    editor.send({type: 'insert.text', text: 'bar'})
    expect(keys).toEqual([
      [{_key: 'k2'}, 'children', {_key: 'k3'}],
      [{_key: 'k4'}, 'children', {_key: 'k5'}],
    ])
  })

  test('Scenario: A throwing effect does not publish a paragraph', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const events: EditorEmittedEvent[] = []
    const keys: unknown[] = []
    let effects = 0
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'operation' || event.type === 'change') {
                events.push(event)
              }
            }}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot}) => {
                  keys.push(snapshot.context.selection?.focus.path)
                  return true
                },
                actions: [
                  () => {
                    return [
                      effect(() => {
                        effects++
                        throw new Error('effect')
                      }),
                    ]
                  },
                ],
              }),
              defineBehavior({on: 'insert.text', actions: []}),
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
    expect(events).toEqual([])
    expect(editor.getSnapshot().context.value).toEqual([])
    expect(current.history).toEqual({undos: [], redos: []})
    expect(effects).toEqual(1)
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    })
    editor.send({type: 'insert.text', text: 'bar'})
    expect(keys).toEqual([
      [{_key: 'k2'}, 'children', {_key: 'k3'}],
      [{_key: 'k4'}, 'children', {_key: 'k5'}],
    ])
  })

  test('Scenario: Reselecting the provisional span does not publish a paragraph', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const events: EditorEmittedEvent[] = []
    const keys: unknown[] = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'operation' || event.type === 'change') {
                events.push(event)
              }
            }}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot}) => {
                  keys.push(snapshot.context.selection?.focus.path)
                  return true
                },
                actions: [
                  ({snapshot}) => {
                    return [
                      raise({
                        type: 'select',
                        at: snapshot.context.selection,
                      }),
                    ]
                  },
                ],
              }),
              defineBehavior({on: 'insert.text', actions: []}),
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
    expect(events).toEqual([])
    expect(editor.getSnapshot().context.value).toEqual([])
    expect(current.history).toEqual({undos: [], redos: []})

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    })
    editor.send({type: 'insert.text', text: 'bar'})
    expect(keys).toEqual([
      [{_key: 'k2'}, 'children', {_key: 'k3'}],
      [{_key: 'k4'}, 'children', {_key: 'k5'}],
    ])
  })

  test('Scenario: Clearing the selection does not publish a paragraph', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const events: EditorEmittedEvent[] = []
    const keys: unknown[] = []

    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'operation' || event.type === 'change') {
                events.push(event)
              }
            }}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot}) => {
                  keys.push(snapshot.context.selection?.focus.path)
                  return true
                },
                actions: [
                  () => {
                    return [
                      raise({
                        type: 'select',
                        at: null,
                      }),
                    ]
                  },
                ],
              }),
              defineBehavior({on: 'insert.text', actions: []}),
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
    expect(events).toEqual([])
    expect(editor.getSnapshot().context.value).toEqual([])
    expect(current.history).toEqual({undos: [], redos: []})

    expect(editor.getSnapshot().context.selection).toEqual(null)
    expect(keys).toEqual([[{_key: 'k2'}, 'children', {_key: 'k3'}]])
  })

  test('Scenario: raise shares the first paragraph and undo step', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const views: unknown[] = []
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.foo',
                actions: [
                  ({snapshot}) => {
                    views.push(snapshot.context.selection?.focus.path)
                    const first = {type: 'insert.text', text: 'foo'} as const
                    const second = {type: 'insert.text', text: 'bar'} as const
                    return [raise(first), raise(second)]
                  },
                ],
              }),
              defineBehavior({
                on: 'insert.text',
                guard: ({snapshot, event}) => {
                  if (event.text === 'foo') {
                    views.push(snapshot.context.selection?.focus.path)
                  }
                  return false
                },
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
    editor.send({type: 'custom.foo'})
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'k2',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k3', text: 'foobar', marks: []}],
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 6},
      focus: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 6},
      backward: false,
    })
    expect(current.history.undos.length).toEqual(1)
    expect(views).toEqual([
      [{_key: 'k2'}, 'children', {_key: 'k3'}],
      [{_key: 'k2'}, 'children', {_key: 'k3'}],
    ])
  })

  test('Scenario: execute shares the first paragraph and undo step', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const views: unknown[] = []
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.foo',
                actions: [
                  ({snapshot}) => {
                    views.push(snapshot.context.selection?.focus.path)
                    const first = {type: 'insert.text', text: 'foo'} as const
                    const second = {type: 'insert.text', text: 'bar'} as const
                    return [execute(first), execute(second)]
                  },
                ],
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
    editor.send({type: 'custom.foo'})
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'k2',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k3', text: 'foobar', marks: []}],
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 6},
      focus: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 6},
      backward: false,
    })
    expect(current.history.undos.length).toEqual(1)
    expect(views).toEqual([[{_key: 'k2'}, 'children', {_key: 'k3'}]])
  })

  test('Scenario: forward shares the first paragraph and undo step', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const views: unknown[] = []
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.foo',
                actions: [
                  ({snapshot}) => {
                    views.push(snapshot.context.selection?.focus.path)
                    const first = {type: 'insert.text', text: 'foo'} as const
                    const second = {type: 'insert.text', text: 'bar'} as const
                    return [forward(first), forward(second)]
                  },
                ],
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
    editor.send({type: 'custom.foo'})
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'k2',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k3', text: 'foobar', marks: []}],
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 6},
      focus: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 6},
      backward: false,
    })
    expect(current.history.undos.length).toEqual(1)
    expect(views).toEqual([[{_key: 'k2'}, 'children', {_key: 'k3'}]])
  })

  test('Scenario: Successive action sets share the first paragraph and undo step', async () => {
    const engine = createRef<PortableTextEditorEngine>()
    const views: unknown[] = []
    const {editor} = await createTestEditor({
      keyGenerator: createTestKeyGenerator(),
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={engine} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'custom.foo',
                actions: [
                  ({snapshot}) => {
                    views.push(snapshot.context.selection?.focus.path)
                    const first = {type: 'insert.text', text: 'foo'} as const
                    return [execute(first)]
                  },
                  ({snapshot}) => {
                    views.push(snapshot.context.value)
                    return [execute({type: 'insert.text', text: 'bar'})]
                  },
                ],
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
    editor.send({type: 'custom.foo'})
    expect(editor.getSnapshot().context.value).toEqual([
      {
        _type: 'block',
        _key: 'k2',
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 'k3', text: 'foobar', marks: []}],
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 6},
      focus: {path: [{_key: 'k2'}, 'children', {_key: 'k3'}], offset: 6},
      backward: false,
    })
    expect(current.history.undos.length).toEqual(1)
    expect(views).toEqual([
      [{_key: 'k2'}, 'children', {_key: 'k3'}],

      [
        {
          _type: 'block',
          _key: 'k2',
          style: 'normal',
          markDefs: [],
          children: [{_type: 'span', _key: 'k3', text: 'foo', marks: []}],
        },
      ],
    ])
  })
})

describe('Behavior API', () => {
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

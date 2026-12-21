import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import React from 'react'
import {describe, expect, onTestFinished, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {
  defineBehavior,
  effect,
  forward,
  raise,
  type BehaviorEvent,
} from '../src/behaviors'
import type {EditorEmittedEvent} from '../src/editor/relay'
import {inTestChange} from '../src/engine/core/change.test-utils'
import {move} from '../src/engine/core/move'
import {selectOperationImplementation} from '../src/operations/operation.select'
import {serializePath} from '../src/paths/serialize-path'
import {BehaviorPlugin, EventListenerPlugin} from '../src/plugins'
import {InternalEditorEngineRefPlugin} from '../src/plugins/plugin.internal.editor-engine-ref'
import {NodePlugin} from '../src/plugins/plugin.node'
import {getFocusTextBlock} from '../src/selectors'
import {createTestEditor} from '../src/test/vitest'
import type {PortableTextEditorEngine} from '../src/types/editor-engine'
import {getBlockStartPoint} from '../src/utils'
import {
  textBlockDepthsContainers,
  textBlockDepthsSchemaDefinition,
} from '../test-utils/text-block-depths'
import {
  getSelectionAfterText,
  getSelectionBeforeText,
} from '../test-utils/text-selection'

describe('event.select', () => {
  test('Scenario: Arrow navigation causes `select` event', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const selectionEvents: Array<EditorEmittedEvent> = []
    let resolveInitialSelection: () => void
    const initialSelectionPromise = new Promise<void>((resolve) => {
      resolveInitialSelection = resolve
    })

    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const initialValue = [
      {
        _key: fooBlockKey,
        _type: 'block',
        children: [{_key: fooSpanKey, _type: 'span', text: 'foo'}],
      },
    ]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue,
      children: (
        <>
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)

                      if (selectEvents.length === 1) {
                        resolveInitialSelection()
                      }
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
                selectionEvents.push(event)
              }
            }}
          />
        </>
      ),
    })

    await userEvent.click(locator)

    await initialSelectionPromise

    const beforeFooSelection = getSelectionBeforeText(
      editor.getSnapshot().context,
      'foo',
    )
    editor.send({
      type: 'select',
      at: beforeFooSelection,
    })
    expect(editor.getSnapshot().context.selection).toEqual(beforeFooSelection)

    await userEvent.keyboard('{ArrowRight}')

    const beforeOoSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      backward: false,
    }

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual(beforeOoSelection)
    })

    await vi.waitFor(() => {
      expect(selectEvents.slice(1)).toEqual([
        {
          type: 'select',
          at: beforeFooSelection,
        },
        {
          type: 'select',
          at: beforeOoSelection,
        },
      ])

      expect(selectionEvents).toEqual([
        // Initial selection
        {
          type: 'selection',
          selection: {
            anchor: {
              path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
              offset: 3,
            },
            focus: {
              path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
              offset: 3,
            },
            backward: false,
          },
        },
        // Before 'foo'
        {
          type: 'selection',
          selection: beforeFooSelection,
        },
        // Before 'oo'
        {
          type: 'selection',
          selection: beforeOoSelection,
        },
      ])
    })
  })

  test('Scenario: No double-`select` event', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const selectionEvents: Array<EditorEmittedEvent> = []
    let resolveInitialSelection: () => void
    const initialSelectionPromise = new Promise<void>((resolve) => {
      resolveInitialSelection = resolve
    })

    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const initialValue = [
      {
        _key: fooBlockKey,
        _type: 'block',
        children: [{_key: fooSpanKey, _type: 'span', text: 'foo'}],
      },
      {
        _key: barBlockKey,
        _type: 'block',
        children: [{_key: barSpanKey, _type: 'span', text: 'bar'}],
      },
    ]

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      initialValue,
      children: (
        <>
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)

                      if (selectEvents.length === 1) {
                        resolveInitialSelection()
                      }
                    }),
                  ],
                ],
              }),
              defineBehavior({
                on: 'keyboard.keydown',
                guard: ({snapshot, event}) => {
                  if (event.originEvent.key !== 'ArrowUp') {
                    return false
                  }

                  const focusTextBlock = getFocusTextBlock(snapshot)

                  if (!focusTextBlock) {
                    return false
                  }

                  const startPoint = getBlockStartPoint(
                    snapshot,
                    focusTextBlock.path,
                  )

                  if (!startPoint) {
                    return false
                  }

                  return {startPoint}
                },
                actions: [
                  (_, {startPoint}) => [
                    raise({
                      type: 'select',
                      at: {
                        anchor: startPoint,
                        focus: startPoint,
                        backward: false,
                      },
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
                selectionEvents.push(event)
              }
            }}
          />
        </>
      ),
    })
    await userEvent.click(locator)

    await initialSelectionPromise

    const midBarSelection = {
      anchor: {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 2,
      },
      focus: {
        path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
        offset: 2,
      },
      backward: false,
    }

    editor.send({
      type: 'select',
      at: midBarSelection,
    })
    expect(editor.getSnapshot().context.selection).toEqual(midBarSelection)

    await userEvent.keyboard('{ArrowUp}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 0,
        },
        backward: false,
      })
    })

    await new Promise((resolve) => setTimeout(resolve, 100))

    await vi.waitFor(() => {
      const finalSelection = {
        anchor: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 0,
        },
        focus: {
          path: [{_key: barBlockKey}, 'children', {_key: barSpanKey}],
          offset: 0,
        },
        backward: false,
      }

      expect(selectEvents.slice(1)).toEqual([
        {
          type: 'select',
          at: midBarSelection,
        },
        {
          type: 'select',
          at: finalSelection,
        },
      ])

      // We don't assert the initial selection since it might vary across
      // browsers
      expect(selectionEvents.slice(1)).toEqual([
        // Mid-bar selection
        {
          type: 'selection',
          selection: midBarSelection,
        },
        // After ArrowUp
        {
          type: 'selection',
          selection: finalSelection,
        },
      ])
    })
  })

  test('Scenario: Typing text does not raise `select` event', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const selectionEvents: Array<EditorEmittedEvent> = []
    const keyGenerator = createTestKeyGenerator()
    const {editor, locator} = await createTestEditor({
      keyGenerator,
      children: (
        <>
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
                selectionEvents.push(event)
              }
            }}
          />
        </>
      ),
    })

    const initialSelection = getSelectionBeforeText(
      editor.getSnapshot().context,
      '',
    )

    await userEvent.click(locator)

    await userEvent.type(locator, 'f')

    await vi.waitFor(() => {
      const finalSelection = getSelectionAfterText(
        editor.getSnapshot().context,
        'f',
      )

      expect(editor.getSnapshot().context.selection).toEqual(finalSelection)

      expect(selectEvents).toEqual([
        {
          type: 'select',
          at: initialSelection,
        },
      ])

      expect(selectionEvents).toEqual([
        // Initial selection
        {
          type: 'selection',
          selection: initialSelection,
        },
        // After 'f'
        {
          type: 'selection',
          selection: finalSelection,
        },
      ])
    })
  })

  test('Scenario: `focus` event raises `select` event', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const selectionEvents: Array<EditorEmittedEvent> = []

    const {editor, locator} = await createTestEditor({
      children: (
        <>
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
                selectionEvents.push(event)
              }
            }}
          />
        </>
      ),
    })

    await userEvent.click(locator)

    await vi.waitFor(() => {
      const selection = {
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
        backward: false,
      }

      expect(editor.getSnapshot().context.selection).toEqual(selection)

      expect(selectEvents).toEqual([
        {
          type: 'select',
          at: selection,
        },
      ])

      expect(selectionEvents).toEqual([
        {
          type: 'selection',
          selection,
        },
      ])
    })
  })

  test('Scenario: Overriding arrow navigation by raising `select` event', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const selectionEvents: Array<EditorEmittedEvent> = []
    const keyGenerator = createTestKeyGenerator()

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      children: (
        <>
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)
                    }),
                  ],
                ],
              }),
              defineBehavior({
                on: 'keyboard.keydown',
                guard: ({snapshot, event}) => {
                  if (event.originEvent.key !== 'ArrowUp') {
                    return false
                  }

                  const at = getSelectionBeforeText(snapshot.context, 'oo')

                  return {at}
                },
                actions: [
                  (_, {at}) => [
                    raise({
                      type: 'select',
                      at,
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
                selectionEvents.push(event)
              }
            }}
          />
        </>
      ),
    })

    await userEvent.click(locator)
    await userEvent.type(locator, 'foo')
    await userEvent.keyboard('{ArrowUp}')

    await vi.waitFor(() => {
      const selection = getSelectionBeforeText(
        editor.getSnapshot().context,
        'oo',
      )

      expect(editor.getSnapshot().context.selection).toEqual(selection)

      expect(selectEvents).toEqual([
        {
          type: 'select',
          at: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
            backward: false,
          },
        },
        {
          type: 'select',
          at: selection,
        },
      ])

      expect(selectionEvents).toEqual([
        // Initial selection
        {
          type: 'selection',
          selection: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
            backward: false,
          },
        },
        // After 'f'
        {
          type: 'selection',
          selection: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
            backward: false,
          },
        },
        // After 'fo'
        {
          type: 'selection',
          selection: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
            backward: false,
          },
        },
        // After 'foo'
        {
          type: 'selection',
          selection: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
            backward: false,
          },
        },
        // After ArrowUp
        {
          type: 'selection',
          selection,
        },
      ])
    })
  })

  test('Scenario: Preventing arrow navigation by swallowing the `select` event', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const selectionEvents: Array<EditorEmittedEvent> = []
    const keyGenerator = createTestKeyGenerator()

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      children: (
        <>
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)
                    }),
                  ],
                ],
              }),
            ]}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                guard: ({event}) => {
                  return event.at?.focus.offset === 2
                },
                actions: [],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
                selectionEvents.push(event)
              }
            }}
          />
        </>
      ),
    })

    await userEvent.click(locator)
    await userEvent.type(locator, 'foo')
    await userEvent.keyboard('{ArrowLeft}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
        backward: false,
      })

      expect(selectionEvents).toEqual([
        // Initial selection
        {
          type: 'selection',
          selection: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
            backward: false,
          },
        },
        // After 'f'
        {
          type: 'selection',
          selection: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
            backward: false,
          },
        },
        // After 'fo'
        {
          type: 'selection',
          selection: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
            backward: false,
          },
        },
        // After 'foo'
        {
          type: 'selection',
          selection: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
            backward: false,
          },
        },
      ])

      expect(selectEvents).toEqual([
        {
          type: 'select',
          at: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
            backward: false,
          },
        },
        // Didn't get executed
        {
          type: 'select',
          at: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
            backward: false,
          },
        },
      ])
    })
  })

  test('Scenario: Arrow navigation raises `select` event', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const selectionEvents: Array<EditorEmittedEvent> = []
    const keyGenerator = createTestKeyGenerator()

    const {editor, locator} = await createTestEditor({
      keyGenerator,
      children: (
        <>
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
                selectionEvents.push(event)
              }
            }}
          />
        </>
      ),
    })

    await userEvent.click(locator)
    await userEvent.type(locator, 'foo')
    await userEvent.keyboard('{ArrowLeft}')

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
        backward: false,
      })

      expect(selectEvents).toEqual([
        {
          type: 'select',
          at: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
            backward: false,
          },
        },
        {
          type: 'select',
          at: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
            backward: false,
          },
        },
      ])

      expect(selectionEvents).toEqual([
        // Initial selection
        {
          type: 'selection',
          selection: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
            backward: false,
          },
        },
        // After 'f'
        {
          type: 'selection',
          selection: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 1},
            backward: false,
          },
        },
        // After 'fo'
        {
          type: 'selection',
          selection: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
            backward: false,
          },
        },
        // After 'foo'
        {
          type: 'selection',
          selection: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
            backward: false,
          },
        },
        // After ArrowLeft
        {
          type: 'selection',
          selection: {
            anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
            focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 2},
            backward: false,
          },
        },
      ])
    })
  })

  test('Scenario: Synthetic `insert.text` event does not raise `select` event', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const selectionEvents: Array<EditorEmittedEvent> = []
    const keyGenerator = createTestKeyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      children: (
        <>
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)
                    }),
                  ],
                ],
              }),
            ]}
          />
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
                selectionEvents.push(event)
              }
            }}
          />
        </>
      ),
    })

    editor.send({
      type: 'insert.text',
      text: 'foo',
    })

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo|')

    expect(selectEvents).toEqual([
      {
        type: 'select',
        at: {
          anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
          focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 0},
        },
      },
    ])

    expect(selectionEvents).toEqual([
      {
        type: 'selection',
        selection: {
          anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
          focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
          backward: false,
        },
      },
    ])
  })

  test('Scenario: Selecting backward across blocks reports `backward: true`', async () => {
    const keyGenerator = createTestKeyGenerator()
    const blockAKey = keyGenerator()
    const spanAKey = keyGenerator()
    const blockBKey = keyGenerator()
    const spanBKey = keyGenerator()
    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _key: blockAKey,
          _type: 'block',
          children: [
            {
              _key: spanAKey,
              _type: 'span',
              marks: [],
              text: "It's a beautiful day on planet earth",
            },
          ],
          markDefs: [],
          style: 'normal',
        },
        {
          _key: blockBKey,
          _type: 'block',
          children: [
            {
              _key: spanBKey,
              _type: 'span',
              marks: [],
              text: 'The birds are singing',
            },
          ],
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
          path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
          offset: 9,
        },
        focus: {
          path: [{_key: blockAKey}, 'children', {_key: spanAKey}],
          offset: 7,
        },
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: blockBKey}, 'children', {_key: spanBKey}],
        offset: 9,
      },
      focus: {
        path: [{_key: blockAKey}, 'children', {_key: spanAKey}],
        offset: 7,
      },
      backward: true,
    })
  })

  test('Scenario: Extending the focus by line raises `select` event', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()

    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _key: fooBlockKey,
          _type: 'block',
          children: [{_key: fooSpanKey, _type: 'span', text: 'foo'}],
        },
      ],
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)
                    }),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })

    const caretSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      backward: false,
    }

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: caretSelection})

    expect(editor.getSnapshot().context.selection).toEqual(caretSelection)

    // Option+Shift+ArrowDown only reaches this `move` on Apple platforms, so
    // the test calls it the way the editable's keydown handler does.
    move(editorEngineRef.current!, {unit: 'line', edge: 'focus'})

    const extendedSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      backward: false,
    }

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual(extendedSelection)
    })

    expect(selectEvents).toEqual([
      {
        type: 'select',
        at: {
          anchor: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 0,
          },
          backward: false,
        },
      },
      {type: 'select', at: caretSelection},
      {type: 'select', at: extendedSelection},
    ])
  })

  test('Scenario: Extending the focus backward by line raises backward `select` event', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()

    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _key: fooBlockKey,
          _type: 'block',
          children: [{_key: fooSpanKey, _type: 'span', text: 'foo'}],
        },
      ],
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)
                    }),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })

    const caretSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 2,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 2,
      },
      backward: false,
    }

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: caretSelection})

    expect(editor.getSnapshot().context.selection).toEqual(caretSelection)

    // Option+Shift+ArrowUp only reaches this `move` on Apple platforms, so
    // the test calls it the way the editable's keydown handler does.
    move(editorEngineRef.current!, {unit: 'line', edge: 'focus', reverse: true})

    const extendedSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 2,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 0,
      },
      backward: true,
    }

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual(extendedSelection)
    })

    expect(selectEvents).toEqual([
      {
        type: 'select',
        at: {
          anchor: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 0,
          },
          backward: false,
        },
      },
      {type: 'select', at: caretSelection},
      {type: 'select', at: extendedSelection},
    ])
  })

  test('Scenario: Moving an expanded selection down by line at the document end raises `select` event', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()

    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _key: fooBlockKey,
          _type: 'block',
          children: [{_key: fooSpanKey, _type: 'span', text: 'foo'}],
        },
      ],
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)
                    }),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })

    const expandedSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      backward: false,
    }

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: expandedSelection})

    expect(editor.getSnapshot().context.selection).toEqual(expandedSelection)

    move(editorEngineRef.current!, {unit: 'line'})

    const collapsedSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      backward: false,
    }

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual(collapsedSelection)
    })

    expect(selectEvents).toEqual([
      {
        type: 'select',
        at: {
          anchor: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 0,
          },
          backward: false,
        },
      },
      {type: 'select', at: expandedSelection},
      {type: 'select', at: collapsedSelection},
    ])
  })

  test('Scenario: Swallowing the collapse of an expanded selection keeps it through a word move at the document end', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()

    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _key: fooBlockKey,
          _type: 'block',
          children: [{_key: fooSpanKey, _type: 'span', text: 'foo'}],
        },
      ],
      children: (
        <>
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)
                    }),
                  ],
                ],
              }),
            ]}
          />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                guard: ({event}) =>
                  event.at?.anchor.offset === 3 && event.at?.focus.offset === 3,
                actions: [],
              }),
            ]}
          />
        </>
      ),
    })

    const expandedSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 1,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      backward: false,
    }

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: expandedSelection})

    expect(editor.getSnapshot().context.selection).toEqual(expandedSelection)

    await userEvent.keyboard('{Control>}{ArrowRight}{/Control}')

    const collapsedSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      backward: false,
    }

    await vi.waitFor(() => {
      expect(selectEvents).toEqual([
        {
          type: 'select',
          at: {
            anchor: {
              path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
              offset: 0,
            },
            focus: {
              path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
              offset: 0,
            },
            backward: false,
          },
        },
        {type: 'select', at: expandedSelection},
        {type: 'select', at: collapsedSelection},
        {type: 'select', at: collapsedSelection},
      ])
    })

    expect(editor.getSnapshot().context.selection).toEqual(expandedSelection)
  })

  test('Scenario: Moving an expanded selection up by line at the document start raises `select` event', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()

    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _key: fooBlockKey,
          _type: 'block',
          children: [{_key: fooSpanKey, _type: 'span', text: 'foo'}],
        },
      ],
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)
                    }),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })

    const expandedSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 2,
      },
      backward: false,
    }

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: expandedSelection})

    expect(editor.getSnapshot().context.selection).toEqual(expandedSelection)

    move(editorEngineRef.current!, {unit: 'line', reverse: true})

    const collapsedSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 0,
      },
      backward: false,
    }

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual(collapsedSelection)
    })

    expect(selectEvents).toEqual([
      {
        type: 'select',
        at: {
          anchor: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 0,
          },
          backward: false,
        },
      },
      {type: 'select', at: expandedSelection},
      {type: 'select', at: collapsedSelection},
    ])
  })

  test('Scenario: Setting an unchanged selection raises no `select` event', async () => {
    const selectEvents: Array<BehaviorEvent> = []
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()

    const {editor} = await createTestEditor({
      keyGenerator,
      initialValue: [
        {
          _key: fooBlockKey,
          _type: 'block',
          children: [{_key: fooSpanKey, _type: 'span', text: 'foo'}],
        },
      ],
      children: (
        <>
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
          <BehaviorPlugin
            behaviors={[
              defineBehavior({
                on: 'select',
                actions: [
                  ({event}) => [forward(event)],
                  ({event}) => [
                    effect(() => {
                      selectEvents.push(event)
                    }),
                  ],
                ],
              }),
            ]}
          />
        </>
      ),
    })

    const endSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 3,
      },
      backward: false,
    }

    editor.send({type: 'focus'})
    editor.send({type: 'select', at: endSelection})

    expect(editor.getSnapshot().context.selection).toEqual(endSelection)

    editorEngineRef.current!.setSelection({
      anchor: endSelection.anchor,
      focus: endSelection.focus,
    })

    expect(editor.getSnapshot().context.selection).toEqual(endSelection)

    move(editorEngineRef.current!, {unit: 'line', edge: 'focus'})

    expect(editor.getSnapshot().context.selection).toEqual(endSelection)

    const startSelection = {
      anchor: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 0,
      },
      focus: {
        path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
        offset: 0,
      },
      backward: false,
    }

    editor.send({type: 'select', at: startSelection})

    expect(editor.getSnapshot().context.selection).toEqual(startSelection)

    expect(selectEvents).toEqual([
      {
        type: 'select',
        at: {
          anchor: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 0,
          },
          focus: {
            path: [{_key: fooBlockKey}, 'children', {_key: fooSpanKey}],
            offset: 0,
          },
          backward: false,
        },
      },
      {type: 'select', at: endSelection},
      {type: 'select', at: startSelection},
    ])
  })
})

describe('event.select with a compact path at the root', () => {
  test('Scenario: `select` at a compact span path (indexed) keeps the existing selection', async () => {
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
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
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
        anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 1},
        focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 1},
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 1},
      focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 1},
      backward: false,
    })

    editor.send({
      type: 'select',
      at: {anchor: {path: [0, 0], offset: 1}, focus: {path: [0, 0], offset: 1}},
    })
    editor.send({
      type: 'select',
      at: {
        anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 2},
        focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 2},
      },
    })

    expect(events).toEqual([
      {
        type: 'selection',
        selection: {
          anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 1},
          focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 1},
          backward: false,
        },
      },
      {
        type: 'selection',
        selection: {
          anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 2},
          focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 2},
          backward: false,
        },
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 2},
      focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 2},
      backward: false,
    })
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })

  test('Scenario: `select` with only its anchor at a compact span path (indexed) keeps the existing expanded selection', async () => {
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
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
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
        anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 0},
        focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 3},
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 0},
      focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 3},
      backward: false,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: [0, 0], offset: 1},
        focus: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 2},
      },
    })
    editor.send({
      type: 'select',
      at: {
        anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 1},
        focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 2},
      },
    })

    expect(events).toEqual([
      {
        type: 'selection',
        selection: {
          anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 0},
          focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 3},
          backward: false,
        },
      },
      {
        type: 'selection',
        selection: {
          anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 1},
          focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 2},
          backward: false,
        },
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })

  test('Scenario: `select` with only its focus at a compact span path (indexed) keeps the existing expanded selection', async () => {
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
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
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
        anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 0},
        focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 3},
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 0},
      focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 3},
      backward: false,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 1},
        focus: {path: [0, 0], offset: 2},
      },
    })
    editor.send({
      type: 'select',
      at: {
        anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 1},
        focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 2},
      },
    })

    expect(events).toEqual([
      {
        type: 'selection',
        selection: {
          anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 0},
          focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 3},
          backward: false,
        },
      },
      {
        type: 'selection',
        selection: {
          anchor: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 1},
          focus: {path: [{_key: 'b1'}, 'children', {_key: 's1'}], offset: 2},
          backward: false,
        },
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })

  test('Scenario: the `select` operation at a compact span path (indexed) keeps the existing selection', async () => {
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()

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
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 1},
        focus: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 1},
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 1},
      focus: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 1},
      backward: false,
    })

    const editorEngine = editorEngineRef.current!
    inTestChange(editorEngine, () =>
      selectOperationImplementation({
        snapshot: editor.getSnapshot(),
        operation: {
          type: 'select',
          editor: editorEngine,
          at: {
            anchor: {path: [0, 0], offset: 0},
            focus: {path: [0, 0], offset: 0},
          },
        },
      }),
    )

    expect(editorEngine.snapshot.context.selection).toEqual({
      anchor: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 1},
      focus: {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 1},
      backward: false,
    })
  })
})

describe('event.select with a compact path inside a callout', () => {
  test('Scenario: `select` at a compact span path (indexed) keeps the existing selection', async () => {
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
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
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
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: 'c0'},
            'content',
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 1,
        },
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 1,
      },
      focus: {
        path: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 1,
      },
      backward: false,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: [0, 'content', 0, 0], offset: 1},
        focus: {path: [0, 'content', 0, 0], offset: 1},
      },
    })
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: 'c0'},
            'content',
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 2,
        },
        focus: {
          path: [
            {_key: 'c0'},
            'content',
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 2,
        },
      },
    })

    expect(events).toEqual([
      {
        type: 'selection',
        selection: {
          anchor: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 1,
          },
          focus: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 1,
          },
          backward: false,
        },
      },
      {
        type: 'selection',
        selection: {
          anchor: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 2,
          },
          focus: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 2,
          },
          backward: false,
        },
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 2,
      },
      focus: {
        path: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 2,
      },
      backward: false,
    })
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })

  test('Scenario: `select` with only its anchor at a compact span path (indexed) keeps the existing expanded selection', async () => {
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
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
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
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 0,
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
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
      },
      backward: false,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: [0, 'content', 0, 0], offset: 1},
        focus: {
          path: [
            {_key: 'c0'},
            'content',
            {_key: 'b0'},
            'children',
            {_key: 's0'},
          ],
          offset: 2,
        },
      },
    })
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: 'c0'},
            'content',
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: 'c0'},
            'content',
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 2,
        },
      },
    })

    expect(events).toEqual([
      {
        type: 'selection',
        selection: {
          anchor: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 0,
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
          backward: false,
        },
      },
      {
        type: 'selection',
        selection: {
          anchor: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 1,
          },
          focus: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 2,
          },
          backward: false,
        },
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })

  test('Scenario: `select` with only its focus at a compact span path (indexed) keeps the existing expanded selection', async () => {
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
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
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
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 0,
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
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'c0'}, 'content', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
      },
      backward: false,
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
          offset: 1,
        },
        focus: {path: [0, 'content', 0, 0], offset: 2},
      },
    })
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [
            {_key: 'c0'},
            'content',
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 1,
        },
        focus: {
          path: [
            {_key: 'c0'},
            'content',
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 2,
        },
      },
    })

    expect(events).toEqual([
      {
        type: 'selection',
        selection: {
          anchor: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 0,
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
          backward: false,
        },
      },
      {
        type: 'selection',
        selection: {
          anchor: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 1,
          },
          focus: {
            path: [
              {_key: 'c0'},
              'content',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 2,
          },
          backward: false,
        },
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })

  test('Scenario: the `select` operation at a compact span path (indexed) keeps the existing selection', async () => {
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()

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
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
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
          offset: 1,
        },
        focus: {
          path: [
            {_key: 'c0'},
            'content',
            {_key: 'b0'},
            'children',
            {_key: 's0'},
          ],
          offset: 1,
        },
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 1,
      },
      focus: {
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 1,
      },
      backward: false,
    })

    const editorEngine = editorEngineRef.current!
    inTestChange(editorEngine, () =>
      selectOperationImplementation({
        snapshot: editor.getSnapshot(),
        operation: {
          type: 'select',
          editor: editorEngine,
          at: {
            anchor: {path: [0, 'content', 0, 0], offset: 0},
            focus: {path: [0, 'content', 0, 0], offset: 0},
          },
        },
      }),
    )

    expect(editorEngine.snapshot.context.selection).toEqual({
      anchor: {
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 1,
      },
      focus: {
        path: [{_key: 'c0'}, 'content', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 1,
      },
      backward: false,
    })
  })
})

describe('event.select with a compact path inside a callout inside a callout', () => {
  test('Scenario: `select` at a compact span path (indexed) keeps the existing selection', async () => {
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
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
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
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 1,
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
          offset: 1,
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
          {_key: 'b1'},
          'children',
          {_key: 's1'},
        ],
        offset: 1,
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
        offset: 1,
      },
      backward: false,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: [0, 'content', 0, 'content', 0, 0], offset: 1},
        focus: {path: [0, 'content', 0, 'content', 0, 0], offset: 1},
      },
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
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 2,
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
          offset: 2,
        },
      },
    })

    expect(events).toEqual([
      {
        type: 'selection',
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
            offset: 1,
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
            offset: 1,
          },
          backward: false,
        },
      },
      {
        type: 'selection',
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
            offset: 2,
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
            offset: 2,
          },
          backward: false,
        },
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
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
        offset: 2,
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
        offset: 2,
      },
      backward: false,
    })
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })

  test('Scenario: `select` with only its anchor at a compact span path (indexed) keeps the existing expanded selection', async () => {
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
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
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
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 0,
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
    })

    expect(editor.getSnapshot().context.selection).toEqual({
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
        offset: 0,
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
      backward: false,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: [0, 'content', 0, 'content', 0, 0], offset: 1},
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
          offset: 2,
        },
      },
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
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 1,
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
          offset: 2,
        },
      },
    })

    expect(events).toEqual([
      {
        type: 'selection',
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
            offset: 0,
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
          backward: false,
        },
      },
      {
        type: 'selection',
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
            offset: 1,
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
            offset: 2,
          },
          backward: false,
        },
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })

  test('Scenario: `select` with only its focus at a compact span path (indexed) keeps the existing expanded selection', async () => {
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
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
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
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 0,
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
    })

    expect(editor.getSnapshot().context.selection).toEqual({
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
        offset: 0,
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
      backward: false,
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
          offset: 1,
        },
        focus: {path: [0, 'content', 0, 'content', 0, 0], offset: 2},
      },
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
            {_key: 'b1'},
            'children',
            {_key: 's1'},
          ],
          offset: 1,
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
          offset: 2,
        },
      },
    })

    expect(events).toEqual([
      {
        type: 'selection',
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
            offset: 0,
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
          backward: false,
        },
      },
      {
        type: 'selection',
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
            offset: 1,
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
            offset: 2,
          },
          backward: false,
        },
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })

  test('Scenario: the `select` operation at a compact span path (indexed) keeps the existing selection', async () => {
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()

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
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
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
          offset: 1,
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
          offset: 1,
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
        offset: 1,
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
        offset: 1,
      },
      backward: false,
    })

    const editorEngine = editorEngineRef.current!
    inTestChange(editorEngine, () =>
      selectOperationImplementation({
        snapshot: editor.getSnapshot(),
        operation: {
          type: 'select',
          editor: editorEngine,
          at: {
            anchor: {path: [0, 'content', 0, 'content', 0, 0], offset: 0},
            focus: {path: [0, 'content', 0, 'content', 0, 0], offset: 0},
          },
        },
      }),
    )

    expect(editorEngine.snapshot.context.selection).toEqual({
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
        offset: 1,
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
        offset: 1,
      },
      backward: false,
    })
  })
})

describe('event.select with a compact path inside a field with its own sub-schema', () => {
  test('Scenario: `select` at a compact span path (indexed) keeps the existing selection', async () => {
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
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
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
          path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 1,
        },
        focus: {
          path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 1,
        },
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 1,
      },
      focus: {
        path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 1,
      },
      backward: false,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: [0, 'body', 0, 0], offset: 1},
        focus: {path: [0, 'body', 0, 0], offset: 1},
      },
    })
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 2,
        },
        focus: {
          path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 2,
        },
      },
    })

    expect(events).toEqual([
      {
        type: 'selection',
        selection: {
          anchor: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 1,
          },
          focus: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 1,
          },
          backward: false,
        },
      },
      {
        type: 'selection',
        selection: {
          anchor: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 2,
          },
          focus: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 2,
          },
          backward: false,
        },
      },
    ])
    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 2,
      },
      focus: {
        path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 2,
      },
      backward: false,
    })
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })

  test('Scenario: `select` with only its anchor at a compact span path (indexed) keeps the existing expanded selection', async () => {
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
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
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
          path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 0,
        },
        focus: {
          path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 3,
        },
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
      },
      backward: false,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {path: [0, 'body', 0, 0], offset: 1},
        focus: {
          path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 2,
        },
      },
    })
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 1,
        },
        focus: {
          path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 2,
        },
      },
    })

    expect(events).toEqual([
      {
        type: 'selection',
        selection: {
          anchor: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 0,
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
          backward: false,
        },
      },
      {
        type: 'selection',
        selection: {
          anchor: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 1,
          },
          focus: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 2,
          },
          backward: false,
        },
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })

  test('Scenario: `select` with only its focus at a compact span path (indexed) keeps the existing expanded selection', async () => {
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
          <EventListenerPlugin
            on={(event) => {
              if (event.type === 'selection') {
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
          path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 0,
        },
        focus: {
          path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 3,
        },
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 0,
      },
      focus: {
        path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
        offset: 3,
      },
      backward: false,
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 1,
        },
        focus: {path: [0, 'body', 0, 0], offset: 2},
      },
    })
    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 1,
        },
        focus: {
          path: [{_key: 'n0'}, 'body', {_key: 'b1'}, 'children', {_key: 's1'}],
          offset: 2,
        },
      },
    })

    expect(events).toEqual([
      {
        type: 'selection',
        selection: {
          anchor: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 0,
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
          backward: false,
        },
      },
      {
        type: 'selection',
        selection: {
          anchor: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 1,
          },
          focus: {
            path: [
              {_key: 'n0'},
              'body',
              {_key: 'b1'},
              'children',
              {_key: 's1'},
            ],
            offset: 2,
          },
          backward: false,
        },
      },
    ])
    expect(consoleError.mock.calls).toEqual([])
    expect(consoleWarn.mock.calls).toEqual([])
  })

  test('Scenario: the `select` operation at a compact span path (indexed) keeps the existing selection', async () => {
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()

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
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    editor.send({
      type: 'select',
      at: {
        anchor: {
          path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 1,
        },
        focus: {
          path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
          offset: 1,
        },
      },
    })

    expect(editor.getSnapshot().context.selection).toEqual({
      anchor: {
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 1,
      },
      focus: {
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 1,
      },
      backward: false,
    })

    const editorEngine = editorEngineRef.current!
    inTestChange(editorEngine, () =>
      selectOperationImplementation({
        snapshot: editor.getSnapshot(),
        operation: {
          type: 'select',
          editor: editorEngine,
          at: {
            anchor: {path: [0, 'body', 0, 0], offset: 0},
            focus: {path: [0, 'body', 0, 0], offset: 0},
          },
        },
      }),
    )

    expect(editorEngine.snapshot.context.selection).toEqual({
      anchor: {
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 1,
      },
      focus: {
        path: [{_key: 'n0'}, 'body', {_key: 'b0'}, 'children', {_key: 's0'}],
        offset: 1,
      },
      backward: false,
    })
  })
})

describe('event.select with a field point', () => {
  test('Scenario: `select` at the root field point on an empty root keeps the field point without normalizing', async () => {
    const keyGenerator = createTestKeyGenerator()
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()
    await createTestEditor({
      keyGenerator,
      schemaDefinition: textBlockDepthsSchemaDefinition,
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    const editorEngine = editorEngineRef.current!
    editorEngine.snapshot.context.value = []

    inTestChange(editorEngine, () =>
      selectOperationImplementation({
        snapshot: editorEngine.snapshot,
        operation: {
          type: 'select',
          editor: editorEngine,
          at: {
            anchor: {path: [], offset: 0},
            focus: {path: [], offset: 0},
          },
        },
      }),
    )

    expect(editorEngine.snapshot.context.selection).toEqual({
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    })
    expect(editorEngine.snapshot.context.value).toEqual([])
  })

  test('Scenario: `select` at a container field point on an empty container field keeps the field point without normalizing', async () => {
    const keyGenerator = createTestKeyGenerator()
    const calloutKey = keyGenerator()
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()
    await createTestEditor({
      keyGenerator,
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: [{_type: 'callout', _key: calloutKey, content: []}],
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    const editorEngine = editorEngineRef.current!
    editorEngine.snapshot.context.value = [
      {_type: 'callout', _key: calloutKey, content: []},
    ]
    const fieldPoint = {path: [{_key: calloutKey}, 'content'], offset: 0}

    inTestChange(editorEngine, () =>
      selectOperationImplementation({
        snapshot: editorEngine.snapshot,
        operation: {
          type: 'select',
          editor: editorEngine,
          at: {anchor: fieldPoint, focus: fieldPoint},
        },
      }),
    )

    expect(editorEngine.snapshot.context.selection).toEqual({
      anchor: {path: [{_key: 'k0'}, 'content'], offset: 0},
      focus: {path: [{_key: 'k0'}, 'content'], offset: 0},
      backward: false,
    })
    expect(editorEngine.snapshot.context.value).toEqual([
      {_type: 'callout', _key: 'k0', content: []},
    ])
  })
  test('Scenario: Moving backward and forward on an empty root keeps the root field point', async () => {
    const consoleError = vi.spyOn(console, 'error')
    onTestFinished(() => {
      consoleError.mockRestore()
    })
    const keyGenerator = createTestKeyGenerator()
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: textBlockDepthsSchemaDefinition,
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    const editorEngine = editorEngineRef.current!
    editorEngine.snapshot.context.value = []
    editorEngine.snapshot.context.selection = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    }
    editorEngine.forceRender?.()
    await vi.waitFor(() => {
      expect(editorEngine.domElement?.innerHTML).toEqual('')
    })

    editor.send({type: 'move.backward', distance: 1})
    editor.send({type: 'move.forward', distance: 1})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [], offset: 0},
        focus: {path: [], offset: 0},
        backward: false,
      })
      expect(editor.getSnapshot().context.value).toEqual([])
    })
    expect(consoleError.mock.calls).toEqual([])
  })

  test('Scenario: Pressing ArrowLeft and ArrowRight on an empty root keeps the root field point', async () => {
    const keyGenerator = createTestKeyGenerator()
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: textBlockDepthsSchemaDefinition,
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    const editorEngine = editorEngineRef.current!
    editorEngine.snapshot.context.value = []
    editorEngine.snapshot.context.selection = {
      anchor: {path: [], offset: 0},
      focus: {path: [], offset: 0},
      backward: false,
    }
    editorEngine.forceRender?.()
    await vi.waitFor(() => {
      expect(editorEngine.domElement?.innerHTML).toEqual('')
    })

    editor.send({type: 'focus'})
    await vi.waitFor(() => {
      expect(editorEngine.focused).toEqual(true)
    })

    const pageErrors: Array<string> = []
    const onError = (event: ErrorEvent) => pageErrors.push(event.message)
    window.addEventListener('error', onError)
    onTestFinished(() => {
      window.removeEventListener('error', onError)
    })

    await userEvent.keyboard('{ArrowLeft}')
    await userEvent.keyboard('{ArrowRight}')

    await vi.waitFor(() => {
      expect(pageErrors).toEqual([])
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [], offset: 0},
        focus: {path: [], offset: 0},
        backward: false,
      })
      expect(editor.getSnapshot().context.value).toEqual([])
    })
  })

  test('Scenario: Moving forward from an empty container field lands at the start of the next block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const value = [
      {
        _type: 'block',
        _key: fooBlockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
      },
      {_type: 'callout', _key: calloutKey, content: []},
      {
        _type: 'block',
        _key: barBlockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
      },
    ]
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: structuredClone(value),
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    const editorEngine = editorEngineRef.current!
    editorEngine.snapshot.context.value = structuredClone(value)
    editorEngine.snapshot.context.selection = {
      anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
      focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
      backward: false,
    }
    editorEngine.forceRender?.()
    await vi.waitFor(() => {
      const calloutElement = editorEngine.domElement?.querySelector(
        `[data-pt-path="${CSS.escape(serializePath([{_key: calloutKey}]))}"]`,
      )
      expect(calloutElement?.innerHTML).toEqual('')
    })

    editor.send({type: 'move.forward', distance: 1})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k3'}, 'children', {_key: 'k4'}], offset: 0},
        focus: {path: [{_key: 'k3'}, 'children', {_key: 'k4'}], offset: 0},
        backward: false,
      })
    })
  })

  test('Scenario: Moving backward from an empty container field lands at the end of the previous block', async () => {
    const keyGenerator = createTestKeyGenerator()
    const fooBlockKey = keyGenerator()
    const fooSpanKey = keyGenerator()
    const calloutKey = keyGenerator()
    const barBlockKey = keyGenerator()
    const barSpanKey = keyGenerator()
    const value = [
      {
        _type: 'block',
        _key: fooBlockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: fooSpanKey, text: 'foo', marks: []}],
      },
      {_type: 'callout', _key: calloutKey, content: []},
      {
        _type: 'block',
        _key: barBlockKey,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: barSpanKey, text: 'bar', marks: []}],
      },
    ]
    const editorEngineRef = React.createRef<PortableTextEditorEngine>()
    const {editor} = await createTestEditor({
      keyGenerator,
      schemaDefinition: textBlockDepthsSchemaDefinition,
      initialValue: structuredClone(value),
      children: (
        <>
          <NodePlugin nodes={textBlockDepthsContainers} />
          <InternalEditorEngineRefPlugin ref={editorEngineRef} />
        </>
      ),
    })

    const editorEngine = editorEngineRef.current!
    editorEngine.snapshot.context.value = structuredClone(value)
    editorEngine.snapshot.context.selection = {
      anchor: {path: [{_key: calloutKey}, 'content'], offset: 0},
      focus: {path: [{_key: calloutKey}, 'content'], offset: 0},
      backward: false,
    }
    editorEngine.forceRender?.()
    await vi.waitFor(() => {
      const calloutElement = editorEngine.domElement?.querySelector(
        `[data-pt-path="${CSS.escape(serializePath([{_key: calloutKey}]))}"]`,
      )
      expect(calloutElement?.innerHTML).toEqual('')
    })

    editor.send({type: 'move.backward', distance: 1})

    await vi.waitFor(() => {
      expect(editor.getSnapshot().context.selection).toEqual({
        anchor: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
        focus: {path: [{_key: 'k0'}, 'children', {_key: 'k1'}], offset: 3},
        backward: false,
      })
    })
  })
})

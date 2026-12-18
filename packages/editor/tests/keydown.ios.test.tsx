import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {afterAll, describe, expect, test, vi} from 'vitest'
import {cdp, server} from 'vitest/browser'
import type {BehaviorEvent} from '../src/behaviors'

const isChromium = server.browser === 'chromium'
const originalUserAgent = navigator.userAgent

if (isChromium) {
  // `IS_IOS` is read from `navigator.userAgent` when the engine module
  // loads, so the override has to land before the editor is imported.
  await cdp().send('Emulation.setUserAgentOverride', {
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  })
}

const {defineSchema} = await import('../src')
const {effect, forward} = await import('../src/behaviors/behavior.types.action')
const {defineBehavior} =
  await import('../src/behaviors/behavior.types.behavior')
const {BehaviorPlugin} = await import('../src/plugins/plugin.behavior')
const {createTestEditor} = await import('../src/test/vitest')

afterAll(async () => {
  if (isChromium) {
    await cdp().send('Emulation.setUserAgentOverride', {
      userAgent: originalUserAgent,
    })
  }
})

describe.skipIf(!isChromium)('Enter keydown on iOS', () => {
  test.fails('Scenario: Enter reported with Shift but no Shift keydown before it splits the block', async () => {
    const {editor, locator, consumerKeydowns, behaviorEvents} =
      await createEditorWithCaretAtEnd()

    dispatchKeydown(locator.element(), {key: 'Enter', shiftKey: true})
    dispatchBeforeInput(locator.element(), 'insertParagraph')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo\nB: |')
    })
    expect(consumerKeydowns).toEqual([{key: 'Enter', shiftKey: false}])
    expect(
      behaviorEvents.filter((event) => event.type === 'insert.soft break'),
    ).toEqual([])
  })

  test('Scenario: Enter right after a Shift keydown inserts a soft break', async () => {
    const {editor, locator, consumerKeydowns} =
      await createEditorWithCaretAtEnd()

    dispatchKeydown(locator.element(), {key: 'Shift', shiftKey: true})
    dispatchKeydown(locator.element(), {key: 'Enter', shiftKey: true})

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo\n|')
    })
    expect(consumerKeydowns).toEqual([
      {key: 'Shift', shiftKey: true},
      {key: 'Enter', shiftKey: true},
    ])
  })

  test.fails('Scenario: Enter reported with Shift after a Shift keydown, a blur and a refocus splits the block', async () => {
    const {editor, locator, consumerKeydowns, blurs} =
      await createEditorWithCaretAtEnd()

    await vi.waitFor(() => {
      expect(document.activeElement).toBe(locator.element())
    })
    dispatchKeydown(locator.element(), {key: 'Shift', shiftKey: true})
    await vi.waitFor(() => {
      if (blurs.length === 0) {
        locator
          .element()
          .dispatchEvent(new FocusEvent('focusout', {bubbles: true}))
      }
      expect(blurs).toEqual(['blur'])
    })
    dispatchKeydown(locator.element(), {key: 'Enter', shiftKey: true})
    dispatchBeforeInput(locator.element(), 'insertParagraph')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo\nB: |')
    })
    expect(consumerKeydowns).toEqual([
      {key: 'Shift', shiftKey: true},
      {key: 'Enter', shiftKey: false},
    ])
  })

  test.fails('Scenario: Enter after Shift and another key splits the block', async () => {
    const {editor, locator, consumerKeydowns} =
      await createEditorWithCaretAtEnd()

    dispatchKeydown(locator.element(), {key: 'Shift', shiftKey: true})
    dispatchKeydown(locator.element(), {key: 'a', shiftKey: true})
    dispatchKeydown(locator.element(), {key: 'Enter', shiftKey: true})
    dispatchBeforeInput(locator.element(), 'insertParagraph')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo\nB: |')
    })
    expect(consumerKeydowns).toEqual([
      {key: 'Shift', shiftKey: true},
      {key: 'Enter', shiftKey: false},
    ])
  })

  test.fails('Scenario: a legacy shift+enter hotkey does not fire on Enter reported with Shift but no Shift keydown', async () => {
    const {editor, locator, hotkeyCalls} = await createEditorWithCaretAtEnd()

    dispatchKeydown(locator.element(), {key: 'Enter', shiftKey: true})
    dispatchBeforeInput(locator.element(), 'insertParagraph')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo\nB: |')
    })
    expect(hotkeyCalls).toEqual([])
  })

  test('Scenario: a legacy shift+enter hotkey fires on Enter right after a Shift keydown', async () => {
    const {locator, hotkeyCalls} = await createEditorWithCaretAtEnd()

    dispatchKeydown(locator.element(), {key: 'Shift', shiftKey: true})
    dispatchKeydown(locator.element(), {key: 'Enter', shiftKey: true})

    expect(hotkeyCalls).toEqual([{key: 'Enter', shiftKey: true}])
  })

  test('Scenario: a held Shift+Enter keeps inserting soft breaks on repeat', async () => {
    const {editor, locator} = await createEditorWithCaretAtEnd()

    dispatchKeydown(locator.element(), {key: 'Shift', shiftKey: true})
    dispatchKeydown(locator.element(), {key: 'Enter', shiftKey: true})
    dispatchKeydown(locator.element(), {
      key: 'Enter',
      shiftKey: true,
      repeat: true,
    })
    dispatchKeydown(locator.element(), {
      key: 'Enter',
      shiftKey: true,
      repeat: true,
    })

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo\n\n\n|')
    })
  })
})

async function createEditorWithCaretAtEnd() {
  const blurs: Array<string> = []
  const hotkeyCalls: Array<{key: string; shiftKey: boolean}> = []
  const keyGenerator = createTestKeyGenerator()
  const consumerKeydowns: Array<{key: string; shiftKey: boolean}> = []
  const behaviorEvents: Array<BehaviorEvent> = []

  const {editor, locator} = await createTestEditor({
    keyGenerator,
    schemaDefinition: defineSchema({}),
    editableProps: {
      onBlur: () => {
        blurs.push('blur')
      },
      hotkeys: {
        custom: {
          'shift+enter': (event) => {
            if (event.nativeEvent instanceof KeyboardEvent) {
              hotkeyCalls.push({
                key: event.nativeEvent.key,
                shiftKey: event.nativeEvent.shiftKey,
              })
            }
          },
        },
      },
    },
    initialValue: [
      {
        _type: 'block',
        _key: keyGenerator(),
        children: [{_type: 'span', _key: keyGenerator(), text: 'foo'}],
      },
    ],
    children: (
      <BehaviorPlugin
        behaviors={[
          defineBehavior({
            on: 'keyboard.keydown',
            guard: ({event}) =>
              event.originEvent.key === 'Enter' ||
              event.originEvent.key === 'Shift',
            actions: [
              ({event}) => [
                effect(() => {
                  consumerKeydowns.push({
                    key: event.originEvent.key,
                    shiftKey: event.originEvent.shiftKey,
                  })
                }),
                forward(event),
              ],
            ],
          }),
          defineBehavior({
            on: '*',
            actions: [
              ({event}) => [
                effect(() => {
                  behaviorEvents.push(event)
                }),
                forward(event),
              ],
            ],
          }),
        ]}
      />
    ),
  })

  editor.send({type: 'focus'})
  editor.send({
    type: 'select',
    at: {
      anchor: {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
      },
      focus: {
        path: [{_key: 'k0'}, 'children', {_key: 'k1'}],
        offset: 3,
      },
    },
  })

  await vi.waitFor(() => {
    expect(editor.getSnapshot().context.selection?.focus.offset).toBe(3)
  })

  return {editor, locator, consumerKeydowns, behaviorEvents, hotkeyCalls, blurs}
}

function dispatchKeydown(
  element: Element,
  init: {key: string; shiftKey: boolean; repeat?: boolean},
) {
  element.dispatchEvent(
    new KeyboardEvent('keydown', {
      ...init,
      keyCode: init.key === 'Enter' ? 13 : init.key === 'Shift' ? 16 : 65,
      bubbles: true,
      cancelable: true,
    }),
  )
}

function dispatchBeforeInput(element: Element, inputType: string) {
  element.dispatchEvent(
    new InputEvent('beforeinput', {
      inputType,
      bubbles: true,
      cancelable: true,
    }),
  )
}

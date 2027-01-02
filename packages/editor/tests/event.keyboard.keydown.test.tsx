import {createTestKeyGenerator, toTextspec} from '@portabletext/test'
import {describe, expect, test, vi} from 'vitest'
import {userEvent} from 'vitest/browser'
import {defineSchema, type PortableTextEditableProps} from '../src'
import {execute, raise} from '../src/behaviors/behavior.types.action'
import {defineBehavior} from '../src/behaviors/behavior.types.behavior'
import {BehaviorPlugin} from '../src/plugins/plugin.behavior'
import {getNextBlock} from '../src/selectors/selector.get-next-block'
import {createTestEditor} from '../src/test/vitest'
import {getSelectionBeforeText} from '../test-utils/text-selection'

describe('event.keyboard.keydown', () => {
  test('Scenario: a shortcut uses the range selected just before keydown', async () => {
    const selections: string[] = []
    const {editor, editable, text} = await createKeyboardEditor({
      editableProps: {
        onKeyDown: () => {
          selections.push(toTextspec(editor.getSnapshot().context))
        },
      },
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'keyboard.keydown',
              guard: ({event}) => event.originEvent.key === 'b',
              actions: [
                ({snapshot}) => {
                  selections.push(toTextspec(snapshot.context))
                  return [
                    raise({type: 'decorator.toggle', decorator: 'strong'}),
                  ]
                },
              ],
            }),
          ]}
        />
      ),
    })

    document.getSelection()!.setBaseAndExtent(text, 0, text, 3)
    editable.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'b',
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      }),
    )

    expect(selections).toEqual(['B: ^foo|bar', 'B: ^foo|bar'])
    expect(toTextspec(editor.getSnapshot().context)).toEqual(
      'B: [strong:^foo|]bar',
    )
  })

  test.each([
    {operation: 'select', result: 'B: foo|bar'},
    {operation: 'insert.text', result: 'B: baz|foobar'},
  ])(
    'Scenario: keydown keeps the selection after $operation before rendering',
    async ({operation, result}) => {
      const selections: string[] = []
      const {editor, editable} = await createKeyboardEditor({
        editableProps: {
          onKeyDown: () => {
            selections.push(toTextspec(editor.getSnapshot().context))
          },
        },
      })
      if (operation === 'select') {
        editor.send({
          type: 'select',
          at: getSelectionBeforeText(editor.getSnapshot().context, 'bar'),
        })
      } else {
        editor.send({type: 'insert.text', text: 'baz'})
      }
      expect(document.getSelection()!.anchorOffset).toEqual(0)
      editable.dispatchEvent(
        new KeyboardEvent('keydown', {key: 'F2', bubbles: true}),
      )

      expect(selections).toEqual([result])
      await vi.waitFor(() => {
        expect(toTextspec(editor.getSnapshot().context)).toEqual(result)
        expect(document.getSelection()!.anchorOffset).toEqual(3)
      })
    },
  )

  test('Scenario: keydown keeps a selection made by the callback', async () => {
    const {editor, editable} = await createKeyboardEditor({
      editableProps: {
        onKeyDown: () => {
          editor.send({
            type: 'select',
            at: getSelectionBeforeText(editor.getSnapshot().context, 'bar'),
          })
        },
      },
    })
    editable.dispatchEvent(
      new KeyboardEvent('keydown', {key: 'F2', bubbles: true}),
    )

    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: foo|bar')
    await vi.waitFor(() => {
      expect(document.getSelection()!.anchorOffset).toEqual(3)
    })
  })

  test('Scenario: keydown keeps the editor selection when a nested input has focus', async () => {
    const {editor, editable} = await createKeyboardEditor({})
    const input = document.createElement('input')
    input.contentEditable = 'false'
    editable.append(input)
    input.focus()
    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Delete',
        bubbles: true,
        cancelable: true,
      }),
    )

    expect(document.activeElement).toBe(input)
    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |foobar')
  })

  const initialValue = [
    {
      _type: 'block',
      _key: 'k0',
      children: [
        {
          _type: 'span',
          _key: 'k1',
          text: 'foo',
        },
      ],
    },
    {
      _type: 'block',
      _key: 'k2',
      children: [
        {
          _type: 'span',
          _key: 'k3',
          text: 'bar',
        },
      ],
    },
    {
      _type: 'block',
      _key: 'k4',
      children: [
        {
          _type: 'span',
          _key: 'k5',
          text: 'baz',
        },
      ],
    },
  ]

  test('Scenario: `execute` overwrites the native event', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'keyboard.keydown',
              guard: ({snapshot, event}) => {
                if (event.originEvent.key !== 'ArrowDown') {
                  return false
                }

                const nextBlock = getNextBlock(snapshot)

                if (nextBlock) {
                  return {nextBlock}
                }

                return false
              },
              actions: [
                (_, {nextBlock}) => [
                  execute({
                    type: 'select',
                    at: {
                      anchor: {
                        path: nextBlock.path,
                        offset: 0,
                      },
                      focus: {
                        path: nextBlock.path,
                        offset: 0,
                      },
                    },
                  }),
                ],
              ],
            }),
          ]}
        />
      ),
      initialValue,
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: getSelectionBeforeText(editor.getSnapshot().context, 'foo'),
    })

    await vi.waitFor(() => {
      const selection = getSelectionBeforeText(
        editor.getSnapshot().context,
        'foo',
      )

      expect(editor.getSnapshot().context.selection).toEqual(selection)
    })

    await userEvent.keyboard('{ArrowDown}')

    await vi.waitFor(() => {
      const selection = getSelectionBeforeText(
        editor.getSnapshot().context,
        'bar',
      )

      expect(editor.getSnapshot().context.selection).toEqual(selection)
    })

    await userEvent.type(locator, 'new')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        ['B: foo', 'B: new|bar', 'B: baz'].join('\n'),
      )
    })
  })

  test('Scenario: `raise` overwrites the native event', async () => {
    const {editor, locator} = await createTestEditor({
      children: (
        <BehaviorPlugin
          behaviors={[
            defineBehavior({
              on: 'keyboard.keydown',
              guard: ({snapshot, event}) => {
                if (event.originEvent.key !== 'ArrowDown') {
                  return false
                }

                const nextBlock = getNextBlock(snapshot)

                if (nextBlock) {
                  return {nextBlock}
                }

                return false
              },
              actions: [
                (_, {nextBlock}) => [
                  raise({
                    type: 'select',
                    at: {
                      anchor: {
                        path: nextBlock.path,
                        offset: 0,
                      },
                      focus: {
                        path: nextBlock.path,
                        offset: 0,
                      },
                    },
                  }),
                ],
              ],
            }),
          ]}
        />
      ),
      initialValue,
    })

    await userEvent.click(locator)

    editor.send({
      type: 'select',
      at: getSelectionBeforeText(editor.getSnapshot().context, 'foo'),
    })

    await vi.waitFor(() => {
      const selection = getSelectionBeforeText(
        editor.getSnapshot().context,
        'foo',
      )

      expect(editor.getSnapshot().context.selection).toEqual(selection)
    })

    await userEvent.keyboard('{ArrowDown}')

    await vi.waitFor(() => {
      const selection = getSelectionBeforeText(
        editor.getSnapshot().context,
        'bar',
      )

      expect(editor.getSnapshot().context.selection).toEqual(selection)
    })

    await userEvent.type(locator, 'new')

    await vi.waitFor(() => {
      expect(toTextspec(editor.getSnapshot().context)).toEqual(
        ['B: foo', 'B: new|bar', 'B: baz'].join('\n'),
      )
    })
  })
})

async function createKeyboardEditor(options: {
  editableProps?: PortableTextEditableProps
  children?: React.ReactNode
}) {
  const keyGenerator = createTestKeyGenerator()
  const {editor, locator} = await createTestEditor({
    ...options,
    keyGenerator,
    schemaDefinition: defineSchema({decorators: [{name: 'strong'}]}),
    initialValue: [
      {
        _type: 'block',
        _key: keyGenerator(),
        children: [{_type: 'span', _key: keyGenerator(), text: 'foobar'}],
      },
    ],
  })
  const editable = locator.element()
  const text = editable.querySelector('[data-pt-text]')!.firstChild!
  editable.focus()
  document.getSelection()!.collapse(text, 0)
  await vi.waitFor(() => {
    expect(toTextspec(editor.getSnapshot().context)).toEqual('B: |foobar')
  })
  return {editor, editable, text}
}

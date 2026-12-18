import type {KeyboardEvent} from 'react'
import type {Editor} from '../engine/interfaces/editor'
import {isHotkey} from '../internal-utils/is-hotkey'
import type {HotkeyOptions} from '../types/options'
import type {EditorActor} from './editor-machine'
import type {PortableTextEditor} from './PortableTextEditor'

const reservedHotkeys = ['enter', 'tab', 'shift', 'delete', 'end']

/**
 * Perform legacy hotkeys. Simple `marks` hotkeys trigger `decorator.toggle`
 * events, while `custom` hotkeys have access to the deprecated
 * `PortableTextEditor` API.
 */
export function performHotkey({
  editorActor,
  editor,
  portableTextEditor,
  hotkeys,
  event,
  shiftKey,
}: {
  editor: Editor
  editorActor: EditorActor
  event: KeyboardEvent<HTMLDivElement>
  portableTextEditor: PortableTextEditor
  hotkeys: HotkeyOptions
  /**
   * Matched instead of `event.shiftKey`. Commands still receive `event`.
   */
  shiftKey: boolean
}) {
  if (editorActor.getSnapshot().matches({'edit mode': 'read only'})) {
    return
  }

  const hotkeyEvent = {
    key: event.nativeEvent.key,
    keyCode: event.nativeEvent.keyCode,
    altKey: event.nativeEvent.altKey,
    ctrlKey: event.nativeEvent.ctrlKey,
    metaKey: event.nativeEvent.metaKey,
    shiftKey,
  }

  Object.keys(hotkeys).forEach((cat) => {
    if (cat === 'marks') {
      for (const hotkey in hotkeys[cat]) {
        if (reservedHotkeys.includes(hotkey)) {
          throw new Error(`The hotkey ${hotkey} is reserved!`)
        }

        if (isHotkey(hotkey, hotkeyEvent)) {
          event.preventDefault()
          const possibleMark = hotkeys[cat]

          if (possibleMark) {
            const mark = possibleMark[hotkey]

            if (mark) {
              editorActor.send({
                type: 'behavior event',
                behaviorEvent: {
                  type: 'decorator.toggle',
                  decorator: mark,
                },
                editor,
              })
            }
          }
        }
      }
    }

    if (cat === 'custom') {
      for (const hotkey in hotkeys[cat]) {
        if (reservedHotkeys.includes(hotkey)) {
          throw new Error(`The hotkey ${hotkey} is reserved!`)
        }

        if (isHotkey(hotkey, hotkeyEvent)) {
          const possibleCommand = hotkeys[cat]

          if (possibleCommand) {
            const command = possibleCommand[hotkey]
            if (command) {
              command(event, portableTextEditor)
            }
          }
        }
      }
    }
  })
}

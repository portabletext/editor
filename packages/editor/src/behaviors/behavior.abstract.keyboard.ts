import {createKeyboardShortcut} from '@portabletext/keyboard-shortcuts'
import {isSpan} from '@portabletext/schema'
import {
  getEnclosingBlock,
  getLeaf,
  getSibling,
  getTextBlock,
  getBlock,
} from '@portabletext/traversal'
import {defaultKeyboardShortcuts} from '../editor/default-keyboard-shortcuts'
import {getFocusInlineObject} from '../selectors/selector.get-focus-inline-object'
import {getFocusTextBlock} from '../selectors/selector.get-focus-text-block'
import {isSelectionCollapsed} from '../selectors/selector.is-selection-collapsed'
import {isSelectionExpanded} from '../selectors/selector.is-selection-expanded'
import {getBlockEndPoint} from '../utils/util.get-block-end-point'
import {isEmptyTextBlock} from '../utils/util.is-empty-text-block'
import {raise} from './behavior.types.action'
import {defineBehavior} from './behavior.types.behavior'

const shiftLeft = createKeyboardShortcut({
  default: [
    {
      key: 'ArrowLeft',
      shift: true,
      meta: false,
      ctrl: false,
      alt: false,
    },
  ],
})

export const abstractKeyboardBehaviors = [
  /**
   * When Backspace is pressed on an inline object, the engine raises a
   * `delete.backward` event with `unit: 'block'`. This is wrong and this
   * Behavior adjusts that.
   */
  defineBehavior({
    on: 'keyboard.keydown',
    guard: ({snapshot, event}) =>
      defaultKeyboardShortcuts.backspace.guard(event.originEvent) &&
      isSelectionCollapsed(snapshot) &&
      getFocusInlineObject(snapshot),
    actions: [() => [raise({type: 'delete.backward', unit: 'character'})]],
  }),

  /**
   * When Delete is pressed on an inline object, the engine raises a
   * `delete.forward` event with `unit: 'block'`. This is wrong and this
   * Behavior adjusts that.
   */
  defineBehavior({
    on: 'keyboard.keydown',
    guard: ({snapshot, event}) =>
      defaultKeyboardShortcuts.delete.guard(event.originEvent) &&
      isSelectionCollapsed(snapshot) &&
      getFocusInlineObject(snapshot),
    actions: [() => [raise({type: 'delete.forward', unit: 'character'})]],
  }),

  defineBehavior({
    on: 'keyboard.keydown',
    guard: ({event}) =>
      defaultKeyboardShortcuts.deleteWord.backward.guard(event.originEvent),
    actions: [() => [raise({type: 'delete.backward', unit: 'word'})]],
  }),

  defineBehavior({
    on: 'keyboard.keydown',
    guard: ({event}) =>
      defaultKeyboardShortcuts.deleteWord.forward.guard(event.originEvent),
    actions: [() => [raise({type: 'delete.forward', unit: 'word'})]],
  }),

  /**
   * Allow raising an `insert.break` event when pressing Enter on an inline
   * object.
   */
  defineBehavior({
    on: 'keyboard.keydown',
    guard: ({snapshot, event}) =>
      defaultKeyboardShortcuts.break.guard(event.originEvent) &&
      isSelectionCollapsed(snapshot) &&
      getFocusInlineObject(snapshot),
    actions: [() => [raise({type: 'insert.break'})]],
  }),

  /**
   * On Firefox, Enter might collapse the selection. To mitigate this, we
   * `raise` an `insert.break` event manually.
   */
  defineBehavior({
    on: 'keyboard.keydown',
    guard: ({snapshot, event}) =>
      defaultKeyboardShortcuts.break.guard(event.originEvent) &&
      isSelectionExpanded(snapshot),
    actions: [() => [raise({type: 'insert.break'})]],
  }),

  /**
   * On WebKit, Shift+Enter results in an `insertParagraph` input event rather
   * than an `insertLineBreak` input event. This Behavior makes sure we catch
   * that `keyboard.keydown` event beforehand and raise an `insert.soft break` manually.
   */
  defineBehavior({
    on: 'keyboard.keydown',
    guard: ({event}) =>
      defaultKeyboardShortcuts.lineBreak.guard(event.originEvent),
    actions: [() => [raise({type: 'insert.soft break'})]],
  }),

  /**
   * Manual handling of undo shortcuts.
   */
  defineBehavior({
    on: 'keyboard.keydown',
    guard: ({event}) =>
      defaultKeyboardShortcuts.history.undo.guard(event.originEvent),
    actions: [() => [raise({type: 'history.undo'})]],
  }),

  /**
   * Manual handling of redo shortcuts.
   */
  defineBehavior({
    on: 'keyboard.keydown',
    guard: ({event}) =>
      defaultKeyboardShortcuts.history.redo.guard(event.originEvent),
    actions: [() => [raise({type: 'history.redo'})]],
  }),

  /**
   * Manual handling of select-all. The native gesture cannot be trusted to
   * build the range: chromium produces an already-collapsed range whenever a
   * non-editable element sits at either content edge of the editing host,
   * which any document starting or ending with a void block or a
   * chrome-bearing container render does. "Everything" is a model-level
   * statement, so the range is computed from the model instead of
   * round-tripping through the DOM selection.
   */
  defineBehavior({
    on: 'keyboard.keydown',
    guard: ({snapshot, event}) => {
      if (!defaultKeyboardShortcuts.selectAll.guard(event.originEvent)) {
        return false
      }

      const startLeaf = getLeaf(snapshot, [], {edge: 'start'})
      const endLeaf = getLeaf(snapshot, [], {edge: 'end'})
      const startBlock = startLeaf
        ? getEnclosingBlock(snapshot, startLeaf.path)
        : undefined
      const endBlock = endLeaf
        ? getEnclosingBlock(snapshot, endLeaf.path)
        : undefined

      if (!startBlock || !endBlock) {
        return false
      }

      // A container field can accept text blocks under more than one
      // name, so whether a block is a text block depends on its position,
      // not on a name a sub-schema derived from the field can carry.
      const startTextBlock = getTextBlock(snapshot, startBlock.path)
      const endTextBlock = getTextBlock(snapshot, endBlock.path)
      const firstChild = startTextBlock?.node.children.at(0)
      const lastChild = endTextBlock?.node.children.at(-1)

      return {
        anchor: firstChild
          ? {
              path: [...startBlock.path, 'children', {_key: firstChild._key}],
              offset: 0,
            }
          : {path: startBlock.path, offset: 0},
        focus: lastChild
          ? {
              path: [...endBlock.path, 'children', {_key: lastChild._key}],
              offset: isSpan(snapshot.context, lastChild)
                ? lastChild.text.length
                : 0,
            }
          : {path: endBlock.path, offset: 0},
      }
    },
    actions: [
      (_, {anchor, focus}) => [raise({type: 'select', at: {anchor, focus}})],
    ],
  }),

  /**
   * Fix edge case where Shift+ArrowLeft didn't reduce a selection hanging
   * onto an empty text block.
   */
  defineBehavior({
    on: 'keyboard.keydown',
    guard: ({snapshot, event}) => {
      if (!snapshot.context.selection || !shiftLeft.guard(event.originEvent)) {
        return false
      }

      const focusTextBlock = getFocusTextBlock(snapshot)

      if (!focusTextBlock) {
        return false
      }

      const previousSibling = getSibling(snapshot, focusTextBlock.path, {
        direction: 'backward',
      })

      if (!previousSibling) {
        return false
      }

      const previousBlock = getBlock(snapshot, previousSibling.path)

      if (!previousBlock) {
        return false
      }

      const hanging = snapshot.context.selection.focus.offset === 0

      if (hanging && isEmptyTextBlock(snapshot.context, focusTextBlock.node)) {
        return {
          previousBlock,
          selection: snapshot.context.selection,
        }
      }

      return false
    },
    actions: [
      ({snapshot}, {previousBlock, selection}) => [
        raise({
          type: 'select',
          at: {
            anchor: selection.anchor,
            focus: getBlockEndPoint({
              context: snapshot.context,
              block: previousBlock,
            }),
          },
        }),
      ],
    ],
  }),
]

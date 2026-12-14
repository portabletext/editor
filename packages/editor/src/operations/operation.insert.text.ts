import {
  getNode,
  getSibling,
  getSpan,
  isLeafObject,
} from '@portabletext/traversal'
import {isCollapsedRange} from '../engine/range/is-collapsed-range'
import {applySelect} from '../internal-utils/apply-selection'
import {
  getEmptyField,
  materializeEmptyField,
} from '../internal-utils/empty-field'
import type {OperationImplementation} from './operation.types'

export const insertTextOperationImplementation: OperationImplementation<
  'insert.text'
> = ({operation}) => {
  const {editor} = operation

  // Primitive form: caller provided explicit position. Apply directly without
  // touching selection.
  if (operation.at !== undefined && operation.offset !== undefined) {
    if (operation.text.length === 0) {
      return
    }

    operation.editor.apply({
      type: 'insert.text',
      path: operation.at,
      offset: operation.offset,
      text: operation.text,
    })

    return
  }

  // Caret form: resolve position from the current selection.
  const {selection} = editor.snapshot.context

  if (!selection || !isCollapsedRange(selection)) {
    return
  }

  let {path, offset} = selection.anchor

  const emptyField = getEmptyField(editor.snapshot, path)

  if (emptyField) {
    if (operation.text.length === 0) {
      return
    }
    // SPIKE: the first local edit at a field point inserts a real text block
    // into the field, in the same change as the text.
    const spanPath = materializeEmptyField(editor, emptyField)
    applySelect(editor, {path: spanPath, offset: 0})
    // SPIKE candidate (b): on Android the keyboard has already written this
    // text into the DOM itself. Writing it into the model too makes React
    // mount the field's new block with the text already in it, next to the
    // copy Chrome wrote, and Gboard then composes from past its own `ｋ` and
    // never converts (device run 48798908558). Create the block empty and
    // leave the native text standing: the composition's next update carries
    // the whole composed text and lands on the span normally, and
    // `redrawAndroidComposition` reconciles the leaf at `compositionend`,
    // the way it already does for a stored empty block.
    if (editor.androidComposition?.applying) {
      return
    }
    editor.apply({
      type: 'insert.text',
      path: spanPath,
      offset: 0,
      text: operation.text,
    })
    return
  }

  const nodeEntry = getNode(editor.snapshot, path)

  if (!nodeEntry) {
    return
  }

  // If the selection is at a non-span leaf (inline object or block object),
  // try to move to the adjacent span.
  if (isLeafObject(editor.snapshot, nodeEntry.path)) {
    const nextSibling = getSibling(editor.snapshot, nodeEntry.path, {
      direction: 'forward',
    })

    if (nextSibling) {
      const nextNodeEntry = getSpan(editor.snapshot, nextSibling.path)

      if (nextNodeEntry) {
        path = nextSibling.path
        offset = 0
        applySelect(editor, {path, offset})
      } else {
        return
      }
    } else {
      return
    }
  }

  if (operation.text.length > 0) {
    editor.apply({
      type: 'insert.text',
      path,
      offset,
      text: operation.text,
    })
  }
}

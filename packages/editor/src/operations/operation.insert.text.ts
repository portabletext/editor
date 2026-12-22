import {
  getNode,
  getSibling,
  getSpan,
  isLeafObject,
} from '@portabletext/traversal'
import {isCollapsedRange} from '../engine/range/is-collapsed-range'
import {applySelect} from '../internal-utils/apply-selection'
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

  // Text goes into a span. A caret on an empty field names the field, and
  // `getNode` resolves that path to the field's owner, which holds no text.
  if (!getSpan(editor.snapshot, path)) {
    return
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

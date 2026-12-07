import {isSpan, isTextBlock} from '@portabletext/schema'
import {isEdge} from '../engine/editor/is-edge'
import {isEnd} from '../engine/editor/is-end'
import {isStart} from '../engine/editor/is-start'
import {withoutNormalizing} from '../engine/editor/normalize'
import {rangeRef} from '../engine/editor/range-ref'
import {parentPath} from '../engine/path/parent-path'
import {isExpandedRange} from '../engine/range/is-expanded-range'
import {rangeEdges} from '../engine/range/range-edges'
import {rangeEnd} from '../engine/range/range-end'
import {rangeStart} from '../engine/range/range-start'
import {applyNodeProperties} from '../internal-utils/apply-node-properties'
import {applySelect, resolveSelection} from '../internal-utils/apply-selection'
import {applySplitNode} from '../internal-utils/apply-split-node'
import {getEmptyField} from '../internal-utils/empty-field'
import {getNodes} from '../traversal/get-nodes'
import {getParent} from '../traversal/get-parent'
import {getPathSubSchema} from '../traversal/get-path-sub-schema'
import {isInline} from '../traversal/is-inline'
import type {OperationImplementation} from './operation.types'

export const decoratorAddOperationImplementation: OperationImplementation<
  'decorator.add'
> = ({snapshot, operation}) => {
  const editor = operation.editor
  const mark = operation.decorator

  let at = operation.at
    ? resolveSelection(operation.editor, operation.at)
    : operation.editor.snapshot.context.selection

  if (!at) {
    // Unable to add decorator without a selection
    return
  }

  if (isExpandedRange(at)) {
    const ref = rangeRef(editor, at, {affinity: 'inward'})

    withoutNormalizing(editor, () => {
      const [start, end] = rangeEdges(at!, editor.snapshot.context)

      if (!isEdge(editor, end, end.path)) {
        applySplitNode(editor, end.path, end.offset)
      }

      if (!isEdge(editor, start, start.path)) {
        applySplitNode(editor, start.path, start.offset)
      }

      at = ref.unref()

      if (!at) {
        throw new Error('Unable to add decorator without a selection')
      }

      if (!operation.at) {
        applySelect(editor, at)
      }

      // Use new selection to find nodes to decorate
      const atStart = rangeStart(at, editor.snapshot.context)
      const atEnd = rangeEnd(at, editor.snapshot.context)
      const splitTextNodes = Array.from(
        getNodes(editor.snapshot, {
          from: atStart.path,
          to: atEnd.path,
          match: (node, path) =>
            isSpan({schema: editor.snapshot.context.schema}, node) &&
            isInline(editor.snapshot, path),
        }),
      )

      for (const {node, path: spanPath} of splitTextNodes) {
        if (!isSpan({schema: editor.snapshot.context.schema}, node)) {
          continue
        }

        // Skip edge spans where the selection doesn't include any text.
        // For empty spans (where isStart and isEnd are both true at offset 0),
        // the span is fully selected so we should not skip it.
        if (
          (isEnd(editor, atStart, spanPath) &&
            !isStart(editor, atStart, spanPath)) ||
          (isStart(editor, atEnd, spanPath) && !isEnd(editor, atEnd, spanPath))
        ) {
          continue
        }

        // The sub-schema at the block path is authoritative: skip spans
        // whose block doesn't declare this decorator.
        const blockPath = parentPath(spanPath)
        const subSchema = getPathSubSchema(snapshot, blockPath)
        if (
          !subSchema?.decorators.some((decorator) => decorator.name === mark)
        ) {
          continue
        }

        const marks = [
          ...(Array.isArray(node.marks) ? node.marks : []).filter(
            (eMark: string) => eMark !== mark,
          ),
          mark,
        ]
        applyNodeProperties(editor, {marks}, spanPath)
      }
    }) // end withoutNormalizing
  } else if (getEmptyField(editor.snapshot, at.focus.path)) {
    // SPIKE: a caret at a field point has no span to mark; the decorator
    // applies to the text the first edit inserts.
    editor.snapshot.decoratorState[mark] = true
  } else {
    const selectedSpan = Array.from(
      getNodes(editor.snapshot, {
        from: rangeStart(at, editor.snapshot.context).path,
        to: rangeEnd(at, editor.snapshot.context).path,
        match: (node, path) =>
          isSpan({schema: editor.snapshot.context.schema}, node) &&
          isInline(editor.snapshot, path),
      }),
    )?.at(0)

    if (!selectedSpan) {
      return
    }

    const blockEntry = getParent(snapshot, at.focus.path, {
      match: (node) => isTextBlock({schema: snapshot.context.schema}, node),
    })
    if (!blockEntry) {
      return
    }
    const {node: block, path: blockPath} = blockEntry

    // The sub-schema at the block path is authoritative: bail when the
    // block doesn't declare this decorator.
    const subSchema = getPathSubSchema(snapshot, blockPath)
    if (!subSchema?.decorators.some((decorator) => decorator.name === mark)) {
      return
    }

    const lonelyEmptySpan =
      block.children.length === 1 &&
      isSpan({schema: editor.snapshot.context.schema}, block.children[0]) &&
      block.children[0].text === ''
        ? block.children[0]
        : undefined

    if (lonelyEmptySpan) {
      const existingMarks = lonelyEmptySpan.marks ?? []
      const existingMarksWithoutDecorator = existingMarks.filter(
        (existingMark) => existingMark !== mark,
      )

      const newMarks =
        existingMarks.length === existingMarksWithoutDecorator.length
          ? [...existingMarks, mark]
          : existingMarksWithoutDecorator
      for (const {path: spanPath} of Array.from(
        getNodes(editor.snapshot, {
          at: blockPath,
          match: (node, path) =>
            isSpan({schema: editor.snapshot.context.schema}, node) &&
            isInline(editor.snapshot, path),
        }),
      )) {
        applyNodeProperties(editor, {marks: newMarks}, spanPath)
      }
    } else {
      editor.snapshot.decoratorState[mark] = true
    }
  }

  if (editor.snapshot.context.selection) {
    // Reselect
    const selection = editor.snapshot.context.selection
    editor.snapshot.context.selection = {...selection}
  }
}

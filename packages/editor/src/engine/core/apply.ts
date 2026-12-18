import type {PortableTextSpan} from '@portabletext/schema'
import {getSibling, getSpan, pathEquals} from '@portabletext/traversal'
import {getDirtyPaths} from '../../paths/get-dirty-paths'
import {normalize} from '../editor/normalize'
import type {Editor} from '../interfaces/editor'
import {parentPath} from '../path/parent-path'
import {isCollapsedRange} from '../range/is-collapsed-range'
import type {WithEditorFirstArg} from '../utils/types'
import {applyOperation} from './apply-operation'
import {assertChangeOpen, getChangePosition, recordApply} from './change'
import {maintainIndexMaps} from './maintain-index-maps'
import {createOperationEvent, emitOperationEvent} from './operation-channel'
import {resolveOperationTarget} from './operation-target'
import {repairValidity} from './repair-validity'
import {deliverSteps} from './step-channel'
import {updateDirtyPaths} from './update-dirty-paths'

export const apply: WithEditorFirstArg<Editor['apply']> = (editor, op) => {
  assertChangeOpen(editor, op)

  const target = resolveOperationTarget(editor, op)

  if (!target) {
    // The operation addresses nothing, so it changes nothing: no listener,
    // ref, patch or change entry sees it.
    return false
  }

  const operationEvent = createOperationEvent(editor, op)
  const changePosition = getChangePosition(editor)

  emitOperationEvent(editor.operationListeners.before, operationEvent)

  // Apply the operation to the tree first, so that getDirtyPaths
  // reads the final op.node._key (apply-operation may re-key nodes to
  // resolve duplicate keys, mutating op.node in place).
  const steps = applyOperation(editor, op, target)

  // Before step listeners and normalization read them, so a lookup or a
  // duplicate-key check made from either sees the document this operation
  // wrote.
  maintainIndexMaps(editor, op, operationEvent.beforeValue)

  // Before normalization, so repair operations map positions that already
  // followed this operation.
  deliverSteps(editor, op, steps, operationEvent.beforeValue)

  const dirtyPaths = getDirtyPaths(editor.snapshot.context, op)
  updateDirtyPaths(editor, dirtyPaths)

  editor.operations.push(op)

  normalize(editor, {
    operation: op,
  })

  // Clear any formats applied to the cursor if the selection changes.
  if (op.type === 'set.selection') {
    if (
      op.properties &&
      op.newProperties &&
      op.properties.anchor &&
      op.properties.focus &&
      op.newProperties.anchor &&
      op.newProperties.focus
    ) {
      const previousSelectionIsCollapsed = isCollapsedRange({
        anchor: op.properties.anchor,
        focus: op.properties.focus,
      })
      const newSelectionIsCollapsed = isCollapsedRange({
        anchor: op.newProperties.anchor,
        focus: op.newProperties.focus,
      })

      if (previousSelectionIsCollapsed && newSelectionIsCollapsed) {
        const focusSpanEntry = getSpan(
          editor.snapshot,
          op.properties.focus.path,
        )
        const focusSpan: PortableTextSpan | undefined = focusSpanEntry?.node
        const newFocusSpanEntry = getSpan(
          editor.snapshot,
          op.newProperties.focus.path,
        )
        const newFocusSpan: PortableTextSpan | undefined =
          newFocusSpanEntry?.node

        // In the case of a collapsed selection moving to another collapsed
        // selection, we only want to clear the decorator state if the
        // caret is visually moving to a different span.
        let movedToNextSpan = false
        let movedToPreviousSpan = false

        if (
          focusSpan &&
          newFocusSpan &&
          pathEquals(
            parentPath(op.properties.focus.path),
            parentPath(op.newProperties.focus.path),
          )
        ) {
          const nextSibling = getSibling(
            editor.snapshot,
            op.properties.focus.path,
            {
              direction: 'forward',
            },
          )
          const previousSibling = getSibling(
            editor.snapshot,
            op.properties.focus.path,
            {
              direction: 'backward',
            },
          )

          movedToNextSpan =
            nextSibling !== undefined &&
            pathEquals(nextSibling.path, op.newProperties.focus.path) &&
            focusSpan.text.length === op.properties.focus.offset &&
            op.newProperties.focus.offset === 0

          movedToPreviousSpan =
            previousSibling !== undefined &&
            pathEquals(previousSibling.path, op.newProperties.focus.path) &&
            op.properties.focus.offset === 0 &&
            newFocusSpan.text.length === op.newProperties.focus.offset
        }

        if (!movedToNextSpan && !movedToPreviousSpan) {
          editor.snapshot.decoratorState = {}
        }
      }
    } else {
      // In any other case, we want to clear the decorator state.
      editor.snapshot.decoratorState = {}
    }
  }

  if (!editor.flushing) {
    editor.flushing = true

    Promise.resolve().then(() => {
      editor.flushing = false
      editor.onChange({operation: op})
      editor.operations = []
    })
  }

  recordApply(editor, operationEvent, changePosition)
  // Emitted last so that, when normalization fixes re-enter `apply`, a fix
  // operation's `after` listeners run before the triggering operation's.
  emitOperationEvent(editor.operationListeners.after, operationEvent)

  // After this operation's listeners, so that history and patch generation
  // record it ahead of its repairs, in the order a deferred normalization
  // produces them. Before the next operation of a Behavior group, which runs
  // with normalization off.
  repairValidity(editor, {operation: op, target, dirtyPaths})

  return true
}

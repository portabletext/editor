import {pathEquals} from '@portabletext/traversal'
import type {Range} from '../engine/interfaces/range'
import {
  record,
  type History,
  type HistoryEntry,
  type HistoryOperation,
} from '../history'

export function recordUndoStep({
  history,
  op,
  currentUndoStepId,
  previousUndoStepId,
  operationsInProgress,
  isInNormalization,
  selectionBeforeApply,
}: {
  history: History
  op: HistoryOperation
  currentUndoStepId: string | undefined
  previousUndoStepId: string | undefined
  /** Snapshots of pre-apply editor state — volatile during apply. */
  operationsInProgress: boolean
  isInNormalization: boolean
  selectionBeforeApply: Range | null
}): void {
  const lastStep = history.undos.at(-1)
  const merge = shouldMergeIntoLastStep({
    lastStep,
    op,
    currentUndoStepId,
    previousUndoStepId,
    operationsInProgress,
    isInNormalization,
  })
  const operations: Array<HistoryOperation> =
    merge || selectionBeforeApply === null
      ? [op]
      : [
          {
            type: 'set.selection',
            properties: {...selectionBeforeApply},
            newProperties: {...selectionBeforeApply},
          },
          op,
        ]

  record(history, {operations, timestamp: new Date()}, {merge})
}

function shouldMergeIntoLastStep({
  lastStep,
  op,
  currentUndoStepId,
  previousUndoStepId,
  operationsInProgress,
  isInNormalization,
}: {
  lastStep: HistoryEntry | undefined
  op: HistoryOperation
  currentUndoStepId: string | undefined
  previousUndoStepId: string | undefined
  operationsInProgress: boolean
  isInNormalization: boolean
}): boolean {
  if (!lastStep) {
    return false
  }

  if (operationsInProgress) {
    // The editor had operations in progress when apply started.
    return currentUndoStepId === previousUndoStepId || isInNormalization
  }

  if (
    op.type === 'set.selection' &&
    currentUndoStepId === undefined &&
    previousUndoStepId !== undefined
  ) {
    // Selecting without undo step ID
    return true
  }

  if (
    op.type === 'set.selection' &&
    currentUndoStepId !== undefined &&
    previousUndoStepId !== undefined &&
    previousUndoStepId !== currentUndoStepId
  ) {
    // Selecting with different undo step ID
    return true
  }

  // Handle case when both IDs are undefined
  if (currentUndoStepId === undefined && previousUndoStepId === undefined) {
    if (op.type === 'set.selection') {
      return true
    }

    const lastOp = lastStep.operations.at(-1)

    if (
      lastOp &&
      op.type === 'insert.text' &&
      lastOp.type === 'insert.text' &&
      op.offset === lastOp.offset + lastOp.text.length &&
      pathEquals(op.path, lastOp.path) &&
      op.text !== ' '
    ) {
      return true
    }

    if (
      lastOp &&
      op.type === 'remove.text' &&
      lastOp.type === 'remove.text' &&
      op.offset + op.text.length === lastOp.offset &&
      pathEquals(op.path, lastOp.path)
    ) {
      return true
    }

    return false
  }

  // Handle case when both IDs are defined but different (e.g., consecutive
  // forwarded insert.text events where each send gets a unique ID)
  if (
    currentUndoStepId !== undefined &&
    previousUndoStepId !== undefined &&
    currentUndoStepId !== previousUndoStepId
  ) {
    const lastOp = lastStep.operations.at(-1)

    if (
      lastOp &&
      op.type === 'insert.text' &&
      lastOp.type === 'insert.text' &&
      op.offset === lastOp.offset + lastOp.text.length &&
      pathEquals(op.path, lastOp.path) &&
      op.text !== ' '
    ) {
      return true
    }

    if (
      lastOp &&
      op.type === 'remove.text' &&
      lastOp.type === 'remove.text' &&
      op.offset + op.text.length === lastOp.offset &&
      pathEquals(op.path, lastOp.path)
    ) {
      return true
    }
  }

  // Asymmetric on purpose — the reverse direction (current defined, previous
  // undefined) signals an intentional undo step boundary and stays unmerged.
  if (currentUndoStepId === undefined && previousUndoStepId !== undefined) {
    const lastOp = lastStep.operations.at(-1)

    if (
      lastOp &&
      op.type === 'insert.text' &&
      lastOp.type === 'insert.text' &&
      op.offset === lastOp.offset + lastOp.text.length &&
      pathEquals(op.path, lastOp.path) &&
      op.text !== ' '
    ) {
      return true
    }
  }

  return false
}

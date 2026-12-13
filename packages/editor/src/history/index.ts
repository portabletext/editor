import type {Patch} from '@portabletext/patches'
import type {EditorSnapshot} from '../editor/editor-snapshot'
import type {
  EngineOperation,
  InsertOperation,
} from '../engine/interfaces/operation'
import {transformOperation} from './transform-operation'

export type HistoryOperation =
  | Exclude<EngineOperation, InsertOperation>
  | (InsertOperation & {patching?: false})

export type HistoryEntry = {
  operations: Array<HistoryOperation>
}

export type History = {
  undos: Array<HistoryEntry>
  redos: Array<HistoryEntry>
}

export const UNDO_STEP_LIMIT = 1000

export function createHistory(): History {
  return {undos: [], redos: []}
}

export function record(
  history: History,
  entry: HistoryEntry,
  options: {merge: boolean},
): void {
  if (
    history.redos.length > 0 &&
    entry.operations.some((operation) => operation.type !== 'set.selection')
  ) {
    history.redos = []
  }

  const lastUndo = history.undos.at(-1)

  if (options.merge && lastUndo) {
    lastUndo.operations.push(...entry.operations)
  } else {
    history.undos.push(entry)
  }

  while (history.undos.length > UNDO_STEP_LIMIT) {
    history.undos.shift()
  }
}

/**
 * Rebases both stacks onto one remote patch, in place like {@link record}.
 * A step the patch leaves nothing of is removed: another writer has since
 * replaced everything it described, so undoing or redoing it is neither
 * possible nor what a press would ask for.
 *
 * `snapshot` is the value the patch left behind, which is where the step
 * operations have to land.
 */
export function rebase(
  history: History,
  patch: Patch,
  snapshot: EditorSnapshot,
): void {
  rebaseEntries(history.undos, patch, snapshot)
  rebaseEntries(history.redos, patch, snapshot)
}

/**
 * Undoes the newest step. `apply` returning `false` means the step could
 * not be undone, and both stacks stay as they were.
 */
export function undo(
  getHistory: () => History,
  apply: (operations: ReadonlyArray<HistoryOperation>) => void | false,
): void {
  const entry = getHistory().undos.at(-1)

  if (!entry || entry.operations.length === 0) {
    return
  }

  if (apply(entry.operations) === false) {
    return
  }

  moveEntry(entry, getHistory().undos, getHistory().redos)
}

/**
 * Redoes the newest undone step, like {@link undo} in reverse.
 */
export function redo(
  getHistory: () => History,
  apply: (operations: ReadonlyArray<HistoryOperation>) => void | false,
): void {
  const entry = getHistory().redos.at(-1)

  if (!entry || entry.operations.length === 0) {
    return
  }

  if (apply(entry.operations) === false) {
    return
  }

  moveEntry(entry, getHistory().redos, getHistory().undos)
}

/**
 * Moves a replayed entry between the stacks. `apply` can leave either stack
 * changed: a remote patch arriving while it ran rebases both, and a repair
 * it normalized records onto `undos`. So the entry is taken out by
 * identity rather than by position, and only if it is still there, since
 * {@link record} clearing `redos` replaces that array without the entry
 * going missing. An entry {@link rebase} emptied has nothing left to
 * replay and is dropped instead of moved.
 */
function moveEntry(
  entry: HistoryEntry,
  from: Array<HistoryEntry>,
  to: Array<HistoryEntry>,
): void {
  const index = from.indexOf(entry)

  if (index !== -1) {
    from.splice(index, 1)
  }

  if (entry.operations.length > 0) {
    to.push(entry)
  }
}

function rebaseEntries(
  entries: Array<HistoryEntry>,
  patch: Patch,
  snapshot: EditorSnapshot,
): void {
  let keptCount = 0

  for (const entry of entries) {
    const changedContent = entry.operations.some(isContentOperation)
    entry.operations = entry.operations.flatMap((operation) =>
      transformOperation(snapshot, patch, operation),
    )

    // A step that changed content and has none of it left would only move
    // the caret back, so it goes like an empty one. Its operations are
    // cleared too, so an undo or redo replaying it right now drops it
    // instead of moving it to the other stack.
    if (
      entry.operations.length > 0 &&
      (!changedContent || entry.operations.some(isContentOperation))
    ) {
      entries[keptCount] = entry
      keptCount++
    } else {
      entry.operations = []
    }
  }

  entries.length = keptCount
}

function isContentOperation(operation: HistoryOperation): boolean {
  return operation.type !== 'set.selection'
}

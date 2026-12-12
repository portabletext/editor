import type {
  EngineOperation,
  InsertOperation,
} from '../engine/interfaces/operation'

export type HistoryOperation =
  | Exclude<EngineOperation, InsertOperation>
  | (InsertOperation & {patching?: false})

export type HistoryEntry = {
  operations: Array<HistoryOperation>
  timestamp: Date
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

export function undo(
  getHistory: () => History,
  apply: (entry: HistoryEntry) => void | false,
): void {
  const entry = getHistory().undos.at(-1)

  if (!entry || entry.operations.length === 0) {
    return
  }

  if (apply(entry) === false) {
    return
  }
  getHistory().redos.push(entry)
  getHistory().undos.pop()
}

export function redo(
  getHistory: () => History,
  apply: (entry: HistoryEntry) => void | false,
): void {
  const entry = getHistory().redos.at(-1)

  if (!entry || entry.operations.length === 0) {
    return
  }

  if (apply(entry) === false) {
    return
  }
  getHistory().undos.push(entry)
  getHistory().redos.pop()
}

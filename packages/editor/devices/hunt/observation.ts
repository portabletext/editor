/**
 * What the hunt page reports through `getState` at every boundary. The page builds it, the oracle
 * reads it. `model` is `null` on the plain contenteditable control, which has no model.
 */
export type Caret = {block: number; offset: number}

export type Selection = {anchor: Caret; focus: Caret}

export type Observation = {
  mount: 'editor' | 'control'
  /** The page action that ran last. Keyboard steps do not change it. */
  lastAction: string
  /** `true` when the last action was `settle` and the page stopped changing before its deadline. */
  settled: boolean
  composing: boolean
  model: null | {
    blocks: Array<{text: string}>
    selection: Selection | null
  }
  dom: {
    blocks: Array<{text: string; softBreaks: number}>
    selection: Selection | null
  }
  errors: Array<string>
  remoteLog: Array<{
    operation: string
    applied: boolean
    composing: boolean
    compositionText: string | null
    detail: string
  }>
}

export function isObservation(value: unknown): value is Observation {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  return (
    'mount' in value &&
    (value.mount === 'editor' || value.mount === 'control') &&
    'lastAction' in value &&
    typeof value.lastAction === 'string' &&
    'settled' in value &&
    typeof value.settled === 'boolean' &&
    'model' in value &&
    'dom' in value &&
    typeof value.dom === 'object' &&
    value.dom !== null &&
    'blocks' in value.dom &&
    Array.isArray(value.dom.blocks) &&
    'errors' in value &&
    Array.isArray(value.errors)
  )
}

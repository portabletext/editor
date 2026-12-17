import type {Editor} from '../interfaces/editor'
import type {EngineOperation} from '../interfaces/operation'
import {PathRef} from '../interfaces/path-ref'
import {PointRef} from '../interfaces/point-ref'
import {pointEquals} from '../point/point-equals'
import type {Step} from '../point/step-mapper'
import {mapRangeRefThroughSteps} from '../range-ref/map-range-ref'
import {mapSelectionThroughSteps} from '../range/map-range'

/**
 * What a step listener reads: the operation just written, the steps it
 * produced (empty when it moved no position), and the document just
 * before it, for anything that needs the old document order.
 */
export type StepEvent = {
  operation: EngineOperation
  steps: ReadonlyArray<Step>
  beforeValue: Editor['snapshot']['context']['value']
}

export type StepListener = (event: StepEvent) => void

/**
 * Listen to the steps every applied primitive operation produces,
 * delivered once the operation has written the document and before
 * normalization runs. Listeners run synchronously, in subscription order,
 * after the editor's own refs and selection have been mapped, for every
 * operation, including one that produced no steps.
 */
export function subscribeToSteps(
  editor: Editor,
  listener: StepListener,
): () => void {
  editor.stepListeners = [...editor.stepListeners, listener]

  return () => {
    editor.stepListeners = editor.stepListeners.filter(
      (candidate) => candidate !== listener,
    )
  }
}

/**
 * Map every position the editor tracks through the steps `operation`
 * produced: path, point and range refs (no fallback, so a removed position
 * ends its ref), the selection (falling back to a removal's nearest
 * point), and then every step listener.
 *
 * Inside a step suppression frame (see `withoutStepDelivery`) refs are not
 * mapped: the caller maps them itself.
 */
export function deliverSteps(
  editor: Editor,
  operation: EngineOperation,
  steps: ReadonlyArray<Step>,
  beforeValue: Editor['snapshot']['context']['value'],
): void {
  if (steps.length > 0) {
    if (editor.stepSuppressionDepth === 0) {
      for (const ref of editor.pathRefs) {
        PathRef.transform(ref, steps)
      }

      for (const ref of editor.pointRefs) {
        PointRef.transform(ref, steps)
      }

      for (const ref of editor.rangeRefs) {
        mapRangeRefThroughSteps(ref, steps, {value: beforeValue})
      }
    }

    const selection = editor.snapshot.context.selection

    if (selection) {
      const mapped = mapSelectionThroughSteps(
        selection,
        steps,
        editor.snapshot.context,
      )

      // A text replacement maps a point away and back to an equal value.
      // Keeping the old object lets reference-based selection dedup see no
      // change.
      editor.snapshot.context.selection =
        mapped !== null &&
        mapped.backward === selection.backward &&
        pointEquals(mapped.anchor, selection.anchor) &&
        pointEquals(mapped.focus, selection.focus)
          ? selection
          : mapped
    }
  }

  const listeners = editor.stepListeners
  const event: StepEvent = {operation, steps, beforeValue}

  for (let index = 0; index < listeners.length; index++) {
    listeners[index]?.(event)
  }
}

/**
 * Run `fn` without mapping refs through the steps it produces. Span text
 * split and merge apply their primitive pieces in here: the pieces would
 * map refs as a removal and an insertion, so the helpers map refs with
 * text split and merge semantics themselves. Frames nest. Close the frame
 * before normalization runs, so repair operations map refs normally.
 */
export function withoutStepDelivery(editor: Editor, fn: () => void): void {
  editor.stepSuppressionDepth++

  try {
    fn()
  } finally {
    editor.stepSuppressionDepth--
  }
}

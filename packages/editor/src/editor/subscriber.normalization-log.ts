import {isInNormalization} from '../engine/core/apply-context'
import {subscribeToOperations} from '../engine/core/operation-channel'
import {debug} from '../internal-utils/debug'
import {safeStringify} from '../internal-utils/safe-json'
import type {PortableTextEditorEngine} from '../types/editor-engine'

/**
 * Logs the operations normalization applies. Only subscribed when
 * normalization debugging is on (resolved once at module init), keeping the
 * per-operation `before` phase free of debug-only listeners in production.
 */
export function subscribeNormalizationLog(
  editor: PortableTextEditorEngine,
): () => void {
  if (!debug.normalization.enabled) {
    return () => {}
  }

  return subscribeToOperations(
    editor,
    (event) => {
      if (isInNormalization(event.context)) {
        debug.normalization(
          `((engine operation))\n${safeStringify(event.operation, 2)}`,
        )
      }
    },
    {phase: 'before'},
  )
}

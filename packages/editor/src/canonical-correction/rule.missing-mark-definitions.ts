import {isTextBlockAt} from '../caret-correction/node-kinds'
import {setNodePropertyCorrection} from './set-node-property'
import type {
  CanonicalContext,
  CanonicalCorrection,
  CanonicalNodeEntry,
} from './types'

export function getMissingMarkDefinitionsCorrection(
  _context: CanonicalContext,
  entry: CanonicalNodeEntry,
): CanonicalCorrection | undefined {
  if (
    !isTextBlockAt(entry.kind, entry.node) ||
    Array.isArray(entry.node.markDefs)
  ) {
    return undefined
  }

  return setNodePropertyCorrection(
    'missing-mark-definitions',
    entry.path,
    'markDefs',
    [],
  )
}

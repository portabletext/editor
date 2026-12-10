import {isSpan} from '@portabletext/schema'
import {setNodePropertyCorrection} from './set-node-property'
import type {
  CanonicalContext,
  CanonicalCorrection,
  CanonicalNodeEntry,
} from './types'

export function getMissingMarksCorrection(
  context: CanonicalContext,
  entry: CanonicalNodeEntry,
): CanonicalCorrection | undefined {
  if (
    entry.kind !== 'span' ||
    !isSpan({schema: context.schema}, entry.node) ||
    Array.isArray(entry.node.marks)
  ) {
    return undefined
  }

  return setNodePropertyCorrection('missing-marks', entry.path, 'marks', [])
}

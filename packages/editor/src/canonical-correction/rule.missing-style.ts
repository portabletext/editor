import {isTextBlockAt} from '../caret-correction/node-kinds'
import {setNodePropertyCorrection} from './set-node-property'
import type {
  CanonicalContext,
  CanonicalCorrection,
  CanonicalEntry,
} from './types'

export function getMissingStyleCorrection(
  _context: CanonicalContext,
  entry: CanonicalEntry,
): CanonicalCorrection | undefined {
  if (
    !isTextBlockAt(entry.kind, entry.node) ||
    typeof entry.node.style !== 'undefined'
  ) {
    return undefined
  }

  const defaultStyle = entry.defaultStyle()
  return defaultStyle
    ? setNodePropertyCorrection(
        'missing-style',
        entry.path,
        'style',
        defaultStyle,
      )
    : undefined
}

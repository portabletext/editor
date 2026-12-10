import type {PortableTextObject} from '@portabletext/schema'
import {isTextBlockAt} from '../caret-correction/node-kinds'
import {setNodePropertyCorrection} from './set-node-property'
import type {
  CanonicalContext,
  CanonicalCorrection,
  CanonicalNodeEntry,
} from './types'

export function getDuplicateMarkDefinitionsCorrection(
  _context: CanonicalContext,
  entry: CanonicalNodeEntry,
): CanonicalCorrection | undefined {
  if (!isTextBlockAt(entry.kind, entry.node)) {
    return undefined
  }

  const markDefs = entry.node.markDefs ?? []
  const markDefKeys = new Set<string>()
  const newMarkDefs: Array<PortableTextObject> = []
  for (const markDef of markDefs) {
    if (!markDefKeys.has(markDef._key)) {
      markDefKeys.add(markDef._key)
      newMarkDefs.push(markDef)
    }
  }

  return markDefs.length === newMarkDefs.length
    ? undefined
    : setNodePropertyCorrection(
        'duplicate-mark-definitions',
        entry.path,
        'markDefs',
        newMarkDefs,
      )
}

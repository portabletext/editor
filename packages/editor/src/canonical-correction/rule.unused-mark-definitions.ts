import {isSpan} from '@portabletext/schema'
import {hasChildren, isTextBlockAt} from '../caret-correction/node-kinds'
import {isEqualMarkDefs} from '../internal-utils/equality'
import {setNodePropertyCorrection} from './set-node-property'
import type {
  CanonicalContext,
  CanonicalCorrection,
  CanonicalNodeEntry,
} from './types'

export function getUnusedMarkDefinitionsCorrection(
  context: CanonicalContext,
  entry: CanonicalNodeEntry,
): CanonicalCorrection | undefined {
  if (!isTextBlockAt(entry.kind, entry.node) || !hasChildren(entry.node)) {
    return undefined
  }

  const node = entry.node
  const newMarkDefs = (node.markDefs || []).filter((markDef) =>
    node.children.find(
      (child) =>
        isSpan({schema: context.schema}, child) &&
        Array.isArray(child.marks) &&
        child.marks.includes(markDef._key),
    ),
  )

  return node.markDefs && !isEqualMarkDefs(newMarkDefs, node.markDefs)
    ? setNodePropertyCorrection(
        'unused-mark-definitions',
        entry.path,
        'markDefs',
        newMarkDefs,
      )
    : undefined
}

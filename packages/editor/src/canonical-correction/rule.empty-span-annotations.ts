import {isSpan, type PortableTextTextBlock} from '@portabletext/schema'
import {setNodePropertyCorrection} from './set-node-property'
import type {
  CanonicalContext,
  CanonicalCorrection,
  CanonicalNodeEntry,
} from './types'

export function getEmptySpanAnnotationsCorrection(
  context: CanonicalContext,
  entry: CanonicalNodeEntry,
): CanonicalCorrection | undefined {
  // Only a text block's children are spans, so the kind vouches for the
  // parent as well as the node.
  if (entry.kind !== 'span' || !isSpan({schema: context.schema}, entry.node)) {
    return undefined
  }

  const block = entry.parent?.node as PortableTextTextBlock | undefined
  // An unresolved mark might be a decorator in a collaborator's schema.
  const annotations = entry.node.marks?.filter((mark) =>
    block?.markDefs?.some((markDef) => markDef._key === mark),
  )
  if (entry.node.text !== '' || !annotations || annotations.length === 0) {
    return undefined
  }

  return setNodePropertyCorrection(
    'empty-span-annotations',
    entry.path,
    'marks',
    entry.node.marks?.filter((mark) => !annotations.includes(mark)),
  )
}

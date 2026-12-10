import type {Schema} from '@portabletext/schema'
import type {NodeKind} from '@portabletext/traversal'
import type {CorrectionEntry} from '../caret-correction/correction-entry'
import type {Path} from '../types/paths'

export type CanonicalCorrection =
  | {
      rule: CanonicalRule
      type: 'set'
      path: Path
      value: unknown
    }
  | {rule: CanonicalRule; type: 'unset'; path: Path}
  | {rule: CanonicalRule; type: 'merge'; path: Path; position: number}

export type CanonicalRule =
  | 'merge-spans-same-marks'
  | 'missing-mark-definitions'
  | 'missing-style'
  | 'missing-marks'
  | 'empty-span-annotations'
  | 'duplicate-mark-definitions'
  | 'unused-mark-definitions'
  | 'adjacent-spans'

/**
 * A node to canonicalize. `kind` is resolved for the node's position, so a
 * text block a container field renames is a `text block` here even though
 * the root-schema predicates reject it.
 *
 * A span's own `_type` is the schema's span name wherever it sits — no
 * field renames it — so the rules still judge children with `isSpan`.
 */
export type CanonicalNodeEntry = CorrectionEntry & {
  kind: NodeKind | undefined
}

export type CanonicalEntry = CanonicalNodeEntry & {
  defaultStyle: () => string | undefined
}

export type CanonicalContext = {
  schema: Schema
}

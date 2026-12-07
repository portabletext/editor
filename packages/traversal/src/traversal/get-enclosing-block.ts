// Keep in sync with `packages/editor/src/traversal/get-enclosing-block.ts`.
import type {PortableTextBlock} from '@portabletext/schema'
import type {Path} from '../engine/interfaces/path'
import {isNonArrayObject} from '../utils/is-non-array-object'
import {ancestorEntries} from './get-ancestors'
import type {TraversalSnapshot} from './traversal-snapshot'
import {walkPath} from './walk-path'

/**
 * Walk up from a path to find the nearest enclosing block.
 *
 * Returns the node at the path if it is a block, otherwise the first ancestor
 * that is a block. Works at any depth — inside a container this returns the
 * container-internal block, not the outer container.
 *
 * Returns `undefined` when the path names no node. A path that ends in
 * data, such as an annotation in a text block's `markDefs`, means the node
 * that owns the data.
 *
 * With `match`, returns the first enclosing block that also satisfies the
 * predicate. When `match` is a type predicate, the returned `node` narrows
 * to that type.
 *
 * `mode: 'lowest'` (default) returns the innermost enclosing block; the node
 * at the path itself counts. `mode: 'highest'` returns the outermost
 * ancestor that matches, falling back to the node at the path only if no
 * ancestor does.
 *
 * @public
 */
export function getEnclosingBlock<TMatch extends PortableTextBlock>(
  snapshot: TraversalSnapshot,
  path: Path,
  options: {
    match: (node: PortableTextBlock, path: Path) => node is TMatch
    mode?: 'lowest' | 'highest'
  },
): {node: TMatch; path: Path} | undefined
/**
 * @public
 */
export function getEnclosingBlock(
  snapshot: TraversalSnapshot,
  path: Path,
  options?: {
    match?: (node: PortableTextBlock, path: Path) => boolean
    mode?: 'lowest' | 'highest'
  },
): {node: PortableTextBlock; path: Path} | undefined
export function getEnclosingBlock(
  snapshot: TraversalSnapshot,
  path: Path,
  options?: {
    match?: (node: PortableTextBlock, path: Path) => boolean
    mode?: 'lowest' | 'highest'
  },
): {node: PortableTextBlock; path: Path} | undefined {
  const match = options?.match
  const mode = options?.mode ?? 'lowest'
  const walk = walkPath(snapshot, path)

  if (walk.status !== 'found') {
    return undefined
  }

  const owner = walk.nodes.at(-1)
  // The owner is a block unless it sits in a text block's children.
  const direct =
    owner &&
    isNonArrayObject(owner.node) &&
    walk.nodes.at(-2)?.kind !== 'text block'
      ? {node: owner.node as PortableTextBlock, path: owner.path}
      : undefined

  if (mode === 'highest') {
    for (const ancestor of ancestorEntries(walk).reverse()) {
      if (!match || match(ancestor.node, ancestor.path)) {
        return ancestor
      }
    }

    if (direct && (!match || match(direct.node, direct.path))) {
      return direct
    }

    return undefined
  }

  if (direct && (!match || match(direct.node, direct.path))) {
    return direct
  }

  for (const ancestor of ancestorEntries(walk)) {
    if (!match || match(ancestor.node, ancestor.path)) {
      return ancestor
    }
  }

  return undefined
}

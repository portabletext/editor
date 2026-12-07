// Keep in sync with `packages/editor/src/traversal/get-inline.ts`.
import {
  isTypedObject,
  type PortableTextObject,
  type PortableTextSpan,
} from '@portabletext/schema'
import type {Path} from '../engine/interfaces/path'
import {getNode} from './get-node'
import {isInline} from './is-inline'
import type {TraversalSnapshot} from './traversal-snapshot'

/**
 * Get the node at the given path if it is inline (a span or inline object).
 *
 * A node is inline if its parent is a text block. Returns the node narrowed
 * to `PortableTextSpan | PortableTextObject`, or `undefined` if the node
 * doesn't exist or is not inline.
 */
export function getInline(
  snapshot: TraversalSnapshot,
  path: Path,
): {node: PortableTextSpan | PortableTextObject; path: Path} | undefined {
  const entry = getNode(snapshot, path)

  if (!entry || !isInline(snapshot, entry.path) || !isTypedObject(entry.node)) {
    return undefined
  }

  return {
    node: entry.node,
    path: entry.path,
  }
}

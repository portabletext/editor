import {getSubSchema, type PortableTextSpan} from '@portabletext/schema'
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import type {ChildArrayField} from '../schema/container-types'
import type {Containers} from '../schema/resolve-containers'
import {getPathSubSchema} from '../traversal/get-path-sub-schema'

type PlaceholderSnapshot = {
  context: {
    schema: import('../editor/editor-schema').EditorSchema
    containers: Containers
    value: Array<Node>
    keyGenerator: () => string
  }
  blockIndexMap: ReadonlyMap<string, number>
}

/**
 * Create a placeholder text block -- the empty initial block used when the
 * editor value is empty or when a container needs a default child.
 *
 * When `at` is a path into a container, or the container's child array
 * field, the placeholder uses the container's default style. Without `at`,
 * or at root depth, falls back to the root schema's first style.
 */
export function createPlaceholderBlock(
  snapshot: PlaceholderSnapshot,
  at?: Path | ChildArrayField,
) {
  const style = resolvePlaceholderStyle(snapshot, at)
  return {
    _type: snapshot.context.schema.block.name,
    _key: snapshot.context.keyGenerator(),
    style,
    markDefs: [],
    children: [
      {
        _type: snapshot.context.schema.span.name,
        _key: snapshot.context.keyGenerator(),
        text: '',
        marks: [],
      } as PortableTextSpan,
    ],
  }
}

export function resolvePlaceholderStyle(
  snapshot: PlaceholderSnapshot,
  at?: Path | ChildArrayField,
): string {
  const rootFallback = snapshot.context.schema.styles[0]?.name ?? 'normal'
  if (!at) {
    return rootFallback
  }
  const subSchema = Array.isArray(at)
    ? getPathSubSchema(snapshot, at)
    : getSubSchema(snapshot.context.schema, at.of)
  return subSchema?.styles[0]?.name ?? rootFallback
}

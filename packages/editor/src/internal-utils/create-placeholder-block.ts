import {
  getSubSchema,
  type PortableTextSpan,
  type Schema,
} from '@portabletext/schema'
import {getPathSubSchema, type Containers} from '@portabletext/traversal'
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import type {ChildArrayField} from '../schema/container-types'

type PlaceholderSnapshot = {
  context: {
    schema: import('../editor/editor-schema').EditorSchema
    containers: Containers
    value: Array<Node>
    keyGenerator: () => string
  }
  indexMap: ReadonlyMap<string, number>
}

/**
 * Create a placeholder text block -- the empty initial block used when the
 * editor value is empty or when a container needs a default child.
 *
 * When `at` is a path into a container, or the container's child array
 * field, the placeholder takes the container's own text-block name and
 * default style. Without `at`, or at root depth, falls back to the root
 * schema's block name and first style.
 */
export function createPlaceholderBlock(
  snapshot: PlaceholderSnapshot,
  at?: Path | ChildArrayField,
) {
  const subSchema = resolveSubSchema(snapshot, at)
  return {
    _type: subSchema?.block.name ?? snapshot.context.schema.block.name,
    _key: snapshot.context.keyGenerator(),
    style:
      subSchema?.styles[0]?.name ??
      snapshot.context.schema.styles[0]?.name ??
      'normal',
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
  return (
    resolveSubSchema(snapshot, at)?.styles[0]?.name ??
    snapshot.context.schema.styles[0]?.name ??
    'normal'
  )
}

/**
 * The schema that applies inside `at`: the container's child array field
 * itself, or the field holding the node the path names.
 */
function resolveSubSchema(
  snapshot: PlaceholderSnapshot,
  at: Path | ChildArrayField | undefined,
): Schema | undefined {
  if (!at) {
    return undefined
  }
  return Array.isArray(at)
    ? getPathSubSchema(snapshot, at)
    : getSubSchema(snapshot.context.schema, at.of)
}

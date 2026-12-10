import type {FieldDefinition} from '@portabletext/schema'
import {walkPath, type TraversalSnapshot} from '@portabletext/traversal'
import type {EditorSchema} from '../editor/editor-schema'
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import type {
  BlockObjectConfig,
  ContainerConfig,
  InlineObjectConfig,
  SpanConfig,
  TextBlockConfig,
} from '../renderers/renderer.types'
import {isNonArrayObject} from '../utils/is-non-array-object'
import {isKeyedSegment} from '../utils/util.is-keyed-segment'
import type {ChildArrayField, ResolvedContainers} from './container-types'
import {
  collectDeclarations,
  resolveOfMember,
  type DeclarationScope,
} from './declarations-in-scope'
import {entryType} from './entry-type'
import {isRenamedTextBlockType} from './is-text-block-type'

/**
 * Input shape required for rich positional resolution: the engine's rich
 * container map, plus the snapshot whose value the descent walks and
 * whose schema decides what each position declares.
 */
export type RichResolutionInput = {
  containers: ResolvedContainers
  snapshot: TraversalSnapshot
}

/**
 * Return the {@link FieldDefinition} list a schema declares for `type`
 * AT the given parent position, or `undefined` when no declaration of
 * `type` exists at this position.
 */
function schemaDeclarationFieldsAt(
  schema: EditorSchema,
  parentField: ChildArrayField | undefined,
  scope: DeclarationScope,
  type: string,
): ReadonlyArray<FieldDefinition> | undefined {
  if (!parentField) {
    return schema.blockObjects.find((blockObject) => blockObject.name === type)
      ?.fields
  }

  return resolveOfMember(parentField.of, type, schema, scope)?.fields
}

/**
 * Walk the editor value from root to the parent of `path`, threading
 * the resolved rich {@link ContainerConfig} at each step so positional
 * registrations (nested only in a parent's `of`) are recognized.
 *
 * Returns the immediate parent's rich config and its path, `'root'`
 * when the node sits in the editor's own value array, and `undefined`
 * when nothing applies at `path`: an ancestor is not a registered
 * container (the chain is broken), or the path cannot address
 * anything.
 */
function richDescentToParent(
  input: RichResolutionInput,
  path: Path,
):
  | {
      parent: ContainerConfig
      parentPath: Path
      ancestors: Array<{type: string; field: string}>
    }
  | 'root'
  | undefined {
  const walk = walkPath<ContainerConfig>(input.snapshot, path, {
    childField: (node) => {
      const resolved = resolveRichEntry(
        input.containers,
        node.container,
        node.node,
      )
      return resolved && 'container' in resolved
        ? {name: resolved.field.name, parent: resolved}
        : undefined
    },
  })

  if (walk.status === 'invalid') {
    return undefined
  }

  // The target is the node at the last node segment, and its ancestors are
  // the walked nodes above it, each of which must be a registered container.
  const targetSegmentIndex = path.findLastIndex(
    (segment) => isKeyedSegment(segment) || typeof segment === 'number',
  )
  const targetNodeIndex = walk.nodes.findIndex(
    (node) => node.segmentIndex === targetSegmentIndex,
  )

  if (targetNodeIndex === -1) {
    // The walk stopped above the target, so an ancestor holds it in
    // something other than its own child array.
    return undefined
  }

  const ancestorNodes = walk.nodes.slice(0, targetNodeIndex)
  const parentNode = ancestorNodes.at(-1)

  if (!parentNode) {
    return 'root'
  }

  if (ancestorNodes.some((node) => node.children === undefined)) {
    return undefined
  }

  return {
    parent: parentNode.children!.parent!,
    parentPath: parentNode.path,
    ancestors: ancestorNodes.map((node) => ({
      type: node.node._type,
      field: node.children!.fieldName,
    })),
  }
}

/**
 * Resolve a node's rich config using its parent's positional `of` first,
 * then the global rich map.
 */
function resolveRichEntry(
  containers: ResolvedContainers,
  parent: ContainerConfig | undefined,
  node: Node,
):
  | ContainerConfig
  | SpanConfig
  | BlockObjectConfig
  | InlineObjectConfig
  | TextBlockConfig
  | undefined {
  if (!isNonArrayObject(node)) {
    return undefined
  }
  if (isRenamedTextBlockType(parent?.field.of, node._type)) {
    return undefined
  }
  if (parent?.of) {
    for (const entry of parent.of) {
      if (entryType(entry) === node._type) {
        return entry
      }
    }
  }
  return containers.get(node._type)
}

/**
 * Resolve the rich {@link ContainerConfig} or one of the leaf-shaped
 * configs ({@link SpanConfig} / {@link BlockObjectConfig} /
 * {@link InlineObjectConfig} / {@link TextBlockConfig}) for `node` at
 * `path`. Engine-internal chokepoint for "is this node a container or
 * a registered renderable at this position, and what is its full
 * configuration."
 *
 * Reads from the editor's rich `containers` map. Not exposed on the
 * public `EditorContext`.
 *
 * Resolution rules:
 *
 * 1. **Chain validity.** Walk ancestors. If an object-node ancestor
 *    is unregistered (or resolved as a leaf), the chain is broken;
 *    return `undefined`. PTE only manages content inside registered
 *    container chains rooted in the editor's value array.
 *
 * 2. **Positional override.** When a registered parent declares the
 *    node's `_type` in its `of`, that registration wins.
 *
 * 3. **Global fallback with position-validity.** Falls back to the
 *    top-level rich `containers` map keyed by `_type`. Activates only
 *    when schema-at-position permits the registered `arrayField`
 *    (for containers) or declares `_type` (for leaves).
 *    Registration is type-keyed; activation is position-gated.
 */
export function resolveContainerByPath(
  input: RichResolutionInput,
  path: Path,
  node: Node,
):
  | ContainerConfig
  | SpanConfig
  | BlockObjectConfig
  | InlineObjectConfig
  | TextBlockConfig
  | undefined {
  const descent = richDescentToParent(input, path)

  if (descent === undefined) {
    return undefined
  }

  const parent = descent === 'root' ? undefined : descent.parent

  if (isRenamedTextBlockType(parent?.field.of, node._type)) {
    return undefined
  }

  if (parent?.of) {
    for (const entry of parent.of) {
      if (entryType(entry) === node._type) {
        return entry
      }
    }
  }

  const global = input.containers.get(node._type)
  if (!global) {
    return undefined
  }
  const schema = input.snapshot.context.schema
  const positionFields = schemaDeclarationFieldsAt(
    schema,
    parent?.field,
    collectDeclarations(schema, descent === 'root' ? [] : descent.ancestors),
    node._type,
  )
  if (!positionFields) {
    return undefined
  }
  const hasChildField = positionFields.some(
    (field) => field.name === global.container.arrayField,
  )
  if (!hasChildField) {
    return undefined
  }
  return global
}

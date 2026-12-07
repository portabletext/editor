// Keep in sync with `packages/editor/src/traversal/get-container-children.ts`.
import type {Node} from '../engine/interfaces/node'
import {isRenamedTextBlockType} from '../schema/is-text-block-type'
import type {
  Containers,
  RegisteredContainer,
} from '../schema/resolve-containers'

/**
 * Resolve a container node's editable child array.
 *
 * Returns `{children, container}` for a node registered as a container:
 * `children` is the node's editable child array, and `container` is the
 * node's own container registration. Read `container.field.name` for the
 * path segment that reaches `children`, and thread `container` back in as
 * `parent` when descending into them. A container whose field is missing or
 * isn't an array is still a container, and its `children` is `[]`.
 *
 * Returns `undefined` for anything that is not a container: text blocks,
 * spans, leaves, and unregistered objects. It is node-based and resolves
 * in one step with no path re-walk, so recursive descent over containers
 * is linear in nesting depth. The caller seeds the document root from
 * `context.value` itself.
 *
 * @beta
 */
export function getContainerChildren(
  containers: Containers,
  node: Node,
  parent?: RegisteredContainer,
):
  | {
      children: Array<Node>
      container: RegisteredContainer
    }
  | undefined {
  const resolved = resolveNodeContainer(containers, parent, node)

  if (!resolved) {
    return undefined
  }

  const fieldValue = (node as Record<string, unknown>)[resolved.field.name]

  return {
    children: Array.isArray(fieldValue) ? (fieldValue as Array<Node>) : [],
    container: resolved,
  }
}

/**
 * Pick the positional override from `parent.of` if present; fall back
 * to the top-level entry. Returns only `RegisteredContainer` entries
 * since leaves do not have editable children.
 */
function resolveNodeContainer(
  containers: Containers,
  parent: RegisteredContainer | undefined,
  node: Node,
): RegisteredContainer | undefined {
  if (isRenamedTextBlockType(parent?.field.of, node._type)) {
    return undefined
  }
  if (parent?.of) {
    for (const entry of parent.of) {
      if (entry.type === node._type) {
        // Only return container entries; leaves have no editable children.
        if ('field' in entry) {
          return entry
        }
        return undefined
      }
    }
  }
  return containers.get(node._type)
}

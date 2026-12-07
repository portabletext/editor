import {getChildren} from '@portabletext/traversal'
import type {EditorSchema} from '../editor/editor-schema'
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import {isAncestorPath} from '../engine/path/is-ancestor-path'
import type {TextDirection} from '../engine/types/types'
import {nodeSegments} from '../paths/node-segment'
import {serializePath} from '../paths/serialize-path'
import type {
  Containers,
  RegisteredContainer,
} from '../schema/resolve-containers'
import {isNonArrayObject} from '../utils/is-non-array-object'
import {getNodeChildren} from './get-children'
import {resolveChildEntryIndex} from './resolve-child-entry-index'
import type {TraversalSnapshot} from './traversal-snapshot'
import {walkPath} from './walk-path'

/**
 * Get the descendant nodes of the node at a given path.
 *
 * When `from` and `to` are provided, performs a range-bounded DFS traversal,
 * yielding only nodes between `from` and `to` (inclusive). Both paths are
 * always in document order: `from` is the earlier path, `to` is the later
 * path. `direction` sets the iteration order within that range:
 * `'forward'` in document order, `'backward'` in reverse document order.
 *
 * When `match` is provided, only yields nodes where the predicate returns true.
 * The traversal still visits all nodes in range - `match` is a filter, not a
 * traversal control.
 *
 * When `at` is provided, traverses descendants of the node at that path
 * instead of the root.
 */
export function* getNodes(
  snapshot: TraversalSnapshot,
  options: {
    at?: Path
    from?: Path
    to?: Path
    match?: (node: Node, path: Path) => boolean
    direction?: TextDirection
  } = {},
): Generator<{node: Node; path: Path}, void, undefined> {
  const {at = [], match, direction = 'forward'} = options
  const reverse = direction === 'backward'
  const from = resolveBound(snapshot, options.from)
  const to = resolveBound(snapshot, options.to)

  if (from === null || to === null) {
    return
  }

  if (from === undefined && to === undefined) {
    yield* getNodesSimple(snapshot, at, {match, reverse})
    return
  }

  yield* getNodesInRange(snapshot, [], at, {from, to, match, reverse})
}

// `null` when the bound names nothing, which empties the range.
function resolveBound(
  snapshot: TraversalSnapshot,
  bound: Path | undefined,
): Path | undefined | null {
  if (bound === undefined) {
    return undefined
  }

  const walk = walkPath(snapshot, bound)

  if (walk.status !== 'found') {
    return null
  }

  // The empty path walks no nodes and names the document.
  return walk.nodes.at(-1)?.path ?? []
}

/**
 * Get descendant nodes of a standalone node (not in the editor tree).
 * Used for cases like getDirtyPaths where the node hasn't been inserted yet.
 */
export function* getNodeDescendants(
  context: {
    schema: EditorSchema
    containers: Containers
  },
  node: Node | {value: Array<Node>},
): Generator<{node: Node; path: Path}, void, undefined> {
  // The editor root wrapper ({value: [...]}) is not a real node, so its field
  // name is not part of paths. For standalone nodes (a real {_key, _type, ...}
  // passed in by callers like getDirtyPaths), the field name IS part of the
  // path.
  if (!isNonArrayObject(node)) {
    return
  }
  const isRoot = !('_key' in node) && !('_type' in node)
  yield* walkStandalone(context, node, [], isRoot)
}

function* walkStandalone(
  context: {
    schema: EditorSchema
    containers: Containers
  },
  node: Node | {value: Array<Node>},
  path: Path,
  isRoot: boolean,
  parent?: RegisteredContainer,
): Generator<{node: Node; path: Path}, void, undefined> {
  const next = getNodeChildren(context, node, parent)
  if (!next) {
    return
  }

  const segments = nodeSegments(next.children)

  for (let childIndex = 0; childIndex < next.children.length; childIndex++) {
    const child = next.children[childIndex]!
    if (!isNonArrayObject(child)) {
      continue
    }
    const childPath: Path = isRoot
      ? [segments[childIndex]!]
      : [...path, next.fieldName, segments[childIndex]!]
    yield {node: child, path: childPath}
    yield* walkStandalone(context, child, childPath, false, next.parent)
  }
}

/**
 * Simple recursive DFS - the original behavior.
 * Yields all descendants of the node at `path`.
 */
function* getNodesSimple(
  snapshot: TraversalSnapshot,
  path: Path,
  options: {
    match?: (node: Node, path: Path) => boolean
    reverse?: boolean
  },
): Generator<{node: Node; path: Path}, void, undefined> {
  const {match, reverse = false} = options

  const children = getChildren(snapshot, path)

  const entries = reverse ? [...children].reverse() : children

  for (const entry of entries) {
    if (!match || match(entry.node, entry.path)) {
      yield entry
    }

    yield* getNodesSimple(snapshot, entry.path, options)
  }
}

/**
 * Compare two keyed paths in DFS pre-order. Returns -1, 0, or 1.
 *
 * Walks both paths in parallel; at the first divergence, resolves both
 * sibling indices in the child entries of the shared prefix.
 *
 * Deliberately not `comparePaths` (`engine/path/compare-paths.ts`):
 * that compare treats an ancestor/descendant pair as equal (0), while
 * range traversal needs the ancestor ordered first (-1/1), it is what
 * excludes `to`'s descendants from a range. The two compares answer
 * different questions and must not be merged.
 */
function comparePathsInTree(
  snapshot: TraversalSnapshot,
  siblingsByPrefixLength: SiblingsByPrefixLength,
  pathA: Path,
  pathB: Path,
): -1 | 0 | 1 {
  const minLength = Math.min(pathA.length, pathB.length)
  const prefix: Path = []

  for (let i = 0; i < minLength; i++) {
    const segA = pathA[i]!
    const segB = pathB[i]!

    if (
      typeof segA === 'string' ||
      typeof segB === 'string' ||
      Array.isArray(segA) ||
      Array.isArray(segB)
    ) {
      prefix.push(segA as never)
      continue
    }

    if (
      typeof segA === 'number'
        ? segA === segB
        : typeof segB !== 'number' && segA._key === segB._key
    ) {
      prefix.push(segA)
      continue
    }

    // `pathA` is the entry being visited, so the prefix is one of its
    // ancestor levels, whose children are on the current recursion stack
    // unless the level is above `at`.
    const siblings = (siblingsByPrefixLength[prefix.length] ??= getChildren(
      snapshot,
      prefix.slice(0, -1),
    ))
    const indexA = siblingIndex(snapshot, siblings, prefix, segA)
    const indexB = siblingIndex(snapshot, siblings, prefix, segB)
    if (indexA < indexB) {
      return -1
    }
    if (indexA > indexB) {
      return 1
    }
    return 0
  }

  // One path is a prefix of the other (ancestor relationship).
  // In DFS order, shorter path (ancestor) comes first.
  if (pathA.length < pathB.length) {
    return -1
  }
  if (pathA.length > pathB.length) {
    return 1
  }

  return 0
}

function siblingIndex(
  snapshot: TraversalSnapshot,
  siblings: Array<{node: Node; path: Path}>,
  prefix: Path,
  segment: number | {_key: string},
): number {
  if (typeof segment === 'number') {
    return siblings.findIndex((sibling) => sibling.path.at(-1) === segment)
  }

  // The map can be from an earlier value than the one traversed, so a hit
  // only counts when the value holds the key at that index.
  const mappedIndex = snapshot.indexMap.get(serializePath([...prefix, segment]))

  if (
    mappedIndex !== undefined &&
    siblings[mappedIndex]?.node._key === segment._key
  ) {
    return mappedIndex
  }

  return siblings.findIndex((sibling) => sibling.node._key === segment._key)
}

/**
 * The child entries resolved during one range traversal, indexed by the
 * length of the path prefix they share (`0` for the root's children).
 */
type SiblingsByPrefixLength = Array<Array<{node: Node; path: Path}> | undefined>

/**
 * Range-bounded recursive DFS traversal.
 *
 * `from` and `to` are always in document order (from is earlier, to is
 * later), regardless of traversal direction.
 */
function* getNodesInRange(
  snapshot: TraversalSnapshot,
  siblingsByPrefixLength: SiblingsByPrefixLength,
  path: Path,
  options: {
    from?: Path
    to?: Path
    match?: (node: Node, path: Path) => boolean
    reverse?: boolean
  },
): Generator<{node: Node; path: Path}, void, undefined> {
  const {from, to, match, reverse = false} = options

  const children = getChildren(snapshot, path)
  // The children's paths share `path` and its child field, or nothing at
  // the root.
  siblingsByPrefixLength[path.length === 0 ? 0 : path.length + 1] = children

  // Seek instead of scan: only the children between the boundaries'
  // branches at this level can intersect [from, to], so resolve those
  // positions (O(1) through `indexMap`) and iterate the window
  // between them. The per-entry checks below stay the semantic source
  // of truth; an unresolvable boundary just leaves its side of the
  // window open, degrading to the previous full scan.
  const startIndex =
    from === undefined ? 0 : (boundaryChildIndex(snapshot, children, from) ?? 0)
  const endIndex =
    to === undefined
      ? children.length - 1
      : (boundaryChildIndex(snapshot, children, to) ?? children.length - 1)
  const window = children.slice(startIndex, endIndex + 1)
  const entries = reverse ? window.reverse() : window

  for (const entry of entries) {
    if (
      canStopTraversal(
        snapshot,
        siblingsByPrefixLength,
        entry.path,
        from,
        to,
        reverse,
      )
    ) {
      return
    }

    if (
      !couldContainInRangeNodes(
        snapshot,
        siblingsByPrefixLength,
        entry.path,
        from,
        to,
      )
    ) {
      continue
    }

    if (isInRange(snapshot, siblingsByPrefixLength, entry.path, from, to)) {
      if (!match || match(entry.node, entry.path)) {
        yield entry
      }
    }

    yield* getNodesInRange(
      snapshot,
      siblingsByPrefixLength,
      entry.path,
      options,
    )
  }
}

/**
 * The index of the child whose subtree `boundary` passes through, at
 * the level `children` was resolved for. `undefined` when the boundary
 * does not pass through this level or cannot be resolved, in which
 * case the caller must not narrow the window on that side.
 */
function boundaryChildIndex(
  snapshot: TraversalSnapshot,
  children: Array<{node: Node; path: Path}>,
  boundary: Path,
): number | undefined {
  const firstChild = children[0]
  if (!firstChild) {
    return undefined
  }
  const childPathLength = firstChild.path.length
  if (boundary.length < childPathLength) {
    return undefined
  }

  // The children share every path segment but the last; the boundary
  // passes through this level only when that shared prefix is an
  // ancestor of it.
  const sharedPrefix = firstChild.path.slice(0, -1)
  if (sharedPrefix.length > 0 && !isAncestorPath(sharedPrefix, boundary)) {
    return undefined
  }

  const resolvedIndex = resolveChildEntryIndex(
    snapshot,
    children,
    boundary.slice(0, childPathLength),
  )
  return resolvedIndex === -1 ? undefined : resolvedIndex
}

/**
 * Check if a node is within the [from, to] range in document order.
 * Both bounds are inclusive. Ancestor nodes of from or to are also
 * considered in range since they contain the range boundary.
 */
function isInRange(
  snapshot: TraversalSnapshot,
  siblingsByPrefixLength: SiblingsByPrefixLength,
  nodePath: Path,
  from: Path | undefined,
  to: Path | undefined,
): boolean {
  if (
    from !== undefined &&
    comparePathsInTree(snapshot, siblingsByPrefixLength, nodePath, from) === -1
  ) {
    if (!isAncestorPath(nodePath, from)) {
      return false
    }
  }

  if (
    to !== undefined &&
    comparePathsInTree(snapshot, siblingsByPrefixLength, nodePath, to) === 1
  ) {
    if (!isAncestorPath(nodePath, to)) {
      return false
    }
  }

  return true
}

/**
 * Check if a subtree rooted at `nodePath` could contain any nodes in the
 * [from, to] range.
 */
function couldContainInRangeNodes(
  snapshot: TraversalSnapshot,
  siblingsByPrefixLength: SiblingsByPrefixLength,
  nodePath: Path,
  from: Path | undefined,
  to: Path | undefined,
): boolean {
  if (isInRange(snapshot, siblingsByPrefixLength, nodePath, from, to)) {
    return true
  }

  if (from !== undefined && isAncestorPath(nodePath, from)) {
    return true
  }

  if (to !== undefined && isAncestorPath(nodePath, to)) {
    return true
  }

  return false
}

/**
 * Check if all remaining nodes in iteration order will be outside the range.
 */
function canStopTraversal(
  snapshot: TraversalSnapshot,
  siblingsByPrefixLength: SiblingsByPrefixLength,
  nodePath: Path,
  from: Path | undefined,
  to: Path | undefined,
  reverse: boolean,
): boolean {
  if (reverse) {
    if (from === undefined) {
      return false
    }

    return (
      comparePathsInTree(snapshot, siblingsByPrefixLength, nodePath, from) ===
        -1 && !isAncestorPath(nodePath, from)
    )
  }

  if (to === undefined) {
    return false
  }

  return (
    comparePathsInTree(snapshot, siblingsByPrefixLength, nodePath, to) === 1
  )
}

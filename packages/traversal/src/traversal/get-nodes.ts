import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import {isAncestorPath} from '../engine/path/is-ancestor-path'
import type {TextDirection} from '../engine/types/types'
import {serializePath} from '../paths/serialize-path'
import {getChildren} from './get-children'
import {resolveChildEntryIndex} from './resolve-child-entry-index'
import type {TraversalSnapshot} from './traversal-snapshot'
import {walkPath} from './walk-path'

/**
 * Iterate the descendants of the node at `at` (the whole document when
 * `at` is left out) in document order, each as `{node, path}`. A node
 * comes before its own descendants.
 *
 * `from` and `to` bound the iteration to the nodes between them,
 * inclusive. Both are given in document order, `from` first. The
 * ancestors of `from` and `to` are in range, since they hold the range's
 * edges, while the descendants of `to` are not. A bound that names no
 * node empties the range.
 *
 * `direction: 'backward'` visits siblings in reverse order, still with
 * each node before its own descendants. `match` filters what is yielded
 * without changing which nodes are visited.
 *
 * @example
 * ```ts
 * import {getNodes, type TraversalSnapshot} from '@portabletext/traversal'
 *
 * declare const snapshot: TraversalSnapshot
 *
 * for (const {node, path} of getNodes(snapshot, {
 *   from: [{_key: 'b1'}],
 *   to: [{_key: 'b2'}],
 * })) {
 *   // `b1`, its descendants, and `b2`
 * }
 * ```
 *
 * @public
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
 * Deliberately not the editor's `comparePaths`: that compare treats an
 * ancestor/descendant pair as equal (0), while range traversal needs the
 * ancestor ordered first (-1/1), it is what excludes `to`'s descendants
 * from a range. The two compares answer different questions and must not
 * be merged.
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
  const mappedIndex = snapshot.indexMap?.get(
    serializePath([...prefix, segment]),
  )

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

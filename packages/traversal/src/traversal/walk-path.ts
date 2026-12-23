// Keep in sync with `packages/editor/src/traversal/walk-path.ts`.
import {isTypedObject} from '@portabletext/schema'
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import {parseRangeSegment} from '../internal-utils/range-segment'
import {hasUsableKey, nodeSegmentAt, nodeSegments} from '../paths/node-segment'
import {serializePath, serializePathSegment} from '../paths/serialize-path'
import {isTextBlockIn, isTextBlockType} from '../schema/is-text-block-type'
import type {RegisteredContainer} from '../schema/resolve-containers'
import {isNonArrayObject} from '../utils/is-non-array-object'
import {isKeyedSegment} from '../utils/util.is-keyed-segment'
import {getContainerChildren} from './get-container-children'
import type {TraversalSnapshot} from './traversal-snapshot'

/**
 * One node the walk walked.
 *
 * @public
 */
export type WalkedNode<TParent = RegisteredContainer> = {
  node: Node
  kind: NodeKind | undefined
  /**
   * Keyed where the node is the first sibling with a usable `_key`, numeric
   * otherwise.
   */
  path: Path
  /**
   * Where the node's segment sits in the walked path.
   */
  segmentIndex: number
  index: number
  siblings: Array<Node>
  /**
   * The container registration whose child array holds the node, threaded
   * so positional `of` registrations resolve at this position.
   */
  container: TParent | undefined
  /**
   * The node's own structural child array, or `undefined` for a leaf.
   */
  children: NodeChildren<TParent> | undefined
}

/**
 * A node's structural child array: the children, the field that holds
 * them, and the container registration they resolve against.
 *
 * @public
 */
export type NodeChildren<TParent> = {
  children: Array<Node>
  fieldName: string
  parent: TParent | undefined
}

/**
 * The outcome of walking a path from the root.
 *
 * `found`: every node segment of the structural walk resolved. `rest` is
 * what follows the last node: nothing, trailing field names, or a data path
 * inside the last node's node that starts with a field other than its
 * structural child field (`markDefs`, `marks`, a block object's own array).
 *
 * `missing`: the node segment at `segmentIndex` is not in the array the walk
 * reached. `nodes` holds the nodes walked before it, and `siblings` is the
 * array that was searched.
 *
 * `invalid`: the path cannot address anything in Portable Text, because two
 * node segments sit side by side before any data path (there are no arrays
 * directly inside arrays of nodes), because it starts with a field name, or
 * because a segment is outside the `Path` type (such as `{_key: 1}`),
 * anywhere in the path.
 *
 * @public
 */
export type PathWalk<TParent = RegisteredContainer> =
  | {status: 'found'; nodes: Array<WalkedNode<TParent>>; rest: Path}
  | {
      status: 'missing'
      nodes: Array<WalkedNode<TParent>>
      siblings: Array<Node>
      segmentIndex: number
    }
  | {status: 'invalid'}

/**
 * Walk `path` from the root, one node at a time. An unset root is still
 * addressable at `[]`, but has no children.
 *
 * After a node segment, the next segment must be a field name. When it is
 * the node's structural child field and a node segment follows, the walk
 * descends into that child array. Any other field name ends the structural
 * walk: the rest of the path is data inside the node, and may hold arrays
 * directly inside arrays. Two node segments side by side are `invalid` up
 * to the last node, after a missing node, and inside the structural child
 * field, no matter which nodes exist.
 *
 * Which field holds a node's children is the schema's call: a text block
 * holds them in `children`, any other node in the field of the container
 * registration that applies at its position. `childField` replaces that
 * rule with one of your own, which is what reaches nodes the editor's
 * structure does not own, such as the annotations in a `markDefs` array.
 * It is asked at every node the walk reaches, and `pathField` is the field
 * name `path` has after that node, if any. Return `{name}` to descend into
 * `node.node[name]`, where a value that is not an array counts as no
 * children, and `parent` to report a registration of your own as the
 * `container` of the nodes inside. Return `undefined` to end the
 * structural walk: the rest of the path is data inside the node. `kind` is
 * `undefined` on every node of such a walk, since the schema decides kinds
 * and `childField` has taken its place:
 *
 * ```ts
 * // Follow the path's own field names, whichever array they land on.
 * const walk = walkPath(snapshot, path, {
 *   childField: (node, pathField) =>
 *     pathField !== undefined && Array.isArray(node.node[pathField])
 *       ? {name: pathField}
 *       : undefined,
 * })
 * ```
 *
 * @public
 */
export function walkPath<TParent = RegisteredContainer>(
  snapshot: TraversalSnapshot,
  path: Path,
  options?: {
    childField?: (
      node: WalkedNode<TParent>,
      pathField: string | undefined,
    ) => {name: string; parent?: TParent} | undefined
  },
): PathWalk<TParent> {
  const {context} = snapshot

  if (options?.childField) {
    return walkPathImpl(
      context.value,
      path,
      options.childField,
      snapshot.indexMap,
    )
  }

  return walkPathImpl<RegisteredContainer>(
    context.value,
    path,
    (node) => schemaChildField(context, node),
    snapshot.indexMap,
    (node, parentKind, container) =>
      childKind(context, parentKind, node, container),
  ) as PathWalk<TParent>
}

type ChildField<TParent> = (
  node: WalkedNode<TParent>,
  pathField: string | undefined,
) => {name: string; parent?: TParent} | undefined

/**
 * The field that holds a node's children in the editor's own structure: a
 * text block holds them in `children`, and any other node in the field of
 * the container registration that applies at its position.
 */
function schemaChildField(
  context: TraversalSnapshot['context'],
  node: WalkedNode<RegisteredContainer>,
): {name: string; parent?: RegisteredContainer} | undefined {
  if (node.kind === 'span' || node.kind === undefined) {
    return undefined
  }

  if (
    node.kind === 'text block' &&
    isTextBlockIn(context.schema, node.container?.field.of, node.node)
  ) {
    // `kind` is decided by `_type` alone, so a text block whose `children`
    // is not an array reaches here and falls through to the container
    // registration its type may also have.
    return {name: 'children'}
  }

  const container = getContainerChildren(
    context.containers,
    node.node,
    node.container,
  )?.container

  return container ? {name: container.field.name, parent: container} : undefined
}

/**
 * What a walked node is where it sits: a text block, a span in a text
 * block, or any other object.
 *
 * @public
 */
export type NodeKind = 'text block' | 'span' | 'object'

/**
 * `container` is the registration whose field holds the node: a field can
 * accept a text block under its own name, so the kind is positional.
 */
function childKind(
  context: TraversalSnapshot['context'],
  parentKind: NodeKind | undefined,
  node: unknown,
  container: RegisteredContainer | undefined,
): NodeKind | undefined {
  if (!isTypedObject(node)) {
    return undefined
  }

  if (parentKind === 'text block') {
    return node._type === context.schema.span.name ? 'span' : 'object'
  }

  return isTextBlockType(context.schema, container?.field.of, node._type)
    ? 'text block'
    : 'object'
}

type KindOf<TParent> = (
  node: Node,
  parentKind: NodeKind | undefined,
  container: TParent | undefined,
) => NodeKind | undefined

function walkPathImpl<TParent>(
  value: Array<Node> = [],
  path: Path,
  childField: ChildField<TParent>,
  indexMap: ReadonlyMap<string, number> = new Map(),
  kindOf?: KindOf<TParent>,
): PathWalk<TParent> {
  const nodes: Array<WalkedNode<TParent>> = []
  let siblings: Array<Node> = value
  let container: TParent | undefined
  let previousNode: WalkedNodeImpl<TParent> | undefined
  let segmentIndex = 0

  while (segmentIndex < path.length) {
    const segment = path[segmentIndex]

    if (!isNodeSegment(segment)) {
      return {status: 'invalid'}
    }

    const index = findChildIndex(indexMap, siblings, previousNode, segment)
    const node = siblings[index]!

    if (index === -1) {
      return followsRule(path, segmentIndex)
        ? {status: 'missing', nodes, siblings, segmentIndex}
        : {status: 'invalid'}
    }

    const nextSegment = path[segmentIndex + 1]
    const visited: WalkedNodeImpl<TParent> = new WalkedNodeImpl(
      node,
      typeof segment !== 'number' && hasUsableKey(segment._key)
        ? {_key: segment._key}
        : undefined,
      previousNode,
      segmentIndex,
      index,
      siblings,
      container,
      kindOf,
      childField,
      typeof nextSegment === 'string' ? nextSegment : undefined,
    )
    nodes.push(visited)
    previousNode = visited
    segmentIndex++

    if (segmentIndex === path.length) {
      break
    }

    if (typeof nextSegment !== 'string') {
      return {status: 'invalid'}
    }

    const children = isNodeSegment(path[segmentIndex + 1])
      ? visited.children
      : undefined

    if (children === undefined || nextSegment !== children.fieldName) {
      // Arrays directly inside arrays are valid in data, but not in the
      // node's structural child field.
      return !holdsPathSegments(path, segmentIndex) ||
        (nextSegment === structuralFieldName(visited) &&
          !followsRule(path, segmentIndex))
        ? {status: 'invalid'}
        : {status: 'found', nodes, rest: path.slice(segmentIndex)}
    }

    siblings = children.children
    container = children.parent
    segmentIndex++
  }

  return {status: 'found', nodes, rest: []}
}

/**
 * A walked node. Its path, serialized key and children are only computed
 * when asked for: most callers only read the last node's node.
 */
class WalkedNodeImpl<TParent> implements WalkedNode<TParent> {
  // `declare` plus constructor assignment, never field initializers: the
  // build target includes iOS 15, where class fields compile to one
  // `_defineProperty` call per field on every node the walk visits.
  declare readonly node: Node
  declare readonly segmentIndex: number
  declare readonly index: number
  declare readonly siblings: Array<Node>
  declare readonly container: TParent | undefined
  declare private readonly previous: WalkedNodeImpl<TParent> | undefined
  declare private readonly childField: ChildField<TParent>
  declare private readonly pathField: string | undefined
  declare private cachedSegment: number | {_key: string} | undefined
  declare private cachedPath: Path | undefined
  declare private cachedKey: string | undefined
  declare private readonly kindOf: KindOf<TParent> | undefined
  declare private kindResolved: boolean
  declare private cachedKind: NodeKind | undefined
  declare private childrenResolved: boolean
  declare private cachedChildren: NodeChildren<TParent> | undefined

  /**
   * `keyedSegment` is the keyed segment the walk resolved the node by, which
   * names the first sibling with its key.
   */
  constructor(
    node: Node,
    keyedSegment: {_key: string} | undefined,
    previous: WalkedNodeImpl<TParent> | undefined,
    segmentIndex: number,
    index: number,
    siblings: Array<Node>,
    container: TParent | undefined,
    kindOf: KindOf<TParent> | undefined,
    childField: ChildField<TParent>,
    pathField: string | undefined,
  ) {
    this.node = node
    this.segmentIndex = segmentIndex
    this.index = index
    this.siblings = siblings
    this.container = container
    this.previous = previous
    this.childField = childField
    this.pathField = pathField
    this.cachedSegment = keyedSegment
    this.cachedPath = undefined
    this.cachedKey = undefined
    this.kindOf = kindOf
    this.kindResolved = false
    this.cachedKind = undefined
    this.childrenResolved = false
    this.cachedChildren = undefined
  }

  get kind(): NodeKind | undefined {
    if (!this.kindResolved) {
      this.cachedKind = this.kindOf?.(
        this.node,
        this.previous?.kind,
        this.container,
      )
      this.kindResolved = true
    }
    return this.cachedKind
  }

  get segment(): number | {_key: string} {
    if (this.cachedSegment === undefined) {
      this.cachedSegment = nodeSegmentAt(this.siblings, this.index)
    }
    return this.cachedSegment
  }

  get path(): Path {
    if (this.cachedPath === undefined) {
      this.cachedPath = this.previous
        ? [
            ...this.previous.path,
            this.previous.children!.fieldName,
            this.segment,
          ]
        : [this.segment]
    }
    return this.cachedPath
  }

  /**
   * `serializePath(this.path)`, built from the previous node's key.
   */
  get key(): string {
    if (this.cachedKey === undefined) {
      this.cachedKey = this.previous
        ? `${this.previous.key}${serializePathSegment(this.previous.children!.fieldName, false)}${serializePathSegment(this.segment, false)}`
        : serializePath([this.segment])
    }
    return this.cachedKey
  }

  get children(): NodeChildren<TParent> | undefined {
    if (!this.childrenResolved) {
      const field = this.childField(this, this.pathField)
      if (field) {
        const fieldValue = (this.node as Record<string, unknown>)[field.name]
        this.cachedChildren = {
          children: Array.isArray(fieldValue)
            ? (fieldValue as Array<Node>)
            : [],
          fieldName: field.name,
          parent: field.parent,
        }
      }
      this.childrenResolved = true
    }
    return this.cachedChildren
  }
}

function isNodeSegment(
  segment: Path[number] | undefined,
): segment is number | {_key: string} {
  return isKeyedSegment(segment) || typeof segment === 'number'
}

/**
 * The node's structural child field, named by its kind or registration even
 * when the field holds no array.
 */
export function structuralFieldName<TParent>(
  node: WalkedNode<TParent>,
): string | undefined {
  if (node.children) {
    return node.children.fieldName
  }

  return node.kind === 'text block' ? 'children' : undefined
}

/**
 * Whether a path tail holds only segments of the `Path` type. This holds
 * everywhere in a path, data included.
 */
function holdsPathSegments(path: Path, from: number): boolean {
  for (let index = from; index < path.length; index++) {
    const segment = path[index]

    if (
      typeof segment !== 'string' &&
      !isNodeSegment(segment) &&
      !parseRangeSegment(segment)
    ) {
      return false
    }
  }
  return true
}

/**
 * Whether a path tail holds only segments of the `Path` type and keeps a
 * field name between every two node segments.
 */
function followsRule(path: Path, from: number): boolean {
  if (!holdsPathSegments(path, from)) {
    return false
  }
  for (let index = from + 1; index < path.length; index++) {
    if (isNodeSegment(path[index - 1]) && isNodeSegment(path[index])) {
      return false
    }
  }
  return true
}

function findChildIndex<TParent>(
  indexMap: ReadonlyMap<string, number>,
  siblings: Array<Node>,
  parentNode: WalkedNodeImpl<TParent> | undefined,
  segment: number | {_key: string},
): number {
  if (typeof segment === 'number') {
    // Negative indices count from the end, like `Array.prototype.at`.
    const index = segment < 0 ? siblings.length + segment : segment
    return Number.isInteger(index) && index >= 0 && index < siblings.length
      ? index
      : -1
  }

  if (indexMap.size > 0) {
    // The map can miss (unkeyed transient nodes, e.g. `{_type:'table'}`
    // inserted by a remote patch before normalize mints a key) or disagree
    // with the traversed value (snapshots that pair the live map with a
    // pre-apply value, e.g. `textPatch`), so fall back to a linear scan.
    const key = serializePath([segment])
    const mappedIndex = indexMap.get(
      parentNode
        ? `${parentNode.key}${serializePathSegment(parentNode.children!.fieldName, false)}${key}`
        : key,
    )
    if (
      mappedIndex !== undefined &&
      siblings[mappedIndex]?._key === segment._key
    ) {
      return mappedIndex
    }
  }

  return siblings.findIndex((child) => child?._key === segment._key)
}

/**
 * Whether `path` holds a node segment from `index` on.
 */
export function hasNodeSegmentFrom(path: Path, index: number): boolean {
  for (let segmentIndex = index; segmentIndex < path.length; segmentIndex++) {
    if (isNodeSegment(path[segmentIndex])) {
      return true
    }
  }
  return false
}

/**
 * The walked nodes above the node `path` addresses, root first, or
 * `undefined` when `path` names no node.
 *
 * A path that ends in data (a field name, an annotation in `markDefs`)
 * addresses the node that owns the data.
 */
export function ancestorNodes<TParent>(
  walk: PathWalk<TParent>,
): Array<WalkedNode<TParent>> | undefined {
  switch (walk.status) {
    case 'invalid':
    case 'missing':
      return undefined
    case 'found':
      return walk.nodes.slice(0, -1)
  }
}

/**
 * The node a walk ends at, when the path addresses a node: every node
 * segment was walked, and only field names follow the last one.
 */
export function walkedNode<TParent>(
  walk: PathWalk<TParent>,
): WalkedNode<TParent> | undefined {
  if (walk.status !== 'found' || hasNodeSegmentFrom(walk.rest, 0)) {
    return undefined
  }
  return walk.nodes.at(-1)
}

/**
 * Entries for the children of `parent` (the root when `undefined`), with
 * the paths `walkPath` would give them.
 */
export function childEntries(
  value: Array<Node> = [],
  parent: WalkedNode | undefined,
): Array<{node: Node; path: Path}> {
  if (!parent) {
    const segments = nodeSegments(value)
    return value.flatMap((child, childIndex) =>
      isNonArrayObject(child)
        ? [{node: child, path: [segments[childIndex]!]}]
        : [],
    )
  }

  if (!parent.children) {
    return []
  }

  const {children, fieldName} = parent.children
  const segments = nodeSegments(children)

  return children.flatMap((child, childIndex) =>
    isNonArrayObject(child)
      ? [
          {
            node: child,
            path: [...parent.path, fieldName, segments[childIndex]!],
          },
        ]
      : [],
  )
}

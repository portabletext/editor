import type {PortableTextBlock} from '@portabletext/schema'
import {
  isKeyedSegment,
  type RegisteredContainer,
  walkPath,
} from '@portabletext/traversal'
import type {EditorContext} from '../editor/editor-snapshot'
import type {Node} from '../engine/interfaces/node'
import type {EngineOperation} from '../engine/interfaces/operation'
import type {Path} from '../engine/interfaces/path'
import {parentPath as getParentPath} from '../engine/path/parent-path'
import {splitNodePath} from '../engine/path/split-node-path'
import {namedArrayField} from '../paths/named-array-field'
import {serializePath} from '../paths/serialize-path'
import {walkedNode} from '../paths/walked-node'
import {buildIndexMaps, collectDescendantIndexes} from './build-index-maps'
import {getNodeChildren} from './get-node-children'
import {getValue} from './get-value'
import type {IndexMap} from './index-map'

/**
 * Context needed by the pure `transformIndexMap` function. Pure
 * w.r.t. value: value is passed explicitly as `beforeValue`/`afterValue`.
 */
type PureTransformContext = Pick<EditorContext, 'schema' | 'containers'>

/**
 * Apply an editor operation's structural effect to a `indexMap`.
 *
 * Pure function. Given a map built from `beforeValue` and an operation
 * that produced `afterValue`, mutates the map so it equals one built
 * fresh from `afterValue`. The oracle invariant is exercised in
 * `transform-index-map.test.ts`. Called once per operation by the
 * index-map subscriber (`subscribeIndexMaps`), after the value tree has settled.
 *
 * Text and selection ops have no structural effect. Insert/unset/set/move
 * shift, remove, and add entries scoped to the affected siblings and
 * subtree only; the whole map is never walked.
 */
export function transformIndexMap(
  map: IndexMap,
  op: EngineOperation,
  beforeValue: ReadonlyArray<Node>,
  afterValue: ReadonlyArray<Node>,
  context: PureTransformContext,
): void {
  switch (op.type) {
    case 'insert.text':
    case 'remove.text':
    case 'set.selection':
      return
    case 'insert': {
      // Resolve the anchor index. The path's last segment addresses an
      // existing sibling (keyed) or is a literal index (numeric); for keyed
      // paths the map already holds the index (it reflects `beforeValue` here,
      // before this op mutates it), so this is O(1) instead of a linear scan.
      const anchorIndex = childIndexFromMap(map, context, beforeValue, op.path)
      if (anchorIndex < 0) {
        // The anchor doesn't exist in `beforeValue`, so the operation
        // cannot have changed the tree.
        return
      }
      const siblingContext = resolveSiblingContext(context, afterValue, op.path)
      const beforeSiblingContext = resolveSiblingContext(
        context,
        beforeValue,
        op.path,
      )
      if (!siblingContext || !beforeSiblingContext) {
        return
      }
      // The underlying splice clamps out-of-range numeric inserts to an
      // append, so the node can never sit past the end of the children.
      const insertIndex = Math.min(
        op.position === 'after' ? anchorIndex + 1 : anchorIndex,
        siblingContext.children.length - 1,
      )
      const insertedNode = siblingContext.children[insertIndex]
      const insertedKey = insertedNode?._key
      const insertedPath = keyedChildPath(siblingContext, insertedKey)
      const sharedKey =
        insertedPath !== undefined && map.has(serializePath(insertedPath))
      const firstIndex = keyGroupStart(
        map,
        siblingContext,
        insertedKey,
        insertIndex,
      )
      reindexSiblings(map, siblingContext, insertIndex)
      if (sharedKey) {
        reindexKeyGroup(
          map,
          context,
          beforeSiblingContext,
          siblingContext,
          insertedKey,
          firstIndex,
        )
      } else if (insertedNode && insertedPath) {
        collectDescendantIndexes(
          context,
          insertedNode,
          insertedPath,
          siblingContext.container,
          map,
        )
      }
      return
    }
    case 'unset': {
      // Root-level unset: `path = []` clears all blocks.
      if (op.path.length === 0) {
        map.clear()
        return
      }
      const lastSegment = op.path[op.path.length - 1]
      if (typeof lastSegment === 'string') {
        if (hasKeyedEntries(getValue(beforeValue, op.path))) {
          // The removed property held keyed nodes (a container field), so
          // their entries must be pruned.
          reconcileOwnerSubtree(map, context, beforeValue, afterValue, op.path)
        }
        return
      }
      const removeIndex = childIndexFromMap(map, context, beforeValue, op.path)
      const beforeSiblingContext = resolveSiblingContext(
        context,
        beforeValue,
        op.path,
      )
      const removedKey = beforeSiblingContext?.children[removeIndex]?._key
      const firstIndex = beforeSiblingContext
        ? keyGroupStart(map, beforeSiblingContext, removedKey, removeIndex)
        : removeIndex
      const removedPath = beforeSiblingContext
        ? keyedChildPath(beforeSiblingContext, removedKey)
        : undefined
      const sharedKey =
        removedPath !== undefined && map.isRepeated(serializePath(removedPath))
      pruneSubtreeAtPath(map, context, beforeValue, op.path)
      if (removeIndex >= 0) {
        const siblingContext = resolveSiblingContext(
          context,
          afterValue,
          op.path,
        )
        if (siblingContext && beforeSiblingContext) {
          reindexSiblings(map, siblingContext, removeIndex)
          if (sharedKey) {
            reindexKeyGroup(
              map,
              context,
              beforeSiblingContext,
              siblingContext,
              removedKey,
              firstIndex,
            )
          }
        }
      }
      return
    }
    case 'move': {
      // The node leaves one sibling array and joins another (or the same
      // one), keeping its key, so its subtree is re-collected under its
      // new path. A move never lands next to a sibling with its key. The
      // engine keys `from` and `path` before delivering the operation, so
      // an owner that shifted is already named by its key; a segment that
      // is still numeric belongs to a node without a usable key, which the
      // map holds no entry for.
      const sourceIndex = childIndexFromMap(map, context, beforeValue, op.from)
      const beforeSourceContext = resolveSiblingContext(
        context,
        beforeValue,
        op.from,
      )
      const node = beforeSourceContext?.children[sourceIndex]

      if (!beforeSourceContext || !node) {
        return
      }

      const sourceKey = node._key
      const sourcePath = keyedChildPath(beforeSourceContext, sourceKey)
      const sourceShared =
        sourcePath !== undefined && map.isRepeated(serializePath(sourcePath))
      const sourceGroupStart = keyGroupStart(
        map,
        beforeSourceContext,
        sourceKey,
        sourceIndex,
      )
      pruneSubtreeAtPath(map, context, beforeValue, op.from)

      const sourceContext = resolveSiblingContext(context, afterValue, op.from)

      if (sourceContext) {
        reindexSiblings(map, sourceContext, sourceIndex)
        if (sourceShared) {
          reindexKeyGroup(
            map,
            context,
            beforeSourceContext,
            sourceContext,
            sourceKey,
            sourceGroupStart,
          )
        }
      }

      if (sourceKey === undefined) {
        return
      }

      const destinationPath = [...op.path.slice(0, -1), {_key: sourceKey}]
      const destinationContext = resolveSiblingContext(
        context,
        afterValue,
        destinationPath,
      )

      if (!destinationContext) {
        return
      }

      const index = destinationContext.children.indexOf(node)

      if (index < 0) {
        return
      }

      reindexSiblings(map, destinationContext, index)
      collectDescendantIndexes(
        context,
        node,
        [...destinationContext.keyedPrefix, {_key: sourceKey}],
        destinationContext.container,
        map,
      )
      return
    }
    case 'set': {
      // Root-level full replace: `path = []`.
      if (op.path.length === 0) {
        map.clear()
        buildIndexMaps(
          {
            schema: context.schema,
            value: afterValue as unknown as PortableTextBlock[],
            containers: context.containers,
          },
          {indexMap: map},
        )
        return
      }
      const lastSegment = op.path[op.path.length - 1]
      // `set [...nodePath, propertyName] = value` is the common path
      // (modifyDescendant). `set [...keyedPath] = wholeNode` is a
      // full node replacement.
      if (typeof lastSegment === 'string') {
        if (lastSegment === '_key') {
          handleKeyChange(
            map,
            beforeValue,
            afterValue,
            op.path.slice(0, -1),
            context,
          )
          return
        }
        // A property change affects the map when the new value may carry
        // keyed descendants (synthesized array fields like `rows`,
        // `cells`, `content`) or the old value did (a container field
        // replaced by a primitive).
        if (
          (op.value !== null && typeof op.value === 'object') ||
          hasKeyedEntries(getValue(beforeValue, op.path))
        ) {
          reconcileOwnerSubtree(map, context, beforeValue, afterValue, op.path)
        }
        return
      }
      // Last segment is keyed or numeric (full node replacement). The
      // replacement may carry a different `_key` than the path
      // addresses, so locate the new node by index instead of by key.
      const childIndex = childIndexFromMap(map, context, beforeValue, op.path)
      if (childIndex >= 0) {
        replaceChild(map, context, beforeValue, afterValue, op.path, childIndex)
      }
      return
    }
  }
}

/**
 * Find the child index for a keyed path's last segment by walking the
 * value. Used when an op's path ends in a `KeyedSegment` instead of a
 * numeric index. Returns `-1` if not resolvable.
 */
/**
 * Resolve a child index for `path`'s last segment. Numeric last segments are
 * the index directly; for keyed segments the block-index map holds it, and the
 * map reflects `beforeValue` at the call sites (before this operation mutates
 * the map), so it is an O(1) lookup instead of the linear scan in
 * `resolveChildIndexInValue`. A numeric path segment can't form the map's keyed
 * id, and a map miss falls back to the scan; the oracle/fuzz tests pin
 * equivalence. Raw-value sibling of `resolveChildEntryIndex` in
 * `@portabletext/traversal`: the fallback here walks the pre-op value tree,
 * not a resolved entries array.
 */
function childIndexFromMap(
  map: ReadonlyMap<string, number>,
  context: PureTransformContext,
  beforeValue: ReadonlyArray<Node>,
  path: Path,
): number {
  const last = path[path.length - 1]
  if (typeof last === 'number') {
    return last
  }
  if (isKeyedSegment(last)) {
    let keyed = true
    for (let i = 0; i < path.length - 1; i++) {
      if (typeof path[i] === 'number') {
        keyed = false
        break
      }
    }
    if (keyed) {
      const index = map.get(serializePath(path))
      if (index !== undefined) {
        return index
      }
    }
  }
  return resolveChildIndexInValue(context, beforeValue, path)
}

function resolveChildIndexInValue(
  context: PureTransformContext,
  value: ReadonlyArray<Node>,
  path: Path,
): number {
  const walk = walkPath(
    {context: {...context, value: value as Array<Node>}},
    path,
    {
      childField: namedArrayField,
    },
  )
  const node = walk.status === 'found' ? walkedNode(walk) : undefined
  return node?.index ?? -1
}

/**
 * Resolve the sibling array an op path points into, together with the
 * serialized path prefix shared by every sibling's map key. Returns
 * `undefined` when the path doesn't address the parent's registered
 * container field (e.g. a `markDefs` path); those nodes are never
 * indexed, so their siblings must not be touched.
 */
function resolveSiblingContext(
  context: PureTransformContext,
  value: ReadonlyArray<Node>,
  opPath: Path,
): SiblingContext | undefined {
  if (opPath.length === 1) {
    return {
      children: value,
      container: undefined,
      keyedPrefix: [],
      serializedPrefix: '',
    }
  }
  const fieldSegment = opPath[opPath.length - 2]
  if (typeof fieldSegment !== 'string') {
    return undefined
  }
  const keyedParentPath = toKeyedPath(context, value, getParentPath(opPath))
  if (keyedParentPath === undefined) {
    return undefined
  }
  const resolvedParent = resolveIndexableNode(context, value, keyedParentPath)
  if (!resolvedParent) {
    return undefined
  }
  const childrenResult = getNodeChildren(
    context,
    resolvedParent.node,
    resolvedParent.containerOfParent,
  )
  if (!childrenResult || childrenResult.fieldName !== fieldSegment) {
    return undefined
  }
  const keyedPrefix: Path = [...keyedParentPath, fieldSegment]
  return {
    children: childrenResult.children,
    container: childrenResult.parent,
    keyedPrefix,
    serializedPrefix: serializePath(keyedPrefix),
  }
}

type SiblingContext = {
  children: ReadonlyArray<Node>
  // The container entry of the siblings' parent, which
  // `collectDescendantIndexes` needs to descend into each sibling.
  container: RegisteredContainer | undefined
  keyedPrefix: Path
  serializedPrefix: string
}

/**
 * Re-set the map entries of every sibling from `startIndex` to the end
 * of the array. Re-deriving the suffix from the value covers inserts
 * (new node plus shifted right neighbours) and removals (shifted left
 * neighbours) alike. Descendants of shifted siblings keep both their
 * keys (paths don't change) and their values (their own child index
 * doesn't change), so only the sibling level needs touching.
 */
function reindexSiblings(
  map: IndexMap,
  siblingContext: SiblingContext,
  startIndex: number,
): void {
  const firstIndex = Math.max(0, startIndex)
  const reindexedKeys = new Set<string>()
  for (
    let childIndex = firstIndex;
    childIndex < siblingContext.children.length;
    childIndex++
  ) {
    const child = siblingContext.children[childIndex]
    if (!child || child._key === undefined) {
      continue
    }
    const serializedKey = `${siblingContext.serializedPrefix}${serializePath([{_key: child._key}])}`
    const existingIndex = map.get(serializedKey)
    // A key shared by several siblings names the first of them, which may
    // sit before `startIndex` and so keep its index.
    if (
      reindexedKeys.has(serializedKey) ||
      (existingIndex !== undefined && existingIndex < firstIndex)
    ) {
      continue
    }
    reindexedKeys.add(serializedKey)
    map.set(serializedKey, childIndex)
  }
}

/**
 * Remove map entries for the node at `nodePath` in `beforeValue` and all its
 * keyed descendants. Cost is bounded by the subtree size.
 */
function pruneSubtreeAtPath(
  map: IndexMap,
  context: PureTransformContext,
  beforeValue: ReadonlyArray<Node>,
  nodePath: Path,
): void {
  const node = resolveNodeAtPath(context, beforeValue, nodePath)
  if (!node) {
    return
  }
  const keyedPath = toKeyedPath(context, beforeValue, nodePath)
  if (keyedPath === undefined) {
    return
  }
  map.delete(serializePath(keyedPath))
  // Deletion deliberately walks every array-valued field instead of the
  // resolved container chain: stale entries must go even when the value
  // no longer matches the schema, and deleting an absent key is free.
  walkKeyedChildrenInValue(node, keyedPath, (childPath) => {
    map.delete(serializePath(childPath))
  })
}

/**
 * Generic walk over keyed-child arrays in a node. Iterates every
 * array-valued field; for each entry with a `_key`, recurses. Mirrors
 * `getNodeChildren` shape but without requiring container resolution.
 */
export function walkKeyedChildrenInValue(
  node: Node,
  nodePath: Path,
  visit: (childPath: Path) => void,
): void {
  for (const key of Object.keys(node as Record<string, unknown>)) {
    const field = (node as Record<string, unknown>)[key]
    if (!Array.isArray(field)) {
      continue
    }
    for (const child of field as ReadonlyArray<Node>) {
      if (!child || child._key === undefined) {
        continue
      }
      const childPath: Path = [...nodePath, key, {_key: child._key}]
      visit(childPath)
      walkKeyedChildrenInValue(child, childPath, visit)
    }
  }
}

/**
 * Resolve the node at `keyedPath` by descending through each level's
 * resolved container field. Returns `undefined` when any field segment
 * isn't the registered container field at that level, since such paths are
 * never indexed. Also returns the container entry of the node's parent,
 * which `getNodeChildren`/`collectDescendantIndexes` need to resolve
 * positional `of` shapes for further descent.
 */
function resolveIndexableNode(
  context: PureTransformContext,
  value: ReadonlyArray<Node>,
  keyedPath: Path,
):
  | {
      node: Node
      containerOfParent: RegisteredContainer | undefined
    }
  | undefined {
  if (keyedPath.length === 0) {
    return undefined
  }
  let current: Node | {value: Array<Node>} = {value: value as Array<Node>}
  let containerOfParent: RegisteredContainer | undefined
  let index = 0
  while (index < keyedPath.length) {
    const childrenResult = getNodeChildren(context, current, containerOfParent)
    if (!childrenResult) {
      return undefined
    }
    if (index > 0) {
      const fieldSegment = keyedPath[index]
      if (
        typeof fieldSegment !== 'string' ||
        fieldSegment !== childrenResult.fieldName
      ) {
        return undefined
      }
      index++
    }
    const childSegment = keyedPath[index]
    let child: Node | undefined
    if (isKeyedSegment(childSegment)) {
      child = childrenResult.children.find(
        (candidate) => candidate?._key === childSegment._key,
      )
    } else if (typeof childSegment === 'number') {
      child = childrenResult.children.at(childSegment)
    }
    if (!child) {
      return undefined
    }
    current = child
    containerOfParent = childrenResult.parent
    index++
  }
  return {node: current as Node, containerOfParent}
}

/**
 * Re-derive the map entries below the node that owns the property at
 * `propertyPath`: prune everything the node had in `beforeValue`, then
 * re-walk it in `afterValue`. Bounded by the subtrees of the owner and
 * the siblings that share its key.
 */
function reconcileOwnerSubtree(
  map: IndexMap,
  context: PureTransformContext,
  beforeValue: ReadonlyArray<Node>,
  afterValue: ReadonlyArray<Node>,
  propertyPath: Path,
): void {
  const ownerPath = splitNodePath(propertyPath).nodePath
  if (ownerPath.length === 0) {
    return
  }
  const childIndex = resolveChildIndexInValue(context, beforeValue, ownerPath)
  if (childIndex < 0) {
    return
  }
  replaceChild(map, context, beforeValue, afterValue, ownerPath, childIndex)
}

function hasKeyedEntries(value: unknown): boolean {
  // Container fields are always direct array fields, so checking the
  // array's own entries for `_key`s is sufficient.
  return (
    Array.isArray(value) &&
    value.some(
      (entry) =>
        entry !== null &&
        typeof entry === 'object' &&
        (entry as Node)._key !== undefined,
    )
  )
}

/**
 * Rewrite each numeric segment in `path` to a keyed segment by
 * resolving against `value`. Returns `undefined` if any segment
 * doesn't resolve, or if a keyed node has no `_key`.
 */
function toKeyedPath(
  context: PureTransformContext,
  value: ReadonlyArray<Node>,
  path: Path,
): Path | undefined {
  const walk = walkPath(
    {context: {...context, value: value as Array<Node>}},
    path,
    {
      childField: namedArrayField,
    },
  )
  if (walk.status !== 'found' || !walkedNode(walk)) {
    return undefined
  }
  const {nodes} = walk
  if (nodes.some((node) => node.node?._key === undefined)) {
    return undefined
  }
  return nodes.flatMap((node, index) =>
    index === 0
      ? [{_key: node.node?._key}]
      : [nodes[index - 1]!.children!.fieldName, {_key: node.node?._key}],
  )
}

function handleKeyChange(
  map: IndexMap,
  beforeValue: ReadonlyArray<Node>,
  afterValue: ReadonlyArray<Node>,
  nodePath: Path,
  context: PureTransformContext,
): void {
  // The renamed node still sits at the same child index in
  // `afterValue`, so locate it by index.
  const childIndex = resolveChildIndexInValue(context, beforeValue, nodePath)
  if (childIndex < 0) {
    return
  }
  replaceChild(map, context, beforeValue, afterValue, nodePath, childIndex)
}

/**
 * Re-derive the entries of the child at `childIndex`, whose node (and so
 * possibly its key) differs between `beforeValue` and `afterValue`. Both
 * its old key and its new key may be shared with siblings.
 */
function replaceChild(
  map: IndexMap,
  context: PureTransformContext,
  beforeValue: ReadonlyArray<Node>,
  afterValue: ReadonlyArray<Node>,
  nodePath: Path,
  childIndex: number,
): void {
  const beforeSiblingContext = resolveSiblingContext(
    context,
    beforeValue,
    nodePath,
  )
  const siblingContext = resolveSiblingContext(context, afterValue, nodePath)
  if (!beforeSiblingContext || !siblingContext) {
    pruneSubtreeAtPath(map, context, beforeValue, nodePath)
    return
  }
  const oldKey = beforeSiblingContext.children[childIndex]?._key
  const newNode = siblingContext.children[childIndex]
  const newKey = newNode?._key
  const oldPath = keyedChildPath(beforeSiblingContext, oldKey)
  const oldKeyShared =
    oldPath !== undefined && map.isRepeated(serializePath(oldPath))
  const oldKeyStart = keyGroupStart(
    map,
    beforeSiblingContext,
    oldKey,
    childIndex,
  )
  // Drop all map entries that lived under the node's old path.
  pruneSubtreeAtPath(map, context, beforeValue, nodePath)
  if (oldKeyShared) {
    reindexKeyGroup(
      map,
      context,
      beforeSiblingContext,
      siblingContext,
      oldKey,
      oldKeyStart,
    )
    if (newKey === oldKey) {
      return
    }
  }
  const newPath = keyedChildPath(siblingContext, newKey)
  if (!newNode || newPath === undefined) {
    return
  }
  if (map.has(serializePath(newPath))) {
    reindexKeyGroup(
      map,
      context,
      beforeSiblingContext,
      siblingContext,
      newKey,
      keyGroupStart(map, siblingContext, newKey, childIndex),
    )
    return
  }
  // No other sibling has the new key, so the node's own subtree is all
  // there is to add.
  map.set(serializePath(newPath), childIndex)
  collectDescendantIndexes(
    context,
    newNode,
    newPath,
    siblingContext.container,
    map,
  )
}

function keyedChildPath(
  siblingContext: SiblingContext,
  key: string | undefined,
): Path | undefined {
  return key === undefined
    ? undefined
    : [...siblingContext.keyedPrefix, {_key: key}]
}

/**
 * The lowest index a sibling keyed `key` can sit at, before or after an
 * operation at `childIndex`. The map holds the first such sibling's index
 * from before the operation, and only the operation itself can move a
 * sibling earlier than that.
 */
function keyGroupStart(
  map: IndexMap,
  siblingContext: SiblingContext,
  key: string | undefined,
  childIndex: number,
): number {
  if (key === undefined) {
    return childIndex
  }
  const firstIndex = map.get(
    `${siblingContext.serializedPrefix}${serializePath([{_key: key}])}`,
  )
  return firstIndex === undefined
    ? childIndex
    : Math.min(firstIndex, childIndex)
}

/**
 * Re-derive the entries of every sibling keyed `key`, from `startIndex`
 * on. Siblings that share a key share its entries, so as in
 * `buildIndexMaps` the key names the first of them, and each descendant
 * entry comes from the first of them that has the descendant.
 */
function reindexKeyGroup(
  map: IndexMap,
  context: PureTransformContext,
  beforeSiblingContext: SiblingContext,
  siblingContext: SiblingContext,
  key: string | undefined,
  startIndex: number,
): void {
  if (key === undefined) {
    return
  }
  const keyedPath: Path = [...siblingContext.keyedPrefix, {_key: key}]
  const serializedKey = serializePath(keyedPath)
  map.delete(serializedKey)
  for (
    let childIndex = startIndex;
    childIndex < beforeSiblingContext.children.length;
    childIndex++
  ) {
    const child = beforeSiblingContext.children[childIndex]
    if (child?._key === key) {
      walkKeyedChildrenInValue(child, keyedPath, (childPath) => {
        map.delete(serializePath(childPath))
      })
    }
  }
  for (
    let childIndex = startIndex;
    childIndex < siblingContext.children.length;
    childIndex++
  ) {
    const child = siblingContext.children[childIndex]
    if (child?._key !== key) {
      continue
    }
    map.add(serializedKey, childIndex)
    collectDescendantIndexes(
      context,
      child,
      keyedPath,
      siblingContext.container,
      map,
    )
  }
}

/**
 * Resolve a node at a path in a value tree. Handles both numeric and
 * keyed segments. Returns `undefined` if any segment doesn't resolve.
 */
function resolveNodeAtPath(
  context: PureTransformContext,
  value: ReadonlyArray<Node>,
  path: Path,
): Node | undefined {
  const walk = walkPath(
    {context: {...context, value: value as Array<Node>}},
    path,
    {
      childField: namedArrayField,
    },
  )
  return walk.status === 'found' ? walkedNode(walk)?.node : undefined
}

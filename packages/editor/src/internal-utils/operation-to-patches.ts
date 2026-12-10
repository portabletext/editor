import {
  diffMatchPatch,
  insert,
  set,
  setIfMissing,
  unset,
  type Patch,
} from '@portabletext/patches'
import type {PortableTextBlock} from '@portabletext/schema'
import {
  getSpan,
  walkPath,
  type TraversalSnapshot,
} from '@portabletext/traversal'
import type {Node} from '../engine/interfaces/node'
import type {
  EngineOperation,
  InsertOperation,
  InsertTextOperation,
  RemoveTextOperation,
} from '../engine/interfaces/operation'
import type {Path} from '../engine/interfaces/path'
import {hasUsableKey, isAddressableByKey} from '../paths/node-segment'
import {isRecord} from '../utils/asserters'
import {isKeyedSegment} from '../utils/util.is-keyed-segment'

export function operationToPatches(
  operation: EngineOperation,
  {
    beforeValue,
    afterSnapshot,
  }: {
    beforeValue: Array<PortableTextBlock>
    afterSnapshot: TraversalSnapshot
  },
): Array<Patch> {
  switch (operation.type) {
    case 'insert.text':
    case 'remove.text':
      return textPatch(afterSnapshot, operation, beforeValue)
    case 'insert':
      return insertNodePatch(operation, {
        context: {
          schema: afterSnapshot.context.schema,
          containers: afterSnapshot.context.containers,
          value: beforeValue as Array<Node>,
        },
      })
    case 'set':
      return [
        set(operation.value, toKeyedPatchPath(beforeValue, operation.path)),
      ]
    case 'unset':
      return [unset(toKeyedPatchPath(beforeValue, operation.path))]
    case 'set.selection':
      return []
  }
}

export function textPatch(
  snapshot: TraversalSnapshot,
  operation: InsertTextOperation | RemoveTextOperation,
  beforeValue: Array<PortableTextBlock>,
): Array<Patch> {
  const span = getSpan(snapshot, operation.path)
  if (!span) {
    return []
  }
  const beforeSnapshot: TraversalSnapshot = {
    context: {
      schema: snapshot.context.schema,
      containers: snapshot.context.containers,
      value: beforeValue as Array<Node>,
    },
    indexMap: snapshot.indexMap,
  }
  const prevSpan = getSpan(beforeSnapshot, operation.path)
  const patch = diffMatchPatch(prevSpan?.node.text ?? '', span.node.text, [
    ...toKeyedPatchPath(beforeValue, operation.path),
    'text',
  ])
  return patch.value.length ? [patch] : []
}

export function insertNodePatch(
  operation: InsertOperation,
  beforeSnapshot: TraversalSnapshot,
): Array<Patch> {
  const anchor = toInsertAnchor(operation, beforeSnapshot)
  const arrayFieldPath = anchor.path.slice(0, -1)

  if (arrayFieldPath.length === 0) {
    return [insert([operation.node], anchor.position, anchor.path)]
  }

  return [
    setIfMissing([], arrayFieldPath),
    insert([operation.node], anchor.position, anchor.path),
  ]
}

/**
 * The sibling the inserted node is patched in next to. The engine names the
 * end of a structural child array by an index equal to the array's length,
 * which addresses no item, and a patch anchored there leaves the stored
 * array unchanged. Anchoring on the last existing sibling appends the node
 * instead. An empty array keeps its index, which is inserted into as is.
 *
 * Only `resolveOperationTarget`'s structural end slot qualifies, since an
 * index past the end of a data array (`markDefs`, `marks`) addresses no
 * item for the engine either: `applyAll` leaves it unchanged locally, so
 * rewriting its anchor would add the item to the host value alone.
 */
function toInsertAnchor(
  operation: InsertOperation,
  beforeSnapshot: TraversalSnapshot,
): {path: Path; position: 'before' | 'after'} {
  const beforeValue = beforeSnapshot.context.value
  const path = toKeyedPatchPath(beforeValue, operation.path)
  const lastSegment = operation.path.at(-1)
  const walk = walkPath(beforeSnapshot, operation.path)

  if (
    walk.status !== 'missing' ||
    walk.segmentIndex !== operation.path.length - 1 ||
    lastSegment !== walk.siblings.length ||
    walk.siblings.length === 0
  ) {
    return {path, position: operation.position}
  }

  const lastIndex = walk.siblings.length - 1
  const lastSiblingKey = walk.siblings[lastIndex]?._key

  return {
    path: [
      ...path.slice(0, -1),
      hasUsableKey(lastSiblingKey) &&
      isAddressableByKey(walk.siblings, lastSiblingKey)
        ? {_key: lastSiblingKey}
        : lastIndex,
    ],
    position: 'after',
  }
}

export function toKeyedPatchPath(value: unknown, path: Path): Path {
  if (!path.some((segment) => typeof segment === 'number')) {
    return path
  }

  const keyedPath: Path = []
  let current: unknown = value

  for (const segment of path) {
    if (typeof segment === 'number') {
      const elements: Array<unknown> = Array.isArray(current) ? current : []
      const element = elements[segment]
      const key = isRecord(element) ? element['_key'] : undefined
      keyedPath.push(
        hasUsableKey(key) && isAddressableByKey(elements, key)
          ? {_key: key}
          : segment,
      )
      current = element
      continue
    }

    keyedPath.push(segment)

    if (typeof segment === 'string') {
      current = isRecord(current) ? current[segment] : undefined
      continue
    }

    if (isKeyedSegment(segment)) {
      current = Array.isArray(current)
        ? current.find(
            (element) => isRecord(element) && element['_key'] === segment._key,
          )
        : undefined
      continue
    }

    current = undefined
  }

  return keyedPath
}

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
  isKeyedSegment,
  type TraversalSnapshot,
} from '@portabletext/traversal'
import type {Node} from '../engine/interfaces/node'
import type {
  EngineOperation,
  InsertOperation,
  InsertTextOperation,
  MoveOperation,
  RemoveTextOperation,
} from '../engine/interfaces/operation'
import type {Path} from '../engine/interfaces/path'
import {hasUsableKey, isAddressableByKey} from '../paths/node-segment'
import {isRecord} from '../utils/asserters'
import {isDeepEqual} from './equality'
import {getValue} from './get-value'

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
      return insertNodePatch(operation, beforeValue)
    case 'set':
      return [
        set(operation.value, toKeyedPatchPath(beforeValue, operation.path)),
      ]
    case 'unset':
      return [unset(toKeyedPatchPath(beforeValue, operation.path))]
    case 'move':
      return movePatches(operation, beforeValue)
    case 'set.selection':
      return []
  }
}

/**
 * An `unset` of the node where it was, then an `insert` of the whole node
 * at its destination, addressed on the document after the `unset`: the
 * datastore has no move patch.
 */
function movePatches(
  operation: MoveOperation,
  beforeValue: Array<PortableTextBlock>,
): Array<Patch> {
  const sourcePath = toKeyedPatchPath(beforeValue, operation.from)
  const node = getValue(beforeValue, sourcePath)
  const sourceSegment = sourcePath.at(-1)

  if (!isRecord(node) || sourceSegment === undefined) {
    return []
  }

  const sourceArrayPath = sourcePath.slice(0, -1)
  const destination = toKeyedPatchPath(beforeValue, operation.path)
  const arrayPath = destination.slice(0, -1)
  const siblings = getValue(beforeValue, arrayPath)

  if (!Array.isArray(siblings)) {
    return []
  }

  const sourceIndex = isDeepEqual(arrayPath, sourceArrayPath)
    ? siblings.indexOf(node)
    : -1
  const insertPatch = insert(
    [node],
    operation.position,
    shiftPastRemoval(destination, sourceIndex),
  )

  return arrayPath.length === 0
    ? [unset(sourcePath), insertPatch]
    : [unset(sourcePath), setIfMissing([], arrayPath), insertPatch]
}

/**
 * `path` with its last numeric segment moved down by one when it comes
 * after the removed item at `sourceIndex`.
 */
function shiftPastRemoval(path: Path, sourceIndex: number): Path {
  const last = path.at(-1)

  if (typeof last !== 'number' || sourceIndex < 0 || last <= sourceIndex) {
    return path
  }

  return [...path.slice(0, -1), last - 1]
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
  beforeValue: Array<PortableTextBlock>,
): Array<Patch> {
  const path = toKeyedPatchPath(beforeValue, operation.path)
  const arrayFieldPath = path.slice(0, -1)

  if (arrayFieldPath.length === 0) {
    return [insert([operation.node], operation.position, path)]
  }

  return [
    setIfMissing([], arrayFieldPath),
    insert([operation.node], operation.position, path),
  ]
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

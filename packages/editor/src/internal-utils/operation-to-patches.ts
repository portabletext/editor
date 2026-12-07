import {
  diffMatchPatch,
  insert,
  set,
  setIfMissing,
  unset,
  type Patch,
} from '@portabletext/patches'
import type {PortableTextBlock} from '@portabletext/schema'
import {getSpan} from '@portabletext/traversal'
import type {Node} from '../engine/interfaces/node'
import type {
  EngineOperation,
  InsertOperation,
  InsertTextOperation,
  RemoveTextOperation,
} from '../engine/interfaces/operation'
import type {Path} from '../engine/interfaces/path'
import {hasUsableKey, isAddressableByKey} from '../paths/node-segment'
import type {TraversalSnapshot} from '../traversal/traversal-snapshot'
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
      return insertNodePatch(operation, beforeValue)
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
  beforeValue: Array<PortableTextBlock>,
): Array<Patch> {
  const path = toKeyedPatchPath(beforeValue, operation.path)
  const arrayFieldPath = path.slice(0, -1)

  if (arrayFieldPath.length === 0) {
    // SPIKE: the first block of an empty root field may land in a document
    // that has no field yet.
    return beforeValue.length === 0
      ? [
          setIfMissing([], []),
          insert([operation.node], operation.position, path),
        ]
      : [insert([operation.node], operation.position, path)]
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

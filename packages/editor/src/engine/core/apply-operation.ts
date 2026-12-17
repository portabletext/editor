import {
  applyAll,
  set as setPatchHelper,
  unset as unsetPatchHelper,
  type JSONValue,
  type Patch,
} from '@portabletext/patches'
import {isSpan, type PortableTextBlock} from '@portabletext/schema'
import {
  getNodes,
  pathContains,
  walkPath,
  type WalkedNode,
} from '@portabletext/traversal'
import {getValue} from '../../internal-utils/get-value'
import {safeStringify} from '../../internal-utils/safe-json'
import {nodeSegment, nodeSegments} from '../../paths/node-segment'
import {serializePath} from '../../paths/serialize-path'
import {isNonArrayObject} from '../../utils/is-non-array-object'
import type {Editor} from '../interfaces/editor'
import type {Node} from '../interfaces/node'
import type {
  EngineOperation,
  MoveOperation,
  MoveOperationData,
} from '../interfaces/operation'
import type {Path} from '../interfaces/path'
import type {Point} from '../interfaces/point'
import type {Range} from '../interfaces/range'
import type {Step} from '../point/step-mapper'
import {isBackwardRange} from '../range/is-backward-range'
import {isRange} from '../range/is-range'
import {
  insertChildren,
  modifyChildren,
  modifyDescendant,
  modifyLeaf,
  removeChildren,
} from '../utils/modify'
import {hasRemoteFrame} from './apply-context'
import {getRemovalNearest} from './get-removal-nearest'
import {getSetInverse} from './get-set-inverse'
import {arrayPathOf, type MoveTarget} from './move-target'
import type {OperationTarget} from './operation-target'

/**
 * Apply `op` to the document and return the steps it produced: where the
 * positions in the document went. Anything the steps need from the
 * document before the write (the text a `set` replaces, the caret
 * destination of a removal) is read before writing.
 */
export function applyOperation(
  editor: Editor,
  op: EngineOperation,
  target: OperationTarget,
): Array<Step> {
  switch (op.type) {
    case 'insert': {
      const {path} = op
      let {node} = op

      if (target.kind === 'data') {
        // The path addresses an element of a sidecar array (e.g.
        // `span.marks` or `block.markDefs`) rather than a structural
        // child. Apply the insert as a plain data patch on the owning
        // node so the result matches what the datastore computed. These
        // operations only arrive from remote patches, so no inverse is
        // needed.
        applyOnNode(editor, target, {
          type: 'insert',
          path: target.dataPath,
          position: op.position,
          // Sidecar array members aren't necessarily objects (e.g. `marks`
          // holds strings), so the node is plain JSON data here.
          items: [node as unknown as JSONValue],
        })

        return []
      }

      if (target.kind === 'node' && target.propertyPath.length > 0) {
        throw new Error(
          `Cannot apply an "insert" operation at path ${serializePath(path)} because the last segment is a field name.`,
        )
      }

      const ownerNodes =
        target.kind === 'position'
          ? target.ownerNodes
          : target.kind === 'node'
            ? target.nodes.slice(0, -1)
            : undefined
      const siblingIndex =
        target.kind === 'position'
          ? target.index
          : target.kind === 'node'
            ? target.nodes.at(-1)!.index
            : undefined

      if (ownerNodes === undefined || siblingIndex === undefined) {
        return []
      }

      modifyChildren(editor, ownerNodes, (children) => {
        // Ensure unique keys on inserted nodes (skip during remote/undo/redo)
        if (
          !editor.applyContext.some(
            (frame) =>
              frame.kind === 'remote' ||
              frame.kind === 'undo' ||
              frame.kind === 'redo',
          ) &&
          node != null &&
          node._key !== undefined &&
          children.some((sibling) => sibling?._key === node._key)
        ) {
          node = {...node, _key: editor.snapshot.context.keyGenerator()}
          op.node = node
        }

        const index =
          target.kind === 'node' && op.position === 'after'
            ? siblingIndex + 1
            : target.kind === 'position' && op.position === 'after'
              ? siblingIndex + 1
              : siblingIndex

        if (index > children.length) {
          throw new Error(
            `Cannot apply an "insert" operation at path ${serializePath(path)} because the destination is past the end of the node.`,
          )
        }

        if (!op.inverse && !hasRemoteFrame(editor.applyContext)) {
          op.inverse = {
            type: 'unset',
            path:
              node != null && node._key !== undefined
                ? replaceLastSegment(path, {_key: node._key})
                : path,
          }
        }

        return insertChildren(children, index, node)
      })

      return []
    }

    case 'insert.text': {
      const {offset, text} = op
      if (text.length === 0) {
        return []
      }

      if (target.kind !== 'node') {
        return []
      }

      modifyLeaf(editor, target.nodes, (node) => {
        const before = node.text.slice(0, offset)
        const after = node.text.slice(offset)

        return {
          ...node,
          text: before + text + after,
        }
      })

      return [
        {
          type: 'insert.text',
          path: target.nodes.at(-1)!.path,
          offset,
          length: text.length,
        },
      ]
    }

    case 'remove.text': {
      const {offset, text} = op
      if (text.length === 0) {
        return []
      }

      if (target.kind !== 'node') {
        return []
      }

      modifyLeaf(editor, target.nodes, (node) => {
        const before = node.text.slice(0, offset)
        const after = node.text.slice(offset + text.length)

        return {
          ...node,
          text: before + after,
        }
      })

      return [
        {
          type: 'remove.text',
          path: target.nodes.at(-1)!.path,
          offset,
          length: text.length,
        },
      ]
    }

    case 'set': {
      const {path, value} = op

      if (!op.inverse && !hasRemoteFrame(editor.applyContext)) {
        op.inverse = getSetInverse(editor, path, value)
      }

      if (target.kind === 'root') {
        if (!Array.isArray(value)) {
          return []
        }

        const oldValue = editor.snapshot.context.value
        editor.snapshot.context.value = value as unknown as PortableTextBlock[]

        return removeArrayItems(
          editor,
          [],
          oldValue,
          editor.snapshot.context.value,
        )
      }

      if (target.kind === 'data') {
        // The path addresses data inside a sidecar array (e.g.
        // `span.marks[0]` or a `markDefs` entry). Apply the set as a plain
        // data patch on the owning node. No position sits in that data.
        applyOnNode(editor, target, setPatchHelper(value, target.dataPath))

        return []
      }

      if (target.kind !== 'node') {
        return []
      }

      const {nodes, propertyPath} = target
      const node = nodes.at(-1)!

      if (propertyPath.length === 0) {
        // Full node replacement: replace the node at the path with value
        if (!isNonArrayObject(value) && !hasRemoteFrame(editor.applyContext)) {
          return []
        }

        const steps: Array<Step> = [
          {
            type: 'remove',
            path: node.path,
            nearest: getSelectionNearest(editor, node.path),
          },
        ]

        modifyDescendant(editor, nodes, () => {
          return value as Node
        })

        return steps
      }

      const steps = getPropertySetSteps(editor, node, propertyPath, value)

      if (propertyPath.length === 1) {
        const propertyName = propertyPath[0]!
        modifyDescendant(editor, nodes, (node) => {
          return {...node, [propertyName]: value} as typeof node
        })
      } else {
        // Multiple property segments: deep set on the resolved node
        modifyDescendant(editor, nodes, (node) => {
          return deepSet(node, propertyPath, value)
        })
      }

      return steps
    }

    case 'unset': {
      const {path} = op

      // Root-level unset: remove all children
      if (target.kind === 'root') {
        if (!op.inverse && !hasRemoteFrame(editor.applyContext)) {
          op.inverse = {
            type: 'set',
            path,
            value: editor.snapshot.context.value,
          }
        }
        editor.snapshot.context.value = []
        return [{type: 'remove', path: [], nearest: null}]
      }

      if (target.kind === 'data') {
        // The path addresses an element of a sidecar array (e.g.
        // `span.marks[0]` or `block.markDefs[_key==...]`) rather than a
        // structural child. No position sits in it, so apply it as a plain
        // data patch on the node the walk reached.
        if (!op.inverse && !hasRemoteFrame(editor.applyContext)) {
          if (typeof path[path.length - 1] === 'string') {
            const previousValue = getValue(editor.snapshot.context.value, path)
            if (previousValue === undefined) {
              return []
            }
            op.inverse = {type: 'set', path, value: previousValue}
          } else {
            const arrayValue = getValue(
              editor.snapshot.context.value,
              path.slice(0, -1),
            )
            if (Array.isArray(arrayValue)) {
              op.inverse = {
                type: 'set',
                path: path.slice(0, -1),
                value: arrayValue,
              }
            }
          }
        }

        applyOnNode(editor, target, unsetPatchHelper(target.dataPath))

        return []
      }

      if (target.kind !== 'node') {
        return []
      }

      if (target.propertyPath.length === 0) {
        const removedNode = target.nodes.at(-1)!
        // The walk names the node by key where its key addresses it, so a
        // removal by index maps keyed positions inside the node too.
        const steps: Array<Step> = [
          {
            type: 'remove',
            path: removedNode.path,
            nearest: getSelectionNearest(editor, removedNode.path),
          },
        ]

        modifyChildren(editor, target.nodes.slice(0, -1), (children) => {
          const index = removedNode.index

          if (index >= children.length) {
            throw new Error(
              `Cannot apply an "unset" (node removal) operation at path ${serializePath(path)} because the node was not found.`,
            )
          }

          if (!op.inverse && !hasRemoteFrame(editor.applyContext)) {
            const previousSibling = index > 0 ? children[index - 1] : undefined
            if (previousSibling?._key) {
              op.inverse = {
                type: 'insert',
                path: [...path.slice(0, -1), {_key: previousSibling._key}],
                node: children[index]!,
                position: 'after',
              }
            } else {
              op.inverse = {
                type: 'insert',
                path: [...path.slice(0, -1), 0],
                node: children[index]!,
                position: 'before',
              }
            }
          }

          return removeChildren(children, index, 1)
        })

        return steps
      }

      // Property removal
      const {nodes, propertyPath: unsetPropertyPath} = target

      if (!op.inverse && !hasRemoteFrame(editor.applyContext)) {
        const previousValue = getValue(editor.snapshot.context.value, path)
        if (previousValue === undefined) {
          return []
        }
        op.inverse = {type: 'set', path, value: previousValue}
      }

      const steps = getPropertyUnsetSteps(
        editor,
        nodes.at(-1)!,
        unsetPropertyPath,
      )

      if (unsetPropertyPath.length === 1) {
        const propertyName = unsetPropertyPath[0]!
        modifyDescendant(editor, nodes, (node) => {
          const newNode = {...node}
          delete (newNode as Record<string, unknown>)[propertyName]
          return newNode
        })
      } else {
        // Multiple property segments: deep unset on the resolved node
        modifyDescendant(editor, nodes, (node) => {
          return deepUnset(node, unsetPropertyPath)
        })
      }

      return steps
    }

    case 'move': {
      if (target.kind !== 'move') {
        return []
      }

      return applyMove(editor, op, target)
    }

    case 'set.selection': {
      const {newProperties} = op

      if (newProperties == null) {
        editor.snapshot.context.selection = null
        return []
      }

      if (editor.snapshot.context.selection == null) {
        if (!isRange(newProperties)) {
          throw new Error(
            `Cannot apply an incomplete "set.selection" operation properties ${safeStringify(
              newProperties,
            )} when there is no current selection.`,
          )
        }

        editor.snapshot.context.selection = {
          ...newProperties,
          backward: isBackwardRange(newProperties, editor.snapshot.context),
        }
        return []
      }

      const selection = {...editor.snapshot.context.selection}

      for (const key in newProperties) {
        const value = newProperties[key as keyof Range]

        if (value == null) {
          if (key === 'anchor' || key === 'focus') {
            throw new Error(`Cannot remove the "${key}" selection property`)
          }

          delete selection[key as keyof Range]
        } else {
          selection[key as keyof Range] = value
        }
      }

      editor.snapshot.context.selection = {
        ...selection,
        backward: isBackwardRange(selection, editor.snapshot.context),
      }

      return []
    }
  }
}

/**
 * Take the node out of its array and put it at the resolved destination,
 * in one write. The destination owner is walked again once the node is
 * out, because it may share ancestors with the source. Returns the `move`
 * step from the node's old path to its new one.
 */
function applyMove(
  editor: Editor,
  op: MoveOperation,
  target: MoveTarget,
): Array<Step> {
  const {source} = target
  const node = source.node
  const sourceArrayPath = arrayPathOf(target.sourceOwnerNodes)
  const destinationArrayPath = arrayPathOf(target.ownerNodes)
  // The destination index counts the node's own place when it moves
  // later in its own array.
  const index =
    target.sameArray && target.index > source.index
      ? target.index - 1
      : target.index

  if (!op.inverse && !hasRemoteFrame(editor.applyContext)) {
    op.inverse = {
      ...getMoveBack(
        source,
        sourceArrayPath,
        target.sameArray && index <= source.index ? 1 : 0,
      ),
      type: 'move',
      from: [...destinationArrayPath, nodeSegment(node, index)],
    }
  }

  modifyChildren(editor, target.sourceOwnerNodes, (children) =>
    removeChildren(children, source.index, 1),
  )

  modifyChildren(
    editor,
    walkOwnerNodes(editor, target.ownerNodes),
    (children) => insertChildren(children, index, node),
  )

  return [
    {
      type: 'move',
      from: source.path,
      position: null,
      path: [...destinationArrayPath, nodeSegment(node, index)],
    },
  ]
}

/**
 * Where the node at `source` goes back to, addressed on the document after
 * the move: after its previous sibling, before its next one, or before
 * index `0` of its array when it was the only child. `shift` is 1 when
 * the node landed earlier in its own array, which moves its old neighbours
 * up by one.
 */
function getMoveBack(
  source: WalkedNode,
  arrayPath: Path,
  shift: number,
): Pick<MoveOperationData, 'position' | 'path'> {
  const previous = source.siblings[source.index - 1]

  if (previous !== undefined) {
    return {
      position: 'after',
      path: [...arrayPath, nodeSegment(previous, source.index - 1 + shift)],
    }
  }

  const next = source.siblings[source.index + 1]

  if (next !== undefined) {
    return {
      position: 'before',
      path: [...arrayPath, nodeSegment(next, source.index + shift)],
    }
  }

  return {position: 'before', path: [...arrayPath, 0]}
}

/**
 * Walk `ownerNodes` again on the current document, by the last owner's
 * path.
 */
function walkOwnerNodes(
  editor: Editor,
  ownerNodes: ReadonlyArray<WalkedNode>,
): Array<WalkedNode> {
  const owner = ownerNodes.at(-1)

  if (!owner) {
    return []
  }

  const walk = walkPath(editor.snapshot, owner.path)

  if (walk.status !== 'found' || walk.rest.length > 0) {
    throw new Error(
      `Cannot apply a "move" operation because the destination at path ${serializePath(owner.path)} was not found after the node was removed.`,
    )
  }

  return walk.nodes
}

/**
 * The steps of a `set` at `propertyPath` on `node`, read before the write.
 *
 * - `_key`: the node keeps its content under the new key, a move.
 * - a span's `text`: the old text is removed and the new text inserted.
 * - the node's structural child array: every old child is removed, each
 *   carrying the start of the first new span as its caret destination.
 * - any other property holds no position.
 */
function getPropertySetSteps(
  editor: Editor,
  node: WalkedNode,
  propertyPath: ReadonlyArray<string>,
  value: unknown,
): Array<Step> {
  if (propertyPath.length !== 1) {
    return []
  }

  const propertyName = propertyPath[0]!

  if (propertyName === '_key') {
    if (typeof value !== 'string' || value === node.node._key) {
      return []
    }

    const path = [...node.path.slice(0, -1), {_key: value}]

    return [{type: 'move', from: node.path, position: null, path}]
  }

  if (
    propertyName === 'text' &&
    isSpan({schema: editor.snapshot.context.schema}, node.node)
  ) {
    const newText = typeof value === 'string' ? value : ''

    return replaceTextSteps(node.path, node.node.text, newText)
  }

  if (node.children && propertyName === node.children.fieldName) {
    return removeArrayItems(
      editor,
      [...node.path, propertyName],
      node.children.children,
      Array.isArray(value) ? value : [],
    )
  }

  return []
}

/**
 * The steps of an `unset` at `propertyPath` on `node`, read before the
 * write: a span's `text` is removed, every child of the node's structural
 * child array is removed, and any other property holds no position.
 */
function getPropertyUnsetSteps(
  editor: Editor,
  node: WalkedNode,
  propertyPath: ReadonlyArray<string>,
): Array<Step> {
  if (propertyPath.length !== 1) {
    return []
  }

  const propertyName = propertyPath[0]!

  if (
    propertyName === 'text' &&
    isSpan({schema: editor.snapshot.context.schema}, node.node)
  ) {
    return replaceTextSteps(node.path, node.node.text, '')
  }

  if (node.children && propertyName === node.children.fieldName) {
    return removeArrayItems(
      editor,
      [...node.path, propertyName],
      node.children.children,
      [],
    )
  }

  return []
}

function replaceTextSteps(
  path: Path,
  oldText: string,
  newText: string,
): Array<Step> {
  const steps: Array<Step> = []

  if (oldText.length > 0) {
    steps.push({type: 'remove.text', path, offset: 0, length: oldText.length})
  }

  if (newText.length > 0) {
    steps.push({type: 'insert.text', path, offset: 0, length: newText.length})
  }

  return steps
}

/**
 * Remove every item of the array at `arrayPath`, even an item whose key
 * comes back in `newItems`: a key is only unique among siblings, so a key
 * that comes back does not name the same content. Every removal carries
 * the start of the first span among `newItems` as its caret destination,
 * or `null` when they hold no span.
 */
function removeArrayItems(
  editor: Editor,
  arrayPath: Path,
  oldItems: ReadonlyArray<unknown>,
  newItems: ReadonlyArray<unknown>,
): Array<Step> {
  if (oldItems.length === 0) {
    return []
  }

  const nearest = firstSpanPoint(editor, arrayPath, newItems)

  return nodeSegments(oldItems).map((segment) => ({
    type: 'remove',
    path: [...arrayPath, segment],
    nearest,
  }))
}

/**
 * The start of the first span among `items` in document order, addressed
 * as it will be once `items` sit at `arrayPath`.
 */
function firstSpanPoint(
  editor: Editor,
  arrayPath: Path,
  items: ReadonlyArray<unknown>,
): Point | null {
  const schema = editor.snapshot.context.schema

  const segments = nodeSegments(items)

  for (const [index, segment] of segments.entries()) {
    const item = items[index]
    const itemPath = [...arrayPath, segment]

    if (isSpan({schema}, item)) {
      return {path: itemPath, offset: 0}
    }

    if (!isNonArrayObject(item)) {
      continue
    }

    const [span] = getNodes(
      {context: {...editor.snapshot.context, value: [item as Node]}},
      {match: (node) => isSpan({schema}, node)},
    )

    if (span) {
      return {path: [...itemPath, ...span.path.slice(1)], offset: 0}
    }
  }

  return null
}

/**
 * Apply a patch as plain data on the node a `data` target ends at, the way
 * the datastore applies it. Used for operations addressing sidecar arrays,
 * which have no structural children to insert into or remove from.
 */
function applyOnNode(
  editor: Editor,
  target: Extract<OperationTarget, {kind: 'data'}>,
  patch: Patch,
): void {
  modifyDescendant(editor, target.nodes, (node) => applyAll(node, [patch]))
}

/**
 * Replace the last segment in a path.
 */
function replaceLastSegment(path: Path, segment: Path[number]): Path {
  if (path.length === 0) {
    return [segment]
  }
  const result = [...path]
  result[result.length - 1] = segment
  return result
}

/**
 * Deep set a value at a property path on a node.
 * Returns a new node with the value set at the nested path.
 */
function deepSet<N extends Node>(
  node: N,
  propertyPath: string[],
  value: unknown,
): N {
  if (propertyPath.length === 0) {
    return node
  }

  if (propertyPath.length === 1) {
    return {...node, [propertyPath[0]!]: value}
  }

  const [head, ...tail] = propertyPath
  const currentValue = (node as Record<string, unknown>)[head!]
  const nested =
    currentValue !== null && typeof currentValue === 'object'
      ? currentValue
      : {}

  return {
    ...node,
    [head!]: deepSetObject(nested as Record<string, unknown>, tail, value),
  }
}

/**
 * Deep set a value at a property path on a plain object.
 */
function deepSetObject(
  object: Record<string, unknown>,
  propertyPath: string[],
  value: unknown,
): Record<string, unknown> {
  if (propertyPath.length === 0) {
    return object
  }

  if (propertyPath.length === 1) {
    return {...object, [propertyPath[0]!]: value}
  }

  const [head, ...tail] = propertyPath
  const currentValue = object[head!]
  const nested =
    currentValue !== null && typeof currentValue === 'object'
      ? currentValue
      : {}

  return {
    ...object,
    [head!]: deepSetObject(nested as Record<string, unknown>, tail, value),
  }
}

/**
 * Deep unset a value at a property path on a node.
 * Returns a new node with the value removed at the nested path.
 */
function deepUnset<N extends Node>(node: N, propertyPath: string[]): N {
  if (propertyPath.length === 0) {
    return node
  }

  if (propertyPath.length === 1) {
    const newNode = {...node}
    delete (newNode as Record<string, unknown>)[propertyPath[0]!]
    return newNode
  }

  const [head, ...tail] = propertyPath
  const currentValue = (node as Record<string, unknown>)[head!]

  if (currentValue === null || typeof currentValue !== 'object') {
    return node
  }

  return {
    ...node,
    [head!]: deepUnsetObject(currentValue as Record<string, unknown>, tail),
  }
}

/**
 * Deep unset a value at a property path on a plain object.
 */
function deepUnsetObject(
  object: Record<string, unknown>,
  propertyPath: string[],
): Record<string, unknown> {
  if (propertyPath.length === 0) {
    return object
  }

  if (Array.isArray(object)) {
    // A property name cannot reach inside an array, and spreading one would
    // turn it into an object.
    return object
  }

  if (propertyPath.length === 1) {
    const newObject = {...object}
    delete newObject[propertyPath[0]!]
    return newObject
  }

  const [head, ...tail] = propertyPath
  const currentValue = object[head!]

  if (currentValue === null || typeof currentValue !== 'object') {
    return object
  }

  return {
    ...object,
    [head!]: deepUnsetObject(currentValue as Record<string, unknown>, tail),
  }
}

/**
 * The caret destination for a removal of the node at `path`, computed
 * only when the selection has an endpoint inside it: the selection is the
 * one consumer that falls back to `nearest`, and computing it for every
 * removal scans for neighbouring spans each time.
 */
function getSelectionNearest(editor: Editor, path: Path): Point | null {
  const selection = editor.snapshot.context.selection

  if (
    !selection ||
    (!pathContains(path, selection.anchor.path) &&
      !pathContains(path, selection.focus.path))
  ) {
    return null
  }

  return getRemovalNearest(editor, path)
}

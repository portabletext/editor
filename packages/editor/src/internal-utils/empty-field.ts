import {getNode} from '@portabletext/traversal'
import {end as editorEnd} from '../engine/editor/end'
import type {Node} from '../engine/interfaces/node'
import type {Path} from '../engine/interfaces/path'
import type {Point} from '../engine/interfaces/point'
import {isBackwardRange} from '../engine/range/is-backward-range'
import {resolveContainerAt} from '../schema/resolve-container-at'
import type {TraversalSnapshot} from '../traversal/traversal-snapshot'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import {createPlaceholderBlock} from './create-placeholder-block'

/**
 * SPIKE: an empty array field that accepts text blocks. `fieldPath` is `[]`
 * for the root field and `[...containerPath, fieldName]` for a container
 * field. A caret in it is `{path: fieldPath, offset: 0}`.
 */
export type EmptyField = {fieldPath: Path}

export function getEmptyField(
  snapshot: TraversalSnapshot,
  path: Path,
): EmptyField | undefined {
  if (path.length === 0) {
    return snapshot.context.value.length === 0 ? {fieldPath: []} : undefined
  }

  const fieldName = path.at(-1)

  if (typeof fieldName !== 'string' || path.length < 2) {
    return undefined
  }

  const fieldValue = getTextBlockFieldValue(snapshot, path)

  return fieldValue && fieldValue.length === 0 ? {fieldPath: path} : undefined
}

/**
 * The children of the array field at `fieldPath` (`[]` for the root, or
 * `[...containerPath, fieldName]`), if that field is a registered container
 * field that accepts text blocks.
 */
export function getTextBlockFieldValue(
  snapshot: TraversalSnapshot,
  fieldPath: Path,
): Array<Node> | undefined {
  if (fieldPath.length === 0) {
    return snapshot.context.value
  }

  const fieldName = fieldPath.at(-1)

  if (typeof fieldName !== 'string' || fieldPath.length < 2) {
    return undefined
  }

  const containerPath = fieldPath.slice(0, -1)
  const resolved = resolveContainerAt(
    snapshot.context.containers,
    snapshot.context.value,
    containerPath,
  )

  if (
    !resolved ||
    !('field' in resolved) ||
    resolved.field.name !== fieldName ||
    !resolved.field.of.some((definition) => definition.type === 'block')
  ) {
    return undefined
  }

  const container = getNode(snapshot, containerPath)
  const fieldValue = container
    ? (container.node as Record<string, unknown>)[fieldName]
    : undefined

  return Array.isArray(fieldValue) ? (fieldValue as Array<Node>) : undefined
}

/**
 * Whether a point names a field rather than a node: the root (`[]`) or a
 * path ending in a field name.
 */
export function isFieldShapedPoint(point: Point): boolean {
  return point.path.length === 0 || typeof point.path.at(-1) === 'string'
}

/**
 * After an operation fills an empty field, a caret at the field point moves
 * to the end of the field's last block. A field point whose field is gone
 * clears the selection.
 */
export function relocateFieldSelection(editor: PortableTextEditorEngine) {
  const selection = editor.snapshot.context.selection

  if (!selection) {
    return
  }

  let changed = false
  const relocate = (point: Point): Point | null => {
    if (
      !isFieldShapedPoint(point) ||
      getEmptyField(editor.snapshot, point.path)
    ) {
      return point
    }
    const fieldValue = getTextBlockFieldValue(editor.snapshot, point.path)
    if (!fieldValue) {
      // A data path (for example `markDefs`) is not a field point.
      return point
    }
    const lastChild = fieldValue.at(-1)
    changed = true
    if (!lastChild || typeof lastChild._key !== 'string') {
      return null
    }
    return editorEnd(editor, [...point.path, {_key: lastChild._key}])
  }

  const anchor = relocate(selection.anchor)
  const focus = relocate(selection.focus)

  if (!changed) {
    return
  }

  editor.snapshot.context.selection =
    anchor && focus
      ? {
          anchor,
          focus,
          backward: isBackwardRange({anchor, focus}, editor.snapshot.context),
        }
      : null
}

export function isEmptyFieldPoint(
  snapshot: TraversalSnapshot,
  point: Point,
): boolean {
  return getEmptyField(snapshot, point.path) !== undefined
}

/**
 * The empty field a container at `containerPath` renders, if its child
 * field is empty.
 */
export function getEmptyContainerField(
  snapshot: TraversalSnapshot,
  containerPath: Path,
): EmptyField | undefined {
  const resolved = resolveContainerAt(
    snapshot.context.containers,
    snapshot.context.value,
    containerPath,
  )

  if (!resolved || !('field' in resolved)) {
    return undefined
  }

  return getEmptyField(snapshot, [...containerPath, resolved.field.name])
}

/**
 * Inserts a text block into the empty field and puts the caret at its
 * start. Keys come from the editor's `keyGenerator`.
 */
export function materializeEmptyField(
  editor: PortableTextEditorEngine,
  emptyField: EmptyField,
): Path {
  const block = createPlaceholderBlock(
    editor.snapshot,
    emptyField.fieldPath.length === 0 ? undefined : emptyField.fieldPath,
  ) as Node & {children: Array<{_key: string; marks?: Array<string>}>}

  // A decorator toggled at the field point marks the text the first edit
  // inserts, as it would on an empty span.
  const decorators = Object.entries(editor.snapshot.decoratorState)
    .filter(([, active]) => active === true)
    .map(([decorator]) => decorator)
  if (decorators.length > 0) {
    block.children[0]!.marks = decorators
  }

  editor.apply({
    type: 'insert',
    path: [...emptyField.fieldPath, 0],
    node: block,
    position: 'before',
  })

  const blockPath =
    emptyField.fieldPath.length === 0
      ? [{_key: block._key}]
      : [...emptyField.fieldPath, {_key: block._key}]
  const spanPath: Path = [
    ...blockPath,
    'children',
    {_key: block.children[0]!._key},
  ]

  return spanPath
}

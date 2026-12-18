import {applyAll, set} from '@portabletext/patches'
import {getSubSchema, type Schema} from '@portabletext/schema'
import {pathContains, pathEquals} from '@portabletext/traversal'
import type {EditorSnapshot} from '../editor/editor-snapshot'
import type {Point} from '../engine/interfaces/point'
import type {Range} from '../engine/interfaces/range'
import {isRange} from '../engine/range/is-range'
import {applySelect} from '../internal-utils/apply-selection'
import {buildIndexMaps} from '../internal-utils/build-index-maps'
import {createPlaceholderBlock} from '../internal-utils/create-placeholder-block'
import {resolveFieldPoint} from '../internal-utils/field-point'
import {getValue} from '../internal-utils/get-value'
import {IndexMap} from '../internal-utils/index-map'
import type {PreparedOperation} from '../operations/operation.perform'
import type {InternalOperation} from '../operations/operation.types'
import {serializePath} from '../paths/serialize-path'
import {resolveContainerAt} from '../schema/resolve-container-at'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import type {Path} from '../types/paths'
import {defaultKeyGenerator} from '../utils/key-generator'
import {isCustomBehaviorEvent, type BehaviorEvent} from './behavior.types.event'

type Candidate = {
  field: Point
  schema: Schema
  block: ReturnType<typeof createPlaceholderBlock>
  path: Path
  span: Point
}

export class EmptyFields {
  private candidates = new Map<string, Candidate>()
  undoStepId: string | undefined

  private editor: PortableTextEditorEngine

  constructor(editor: PortableTextEditorEngine) {
    this.editor = editor
  }

  projectEvent<Event extends BehaviorEvent>(event: Event): Event {
    if (isCustomBehaviorEvent(event)) {
      return event
    }
    if ('at' in event && isRange(event.at)) {
      return {...event, at: this.projectRange(event.at)}
    }
    if (
      'originEvent' in event &&
      event.originEvent &&
      'type' in event.originEvent &&
      'position' in event.originEvent
    ) {
      return {...event, originEvent: this.projectEvent(event.originEvent)}
    }
    if ('position' in event && typeof event.position === 'object') {
      const position = this.projectPosition(event.position)
      if ('dragOrigin' in event && event.dragOrigin) {
        return {
          ...event,
          position,
          dragOrigin: this.projectPosition(event.dragOrigin),
        }
      }
      return {...event, position}
    }
    return event
  }

  projectSnapshot(snapshot: EditorSnapshot): EditorSnapshot {
    const selection =
      snapshot.context.selection &&
      this.projectRange(snapshot.context.selection)
    if (!this.candidates.size) {
      return snapshot
    }
    let value = snapshot.context.value
    for (const {field, block} of this.candidates.values()) {
      if (!resolveFieldPoint(snapshot, field)) {
        continue
      }
      value =
        field.path.length === 0
          ? [block]
          : applyAll(value, [set([block], field.path)])
    }
    const context = {...snapshot.context, value, selection}
    const indexMap = new IndexMap()
    buildIndexMaps(context, {indexMap})
    return {...snapshot, context, indexMap}
  }

  prepare(operation: InternalOperation): PreparedOperation | undefined {
    if (!this.candidates.size) {
      return operation
    }
    const {editor} = operation
    if (
      operation.type === 'select' ||
      operation.type === 'delete' ||
      (operation.type === 'insert.block' &&
        operation.placement === 'auto' &&
        editor.snapshot.context.value.length === 0)
    ) {
      if (operation.at) {
        const at = mapRange(
          operation.at,
          (point) => this.find(point.path)?.field ?? point,
        )
        if (at !== operation.at) {
          return {
            ...operation,
            at,
            withoutHistory: operation.type === 'select' && !this.undoStepId,
          }
        }
      } else if (operation.type === 'select' && !this.undoStepId) {
        const selection = editor.snapshot.context.selection
        if (selection && this.find(selection.focus.path)) {
          return {...operation, withoutHistory: true}
        }
      }
      return operation
    }
    if (
      operation.type === 'history.undo' ||
      operation.type === 'history.redo' ||
      operation.type === 'move.backward' ||
      operation.type === 'move.forward' ||
      (operation.type === 'insert.text' && !operation.text)
    ) {
      return operation
    }
    // `insert.text` only addresses `at` when `offset` is also set; without it
    // the operation writes at the caret.
    const addressed =
      operation.type === 'insert.text'
        ? operation.offset === undefined
          ? undefined
          : operation.at
        : 'at' in operation
          ? operation.at
          : undefined
    const at = addressed ?? editor.snapshot.context.selection
    if (!at) {
      return operation
    }
    const target = Array.isArray(at) ? at : at.focus.path
    const candidate = this.find(target, !Array.isArray(at))
    if (!candidate) {
      return operation
    }
    const {field, block, span, schema} = candidate
    if (
      operation.type === 'insert' &&
      pathEquals(operation.at, candidate.path)
    ) {
      return {...operation, at: [...field.path, 0], position: 'before'}
    }
    if (
      operation.type === 'block.set' &&
      Object.keys(operation.props).length === 1 &&
      'style' in operation.props &&
      !schema.styles.some((style) => style.name === operation.props['style'])
    ) {
      return undefined
    }
    if (
      'decorator' in operation &&
      !schema.decorators.some((mark) => mark.name === operation.decorator)
    ) {
      return undefined
    }
    this.undoStepId ??= editor.undoStepId ?? defaultKeyGenerator()
    editor.undoStepId = this.undoStepId
    const selection = editor.snapshot.context.selection
    const projected =
      selection &&
      mapRange(selection, (point) =>
        this.find(point.path) === candidate ? span : point,
      )
    if (Array.isArray(getValue(editor.snapshot.context.value, field.path))) {
      editor.apply({
        type: 'insert',
        path: [...field.path, 0],
        position: 'before',
        node: block,
      })
    } else {
      editor.apply({type: 'set', path: field.path, value: [block]})
    }
    this.candidates.delete(serializePath(field.path))
    if (projected && projected !== selection) {
      applySelect(editor, projected)
    }
    return operation
  }

  get pending() {
    return this.candidates.size > 0
  }

  private find(path: Path, includeField = true) {
    if (includeField) {
      const field = resolveFieldPoint(this.editor.snapshot, {path, offset: 0})
      if (field) {
        return this.candidates.get(serializePath(field.path))
      }
    }
    for (const candidate of this.candidates.values()) {
      if (
        pathContains(candidate.path, path) &&
        resolveFieldPoint(this.editor.snapshot, candidate.field)
      ) {
        return candidate
      }
    }
    return undefined
  }

  private projectPosition<Position extends {selection: Range}>(
    position: Position,
  ): Position {
    if (!isRange(position?.selection)) {
      return position
    }
    const selection = this.projectRange(position.selection)
    return selection === position.selection
      ? position
      : {...position, selection}
  }

  private projectRange(range: Range) {
    return mapRange(range, (point) => {
      if (point.path.length && typeof point.path.at(-1) !== 'string') {
        return point
      }
      const snapshot = this.editor.snapshot
      const field = resolveFieldPoint(snapshot, point)
      if (!field) {
        return point
      }
      const key = serializePath(field.path)
      const existing = this.candidates.get(key)
      if (existing) {
        return existing.span
      }
      const container = resolveContainerAt(snapshot, field.path)
      const childField =
        container && 'field' in container ? container.field : undefined
      const schema = childField
        ? getSubSchema(snapshot.context.schema, childField.of)
        : snapshot.context.schema
      const block = createPlaceholderBlock(snapshot, childField)
      const child = block.children[0]!
      child.marks = Object.keys(snapshot.decoratorState).filter(
        (mark) => snapshot.decoratorState[mark],
      )
      const path = [...field.path, {_key: block._key}]
      const span = {path: [...path, 'children', {_key: child._key}], offset: 0}
      this.candidates.set(key, {field, schema, block, path, span})
      return span
    })
  }
}

function mapRange(range: Range, map: (point: Point) => Point): Range {
  const anchor = map(range.anchor)
  const focus = map(range.focus)
  return anchor === range.anchor && focus === range.focus
    ? range
    : {...range, anchor, focus}
}

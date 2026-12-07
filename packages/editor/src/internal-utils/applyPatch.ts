import type {
  DecPatch,
  DiffMatchPatch,
  IncPatch,
  InsertPatch,
  Patch,
  SetIfMissingPatch,
  SetPatch,
  UnsetPatch,
} from '@portabletext/patches'
import {type PortableTextBlock} from '@portabletext/schema'
import {getSpan} from '@portabletext/traversal'
import {
  cleanupEfficiency,
  DIFF_DELETE,
  DIFF_EQUAL,
  DIFF_INSERT,
  applyPatches as diffMatchPatchApplyPatches,
  makeDiff,
  parsePatch,
} from '@sanity/diff-match-patch'
import type {EditorContext} from '../editor/editor-snapshot'
import type {Node} from '../engine/interfaces/node'
import {hasUsableKey, isAddressableByKey} from '../paths/node-segment'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import type {KeyedSegment, Path} from '../types/paths'
import {isRecord} from '../utils/asserters'
import {isKeyedSegment} from '../utils/util.is-keyed-segment'
import {applyDeselect} from './apply-selection'
import {isEqualValues} from './equality'
import {getValue} from './get-value'
import {parseRangeSegment, resolveRange} from './range-segment'
import {isEqualToEmptyEditor} from './values'

/**
 * Creates a function that can apply a patch onto a PortableTextEditorEngine.
 */
export function createApplyPatch(
  context: Pick<EditorContext, 'schema' | 'keyGenerator'> & {
    initialValue: Array<PortableTextBlock> | undefined
  },
): (editor: PortableTextEditorEngine, patch: Patch) => boolean {
  return (editor: PortableTextEditorEngine, incomingPatch: Patch): boolean => {
    const patch = resolveNegativeIndexes(
      editor.snapshot.context.value,
      incomingPatch,
    )

    if (!patch) {
      return false
    }

    let changed = false

    try {
      switch (patch.type) {
        case 'insert':
          changed = insertPatch(
            context,
            editor,
            patch,
            typeof incomingPatch.path[0] === 'number',
          )
          break
        case 'unset':
          changed = unsetPatch(editor, patch)
          break
        case 'set':
          changed = setPatch(editor, patch)
          break
        case 'setIfMissing':
          changed = setPatch(editor, patch)
          break
        case 'diffMatchPatch':
          changed = diffMatchPatch(editor, patch)
          break
        case 'inc':
        case 'dec':
          changed = incDecPatch(editor, patch)
          break
      }
    } catch (err) {
      console.error(err)
    }

    return changed
  }
}

/**
 * Like Sanity, a negative index counts from the end of the array its
 * segment selects in, against the value just before the patch. Returns
 * `undefined` when a negative index falls before the start of its array,
 * since the patch then addresses nothing.
 */
function resolveNegativeIndexes(
  value: Array<PortableTextBlock>,
  patch: Patch,
): Patch | undefined {
  if (
    patch.type === 'insert' &&
    patch.path.at(-1) === -1 &&
    !patch.path.slice(0, -1).some((segment) => isNegativeIndex(segment))
  ) {
    const arrayValue =
      patch.path.length === 1 ? value : getValue(value, patch.path.slice(0, -1))
    if (Array.isArray(arrayValue) && arrayValue.length === 0) {
      // SPIKE: like Sanity, an insert at -1 into an empty array inserts its
      // items, whatever their number or the position.
      return {
        ...patch,
        path: [...patch.path.slice(0, -1), 0],
        position: 'before',
      }
    }
  }

  if (
    patch.type !== 'set' &&
    patch.type !== 'unset' &&
    patch.type !== 'inc' &&
    patch.type !== 'dec' &&
    !(
      patch.type === 'insert' &&
      (patch.items.length === 1 || patch.position === 'replace')
    )
  ) {
    return patch
  }

  if (!patch.path.some((segment) => isNegativeIndex(segment))) {
    return patch
  }

  const path: Path = []
  let current: unknown = value

  for (const [segmentIndex, segment] of patch.path.entries()) {
    if (
      patch.type === 'insert' &&
      segment === -1 &&
      segmentIndex === patch.path.length - 1 &&
      Array.isArray(current) &&
      current.length === 0
    ) {
      // Like Sanity, an insert at -1 into an empty array inserts its items,
      // whatever the position.
      return {...patch, path: [...path, 0], position: 'before'}
    }

    if (isNegativeIndex(segment)) {
      if (!Array.isArray(current) || current.length + segment < 0) {
        return undefined
      }

      const index = current.length + segment
      const element: unknown = current[index]
      const key =
        typeof element === 'object' && element !== null && '_key' in element
          ? element['_key']
          : undefined

      // The rest of the editor resolves keyed segments at any depth, while a
      // numeric segment below the root is not always found. A key that is
      // empty or shared with a sibling would resolve to another item, so
      // the index stays.
      path.push(
        hasUsableKey(key) && isAddressableByKey(current, key)
          ? {_key: key}
          : index,
      )
      current = element
    } else {
      path.push(segment)
      current = getValue(current, [segment])
    }
  }

  return {...patch, path}
}

function isNegativeIndex(segment: Path[number]): segment is number {
  return typeof segment === 'number' && segment < 0
}

function diffMatchPatch(
  editor: Pick<
    PortableTextEditorEngine,
    'apply' | 'onChange' | 'containers' | 'snapshot'
  >,
  patch: DiffMatchPatch,
): boolean {
  const lastSegment = patch.path.at(-1)
  if (lastSegment !== 'text') {
    // Diffing tools also emit `diffMatchPatch` for strings outside span
    // text, e.g. `span.marks[0]` when a decorator is swapped. Resolve the
    // current string, apply the diff, and set the result.
    const currentValue = getValue(editor.snapshot.context.value, patch.path)
    if (typeof currentValue !== 'string') {
      return false
    }

    const [newValue] = diffMatchPatchApplyPatches(
      parsePatch(patch.value),
      currentValue,
      {allowExceedingIndices: true},
    )

    if (newValue === currentValue) {
      return false
    }

    return editor.apply({
      type: 'set',
      path: patch.path,
      value: newValue,
    })
  }

  const spanPath = patch.path.slice(0, -1)
  const spanEntry = getSpan(editor.snapshot, spanPath)

  if (!spanEntry) {
    return false
  }

  const patches = parsePatch(patch.value)
  const [newValue] = diffMatchPatchApplyPatches(patches, spanEntry.node.text, {
    allowExceedingIndices: true,
  })
  const diff = cleanupEfficiency(makeDiff(spanEntry.node.text, newValue), 5)

  let changed = false
  let offset = 0
  for (const [op, text] of diff) {
    if (op === DIFF_INSERT) {
      changed =
        editor.apply({
          type: 'insert.text',
          path: spanEntry.path,
          offset,
          text,
        }) || changed
      offset += text.length
    } else if (op === DIFF_DELETE) {
      changed =
        editor.apply({
          type: 'remove.text',
          path: spanEntry.path,
          offset,
          text,
        }) || changed
    } else if (op === DIFF_EQUAL) {
      offset += text.length
    }
  }

  return changed
}

function insertPatch(
  context: Pick<EditorContext, 'schema' | 'keyGenerator'> & {
    initialValue: Array<PortableTextBlock> | undefined
  },
  editor: PortableTextEditorEngine,
  patch: InsertPatch,
  addressedByRootIndex: boolean,
) {
  const {items, position} = patch

  const editorWasEmptyBefore =
    patch.path.length === 1 &&
    isEqualToEmptyEditor(
      context.initialValue,
      editor.snapshot.context.value,
      context.schema,
    ) &&
    (editor.valueUnsetEmitted ||
      // Mirrors `wasPlaceholder` in `field-lifecycle-patches.ts`: once
      // this editor's stream has unset the field, a value-equal recording
      // is not proof of persistence.
      !isEqualValues(
        {schema: context.schema},
        editor.lastSyncedValue,
        editor.snapshot.context.value,
      ))

  const placeholderKey = editorWasEmptyBefore
    ? editor.snapshot.context.value.at(0)?._key
    : undefined

  const arrayFieldPath = patch.path.slice(0, -1)
  const replacedItemSegment =
    position === 'replace'
      ? getReplacedItemSegment(editor.snapshot.context.value, patch)
      : undefined

  let changed = false

  for (let index = 0; index < items.length; index++) {
    if (index === 0) {
      changed = editor.apply({
        type: 'insert',
        path: patch.path,
        node: items[index] as Node,
        position: position === 'after' ? 'after' : 'before',
      })

      if (!changed) {
        // The anchor addresses nothing. Later items anchor on the previous
        // item's key, which could match an unrelated existing sibling.
        return false
      }
    } else {
      const previousItem = items[index - 1]! as Record<string, unknown>
      const previousKey =
        typeof previousItem?.['_key'] === 'string'
          ? previousItem['_key']
          : undefined

      if (previousKey !== undefined) {
        changed =
          editor.apply({
            type: 'insert',
            path: [...arrayFieldPath, {_key: previousKey}],
            node: items[index] as Node,
            position: 'after',
          }) || changed
      } else {
        const lastSegment = patch.path.at(-1)!
        const baseIndex = typeof lastSegment === 'number' ? lastSegment : 0
        const offset = position === 'after' ? 1 : 0
        const numericIndex = baseIndex + offset + index
        changed =
          editor.apply({
            type: 'insert',
            path: [...arrayFieldPath, numericIndex],
            node: items[index] as Node,
            position: 'before',
          }) || changed
      }
    }
  }

  if (replacedItemSegment !== undefined && (changed || items.length === 0)) {
    return (
      editor.apply({
        type: 'unset',
        path: [...arrayFieldPath, replacedItemSegment],
      }) || changed
    )
  }

  if (
    changed &&
    placeholderKey !== undefined &&
    addressedByRootIndex &&
    editor.snapshot.context.value.some(
      (block) => block?._key === placeholderKey,
    )
  ) {
    editor.apply({
      type: 'unset',
      path: [{_key: placeholderKey}],
    })
  }

  return changed
}

/**
 * The segment that addresses the item a `replace` insert replaces once the
 * items are inserted before it. An item key also carried by an inserted
 * item would address the inserted item, so the shifted index addresses it
 * instead.
 */
function getReplacedItemSegment(
  value: Array<PortableTextBlock>,
  patch: InsertPatch,
): KeyedSegment | number | undefined {
  const siblings = getValue(value, patch.path.slice(0, -1))
  const lastSegment = patch.path.at(-1)

  if (!Array.isArray(siblings)) {
    return undefined
  }

  const index =
    typeof lastSegment === 'number'
      ? lastSegment
      : isKeyedSegment(lastSegment)
        ? siblings.findIndex(
            (sibling) =>
              isRecord(sibling) && sibling['_key'] === lastSegment._key,
          )
        : -1

  if (index < 0 || index >= siblings.length) {
    return undefined
  }

  const replacedItem: unknown = siblings[index]
  const key = isRecord(replacedItem) ? replacedItem['_key'] : undefined

  return hasUsableKey(key) &&
    isAddressableByKey(siblings, key) &&
    !patch.items.some((item) => isRecord(item) && item['_key'] === key)
    ? {_key: key}
    : index + patch.items.length
}

function setPatch(
  editor: PortableTextEditorEngine,
  patch: SetPatch | SetIfMissingPatch,
) {
  // For setIfMissing, check if the value at the target path already exists.
  if (patch.type === 'setIfMissing') {
    if (
      patch.path.length === 0
        ? editor.snapshot.context.value.length > 0
        : getValue(editor.snapshot.context.value, patch.path) !== undefined
    ) {
      return false
    }
  }

  return editor.apply({
    type: 'set',
    path: patch.path,
    value: patch.value,
  })
}

function incDecPatch(
  editor: PortableTextEditorEngine,
  patch: IncPatch | DecPatch,
) {
  const currentValue = getValue(editor.snapshot.context.value, patch.path)

  if (typeof currentValue !== 'number' || typeof patch.value !== 'number') {
    // Like Sanity, `inc` and `dec` only apply to a number that is present.
    return false
  }

  return editor.apply({
    type: 'set',
    path: patch.path,
    value:
      patch.type === 'inc'
        ? currentValue + patch.value
        : currentValue - patch.value,
  })
}

function unsetPatch(editor: PortableTextEditorEngine, patch: UnsetPatch) {
  if (patch.path.length === 0) {
    if (editor.snapshot.context.value.length === 0) {
      // SPIKE: the field is already empty; the caret stays at the field
      // point.
      return false
    }
    applyDeselect(editor)
  }

  // A range such as `marks[1:]` removes every item it covers from the array,
  // the way Content Lake does.
  const range =
    patch.path.length > 0 ? parseRangeSegment(patch.path.at(-1)) : undefined

  if (range) {
    const arrayPath = patch.path.slice(0, -1)
    const arrayValue = getValue(editor.snapshot.context.value, arrayPath)

    if (Array.isArray(arrayValue)) {
      let changed = false

      // Highest index first, so the remaining indices stay valid.
      for (const index of resolveRange(range, arrayValue.length).reverse()) {
        changed =
          editor.apply({type: 'unset', path: [...arrayPath, index]}) || changed
      }

      return changed
    }

    return false
  }

  return editor.apply({type: 'unset', path: patch.path})
}

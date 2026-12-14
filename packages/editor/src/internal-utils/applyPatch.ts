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
import {getSpan, isKeyedSegment} from '@portabletext/traversal'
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
import {
  releaseArrivalKeys,
  reserveArrivalKeys,
} from '../engine/core/fresh-arrival-keys'
import type {Node} from '../engine/interfaces/node'
import type {InsertOperation} from '../engine/interfaces/operation'
import {hasUsableKey, isAddressableByKey} from '../paths/node-segment'
import type {PortableTextEditorEngine} from '../types/editor-engine'
import type {KeyedSegment, Path} from '../types/paths'
import {isRecord} from '../utils/asserters'
import {applyDeselect} from './apply-selection'
import {isEqualValues} from './equality'
import {getValue} from './get-value'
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
export function resolveNegativeIndexes(
  value: Array<PortableTextBlock>,
  patch: Patch,
): Patch | undefined {
  if (!patch.path.some((segment) => isNegativeIndex(segment))) {
    return patch
  }

  // The last segment of an `insert` is the anchor its items go before,
  // after or in place of, and `insertPatch` anchors every item after the
  // first on the one before it, reading a numeric anchor as an index. Only
  // the shapes that anchor a single item resolve theirs; a negative index
  // earlier in the path is navigation, and resolves for every shape.
  const resolvesAnchor =
    patch.type !== 'insert' ||
    patch.items.length === 1 ||
    patch.position === 'replace'

  const path: Path = []
  let current: unknown = value

  for (const [segmentIndex, segment] of patch.path.entries()) {
    const isAnchor = segmentIndex === patch.path.length - 1

    if (isAnchor && !resolvesAnchor) {
      path.push(segment)
      continue
    }

    if (
      patch.type === 'insert' &&
      segment === -1 &&
      isAnchor &&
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
  const replacedItem =
    position === 'replace'
      ? getReplacedItem(editor.snapshot.context.value, patch)
      : undefined
  const replacedItemSegment = replacedItem?.segment
  const firstItemIndex = getFirstItemIndex(editor.snapshot.context.value, patch)

  let changed = false
  const appliedKeys: Array<string | undefined> = []

  if (position === 'replace') {
    // Only the item this patch removes shares its `_key` with an incoming
    // one temporarily; every other sibling survives and keeps its key.
    editor.applyContext.push(
      Object.freeze({kind: 'replace', replacedKey: replacedItem?.key}),
    )
  }

  try {
    const siblings = getValue(editor.snapshot.context.value, arrayFieldPath)

    // Every key the items will need comes out of the generator here, so a
    // generator that throws throws before the first item is in the tree
    // and the whole insert is dropped rather than half applied.
    reserveArrivalKeys(
      editor,
      items,
      Array.isArray(siblings)
        ? siblings.map((sibling: unknown) =>
            isRecord(sibling) ? sibling['_key'] : undefined,
          )
        : [],
    )

    for (let index = 0; index < items.length; index++) {
      if (index === 0) {
        const insertOperation: InsertOperation = {
          type: 'insert',
          path: patch.path,
          node: items[index] as Node,
          position: position === 'after' ? 'after' : 'before',
        }
        changed = editor.apply(insertOperation)
        appliedKeys[index] = insertOperation.node?._key

        if (!changed) {
          // The anchor addresses nothing. Later items anchor on the previous
          // item's key, which could match an unrelated existing sibling.
          return false
        }
      } else {
        // The key the previous item went in with, which is the key it came
        // with unless a local sibling already answered to that one and the
        // editor gave it a fresh one.
        const previousKey = appliedKeys[index - 1]

        if (previousKey !== undefined) {
          const insertOperation: InsertOperation = {
            type: 'insert',
            path: [...arrayFieldPath, {_key: previousKey}],
            node: items[index] as Node,
            position: 'after',
          }
          changed = editor.apply(insertOperation) || changed
          appliedKeys[index] = insertOperation.node?._key
        } else if (firstItemIndex !== undefined) {
          // An item with no `_key` to anchor the next one on sits where the
          // previous round put it, one slot per item from the first item's
          // index, so the next item goes `after` it. The slot past it names
          // no sibling, and an insert there would be dropped.
          const previousIndex = firstItemIndex + index - 1
          const insertOperation: InsertOperation = {
            type: 'insert',
            path: [...arrayFieldPath, previousIndex],
            node: items[index] as Node,
            position: 'after',
          }
          changed = editor.apply(insertOperation) || changed
          appliedKeys[index] = insertOperation.node?._key
        }
      }
    }
  } finally {
    releaseArrivalKeys(editor)

    if (position === 'replace') {
      editor.applyContext.pop()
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
 * The index the first item of `patch` lands at, read from the value before
 * the insert. Items with no `_key` are anchored on the item before them by
 * index, which only names that item when it is counted from where the first
 * item went, not from the patch's own anchor: the anchor is negative or
 * keyed as often as it is the destination index. `undefined` when the
 * anchor addresses nothing, where the first insert is dropped anyway.
 */
function getFirstItemIndex(
  value: Array<PortableTextBlock>,
  patch: InsertPatch,
): number | undefined {
  const siblings = getValue(value, patch.path.slice(0, -1))
  const lastSegment = patch.path.at(-1)

  if (!Array.isArray(siblings)) {
    return undefined
  }

  const index =
    typeof lastSegment === 'number'
      ? lastSegment < 0
        ? siblings.length + lastSegment
        : lastSegment
      : isKeyedSegment(lastSegment)
        ? siblings.findIndex(
            (sibling) =>
              isRecord(sibling) && sibling['_key'] === lastSegment._key,
          )
        : -1

  if (index < 0 || index >= Math.max(siblings.length, 1)) {
    // `[0]` into an empty array is the one anchor that names no item and
    // still inserts, putting the first item at index `0`.
    return undefined
  }

  return patch.position === 'after' ? index + 1 : index
}

/**
 * The item a `replace` insert removes once its items are inserted before
 * it: the segment that addresses it after the inserts (the shifted index
 * when an inserted item also carries its key) and its `_key`, if usable.
 */
function getReplacedItem(
  value: Array<PortableTextBlock>,
  patch: InsertPatch,
): {segment: KeyedSegment | number; key: string | undefined} | undefined {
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
  const rawKey = isRecord(replacedItem) ? replacedItem['_key'] : undefined
  const key = hasUsableKey(rawKey) ? rawKey : undefined

  return {
    key,
    segment:
      key !== undefined &&
      isAddressableByKey(siblings, key) &&
      !patch.items.some((item) => isRecord(item) && item['_key'] === key)
        ? {_key: key}
        : index + patch.items.length,
  }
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
    applyDeselect(editor)
  }

  return editor.apply({type: 'unset', path: patch.path})
}

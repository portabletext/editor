import type {RegisteredContainer} from '@portabletext/traversal'
import {withRemoteChanges} from '../../engine-plugins/engine-plugin.remote-changes'
import {pluginWithoutHistory} from '../../engine-plugins/engine-plugin.without-history'
import {getNodeChildren} from '../../internal-utils/get-node-children'
import {hasUsableKey} from '../../paths/node-segment'
import {isRecord} from '../../utils/asserters'
import type {Editor} from '../interfaces/editor'
import type {Node} from '../interfaces/node'
import type {SetOperation} from '../interfaces/operation'
import type {Path} from '../interfaces/path'
import {getReplacedKey, hasRemoteFrame} from './apply-context'

/**
 * The key an arriving remote node has to take because the one it came
 * with is already spoken for, or `undefined` when it keeps its own. The
 * key is remembered on the change applying the batch and read once, when
 * that batch ends.
 *
 * A key is spoken for when a sibling of the arrival answers to it, or
 * when this batch has already handed it to an arrival, wherever that one
 * landed. The fresh key is one no node in the document holds and the
 * batch has not handed out, so it names a single node for as long as the
 * batch's own lookup needs it to.
 */
export function takeFreshArrivalKey(
  editor: Editor,
  children: ReadonlyArray<Node | null | undefined>,
  key: unknown,
): string | undefined {
  const change = editor.change

  if (change === undefined || !hasRemoteFrame(editor.applyContext)) {
    // Outside a remote batch the key is this editor's own to pick, and
    // with no open change nothing would carry the correction back out, so
    // the node keeps the key it came with either way.
    return undefined
  }

  if (
    !reusesSpokenForKey(
      change.freshArrivalKeys,
      children.map((child) => child?._key),
      key,
      getReplacedKey(editor.applyContext),
    )
  ) {
    return undefined
  }

  // The reservation already ruled the key out against the document and
  // against what the rest of its own insert takes. An insert that did not
  // reserve, which is one `editor.apply` reaches directly, asks here.
  const freshKey =
    change.reservedArrivalKeys?.shift() ??
    generateUnusedKey(editor, collectTakenKeys(editor))

  change.freshArrivalKeys = [...(change.freshArrivalKeys ?? []), freshKey]

  return freshKey
}

/**
 * Generates every key the items of one remote insert can need before any
 * of them goes in, so a generator that throws leaves the tree as it was
 * rather than part way through the insert. `takeFreshArrivalKey` hands
 * them out in item order as the items land.
 *
 * What an item collides with depends on the keys its predecessors went in
 * with, so the reservation walks the items in order against those.
 */
export function reserveArrivalKeys(
  editor: Editor,
  items: ReadonlyArray<unknown>,
  siblingKeys: ReadonlyArray<unknown>,
): void {
  const change = editor.change

  if (change === undefined || !hasRemoteFrame(editor.applyContext)) {
    return
  }

  const replacedKey = getReplacedKey(editor.applyContext)
  const reservedKeys: Array<string> = []
  const keysInPlace = [...siblingKeys]
  // Every remote insert reserves, so the document walk waits until an
  // item is known to need a key.
  let takenKeys: Set<string> | undefined

  for (const item of items) {
    const itemKey = isRecord(item) ? item['_key'] : undefined

    if (
      reusesSpokenForKey(
        change.freshArrivalKeys,
        keysInPlace,
        itemKey,
        replacedKey,
      )
    ) {
      takenKeys ??= collectTakenKeys(editor, items)
      const freshKey = generateUnusedKey(editor, takenKeys)
      takenKeys.add(freshKey)
      reservedKeys.push(freshKey)
      keysInPlace.push(freshKey)
    } else {
      keysInPlace.push(itemKey)
    }
  }

  change.reservedArrivalKeys = reservedKeys
}

/**
 * Drops what one insert reserved and did not hand out. A reservation is
 * read against the tree its insert started from, so the next insert of
 * the batch reserves again.
 */
export function releaseArrivalKeys(editor: Editor): void {
  if (editor.change !== undefined) {
    editor.change.reservedArrivalKeys = undefined
  }
}

/**
 * Tells the outside world which keys this editor gave the nodes that
 * arrived in the batch, once the whole batch is in the tree.
 *
 * Each key is looked up in the value the batch ends with, so the indexes
 * addressing it are the ones the rest of the batch left behind rather than
 * the ones that held when the node landed. A key no node holds is passed
 * over: a later patch of the same batch removed that node or wrote a key
 * of its own over it, so the sender has already resolved the reuse.
 *
 * The set re-states the key the node already carries. Applying it here
 * rather than when the node landed is what lets the path be computed from
 * the finished tree, and routes the correction out through the same entry
 * patches every other repair uses.
 */
export function reconcileFreshArrivalKeys(editor: Editor): void {
  const change = editor.change
  const keys = change?.freshArrivalKeys

  if (change === undefined || keys === undefined) {
    return
  }

  change.freshArrivalKeys = undefined

  // Restating the key a node already carries undoes to itself, and the
  // user never asked for the rename: it is not a step to walk back. The
  // remote frame keeps the set from being read as this editor touching
  // the content, which would let the canonical fixes (merging adjacent
  // spans that match) reshape what the collaborator just sent.
  withRemoteChanges(editor, () => {
    pluginWithoutHistory(editor, () => {
      for (const key of keys) {
        const paths = findNodePaths(editor, key)
        const path = paths.length === 1 ? paths[0]! : undefined

        if (path === undefined) {
          continue
        }

        const operation: SetOperation = {
          type: 'set',
          path: [...path, '_key'],
          value: key,
        }

        if (!editor.apply(operation)) {
          continue
        }

        // Patch generation names a node by its `_key` wherever one sibling
        // holds it. Here it must not: the receiver still has the arrival and
        // the local node sharing a key, and so may an ancestor of theirs, so
        // only the indexes address the node the editor renamed. Only this
        // operation's own set is re-pathed; anything the field lifecycle
        // added around it is left as it is.
        const entry = change.entries.find(
          (candidate) => candidate.event.operation === operation,
        )

        if (entry !== undefined) {
          entry.patches = entry.patches.map((patch) =>
            patch.type === 'set' && patch.path.at(-1) === '_key'
              ? {...patch, path: [...path, '_key']}
              : patch,
          )
        }
      }
    })
  })
}

/**
 * Whether an arrival carrying `key` has to be renamed: a sibling answers
 * to it, or the batch has handed it to an arrival somewhere in the
 * document. An unusable key names no node, so siblings carrying the same
 * one are not duplicates to resolve: normalization mints keys for all of
 * them together, in sibling order.
 */
function reusesSpokenForKey(
  handedOutKeys: ReadonlyArray<string> | undefined,
  siblingKeys: ReadonlyArray<unknown>,
  key: unknown,
  replacedKey: string | undefined,
): boolean {
  if (!hasUsableKey(key)) {
    return false
  }

  const handedOut = handedOutKeys?.includes(key) ?? false
  const holders = siblingKeys.filter((siblingKey) => siblingKey === key).length

  if (holders === 0 && !handedOut) {
    return false
  }

  // An enclosing `replace` that removes the one sibling holding the key
  // takes the duplicate away again as soon as its removal lands, so the
  // arrival inherits what named that sibling. A key the batch handed out
  // lives on a node that removal does not touch.
  return handedOut || replacedKey !== key || holders !== 1
}

function generateUnusedKey(
  editor: Editor,
  takenKeys: ReadonlySet<string>,
): string {
  let key = editor.snapshot.context.keyGenerator()

  while (takenKeys.has(key)) {
    key = editor.snapshot.context.keyGenerator()
  }

  return key
}

/**
 * Every key the batch's lookup can run into: the ones the document holds
 * now, the ones the batch has already handed out, and the ones the items
 * of this insert bring with them. A key outside this set names one node
 * for as long as the batch runs, which is what lets the emitted set
 * address the node by index alone.
 */
function collectTakenKeys(
  editor: Editor,
  arrivingItems: ReadonlyArray<unknown> = [],
): Set<string> {
  const takenKeys = new Set<string>(editor.change?.freshArrivalKeys ?? [])

  for (const {node} of walkNodes(editor, editor.snapshot.context.value, [])) {
    if (hasUsableKey(node._key)) {
      takenKeys.add(node._key)
    }
  }

  for (const item of arrivingItems) {
    collectArrivingKeys(item, takenKeys)
  }

  return takenKeys
}

/**
 * Adds every `_key` the arriving value carries at any depth. An item goes
 * in with its whole subtree, so a key generated for another item of the
 * same insert has to steer clear of the descendants too. None of the
 * items is in the tree yet, so no container resolves their child arrays:
 * every nested value is searched instead.
 */
function collectArrivingKeys(value: unknown, takenKeys: Set<string>): void {
  if (Array.isArray(value)) {
    for (const element of value) {
      collectArrivingKeys(element, takenKeys)
    }

    return
  }

  if (!isRecord(value)) {
    return
  }

  if (hasUsableKey(value['_key'])) {
    takenKeys.add(value['_key'])
  }

  for (const property of Object.values(value)) {
    collectArrivingKeys(property, takenKeys)
  }
}

/** The all-numeric paths of the nodes carrying `key`. */
function findNodePaths(editor: Editor, key: string): Array<Path> {
  const paths: Array<Path> = []

  for (const {node, path} of walkNodes(
    editor,
    editor.snapshot.context.value,
    [],
  )) {
    if (node._key === key) {
      paths.push(path)
    }
  }

  return paths
}

function* walkNodes(
  editor: Editor,
  children: ReadonlyArray<Node>,
  prefix: Path,
  parent?: RegisteredContainer,
): Generator<{node: Node; path: Path}, void, undefined> {
  for (let index = 0; index < children.length; index++) {
    const child = children[index]

    if (child == null) {
      continue
    }

    const path: Path = [...prefix, index]

    yield {node: child, path}

    const own = getNodeChildren(editor.snapshot.context, child, parent)

    if (own !== undefined) {
      yield* walkNodes(
        editor,
        own.children,
        [...path, own.fieldName],
        own.parent,
      )
    }
  }
}

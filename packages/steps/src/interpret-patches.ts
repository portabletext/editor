import {
  applyAll,
  type InsertPatch,
  type JSONValue,
  type KeyedSegment,
  type Patch,
  type Path as PatchPath,
} from '@portabletext/patches'
import {isSpan, isTextBlock, type Schema} from '@portabletext/schema'
import {
  getNearestSpan,
  type Node,
  type TraversalSnapshot,
} from '@portabletext/traversal'
import {
  adjustIndiciesToUcs2,
  applyPatches,
  makePatches,
  parsePatch,
  stringifyPatches,
  type Patch as TextPatch,
} from '@sanity/diff-match-patch'
import {isRecord} from './lib/is-record'
import {
  mapPath,
  pathEquals,
  type Path,
  type Point,
  type Step,
} from './step-mapper'

/**
 * The document before a change: its schema, declared containers and value.
 * The value is JSON data, like any Sanity document, or `undefined` when the
 * field is unset. A `set` that replaces a node copies it from here as is.
 * @public
 */
export type Snapshot = TraversalSnapshot

/**
 * A change to a Portable Text document, addressed by `_key`. An `insert` or
 * `move` names the sibling it goes `'before'` or `'after'`; into an empty
 * array it names `[...array, 0]` with `'before'`. A `move`'s `from` is where
 * the node is before the move.
 * @public
 */
export type Operation =
  | {
      type: 'insert'
      path: Path | readonly [...Path, 0]
      position: 'before' | 'after'
      node: Node
    }
  | {type: 'set'; path: Path; value: JSONValue}
  | {type: 'unset'; path: Path}
  | {type: 'insert.text'; path: Path; offset: number; text: string}
  | {type: 'remove.text'; path: Path; offset: number; text: string}
  | {
      type: 'move'
      from: Path
      position: 'before' | 'after'
      path: Path | readonly [...Path, 0]
    }

type NumericPath = Array<string | number>

type Entry = {
  operation: Operation
  steps: Array<Step>
  before: unknown
  // The arrival an `insert` entry made, to look up where that node ended up.
  token?: Arrival
  // The arrival an edit inside it belongs to. Its steps stand only when that
  // arrival is a node put back, whose positions follow it. A split or merge
  // already accounts for the text it carries.
  within?: Arrival
  // Set on an `insert` read as the same node arriving again in a new place.
  reinserted?: boolean
  // Set once a split, merge or move match has taken this entry. A match takes
  // only unclaimed entries, so no match replaces another one's steps.
  claimed?: boolean
}

// Marks a node that arrived during the current call. Object spread in
// `@portabletext/patches` copies it along with the node, so the mark
// survives later patches to the node. The value is the arrival's identity:
// it finds the node again at the end of the call, whatever its `_key` became.
const arrival = Symbol('arrival')

type Arrival = {}

/**
 * Read one editor change from its patches. Each patch is read against the
 * document the earlier patches left. Returns the operations that reproduce
 * the change and the steps that tell positions where they went.
 *
 * A node that arrives during the change is never confused with a node that
 * was there before: a `_key` the document already had keeps naming the node
 * that held it. Each patch gives its own operations, including edits to a
 * node that arrived earlier in the change. No keys are generated.
 * @public
 */
export function interpretPatches(
  snapshot: Snapshot,
  patches: ReadonlyArray<Patch>,
): {operations: Array<Operation>; steps: Array<Step>} {
  const schema = snapshot.context.schema as Schema
  let document: unknown = snapshot.context.value
  const entries: Array<Entry> = []
  for (const patch of patches) {
    const copied = reversedRangeUnset(document, patch)
    if (copied !== undefined) {
      for (const {target, items} of copied) {
        document = readInsert(
          document,
          {type: 'insert', path: patch.path, position: 'before', items},
          target,
          entries,
        )
      }
      continue
    }
    const targets = patchTargets(document, patch)
    for (const target of targets.reverse()) {
      document = readPatch(
        snapshot,
        schema,
        document,
        insertsOnce(patch, target, targets),
        target,
        entries,
      )
    }
  }
  pairSplitsAndMerges(
    schema,
    snapshot.context.value,
    entries,
    arrivalsIn(document),
  )
  return {
    operations: entries.map((entry) => entry.operation),
    steps: entries.flatMap((entry) => entry.steps),
  }
}

/**
 * Turn operations the editor applies into the steps for positions and the
 * patches to send. Operations are applied in order, each to the document the
 * earlier ones left.
 * @public
 */
export function interpretOperations(
  snapshot: Snapshot,
  operations: ReadonlyArray<Operation>,
): {steps: Array<Step>; patches: Array<Patch>} {
  const schema = snapshot.context.schema as Schema
  let document: unknown = snapshot.context.value
  const entries: Array<Entry> = []
  const patches: Array<Patch> = []
  for (const operation of operations) {
    const applied = applyOperation(document, operation)
    if (applied === undefined) {
      continue
    }
    patches.push(...applied.patches)
    // An edit inside an arrival is marked as `interpretPatches` marks it.
    const target =
      operation.type === 'insert'
        ? undefined
        : resolve(
            document,
            operation.type === 'move' ? operation.from : operation.path,
          )[0]
    const host = target === undefined ? undefined : arrivalAt(document, target)
    entries.push({
      operation,
      steps: stepsFor(snapshot, schema, operation, document, applied.document),
      before: document,
      token: applied.token,
      claimed: host !== undefined || undefined,
      within:
        host === undefined
          ? undefined
          : (getAt(document, host) as {[arrival]: Arrival})[arrival],
    })
    document = applied.document
  }
  pairSplitsAndMerges(
    schema,
    snapshot.context.value,
    entries,
    arrivalsIn(document),
  )
  return {steps: entries.flatMap((entry) => entry.steps), patches}
}

function readPatch(
  snapshot: Snapshot,
  schema: Schema,
  document: unknown,
  patch: Patch,
  target: NumericPath,
  entries: Array<Entry>,
): unknown {
  if (patch.type === 'insert') {
    if (patch.position === 'replace' && getAt(document, target) === undefined) {
      // Nothing to replace: Sanity inserts the items into the empty array.
      return readInsert(
        document,
        {...patch, position: 'before'},
        target,
        entries,
      )
    }
    if (patch.position === 'replace') {
      const inserted = readPatch(
        snapshot,
        schema,
        document,
        {...patch, position: 'after'},
        target,
        entries,
      )
      return readPatch(
        snapshot,
        schema,
        inserted,
        {type: 'unset', path: patch.path},
        target,
        entries,
      )
    }
    return readInsert(document, patch, target, entries)
  }

  const before = getAt(document, target)
  let value: unknown
  switch (patch.type) {
    case 'set':
      value = structuredClone(patch.value)
      break
    case 'setIfMissing':
      if (before !== undefined && before !== null) {
        return document
      }
      value = structuredClone(patch.value)
      break
    case 'inc':
    case 'dec':
      if (typeof before !== 'number') {
        return document
      }
      value =
        before +
        (patch.type === 'inc' ? Number(patch.value) : -Number(patch.value))
      break
    case 'diffMatchPatch':
      if (typeof before !== 'string') {
        return document
      }
      value = applyExactDiff(before, patch.value)
      break
    case 'unset':
      if (before === undefined) {
        return document
      }
      break
  }

  // A node set whole in place of an arrival is still that arrival.
  const mark = isRecord(before)
    ? (before as {[arrival]?: Arrival})[arrival]
    : undefined
  if (mark !== undefined && isRecord(value)) {
    value = {...value, [arrival]: mark}
  }

  const after =
    patch.type === 'unset'
      ? applyAll(document, [{type: 'unset', path: target}])
      : applyAll(document, [
          {type: 'set', path: target, value: value as JSONValue},
        ])

  const host = arrivalAt(document, target)
  const operations = operationsFor(
    document,
    after,
    patch,
    target,
    before,
    value,
  )
  const insideArrival = host !== undefined
  // An edit that can't be named by key is sent as a `set` of its keyed owner.
  // No position can name what it changed, so it moves none.
  const unnamed = toKeyed(document, target) === undefined
  const arrivalMark =
    host === undefined
      ? undefined
      : (getAt(document, host) as {[arrival]: Arrival})[arrival]
  let current = document
  for (const operation of operations) {
    const next =
      operations.length === 1
        ? after
        : applyOperation(current, operation)!.document
    entries.push({
      operation,
      // Edits inside an arrival keep their steps only if the arrival turns
      // out to be a node put back (see `pairSplitsAndMerges`).
      steps: unnamed
        ? []
        : stepsFor(snapshot, schema, operation, current, next),
      before: current,
      claimed: insideArrival || undefined,
      within: arrivalMark,
    })
    current = next
  }
  return after
}

function operationsFor(
  document: unknown,
  after: unknown,
  patch: Patch,
  target: NumericPath,
  before: unknown,
  value: unknown,
): Array<Operation> {
  const path = toKeyed(document, target)
  if (path === undefined) {
    // An edit inside a node that can't be addressed by key (no `_key`, or a
    // later duplicate) is sent as a `set` of the nearest node that can.
    const owner = addressablePrefix(document, target)
    return [
      {
        type: 'set',
        path: toKeyed(document, owner)!,
        value: structuredClone(getAt(after, owner)) as JSONValue,
      },
    ]
  }
  if (patch.type === 'unset') {
    return [{type: 'unset', path}]
  }
  if (
    patch.type === 'diffMatchPatch' &&
    path.at(-1) === 'text' &&
    typeof before === 'string'
  ) {
    return decodeTextOperations(before, patch.value).map((piece) => ({
      ...piece,
      path: path.slice(0, -1),
    }))
  }
  // `structuredClone` leaves out the arrival mark, so the value is plain data.
  return [{type: 'set', path, value: structuredClone(value) as JSONValue}]
}

function readInsert(
  document: unknown,
  patch: InsertPatch,
  target: NumericPath,
  entries: Array<Entry>,
): unknown {
  const parent = target.slice(0, -1)
  const array = getAt(document, parent)
  if (!Array.isArray(array)) {
    return document
  }
  const marks: Array<Arrival | undefined> = []
  const items = patch.items.map((item) => {
    const copy = structuredClone(item)
    if (!isRecord(copy)) {
      marks.push(undefined)
      return copy
    }
    const mark: Arrival = {}
    marks.push(mark)
    return {...copy, [arrival]: mark}
  })
  const after = applyAll(document, [
    {type: 'insert', path: target, position: patch.position, items},
  ])
  if (
    !canAnchor(
      document,
      after,
      parent,
      target,
      patch.position === 'after' ? 'after' : 'before',
      items.length,
      patch.items,
    )
  ) {
    // Items that no keyed neighbour can place are sent as a `set` of the
    // nearest node that can be addressed by key, like any other edit there.
    const owner = addressablePrefix(document, parent)
    const operation: Operation = {
      type: 'set',
      path: toKeyed(document, owner)!,
      value: structuredClone(getAt(after, owner)) as JSONValue,
    }
    // No position can name the new items or their place, so it moves none.
    entries.push({operation, steps: [], before: document})
    return after
  }

  const index = target.at(-1) as number
  const first =
    array.length === 0 ? 0 : patch.position === 'after' ? index + 1 : index
  const reference = array.length === 0 ? undefined : toKeyed(document, target)
  const created: Array<Entry> = items.map((_item, offset) => {
    const node = structuredClone(patch.items[offset]) as Node
    let anchor: {
      path: Operation & {type: 'insert'} extends {path: infer P} ? P : never
      position: 'before' | 'after'
    }
    if (reference !== undefined) {
      anchor = {
        path: reference,
        position: patch.position === 'after' ? 'after' : 'before',
      }
    } else if (array.length === 0 && offset === 0) {
      anchor = {path: [...toKeyed(document, parent)!, 0], position: 'before'}
    } else {
      const previous = toKeyed(after, [...parent, first + offset - 1])
      if (previous === undefined) {
        throw new Error(
          `Can't address an item inserted at ${JSON.stringify(patch.path)}: no neighbour has a usable _key`,
        )
      }
      anchor = {path: previous, position: 'after'}
    }
    const operation: Extract<Operation, {type: 'insert'}> = {
      type: 'insert',
      path: anchor.path,
      position: anchor.position,
      node,
    }
    return {
      operation,
      steps: [],
      before: document,
      token: marks[offset],
    }
  })
  // Inserting each item after the same reference puts them in reverse order,
  // so those are listed last item first.
  entries.push(
    ...(reference !== undefined && patch.position === 'after'
      ? created.reverse()
      : created),
  )
  return after
}

function stepsFor(
  snapshot: Snapshot,
  schema: Schema,
  operation: Operation,
  before: unknown,
  after: unknown,
): Array<Step> {
  switch (operation.type) {
    case 'insert.text':
    case 'remove.text':
      return operation.text.length === 0
        ? []
        : [
            {
              type: operation.type,
              path: operation.path,
              offset: operation.offset,
              length: operation.text.length,
            },
          ]
    case 'insert':
      return []
    case 'move': {
      const node = getAt(before, resolve(before, operation.from)[0] ?? [])
      const key = isRecord(node) ? node['_key'] : undefined
      if (typeof key !== 'string') {
        return []
      }
      const parent =
        operation.path.at(-1) === 0
          ? operation.path.slice(0, -1)
          : operation.path.slice(0, -1)
      const to = [...(parent as Path), {_key: key}]
      // A key another node holds at the destination names that node, so the
      // moved node's positions have nowhere to go.
      if (keyTakenAt(before, to, operation.from)) {
        return [
          {
            type: 'unset',
            path: operation.from,
            nearest: nearestBefore(snapshot, before, operation.from),
          },
        ]
      }
      return [{type: 'move', from: operation.from, to}]
    }
    case 'set':
    case 'unset': {
      const target = resolve(before, operation.path)[0]
      if (target === undefined) {
        return []
      }
      const old = getAt(before, target)
      const last = operation.path.at(-1)
      const owner = getAt(before, target.slice(0, -1))
      if (last === 'text' && isSpan({schema}, owner)) {
        const span = operation.path.slice(0, -1)
        const steps: Array<Step> = []
        if (typeof old === 'string' && old.length > 0) {
          steps.push({
            type: 'remove.text',
            path: span,
            offset: 0,
            length: old.length,
          })
        }
        if (
          operation.type === 'set' &&
          typeof operation.value === 'string' &&
          operation.value.length > 0
        ) {
          steps.push({
            type: 'insert.text',
            path: span,
            offset: 0,
            length: operation.value.length,
          })
        }
        return steps
      }
      if (last === '_key' && isKeyed(operation.path.at(-2))) {
        const node = operation.path.slice(0, -1)
        const to = [
          ...node.slice(0, -1),
          {_key: String(operation.type === 'set' ? operation.value : '')},
        ] as Path
        if (
          operation.type === 'set' &&
          typeof operation.value === 'string' &&
          operation.value !== '' &&
          !keyTakenAt(before, to, node)
        ) {
          return [{type: 'move', from: node, to}]
        }
        return [
          {
            type: 'unset',
            path: node,
            nearest: nearestBefore(snapshot, before, node),
          },
        ]
      }
      if (!isNodeTarget(schema, operation.path, old)) {
        return []
      }
      // A replacement destroys everything it replaced. Positions inside move
      // to the first span of the new value, or out of the owning node.
      const replacement =
        operation.type === 'set'
          ? firstSpan(schema, after, operation.path)
          : null
      const node = owningNode(operation.path)
      if (Array.isArray(old)) {
        const nearest = replacement ?? nearestBefore(snapshot, before, node)
        return old.flatMap((item): Array<Step> => {
          const key = isRecord(item) ? item['_key'] : undefined
          return typeof key === 'string' && key !== ''
            ? [{type: 'unset', path: [...operation.path, {_key: key}], nearest}]
            : []
        })
      }
      return [
        {
          type: 'unset',
          path: operation.path,
          nearest: replacement ?? nearestBefore(snapshot, before, node),
        },
      ]
    }
  }
}

// A remote Enter arrives as text removed from the end of a span plus a new
// block holding that text; Backspace at a block start as text appended to a
// span plus the next block removed. Either order. Read as a split or merge
// only when exactly one pair matches; otherwise the plain steps stand, which
// are correct but lose comments over the moved text.
function pairSplitsAndMerges(
  schema: Schema,
  start: unknown,
  entries: Array<Entry>,
  terminal: ReadonlyMap<Arrival, unknown>,
): void {
  const matchable = new Set<Entry>()
  const removed = removedArrivals(entries)
  for (const entry of entries) {
    if (entry.token !== undefined && removed.has(entry.token)) {
      entry.claimed = true
    } else if (entry.token !== undefined) {
      matchable.add(entry)
    }
  }
  pairInSteps(schema, start, entries, terminal)
  // Positions held before the change are inside an arrival only when a match
  // carried them there. A pairing that does so accounts for the arrival's
  // content with its own steps (a split's leading `insert.text`, a merge's
  // offset, the moves), so edits inside the arrival give none. A reinserted
  // node is the exception: it carries positions as they were, so its later
  // edits move them.
  for (const entry of entries) {
    if (entry.within === undefined) {
      continue
    }
    const host = entries.find((other) => other.token === entry.within)
    if (host === undefined || !host.reinserted || !matchable.has(host)) {
      entry.steps = []
    }
  }
}

// The arrivals an `unset` took out itself. One that goes because a node
// around it was removed is not here: that node's removal is what carries it.
function removedArrivals(entries: ReadonlyArray<Entry>): Set<Arrival> {
  const removed = new Set<Arrival>()
  for (const entry of entries) {
    if (entry.operation.type !== 'unset') {
      continue
    }
    const node = getAt(
      entry.before,
      resolve(entry.before, entry.operation.path)[0] ?? [],
    )
    const mark = isRecord(node)
      ? (node as {[arrival]?: Arrival})[arrival]
      : undefined
    if (mark !== undefined) {
      removed.add(mark)
    }
  }
  return removed
}

function pairInSteps(
  schema: Schema,
  start: unknown,
  entries: Array<Entry>,
  terminal: ReadonlyMap<Arrival, unknown>,
): void {
  pairReinsertedNodes(entries)
  pairRetypedTails(entries)
  const departed = departedNodes(entries)
  for (const entry of entries) {
    const operation = entry.operation
    if (
      entry.claimed ||
      (operation.type !== 'remove.text' && operation.type !== 'insert.text')
    ) {
      continue
    }
    const spanNode = getAt(
      entry.before,
      resolve(entry.before, operation.path)[0] ?? [],
    )
    if (!isSpan({schema}, spanNode)) {
      continue
    }
    const span = spanNode
    const block = operation.path.slice(0, -2)
    if (operation.type === 'remove.text') {
      if (operation.offset + operation.text.length !== span.text.length) {
        continue
      }
      const isLastSpan =
        lastSpanOfBlock(schema, entry.before, operation.path) !== undefined
      const matches = entries.filter(
        (other) =>
          !other.claimed &&
          other.operation.type === 'insert' &&
          other.operation.position === 'after' &&
          !isDeparted(departed, other.operation.node) &&
          ((isLastSpan &&
            pathEquals(other.operation.path as Path, block) &&
            carriesText(
              schema,
              other,
              terminal,
              operation.text,
              singleSpanText,
            )) ||
            (pathEquals(other.operation.path as Path, operation.path) &&
              carriesText(
                schema,
                other,
                terminal,
                operation.text,
                textOfSpan,
              ))),
      )
      const node = matches.length === 1 ? matches[0]!.operation : undefined
      if (node?.type !== 'insert') {
        if (!isLastSpan) {
          pairBlockSplitMidBlock(schema, start, entries, entry, block, terminal)
        }
        continue
      }
      if (!claim(entry, matches[0]!)) {
        continue
      }
      const settled = settledNode(matches[0]!, terminal)
      // The arrival may have been renamed later in the change; its key at the
      // end is the one positions land on.
      const nodeKey = (
        isRecord(settled) && typeof settled['_key'] === 'string'
          ? settled['_key']
          : node.node['_key']
      ) as string
      const isSpanInsert = pathEquals(node.path as Path, operation.path)
      const spanKey = isSpanInsert
        ? nodeKey
        : (settled as {children: Array<{_key: string}>}).children[0]!._key
      const to = isSpanInsert
        ? [...operation.path.slice(0, -1), {_key: spanKey}]
        : [...block.slice(0, -1), {_key: nodeKey}, 'children', {_key: spanKey}]
      // Text typed or pasted ahead of the moved text lands before it in the
      // new node, so the split's suffix starts after it.
      const lead = isSpanInsert
        ? 0
        : leadingLength(schema, settled, operation.text)
      entry.steps = [
        {
          type: 'split',
          at: {path: operation.path, offset: operation.offset},
          to,
        },
        ...(lead > 0
          ? [{type: 'insert.text' as const, path: to, offset: 0, length: lead}]
          : []),
      ]
      continue
    }
    if (operation.offset !== span.text.length) {
      continue
    }
    const isLastSpan =
      lastSpanOfBlock(schema, entry.before, operation.path) !== undefined
    const matches = entries.filter(
      (other) =>
        !other.claimed &&
        other.operation.type === 'unset' &&
        ((isLastSpan &&
          other.operation.path.length === block.length &&
          isNextSibling(other.before, block, other.operation.path) &&
          singleSpanText(
            schema,
            getAt(
              other.before,
              resolve(other.before, other.operation.path)[0] ?? [],
            ),
          ) === operation.text) ||
          (other.operation.path.length === operation.path.length &&
            isNextSibling(other.before, operation.path, other.operation.path) &&
            textOfSpan(
              schema,
              getAt(
                other.before,
                resolve(other.before, other.operation.path)[0] ?? [],
              ),
            ) === operation.text)),
    )
    const removal = matches.length === 1 ? matches[0]! : undefined
    if (removal?.operation.type !== 'unset') {
      if (isLastSpan) {
        pairBlockMerge(schema, entries, entry, block, terminal)
      }
      continue
    }
    const removed = getAt(
      removal.before,
      resolve(removal.before, removal.operation.path)[0]!,
    ) as {
      children: Array<{_key: string}>
    }
    // The merge step sits at the removal's place in step order, so it names
    // the destination as it is there and `at.offset` is its length there; an
    // append that already happened by then is not part of that length yet.
    const target = destinationAt(entries, entry, removal)
    if (target === undefined || !claim(entry, removal)) {
      continue
    }
    const removedIsSpan = isSpan({schema}, removed)
    entry.steps = []
    const {path: destinationPath, text: destination} = target
    const appendedFirst = entries.indexOf(entry) < entries.indexOf(removal)
    removal.steps = [
      {
        type: 'merge',
        from: removedIsSpan
          ? removal.operation.path
          : [
              ...removal.operation.path,
              'children',
              {_key: removed.children[0]!._key},
            ],
        at: {
          path: destinationPath,
          offset:
            destination.length - (appendedFirst ? operation.text.length : 0),
        },
      },
      ...removal.steps,
    ]
  }
}

function applyOperation(
  document: unknown,
  operation: Operation,
): {document: unknown; patches: Array<Patch>; token?: Arrival} | undefined {
  switch (operation.type) {
    case 'insert': {
      const anchor = insertAnchor(document, operation.path)
      if (anchor === undefined) {
        return undefined
      }
      const token: Arrival = {}
      const item = {...structuredClone(operation.node), [arrival]: token}
      return {
        document: applyAll(document, [
          {
            type: 'insert',
            path: anchor,
            position: operation.position,
            items: [item as JSONValue],
          },
        ]),
        token,
        patches: [
          {
            type: 'insert',
            path: [...operation.path] as PatchPath,
            position: operation.position,
            items: [structuredClone(operation.node) as JSONValue],
          },
        ],
      }
    }
    case 'set':
    case 'unset': {
      const target = resolve(document, operation.path)[0]
      if (target === undefined) {
        return undefined
      }
      // A node set whole in place of an arrival is still that arrival.
      const previous = getAt(document, target)
      const mark = isRecord(previous)
        ? (previous as {[arrival]?: Arrival})[arrival]
        : undefined
      const value =
        operation.type === 'set' ? structuredClone(operation.value) : undefined
      const patch: Patch =
        operation.type === 'set'
          ? {
              type: 'set',
              path: target,
              value: (mark !== undefined && isRecord(value)
                ? {...value, [arrival]: mark}
                : value) as JSONValue,
            }
          : {type: 'unset', path: target}
      return {
        document: applyAll(document, [patch]),
        patches: [
          patch.type === 'set'
            ? {
                type: 'set',
                path: [...operation.path] as PatchPath,
                value: structuredClone(value) as JSONValue,
              }
            : {type: 'unset', path: [...operation.path] as PatchPath},
        ],
      }
    }
    case 'insert.text':
    case 'remove.text': {
      const target = resolve(document, [...operation.path, 'text'])[0]
      const text = target === undefined ? undefined : getAt(document, target)
      if (target === undefined || typeof text !== 'string') {
        return undefined
      }
      const next =
        operation.type === 'insert.text'
          ? text.slice(0, operation.offset) +
            operation.text +
            text.slice(operation.offset)
          : text.slice(0, operation.offset) +
            text.slice(operation.offset + operation.text.length)
      return {
        document: applyAll(document, [
          {type: 'set', path: target, value: next},
        ]),
        patches: [
          {
            type: 'diffMatchPatch',
            path: [...operation.path, 'text'] as PatchPath,
            value: stringifyPatches(makePatches(text, next)),
          },
        ],
      }
    }
    case 'move': {
      const source = resolve(document, operation.from)[0]
      if (source === undefined) {
        return undefined
      }
      const node = getAt(document, source)
      const removed = applyAll(document, [{type: 'unset', path: source}])
      const anchor = insertAnchor(removed, operation.path)
      if (anchor === undefined) {
        return undefined
      }
      return {
        document: applyAll(removed, [
          {
            type: 'insert',
            path: anchor,
            position: operation.position,
            items: [node as JSONValue],
          },
        ]),
        patches: [
          {type: 'unset', path: [...operation.from] as PatchPath},
          {
            type: 'insert',
            path: [...operation.path] as PatchPath,
            position: operation.position,
            items: [structuredClone(node) as JSONValue],
          },
        ],
      }
    }
  }
}

function insertAnchor(
  document: unknown,
  path: ReadonlyArray<string | number | KeyedSegment>,
): NumericPath | undefined {
  if (path.at(-1) === 0) {
    const parent = resolve(document, path.slice(0, -1) as Path)[0]
    const array = parent === undefined ? undefined : getAt(document, parent)
    return Array.isArray(array) && array.length === 0
      ? [...parent!, 0]
      : undefined
  }
  return resolve(document, path as Path)[0]
}

// An `insert` at an index range goes in once, at the range's boundary within
// each array: before the first item, after the last, or in place of all of
// them. Other patches act on every item the path reaches.
function patchTargets(document: unknown, patch: Patch): Array<NumericPath> {
  // A range applies a `set` at the range or one field below it, and an
  // `unset` or `insert` at the range itself. Anything else changes nothing.
  const actsOnRange = (below: number) =>
    patch.type === 'set'
      ? below <= 1
      : (patch.type === 'unset' || patch.type === 'insert') && below === 0
  const ignoredAtRange = patch.path.some(
    (segment, index) =>
      Array.isArray(segment) && !actsOnRange(patch.path.length - index - 1),
  )
  if (ignoredAtRange) {
    return []
  }
  // A patch changes what `@portabletext/patches` applies it to: the first
  // sibling with a `_key`. Positions still follow the node that held the key
  // before the change, so an edit that lands on a newcomer moves none.
  const targets = resolve(document, patch.path, 'first')
  if (
    patch.type === 'insert' &&
    patch.position !== 'replace' &&
    targets.length > 0
  ) {
    return targets.filter((target) => {
      const siblings = targets.filter((other) => sameParent(other, target))
      return (
        target ===
        siblings[patch.position === 'before' ? 0 : siblings.length - 1]
      )
    })
  }
  if (targets.length > 0 || patch.type !== 'insert') {
    return targets
  }
  const last = patch.path.at(-1)
  if (last !== 0 && last !== -1) {
    return []
  }
  return resolve(document, patch.path.slice(0, -1), 'first').flatMap(
    (parent) => {
      const array = getAt(document, parent)
      return Array.isArray(array) && array.length === 0 ? [[...parent, 0]] : []
    },
  )
}

// An `unset` at a reversed range such as `[2, 1]` copies the items between
// the bounds in at the start bound, as Sanity does, unless the start is at
// the end of the array or the end at 0. Each copy is read as an insert there.
function reversedRangeUnset(
  document: unknown,
  patch: Patch,
): Array<{target: NumericPath; items: Array<JSONValue>}> | undefined {
  const range = patch.path.at(-1)
  if (patch.type !== 'unset' || !Array.isArray(range) || !isRange(range)) {
    return undefined
  }
  const parents = resolve(document, patch.path.slice(0, -1), 'first')
  const found: Array<{target: NumericPath; items: Array<JSONValue>}> = []
  for (const parent of parents) {
    const array = getAt(document, parent)
    if (!Array.isArray(array)) {
      continue
    }
    const clamp = (value: number | '', fallback: number) =>
      Math.min(
        array.length,
        Math.max(
          0,
          value === '' ? fallback : value < 0 ? array.length + value : value,
        ),
      )
    const [from, to] = range as [number | '', number | '']
    const start = clamp(from, 0)
    const end = clamp(to, array.length)
    if (start <= end) {
      return undefined
    }
    if (start < array.length && end > 0) {
      found.push({
        target: [...parent, start],
        items: structuredClone(array.slice(end, start)) as Array<JSONValue>,
      })
    }
  }
  return found.reverse()
}

// A replacing `insert` at a range puts its items in at the first item; the
// rest of the range is only removed.
function insertsOnce(
  patch: Patch,
  target: NumericPath,
  targets: ReadonlyArray<NumericPath>,
): Patch {
  if (patch.type !== 'insert' || patch.position !== 'replace') {
    return patch
  }
  const isFirst = targets.every(
    (other) =>
      !sameParent(other, target) ||
      (other.at(-1) as number) >= (target.at(-1) as number),
  )
  return isFirst ? patch : {type: 'unset', path: patch.path}
}

function sameParent(left: NumericPath, right: NumericPath): boolean {
  return (
    left.length === right.length &&
    left.slice(0, -1).every((segment, index) => segment === right[index])
  )
}

// Resolve a path to array indexes. A `_key` names the node that held it
// before the call when one still does, then the first sibling with it.
function resolve(
  document: unknown,
  path: ReadonlyArray<unknown>,
  lookup: 'holder' | 'first' = 'holder',
): Array<NumericPath> {
  let found: Array<{value: unknown; path: NumericPath}> = [
    {value: document, path: []},
  ]
  for (const segment of path) {
    const next: typeof found = []
    for (const {value, path: at} of found) {
      if (Array.isArray(value)) {
        for (const index of arrayIndexes(value, segment, lookup)) {
          next.push({value: value[index], path: [...at, index]})
        }
      } else if (
        typeof segment === 'string' &&
        (isRecord(value) || value === undefined || value === null)
      ) {
        next.push({
          value: isRecord(value) ? value[segment] : undefined,
          path: [...at, segment],
        })
      }
    }
    found = next
  }
  return found.map((entry) => entry.path)
}

function arrayIndexes(
  array: ReadonlyArray<unknown>,
  segment: unknown,
  lookup: 'holder' | 'first' = 'holder',
): Array<number> {
  if (typeof segment === 'number') {
    const index = segment < 0 ? array.length + segment : segment
    return index >= 0 && index < array.length ? [index] : []
  }
  if (isKeyed(segment)) {
    const index =
      lookup === 'first'
        ? array.findIndex(
            (item) => isRecord(item) && item['_key'] === segment._key,
          )
        : keyIndex(array, segment._key)
    return index === -1 ? [] : [index]
  }
  if (Array.isArray(segment)) {
    if (!isRange(segment)) {
      return []
    }
    const [from, to] = segment as [number | '', number | '']
    // Both bounds are clamped into the array, as `@portabletext/patches` does.
    const bound = (value: number | '', fallback: number) =>
      Math.min(
        array.length,
        Math.max(
          0,
          value === '' ? fallback : value < 0 ? array.length + value : value,
        ),
      )
    const indexes: Array<number> = []
    for (let index = bound(from, 0); index < bound(to, array.length); index++) {
      indexes.push(index)
    }
    return indexes
  }
  return []
}

// A range has two bounds, each '' or a whole number, as `@portabletext/patches`
// requires. Any other array segment addresses nothing.
function isRange(segment: ReadonlyArray<unknown>): boolean {
  return (
    segment.length === 2 &&
    segment.every((bound) => bound === '' || Number.isInteger(bound))
  )
}

// Whether `path` already names a node other than the one at `self`.
function keyTakenAt(document: unknown, path: Path, self: Path): boolean {
  const holder = resolve(document, path)[0]
  const own = resolve(document, self)[0]
  return (
    holder !== undefined &&
    (own === undefined ||
      holder.length !== own.length ||
      holder.some((segment, index) => segment !== own[index]))
  )
}

function keyIndex(array: ReadonlyArray<unknown>, key: string): number {
  let first = -1
  for (const [index, item] of array.entries()) {
    if (isRecord(item) && item['_key'] === key) {
      if (!(arrival in item)) {
        return index
      }
      if (first === -1) {
        first = index
      }
    }
  }
  return first
}

function toKeyed(document: unknown, path: NumericPath): Path | undefined {
  const keyed: Array<string | {_key: string}> = []
  let value = document
  for (const segment of path) {
    if (typeof segment === 'number') {
      const item = Array.isArray(value) ? value[segment] : undefined
      const key = isRecord(item) ? item['_key'] : undefined
      if (
        typeof key !== 'string' ||
        key === '' ||
        keyIndex(value as Array<unknown>, key) !== segment
      ) {
        return undefined
      }
      keyed.push({_key: key})
      value = item
    } else {
      keyed.push(segment)
      value = isRecord(value) ? value[segment] : undefined
    }
  }
  return keyed
}

function canAnchor(
  document: unknown,
  after: unknown,
  parent: NumericPath,
  target: NumericPath,
  position: 'before' | 'after',
  count: number,
  items: ReadonlyArray<unknown>,
): boolean {
  const array = getAt(document, parent) as Array<unknown>
  // An item that repeats a sibling's key would take over that sibling's
  // address when the operations are applied as patches.
  const keys = new Set(
    array.flatMap((item) =>
      isRecord(item) && typeof item['_key'] === 'string' ? [item['_key']] : [],
    ),
  )
  if (
    items.some((item) => isRecord(item) && keys.has(item['_key'] as string))
  ) {
    return false
  }
  if (array.length === 0) {
    if (toKeyed(document, parent) === undefined) {
      return false
    }
    for (let offset = 1; offset < count; offset++) {
      if (toKeyed(after, [...parent, offset - 1]) === undefined) {
        return false
      }
    }
    return true
  }
  if (toKeyed(document, target) !== undefined) {
    return true
  }
  const index = target.at(-1) as number
  const first = position === 'after' ? index + 1 : index
  for (let offset = 0; offset < count; offset++) {
    if (toKeyed(after, [...parent, first + offset - 1]) === undefined) {
      return false
    }
  }
  return true
}

function addressablePrefix(document: unknown, path: NumericPath): NumericPath {
  for (let length = path.length; length >= 0; length--) {
    const prefix = path.slice(0, length)
    if (
      typeof prefix.at(-1) !== 'string' &&
      toKeyed(document, prefix) !== undefined
    ) {
      return prefix
    }
  }
  return []
}

// Every arrival still in the document, by identity. An arrival that left, or
// was replaced by something that isn't it, has no entry.
function arrivalsIn(document: unknown): Map<Arrival, unknown> {
  const found = new Map<Arrival, unknown>()
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit)
      return
    }
    if (!isRecord(value)) {
      return
    }
    const mark = (value as {[arrival]?: Arrival})[arrival]
    if (mark !== undefined) {
      found.set(mark, value)
    }
    Object.values(value).forEach(visit)
  }
  visit(document)
  return found
}

// The arrival a path runs through, if any.
function arrivalAt(
  document: unknown,
  path: NumericPath,
): NumericPath | undefined {
  let value = document
  for (const [index, segment] of path.entries()) {
    value =
      Array.isArray(value) || isRecord(value)
        ? (value as never)[segment]
        : undefined
    if (typeof segment === 'number' && isRecord(value) && arrival in value) {
      return path.slice(0, index + 1)
    }
  }
  return undefined
}

function getAt(document: unknown, path: NumericPath): unknown {
  let value = document
  for (const segment of path) {
    value =
      Array.isArray(value) || isRecord(value)
        ? (value as never)[segment]
        : undefined
  }
  return value
}

function isKeyed(segment: unknown): segment is {_key: string} {
  return isRecord(segment) && typeof segment['_key'] === 'string'
}

function owningNode(path: Path): Path {
  let end = path.length
  while (end > 0 && !isKeyed(path[end - 1])) {
    end--
  }
  return path.slice(0, end)
}

// Metadata such as `markDefs` entries are keyed like nodes but are not
// positions in readable content, so removing them moves no point.
function isNodeTarget(schema: Schema, path: Path, old: unknown): boolean {
  const last = path.at(-1)
  if (last === 'markDefs' || path.at(-2) === 'markDefs') {
    return false
  }
  if (isKeyed(last)) {
    return isRecord(old)
  }
  if (
    Array.isArray(old) &&
    old.some((item) => isRecord(item) && typeof item['_key'] === 'string')
  ) {
    return true
  }
  return containsSpan(schema, old)
}

function containsSpan(schema: Schema, value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((item) => containsSpan(schema, item))
  }
  if (!isRecord(value)) {
    return false
  }
  return (
    isSpan({schema}, value) ||
    Object.values(value).some((field) => containsSpan(schema, field))
  )
}

function firstSpan(
  schema: Schema,
  document: unknown,
  path: Path,
): Point | null {
  const target = resolve(document, path)[0]
  if (target === undefined) {
    return null
  }
  const search = (value: unknown, at: NumericPath): Point | null => {
    if (isRecord(value) && isSpan({schema}, value)) {
      const keyed = toKeyed(document, at)
      return keyed === undefined ? null : {path: keyed, offset: 0}
    }
    const children: Array<[string | number, unknown]> = Array.isArray(value)
      ? value.map((item, index) => [index, item])
      : isRecord(value)
        ? Object.entries(value)
        : []
    for (const [segment, child] of children) {
      const found = search(child, [...at, segment])
      if (found !== null) {
        return found
      }
    }
    return null
  }
  return search(getAt(document, target), target)
}

function lastSpanOfBlock(
  schema: Schema,
  document: unknown,
  path: Path,
): {text: string} | undefined {
  const target = resolve(document, path)[0]
  if (target === undefined) {
    return undefined
  }
  const block = getAt(document, target.slice(0, -2))
  const span = getAt(document, target)
  // A span that arrived in this call and leaves again is not content the
  // text edit sits next to, and an inline object after the span does not
  // change that the span is where the block's text ends.
  const lastSettled = isTextBlock({schema}, block)
    ? block.children.findLast(
        (child) => isSpan({schema}, child) && !(arrival in child),
      )
    : undefined
  return lastSettled === span && isSpan({schema}, span) ? span : undefined
}

// The node as it stands at the end of the change, or as it arrived if it is
// gone by then.
function settledNode(
  entry: Entry,
  terminal: ReadonlyMap<Arrival, unknown>,
): unknown {
  return entry.token !== undefined && terminal.has(entry.token)
    ? terminal.get(entry.token)
    : entry.operation.type === 'insert'
      ? entry.operation.node
      : undefined
}

// An arrival carries the text if it holds it at the end of the change, or
// arrived holding it and still starts with it, so the carried text keeps its
// place at the start. An arrival that is gone carries nothing.
function carriesText(
  schema: Schema,
  entry: Entry,
  terminal: ReadonlyMap<Arrival, unknown>,
  text: string,
  textOf: (schema: Schema, node: unknown) => string | undefined,
): boolean {
  if (entry.operation.type !== 'insert') {
    return false
  }
  if (entry.token === undefined || !terminal.has(entry.token)) {
    return textOf(schema, entry.operation.node) === text
  }
  const arrivedText = textOf(schema, entry.operation.node)
  const finalText = textOf(schema, terminal.get(entry.token))
  if (finalText === text) {
    return true
  }
  // An arrival that already held the text on its own and had text put in
  // front of it later is a cut being undone, not a split.
  if (
    textOf === singleSpanText &&
    finalText !== undefined &&
    finalText.endsWith(text) &&
    arrivedText !== text
  ) {
    return true
  }
  return (
    arrivedText === text &&
    finalText !== undefined &&
    finalText.startsWith(text)
  )
}

// Every keyed node that was there before the change and that an `unset` in
// it removed, with its descendants. A node that arrives as one of these is
// that node moving, never the new half of a split.
function departedNodes(entries: Array<Entry>): Map<string, Array<unknown>> {
  const departed = new Map<string, Array<unknown>>()
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit)
      return
    }
    if (!isRecord(value) || arrival in value) {
      return
    }
    const key = value['_key']
    if (typeof key === 'string') {
      departed.set(key, [...(departed.get(key) ?? []), value])
    }
    Object.values(value).forEach(visit)
  }
  for (const entry of entries) {
    if (entry.operation.type === 'unset') {
      visit(
        getAt(
          entry.before,
          resolve(entry.before, entry.operation.path)[0] ?? [],
        ),
      )
    }
  }
  return departed
}

function isDeparted(
  departed: Map<string, Array<unknown>>,
  node: {_key: string},
): boolean {
  return (departed.get(node._key) ?? []).some((value) =>
    sameContent(value, node),
  )
}

// A remote drag arrives as the node unset and then inserted again under the
// same `_key`. When it comes back unchanged it is the same node in a new
// place, so positions inside follow it. Changed content stays a removal plus
// an insertion: replacement is never read as continuity.
function pairReinsertedNodes(entries: Array<Entry>): void {
  const removals = new Map<string, Array<Entry>>()
  const arrivals = new Map<string, Array<Entry>>()
  const order = new Map(entries.map((entry, index) => [entry, index]))
  for (const entry of entries) {
    const operation = entry.operation
    const segment = operation.path.at(-1)
    if (operation.type === 'unset' && isKeyed(segment) && !entry.claimed) {
      bucket(removals, segment._key).push(entry)
    }
    if (operation.type === 'insert') {
      const key = operation.node._key
      bucket(arrivals, key).push(entry)
    }
  }
  for (const [key, removed] of removals) {
    const arrived = arrivals.get(key)
    if (removed.length !== 1 || arrived?.length !== 1) {
      continue
    }
    const removal = removed[0]!
    const insert = arrived[0]!.operation
    if (
      removal.operation.type !== 'unset' ||
      insert.type !== 'insert' ||
      order.get(arrived[0]!)! < order.get(removal)!
    ) {
      continue
    }
    const node = getAt(
      removal.before,
      resolve(removal.before, removal.operation.path)[0] ?? [],
    )
    if (!sameContent(insert.node, node) || !claim(removal, arrived[0]!)) {
      continue
    }
    arrived[0]!.reinserted = true
    // The node put back is the same node, so edits inside it match like
    // edits anywhere else.
    for (const entry of entries) {
      if (entry.within !== undefined && entry.within === arrived[0]!.token) {
        entry.claimed = undefined
      }
    }
    removal.steps = [
      {
        type: 'move',
        from: removal.operation.path,
        to: [...(insert.path.slice(0, -1) as Path), {_key: key}],
      },
    ]
  }
}

function bucket<T>(map: Map<string, Array<T>>, key: string): Array<T> {
  let found = map.get(key)
  if (found === undefined) {
    found = []
    map.set(key, found)
  }
  return found
}

// Takes the entries for one match, or none if another match already has one.
function claim(...entries: Array<Entry>): boolean {
  if (entries.some((entry) => entry.claimed)) {
    return false
  }
  for (const entry of entries) {
    entry.claimed = true
  }
  return true
}

// Compares stored content only; the arrival mark is not content.
function sameContent(left: unknown, right: unknown): boolean {
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((item, index) => sameContent(item, right[index]))
    )
  }
  if (isRecord(left) && isRecord(right)) {
    const keys = Object.keys(left)
    return (
      keys.length === Object.keys(right).length &&
      keys.every(
        (key) =>
          Object.hasOwn(right, key) && sameContent(left[key], right[key]),
      )
    )
  }
  return Object.is(left, right)
}

// A paste in the middle of a span arrives as the tail removed, the pasted
// text inserted where it was, and the tail inserted again after it. The tail
// never left, so only the pasted text is an insertion.
function pairRetypedTails(entries: Array<Entry>): void {
  for (const [index, removal] of entries.entries()) {
    const removed = removal.operation
    if (removed.type !== 'remove.text' || removed.text.length === 0) {
      continue
    }
    // Only a tail can be retyped after pasted text; a word cut from the
    // middle of the span is gone, whatever is typed later.
    const span = getAt(
      removal.before,
      resolve(removal.before, removed.path)[0] ?? [],
    )
    if (
      !isRecord(span) ||
      typeof span['text'] !== 'string' ||
      removed.offset + removed.text.length !== span['text'].length
    ) {
      continue
    }
    const pasted = entries
      .slice(index + 1)
      .find(
        (entry) =>
          entry.operation.type === 'insert.text' &&
          entry.operation.offset === removed.offset &&
          pathEquals(entry.operation.path, removed.path),
      )
    if (pasted === undefined || pasted.operation.type !== 'insert.text') {
      continue
    }
    const pastedLength = pasted.operation.text.length
    const retyped = entries.find(
      (entry) =>
        entry !== pasted &&
        entry.steps.length > 0 &&
        entry.operation.type === 'insert.text' &&
        entry.operation.text === removed.text &&
        entry.operation.offset === removed.offset + pastedLength &&
        pathEquals(entry.operation.path, removed.path),
    )
    if (
      retyped === undefined ||
      entries.indexOf(retyped) < entries.indexOf(pasted)
    ) {
      continue
    }
    if (!claim(removal, pasted, retyped)) {
      continue
    }
    removal.steps = []
    retyped.steps = []
  }
}

// Backspace or Delete at a block boundary where the next block holds several
// spans arrives as its first span's text appended to this block's last span,
// its other spans arriving here, and the block removed. The first span merges;
// the others move.
function pairBlockMerge(
  schema: Schema,
  entries: Array<Entry>,
  entry: Entry,
  block: Path,
  terminal: ReadonlyMap<Arrival, unknown>,
): void {
  const operation = entry.operation
  if (operation.type !== 'insert.text') {
    return
  }
  const arrivals = (child: {_key: string; text?: unknown}) =>
    entries.filter(
      (other) =>
        other.operation.type === 'insert' &&
        isKeyed(other.operation.path.at(-1)) &&
        pathEquals(other.operation.path.slice(0, -1) as Path, [
          ...block,
          'children',
        ]) &&
        other.operation.node['_key'] === child._key &&
        (other.operation.node as {text?: unknown}).text === child.text,
    )
  const matches = entries.filter((other) => {
    if (
      other.operation.type !== 'unset' ||
      other.operation.path.length !== block.length ||
      !isNextSibling(
        other.before,
        blockAt(entries, entry, other, block),
        other.operation.path as Path,
      )
    ) {
      return false
    }
    const removed = getAt(
      other.before,
      resolve(other.before, other.operation.path as Path)[0] ?? [],
    )
    if (!isTextBlock({schema}, removed) || removed.children.length < 2) {
      return false
    }
    const [first, ...rest] = removed.children
    return (
      isSpan({schema}, first) &&
      first.text === operation.text &&
      rest.every(
        (child) => isSpan({schema}, child) && arrivals(child).length === 1,
      )
    )
  })
  const removal = matches.length === 1 ? matches[0]! : undefined
  if (removal === undefined || removal.operation.type !== 'unset') {
    return
  }
  const removedPath = removal.operation.path as Path
  const removed = getAt(
    removal.before,
    resolve(removal.before, removedPath)[0]!,
  ) as {
    children: Array<{_key: string}>
  }
  const target = destinationAt(entries, entry, removal)
  if (target === undefined) {
    return
  }
  const {path: destinationPath, text: destination} = target
  const moved = removed.children
    .slice(1)
    .map((child) => arrivals(child as {_key: string})[0]!)
  if (!claim(entry, removal, ...moved)) {
    return
  }
  const appendedFirst = entries.indexOf(entry) < entries.indexOf(removal)
  entry.steps = []
  removal.steps = [
    {
      type: 'merge',
      from: [...removedPath, 'children', {_key: removed.children[0]!._key}],
      at: {
        path: destinationPath,
        offset:
          destination.length - (appendedFirst ? operation.text.length : 0),
      },
    },
    ...removed.children.slice(1).map(
      (child, index): Step => ({
        type: 'move',
        from: [...removedPath, 'children', {_key: child._key}],
        to: pathAt(entries, moved[index]!, removal, terminal),
      }),
    ),
    ...removal.steps,
  ]
}

// The block an append went to, as it is named when a later entry runs.
function blockAt(
  entries: Array<Entry>,
  append: Entry,
  at: Entry,
  block: Path,
): Path {
  let path = block
  for (const entry of entries.slice(
    entries.indexOf(append) + 1,
    entries.indexOf(at),
  )) {
    path = mapPath(entry.steps, path) ?? path
  }
  return path
}

// Where a node an `insert` put in is named when a later entry runs: a `_key`
// set between the two renames it or the block it is in. A rename of the node
// itself later in the change is the key positions land on.
function pathAt(
  entries: Array<Entry>,
  arrival: Entry,
  at: Entry,
  terminal: ReadonlyMap<Arrival, unknown>,
): Path {
  const settled = settledNode(arrival, terminal)
  let path = arrival.operation.path.slice(0, -1).concat({
    _key:
      isRecord(settled) && typeof settled['_key'] === 'string'
        ? settled['_key']
        : (arrival.operation as {node: {_key: string}}).node._key,
  }) as Path
  const from = entries.indexOf(arrival)
  const to = entries.indexOf(at)
  for (const entry of entries.slice(from + 1, to)) {
    path = mapPath(entry.steps, path) ?? path
  }
  return path
}

// The span an append went to, as it is named where the block it merges with
// is removed: a `_key` set between the two renames it. Undefined when it isn't
// a span there.
function destinationAt(
  entries: Array<Entry>,
  append: Entry,
  removal: Entry,
): {path: Path; text: string} | undefined {
  let path = append.operation.path as Path
  const from = entries.indexOf(append)
  const to = entries.indexOf(removal)
  for (const entry of entries.slice(Math.min(from, to), Math.max(from, to))) {
    if (entry === append) {
      continue
    }
    const moved = mapPath(entry.steps, path)
    if (moved === null) {
      return undefined
    }
    path = moved
  }
  const node = getAt(removal.before, resolve(removal.before, path)[0] ?? [])
  return isRecord(node) && typeof node['text'] === 'string'
    ? {path, text: node['text']}
    : undefined
}

function leadingLength(schema: Schema, node: unknown, text: string): number {
  const full = singleSpanText(schema, node)
  return full !== undefined && full.endsWith(text)
    ? full.length - text.length
    : 0
}

// An Enter in the middle of a block arrives as text removed from a span that
// is not the block's last, a new block led by that text and holding the
// spans that followed it, and the old block losing those spans. The spans
// move; only the first one splits.
function pairBlockSplitMidBlock(
  schema: Schema,
  start: unknown,
  entries: Array<Entry>,
  entry: Entry,
  block: Path,
  terminal: ReadonlyMap<Arrival, unknown>,
): void {
  const operation = entry.operation
  if (operation.type !== 'remove.text') {
    return
  }
  const blockNode = getAt(entry.before, resolve(entry.before, block)[0] ?? [])
  if (!isTextBlock({schema}, blockNode)) {
    return
  }
  const spanKey = (operation.path.at(-1) as {_key: string})._key
  const spanIndex = blockNode.children.findIndex(
    (child) => child._key === spanKey,
  )
  const following = blockNode.children.slice(spanIndex + 1)
  // A span that follows moved if the new block carries it as it was before
  // the change, or as it stood when the block arrived: an editor empties the
  // old copy first, and edits earlier in the change are part of what moved.
  const carried = (moved: unknown, child: {_key: string}, at: Entry) => {
    const childPath = [...block, 'children', {_key: child._key}] as Path
    const now = getAt(at.before, resolve(at.before, childPath)[0] ?? [])
    const original = getAt(start, resolve(start, childPath)[0] ?? []) ?? child
    return sameContent(moved, original)
      ? 'unchanged'
      : now !== undefined && sameContent(moved, now)
        ? 'edited'
        : undefined
  }
  const matches = entries.filter((other) => {
    const node =
      other.operation.type === 'insert' ? other.operation.node : undefined
    return (
      !other.claimed &&
      other.operation.type === 'insert' &&
      other.operation.position === 'after' &&
      pathEquals(other.operation.path as Path, block) &&
      isTextBlock({schema}, node) &&
      isSpan({schema}, node.children[0]) &&
      node.children[0].text.endsWith(operation.text) &&
      node.children.length === following.length + 1 &&
      following.every(
        (child, index) =>
          carried(node.children[index + 1], child, other) !== undefined,
      )
    )
  })
  const inserted = matches.length === 1 ? matches[0]!.operation : undefined
  if (inserted?.type !== 'insert') {
    return
  }
  const removals = following.map((child) =>
    entries.filter(
      (other) =>
        other.operation.type === 'unset' &&
        pathEquals(other.operation.path, [
          ...block,
          'children',
          {_key: child._key},
        ]),
    ),
  )
  if (
    removals.some((found) => found.length !== 1) ||
    !claim(entry, matches[0]!, ...removals.map((found) => found[0]!))
  ) {
    return
  }
  const node = inserted.node as {
    _key: string
    children: Array<{_key: string; text: string}>
  }
  // The arrival and its spans may be renamed later in the change; the keys
  // they have at the end are the ones positions land on.
  const settled = settledNode(matches[0]!, terminal)
  const settledKey = (key: unknown, fallback: string) =>
    typeof key === 'string' ? key : fallback
  const settledChildren =
    isRecord(settled) && Array.isArray(settled['children'])
      ? (settled['children'] as Array<unknown>)
      : []
  const childKey = (index: number) =>
    settledKey(
      isRecord(settledChildren[index])
        ? settledChildren[index]['_key']
        : undefined,
      node.children[index]!._key,
    )
  const target = [
    ...block.slice(0, -1),
    {
      _key: settledKey(
        isRecord(settled) ? settled['_key'] : undefined,
        node._key,
      ),
    },
    'children',
  ] as const
  const first = [...target, {_key: childKey(0)}]
  // Text that arrived ahead of the moved text lands before it in the new
  // block, so the split's suffix starts after it.
  const lead = node.children[0]!.text.length - operation.text.length
  entry.steps = [
    {
      type: 'split',
      at: {path: operation.path, offset: operation.offset},
      to: first,
    },
    ...(lead > 0
      ? [{type: 'insert.text' as const, path: first, offset: 0, length: lead}]
      : []),
  ]
  // Each following span moves where it leaves the old block, so text typed
  // into it before then applies to it there first.
  for (const [index, child] of following.entries()) {
    removals[index]![0]!.steps = [
      {
        type: 'move',
        from: [...block, 'children', {_key: child._key}],
        to: [...target, {_key: childKey(index + 1)}],
      },
    ]
  }
  // A span the new block carries as it was before the change had its text
  // edits undone on the way, so none of them move positions. A span carried
  // as edited keeps the text edits made before the block arrived: they are
  // part of what moved. Text edits after that address the old copy, which is
  // gone. Anything other than a text edit keeps its steps.
  const arrivedAt = entries.indexOf(matches[0]!)
  const undoneFrom = new Map(
    following.map((child, index) => [
      child._key,
      carried(node.children[index + 1], child, matches[0]!) === 'edited'
        ? arrivedAt
        : 0,
    ]),
  )
  for (const [index, other] of entries.entries()) {
    const edit = other.operation
    if (edit.type !== 'insert.text' && edit.type !== 'remove.text') {
      continue
    }
    const key = edit.path.at(-1)
    if (
      edit.path.length === block.length + 2 &&
      isKeyed(key) &&
      undoneFrom.has(key._key) &&
      index >= undoneFrom.get(key._key)! &&
      pathEquals(edit.path.slice(0, -2), block)
    ) {
      other.steps = []
    }
  }
}

function textOfSpan(schema: Schema, node: unknown): string | undefined {
  return isSpan({schema}, node) ? node.text : undefined
}

function singleSpanText(schema: Schema, node: unknown): string | undefined {
  return isTextBlock({schema}, node) &&
    node.children.length === 1 &&
    isSpan({schema}, node.children[0]) &&
    typeof node['_key'] === 'string'
    ? node.children[0].text
    : undefined
}

function isNextSibling(document: unknown, path: Path, sibling: Path): boolean {
  const first = resolve(document, path)[0]
  const second = resolve(document, sibling)[0]
  return (
    first !== undefined &&
    second !== undefined &&
    first.length === second.length &&
    first.slice(0, -1).every((segment, index) => segment === second[index]) &&
    (second.at(-1) as number) === (first.at(-1) as number) + 1
  )
}

function nearestBefore(
  snapshot: Snapshot,
  document: unknown,
  path: Path,
): Point | null {
  if (path.length === 0) {
    return null
  }
  return nearestPoint(
    {
      context: {
        ...snapshot.context,
        value: withoutShadowingArrivals(document, path) as Array<Node>,
      },
    },
    path as PatchPath,
  )
}

// Traversal finds the first sibling with a `_key`. A node that arrived in
// this call ahead of the one that held the key before is taken out, so the
// path names the node it names here.
function withoutShadowingArrivals(document: unknown, path: Path): unknown {
  const [segment, ...rest] = path
  if (segment === undefined) {
    return document
  }
  if (Array.isArray(document) && isKeyed(segment)) {
    const index = keyIndex(document, segment._key)
    if (index === -1) {
      return document
    }
    return document.flatMap((item, at) => {
      if (at === index) {
        return [withoutShadowingArrivals(item, rest)]
      }
      return at < index &&
        isRecord(item) &&
        item['_key'] === segment._key &&
        arrival in item
        ? []
        : [item]
    })
  }
  if (isRecord(document) && typeof segment === 'string') {
    return {
      ...document,
      [segment]: withoutShadowingArrivals(document[segment], rest),
    }
  }
  return document
}

function decodeTextOperations(
  text: string,
  patch: string,
): Array<{type: 'insert.text' | 'remove.text'; offset: number; text: string}> {
  const pieces: Array<{
    type: 'insert.text' | 'remove.text'
    offset: number
    text: string
  }> = []
  let current = text
  for (const hunk of parsePatch(patch)) {
    let offset = hunkStartInUtf16(hunk, current)
    for (const [kind, chunk] of hunk.diffs) {
      if (kind === 0) {
        offset += chunk.length
      } else if (kind === -1) {
        pieces.push({type: 'remove.text', offset, text: chunk})
        current =
          current.slice(0, offset) + current.slice(offset + chunk.length)
      } else {
        pieces.push({type: 'insert.text', offset, text: chunk})
        current = current.slice(0, offset) + chunk + current.slice(offset)
        offset += chunk.length
      }
    }
  }
  return pieces
}

const textEncoder = new TextEncoder()

// A diff that doesn't apply exactly can't be read: the document it describes
// is unknown, so this throws rather than guess.
function applyExactDiff(text: string, patch: string): string {
  const hunks = parsePatch(patch)
  let result = text
  for (const hunk of hunks) {
    if (hunk.start2 < 0 || hunk.start2 > textEncoder.encode(result).length) {
      throw new Error('diffMatchPatch does not apply to the current text')
    }
    const offset = hunkStartInUtf16(hunk, result)
    const source = hunk.diffs
      .filter(([operation]) => operation !== 1)
      .map(([, chunk]) => chunk)
      .join('')
    if (result.slice(offset, offset + source.length) !== source) {
      throw new Error('diffMatchPatch does not apply to the current text')
    }
    const replacement = hunk.diffs
      .filter(([operation]) => operation !== -1)
      .map(([, chunk]) => chunk)
      .join('')
    result =
      result.slice(0, offset) +
      replacement +
      result.slice(offset + source.length)
  }
  const [applied] = applyPatches(hunks, text)
  if (applied !== result) {
    throw new Error('diffMatchPatch does not apply to the current text')
  }
  return result
}

function hunkStartInUtf16(hunk: TextPatch, text: string): number {
  // The converter scans forward from `start1`, so pass `start2` for both slots.
  return adjustIndiciesToUcs2([{...hunk, start1: hunk.start2}], text)[0]!.start2
}
// A copy of the caret rule in `moveSelectionOutOfNode` (`packages/editor/src/engine/core/apply-operation.ts` on `next`) with `getNearestSpan` from `@portabletext/traversal`, `commonPath` and `isSiblingPath`, kept in sync by hand.
function nearestPoint(
  snapshot: TraversalSnapshot,
  removedPath: PatchPath,
): Point | null {
  const point = nearestPatchPoint(snapshot, removedPath)
  return point === null
    ? null
    : {path: point.path as Path, offset: point.offset}
}

function nearestPatchPoint(
  snapshot: TraversalSnapshot,
  removedPath: PatchPath,
): {path: PatchPath; offset: number} | null {
  // Every span shares no path segment with a removed root block, so the span
  // after it wins any tie and the span before it is never needed.
  if (removedPath.length === 1) {
    const following = getNearestSpan(snapshot, removedPath, {
      direction: 'forward',
    })
    if (following !== undefined) {
      return {path: following.path, offset: 0}
    }
  }
  const previous = getNearestSpan(snapshot, removedPath, {
    direction: 'backward',
  })
  const previousIsSibling =
    previous !== undefined &&
    previous.path.length === removedPath.length &&
    pathEquals(
      previous.path.slice(0, -1) as Path,
      removedPath.slice(0, -1) as Path,
    )
  // A sibling before the removed node always wins, so the span after it is
  // never asked for: looking forward reads the whole document again.
  const next = previousIsSibling
    ? undefined
    : getNearestSpan(snapshot, removedPath, {direction: 'forward'})
  const preferNext =
    next !== undefined &&
    (previous === undefined ||
      commonPathLength(previous.path, removedPath) <=
        commonPathLength(next.path, removedPath))
  return preferNext && next
    ? {path: next.path, offset: 0}
    : previous
      ? {path: previous.path, offset: previous.node.text.length}
      : null
}

function commonPathLength(left: PatchPath, right: PatchPath): number {
  let length = 0
  while (
    length < left.length &&
    length < right.length &&
    pathEquals([left[length]!] as Path, [right[length]!] as Path)
  ) {
    length++
  }
  return length
}

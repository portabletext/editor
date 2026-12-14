import {applyAll, type Patch, type Path} from '@portabletext/patches'
import {
  compileSchema,
  defineSchema,
  isSpan,
  isTextBlock,
  type PortableTextBlock,
  type PortableTextSpan,
  type PortableTextTextBlock,
  type Schema,
} from '@portabletext/schema'
import {
  getChildren,
  getNearestSpan,
  getNode,
  getNodes,
  getSpan,
  getTextBlock,
  isKeyedSegment,
  pathContains,
  pathEquals,
  walkPath,
  type Containers,
  type Node,
  type TraversalSnapshot,
} from '@portabletext/traversal'
import {
  adjustIndiciesToUcs2,
  applyPatches,
  parsePatch,
  type Patch as TextPatch,
} from '@sanity/diff-match-patch'
import {arrayIndex, arraySegments, hasIndexedEntry} from './lib/array-index'
import {getValue} from './lib/get-value'
import {isRecord} from './lib/is-record'
import type {Point, Step, StepPath} from './step-mapper'

const defaultSchema = compileSchema(defineSchema({}))
const emptyContainers: Containers = new Map()
const textEncoder = new TextEncoder()

/**
 * Turn one edit sent by the Portable Text Editor into steps. Works on root
 * text blocks, on nested content inside declared `containers`, and on string
 * diffs sent in place of the editor's `set`s.
 *
 * Pass `containers` (built with `compileContainers` from
 * `@portabletext/traversal`) to read nested content inside containers. Without
 * `containers`, only root text blocks and their children are read, and changes
 * outside declared containers return `undefined`.
 *
 * Returns `undefined` unless it recognizes every patch. `mapPoint` and
 * `mapRange` map every point or range through `undefined` to `null`. An empty
 * step list represents a recognized edit that does not move points.
 *
 * Pass the document before the patches as `value`, one editor change at a
 * time. Never merge two changes' patches into one call. If you read patches
 * addressed to a whole document, start a new call at each `setIfMissing` on
 * the field itself.
 * Every top-level block needs a unique, non-empty `_key`. Keys inside a block
 * are checked only in blocks the change touches.
 * @public
 */
export function interpretChange(
  input: {
    value: ReadonlyArray<PortableTextBlock>
    schema?: Schema
    containers?: Containers
  },
  patches: ReadonlyArray<Patch>,
): ReadonlyArray<Step> | undefined {
  try {
    if (!isRecord(input)) {
      return undefined
    }
    const {value, schema = defaultSchema, containers = emptyContainers} = input
    if (!Array.isArray(value)) {
      return undefined
    }
    if (patches.length === 0) {
      return Object.freeze([])
    }
    if (
      patches[0]?.type === 'setIfMissing' &&
      patches[0].path.length === 0 &&
      patches[1]?.type === 'insert' &&
      patches[1].position === 'before' &&
      patches[1].path.length === 1 &&
      patches[1].path[0] === 0 &&
      deepEqual(patches[1].items, value)
    ) {
      return interpretChange({schema, containers, value}, patches.slice(2))
    }
    const rootUnsetIndex = patches.findIndex(
      (patch) => patch.type === 'unset' && patch.path.length === 0,
    )
    if (rootUnsetIndex !== -1) {
      if (rootUnsetIndex !== patches.length - 1) {
        return undefined
      }
      const preceding = patches.slice(0, rootUnsetIndex)
      const prefix = interpretChange({schema, containers, value}, preceding)
      if (prefix === undefined) {
        return undefined
      }
      const remainder = applyAll(value, [...preceding])
      if (
        Array.isArray(remainder) &&
        remainder.length === 1 &&
        isTextBlock({schema}, remainder[0]) &&
        remainder[0].children.length > 0 &&
        remainder[0].children.every(
          (child) => isSpan({schema}, child) && child.text === '',
        )
      ) {
        return prefix
      }
      return undefined
    }
    if (
      hasInvalidPatchedArrays(value, patches) ||
      patches.some((patch) =>
        patch.path.some((segment) => typeof segment === 'number'),
      )
    ) {
      return undefined
    }
    const replacement = interpretReplacement(schema, containers, value, patches)
    if (replacement !== undefined) {
      return freezeSteps(replacement)
    }
    const decoded = decodeReceived(value, patches)
    if (typeof decoded === 'string') {
      return undefined
    }
    const steps = interpretDecoded(schema, containers, value, decoded)
    return steps === undefined ? undefined : freezeSteps(steps)
  } catch {
    return undefined
  }
}

function isEnvelope(patch: Patch): boolean {
  return patch.type === 'setIfMissing' && patch.path.length === 0
}

/**
 * Read a change whose every patch replaces a value outright. Each patch is
 * read against the value the patches before it leave behind, and their steps
 * are concatenated, so a later patch may address a path an earlier one
 * created. Returns `undefined` as soon as one patch is a shape the reader
 * below does not recognize, which then interprets the whole change.
 */
function interpretReplacement(
  schema: Schema,
  containers: Containers,
  base: ReadonlyArray<PortableTextBlock>,
  patches: ReadonlyArray<Patch>,
): Array<Step> | undefined {
  const replacements = patches.filter((candidate) => !isEnvelope(candidate))
  if (replacements.length === 0) {
    return undefined
  }
  const steps: Array<Step> = []
  let value = base
  for (const [index, patch] of replacements.entries()) {
    const patchSteps = replacementSteps(schema, containers, value, patch)
    if (patchSteps === undefined) {
      return undefined
    }
    steps.push(...patchSteps)
    if (index === replacements.length - 1) {
      break
    }
    let next: unknown
    try {
      next = applyAll(value, [patch])
    } catch {
      return undefined
    }
    if (!Array.isArray(next)) {
      return undefined
    }
    value = next
  }
  return steps
}

/**
 * Read one `set` or `unset` that replaces a value outright: a span's `text`, a
 * node, a node array, or a `_key` outside a text block. The patch names what
 * the document should become, never what changed, so every step comes from
 * comparing the input value with the value the patch leaves behind.
 */
function replacementSteps(
  schema: Schema,
  containers: Containers,
  base: ReadonlyArray<PortableTextBlock>,
  patch: Patch,
): Array<Step> | undefined {
  const baseSnapshot = toSnapshot(schema, containers, base)
  const path = patch.path as StepPath
  const last = path.at(-1)

  const spanPath = path.slice(0, -1)
  const span =
    last === 'text' && (patch.type === 'set' || patch.type === 'unset')
      ? isTextSpanAt(baseSnapshot, spanPath as Path)
      : undefined
  if (span) {
    if (!isSpanArray(baseSnapshot, spanPath as Path)) {
      return undefined
    }
    return textSteps(
      spanPath,
      span.node.text,
      patch.type === 'set' && typeof patch.value === 'string'
        ? patch.value
        : '',
    )
  }

  if (patch.type !== 'set') {
    return undefined
  }

  if (last === '_key') {
    const walk = walkPath(baseSnapshot, path as Path)
    if (
      typeof patch.value !== 'string' ||
      walk.status !== 'found' ||
      walk.rest.length !== 1 ||
      // A rename under a text block is the `set.key` the gesture reader emits.
      walk.nodes.some(
        (node) => node.kind === 'text block' && node.path.length < path.length,
      )
    ) {
      return undefined
    }
    const siblings = walk.nodes.at(-1)?.siblings
    if (
      !Array.isArray(siblings) ||
      hasIndexedEntry(
        siblings.map((sibling, index) =>
          index === walk.nodes.at(-1)!.index
            ? {...sibling, _key: patch.value}
            : sibling,
        ),
      )
    ) {
      return undefined
    }
    return [{type: 'set.key', path: path.slice(0, -1), newKey: patch.value}]
  }

  const arrayPath = replacedArrayPath(baseSnapshot, path)
  if (arrayPath === undefined) {
    return undefined
  }
  let finalValue: unknown
  try {
    finalValue = applyAll(base, [patch])
  } catch {
    return undefined
  }
  if (hasInvalidPatchedArrays(finalValue, [patch])) {
    return undefined
  }
  const finalSnapshot = toSnapshot(schema, containers, finalValue)
  const oldArray = getValue(base, arrayPath as Path)
  const newArray = getValue(finalValue, arrayPath as Path)
  if (!Array.isArray(oldArray) || !Array.isArray(newArray)) {
    return undefined
  }
  const replacement: Replacement = {steps: [], drops: [], rewrites: []}
  if (
    !diffArrays(
      baseSnapshot,
      finalSnapshot,
      arrayPath,
      oldArray,
      newArray,
      replacement,
    )
  ) {
    return undefined
  }
  if (replacement.drops.length > 0) {
    let probeValue = finalValue
    for (const rewrite of [...replacement.rewrites].sort(
      (left, right) => left.path.length - right.path.length,
    )) {
      probeValue = withValueAt(probeValue, rewrite.path, rewrite.value)
    }
    resolveDropNearest(toSnapshot(schema, containers, probeValue), replacement)
  }
  return replacement.steps
}

/**
 * A `remove.node` whose `nearest` is filled in once every dropped node is
 * known, since the nearest surviving span has to skip the siblings the same
 * `set` drops.
 */
type Drop = {type: 'remove.node'; path: StepPath; nearest: Point | null}

type Replacement = {
  steps: Array<Step>
  drops: Array<Drop>
  rewrites: Array<{path: StepPath; value: unknown}>
}

/**
 * The array a `set` replaced: the document itself, the array holding a node
 * the `set` addressed, or a node's own structural child array.
 */
function replacedArrayPath(
  snapshot: TraversalSnapshot,
  path: StepPath,
): StepPath | undefined {
  if (path.length === 0) {
    return []
  }
  const last = path.at(-1)
  if (isKeyedSegment(last)) {
    const walk = walkPath(snapshot, path as Path)
    return walk.status === 'found' &&
      walk.rest.length === 0 &&
      getNode(snapshot, path as Path)
      ? path.slice(0, -1)
      : undefined
  }
  if (typeof last !== 'string') {
    return undefined
  }
  const children = structuralChildren(snapshot, path.slice(0, -1))
  return children?.fieldName === last ? path : undefined
}

function structuralChildren(
  snapshot: TraversalSnapshot,
  path: StepPath,
): {children: Array<unknown>; fieldName: string; node: unknown} | undefined {
  const walk = walkPath(snapshot, path as Path)
  if (walk.status !== 'found' || walk.rest.length > 0) {
    return undefined
  }
  const walked = walk.nodes.at(-1)
  return walked?.children ? {...walked.children, node: walked.node} : undefined
}

/**
 * Compare one array before and after a replacement. A span keeps its point
 * when its key survives, a span whose key is gone hands its offsets to
 * whichever spans carry its text now, and anything else that is gone is a
 * removal. Returns `false` when the arrays cannot be addressed by key.
 */
function diffArrays(
  oldSnapshot: TraversalSnapshot,
  newSnapshot: TraversalSnapshot,
  arrayPath: StepPath,
  oldArray: ReadonlyArray<unknown>,
  newArray: ReadonlyArray<unknown>,
  replacement: Replacement,
): boolean {
  if (hasIndexedEntry(oldArray) || hasIndexedEntry(newArray)) {
    return false
  }
  const newByKey = new Map<string, Record<string, unknown>>()
  for (const item of newArray) {
    if (isRecord(item) && typeof item['_key'] === 'string') {
      newByKey.set(item['_key'], item)
    }
  }
  const survived: Array<string> = []
  const dropped: Array<string> = []
  for (const item of oldArray) {
    if (!isRecord(item) || typeof item['_key'] !== 'string') {
      return false
    }
    ;(newByKey.has(item['_key']) ? survived : dropped).push(item['_key'])
  }

  const spans =
    arrayPath.at(-1) === 'children' &&
    isTextBlockAt(oldSnapshot, arrayPath.slice(0, -1) as Path) !== undefined

  if (spans) {
    const schema = oldSnapshot.context.schema
    const oldRuns = spanRuns(schema, oldArray)
    const newRuns = spanRuns(newSnapshot.context.schema, newArray)
    for (const run of oldRuns) {
      const after = newByKey.get(run.key)
      if (isSpan({schema}, after) && after.text.length < run.text.length) {
        replacement.steps.push({
          type: 'remove.text',
          path: [...arrayPath, {_key: run.key}],
          offset: after.text.length,
          length: run.text.length - after.text.length,
        })
      }
    }
    if (dropped.length > 0 && runText(oldRuns) === runText(newRuns)) {
      // The runs on both sides are sorted by where their text starts, so one
      // cursor walks the new runs across every dropped run in order. An empty
      // run only holds the position it sits at, so the cursor passes it once
      // that position is behind the run being mapped, and never before.
      let cursor = 0
      for (const run of oldRuns) {
        while (
          cursor < newRuns.length &&
          newRuns[cursor]!.start + newRuns[cursor]!.text.length <= run.start &&
          (newRuns[cursor]!.text.length > 0 ||
            newRuns[cursor]!.start < run.start)
        ) {
          cursor++
        }
        if (newByKey.has(run.key)) {
          continue
        }
        replacement.steps.push(...remapSteps(arrayPath, run, newRuns, cursor))
      }
    }
  } else {
    for (const key of survived) {
      if (
        !diffNodes(
          oldSnapshot,
          newSnapshot,
          [...arrayPath, {_key: key}],
          replacement,
        )
      ) {
        return false
      }
    }
  }

  for (const key of dropped) {
    const drop: Drop = {
      type: 'remove.node',
      path: [...arrayPath, {_key: key}],
      nearest: null,
    }
    replacement.steps.push(drop)
    replacement.drops.push(drop)
  }
  if (dropped.length > 0) {
    replacement.rewrites.push({
      path: arrayPath,
      // The nodes this `set` drops stay in the places they held, emptied of
      // everything that could hold a point, so the walk that looks for the
      // nearest surviving span reads the positions the removals happened at
      // and never lands on a node the same `set` drops.
      value: oldArray.map((item) => {
        const key = isRecord(item) ? String(item['_key']) : ''
        return (
          newByKey.get(key) ?? {
            _type: isRecord(item) ? item['_type'] : undefined,
            _key: key,
          }
        )
      }),
    })
  }
  return true
}

/**
 * Compare one node a replacement keeps. A node that keeps its structural
 * child field is compared field against field. One that loses it, by turning
 * into a leaf or by changing which field holds its children, drops every
 * descendant it had, which the shared unset rule answers by diffing the old
 * array against an empty one.
 */
function diffNodes(
  oldSnapshot: TraversalSnapshot,
  newSnapshot: TraversalSnapshot,
  nodePath: StepPath,
  replacement: Replacement,
): boolean {
  const before = structuralChildren(oldSnapshot, nodePath)
  if (!before) {
    return true
  }
  const after = structuralChildren(newSnapshot, nodePath)
  if (after && before.fieldName === after.fieldName) {
    return diffArrays(
      oldSnapshot,
      newSnapshot,
      [...nodePath, before.fieldName],
      before.children,
      after.children,
      replacement,
    )
  }
  if (before.children.length === 0) {
    return true
  }
  // Nothing in the new value holds the dropped descendants, so the probe
  // restores the node as it was, which the rewrite the empty diff pushes then
  // empties: the walk reads the positions the removals happened at.
  replacement.rewrites.push({path: nodePath, value: before.node})
  return diffArrays(
    oldSnapshot,
    newSnapshot,
    [...nodePath, before.fieldName],
    before.children,
    [],
    replacement,
  )
}

type SpanRun = {key: string; text: string; start: number}

function spanRuns(
  schema: Schema,
  children: ReadonlyArray<unknown>,
): Array<SpanRun> {
  const runs: Array<SpanRun> = []
  let start = 0
  for (const child of children) {
    if (isSpan({schema}, child)) {
      runs.push({key: child._key, text: child.text, start})
      start += child.text.length
    }
  }
  return runs
}

function runText(runs: ReadonlyArray<SpanRun>): string {
  return runs.map((run) => run.text).join('')
}

/**
 * Hand a dropped span's offsets to the spans that carry its text now. Each
 * stretch of text moves as one, and a zero-length move at every boundary
 * pins an offset that lands exactly on one to the end of the earlier span,
 * whichever affinity the caller asks for.
 */
function remapSteps(
  arrayPath: StepPath,
  run: SpanRun,
  newRuns: ReadonlyArray<SpanRun>,
  from_: number,
): Array<Step> {
  const steps: Array<Step> = []
  const from = run.start
  const to = run.start + run.text.length
  if (from === to) {
    // A span with no text holds one position and overlaps nothing, so the
    // span that ends where it sat takes its only offset, and otherwise the
    // span that starts there or whose text runs across it.
    const earlier = newRuns[from_ - 1]
    const target =
      earlier && earlier.start + earlier.text.length === from
        ? earlier
        : newRuns[from_] !== undefined && newRuns[from_].start <= from
          ? newRuns[from_]
          : undefined
    if (target) {
      steps.push({
        type: 'move.text',
        from: {path: [...arrayPath, {_key: run.key}], offset: 0, length: 0},
        to: {
          path: [...arrayPath, {_key: target.key}],
          offset: from - target.start,
        },
      })
    }
    return steps
  }
  let pinned = false
  for (let index = from_; index < newRuns.length; index++) {
    const target = newRuns[index]!
    if (target.start >= to) {
      break
    }
    const overlapStart = Math.max(from, target.start)
    const overlapEnd = Math.min(to, target.start + target.text.length)
    if (overlapStart >= overlapEnd) {
      continue
    }
    const targetPath = [...arrayPath, {_key: target.key}]
    if (!pinned) {
      pinned = true
      steps.push({
        type: 'move.text',
        from: {path: [...arrayPath, {_key: run.key}], offset: 0, length: 0},
        to: {path: targetPath, offset: overlapStart - target.start},
      })
    }
    steps.push(
      {
        type: 'move.text',
        from: {
          path: [...arrayPath, {_key: run.key}],
          offset: overlapStart - from,
          length: overlapEnd - overlapStart,
        },
        to: {path: targetPath, offset: overlapStart - target.start},
      },
      {
        type: 'move.text',
        from: {
          path: [...arrayPath, {_key: run.key}],
          offset: overlapEnd - from,
          length: 0,
        },
        to: {path: targetPath, offset: overlapEnd - target.start},
      },
    )
  }
  return steps
}

/**
 * The steps that turn one text into another: everything the two texts do not
 * share at the front and at the back is removed, and whatever the new text
 * puts there is inserted. An offset past the end of a shorter text lands on
 * its end.
 */
function textSteps(
  spanPath: StepPath,
  oldText: string,
  newText: string,
): Array<Step> {
  const shared = Math.min(oldText.length, newText.length)
  let prefix = 0
  while (prefix < shared && oldText[prefix] === newText[prefix]) {
    prefix++
  }
  if (
    prefix > 0 &&
    isHighSurrogate(oldText.charCodeAt(prefix - 1)) &&
    (isLowSurrogate(oldText.charCodeAt(prefix)) ||
      isLowSurrogate(newText.charCodeAt(prefix)))
  ) {
    prefix--
  }
  let suffix = 0
  while (
    suffix < shared - prefix &&
    oldText[oldText.length - 1 - suffix] ===
      newText[newText.length - 1 - suffix]
  ) {
    suffix++
  }
  if (
    suffix > 0 &&
    isLowSurrogate(oldText.charCodeAt(oldText.length - suffix)) &&
    (isHighSurrogate(oldText.charCodeAt(oldText.length - suffix - 1)) ||
      isHighSurrogate(newText.charCodeAt(newText.length - suffix - 1)))
  ) {
    suffix--
  }

  const steps: Array<Step> = []
  const removed = oldText.length - prefix - suffix
  const inserted = newText.length - prefix - suffix
  if (removed > 0) {
    steps.push({
      type: 'remove.text',
      path: spanPath,
      offset: prefix,
      length: removed,
    })
  }
  if (inserted > 0) {
    steps.push({
      type: 'insert.text',
      path: spanPath,
      offset: prefix,
      length: inserted,
    })
  }
  return steps
}

// A shared run of text can end between the two halves of a surrogate pair,
// which is one character and so one place a point can sit. A run is only ever
// shortened out of a pair, never grown into code units the two texts do not
// share, so the half on either side of the boundary ends the run.
function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff
}

function withValueAt(root: unknown, path: StepPath, value: unknown): unknown {
  if (path.length === 0) {
    return value
  }
  const [segment, ...rest] = path
  if (Array.isArray(root)) {
    const index = arrayIndex(root, segment)
    if (index < 0) {
      return root
    }
    const copy = [...root]
    copy[index] = withValueAt(root[index], rest, value)
    return copy
  }
  if (isRecord(root) && typeof segment === 'string') {
    return {...root, [segment]: withValueAt(root[segment], rest, value)}
  }
  return root
}

function decodeReceived(
  base: ReadonlyArray<PortableTextBlock>,
  patches: ReadonlyArray<Patch>,
): Array<Patch> | string {
  const decoded: Array<Patch> = []
  let value: unknown = base
  for (const [index, patch] of patches.entries()) {
    if (isEnvelope(patch)) {
      continue
    }
    let next = patch
    if (patch.type === 'diffMatchPatch' && patch.path.at(-1) !== 'text') {
      const current = getValue(value, patch.path)
      if (typeof current !== 'string') {
        return `patch ${index} diffs a non-string at ${JSON.stringify(patch.path)}`
      }
      const result = applyExactDiff(current, patch.value)
      if (result === undefined) {
        return `patch ${index} does not decode against the base`
      }
      next = {type: 'set', path: patch.path, value: result}
    }
    decoded.push(next)
    try {
      value = applyAll(value, [next])
    } catch (error) {
      return `patch ${index} does not apply: ${String(error)}`
    }
  }
  return decoded
}

function interpretDecoded(
  schema: Schema,
  containers: Containers,
  base: ReadonlyArray<PortableTextBlock>,
  patches: ReadonlyArray<Patch>,
): Array<Step> | undefined {
  let tokens = ''
  const arrays = new Set<string>()
  const baseSnapshot = toSnapshot(schema, containers, base)
  let value: unknown = base
  let snapshot = baseSnapshot

  for (const patch of patches) {
    const shape = tokenOf(patch, snapshot)
    if (!shape) {
      return undefined
    }
    value = applyAll(value, [patch])
    snapshot = toSnapshot(schema, containers, value)
    tokens += shape.token
    if (shape.blockArray) {
      arrays.add(JSON.stringify(shape.blockArray))
    }
  }

  if (arrays.size !== 1) {
    return undefined
  }
  const gesture = gestureOf(tokens, base, patches)

  if (!validGesture(baseSnapshot, base, patches, tokens, gesture)) {
    return undefined
  }

  const timeline = readTimeline(schema, containers, baseSnapshot, patches)
  if (typeof timeline === 'string') {
    return undefined
  }

  if (
    gesture === 'block-join' &&
    !tokens.startsWith('t') &&
    timeline.events.some(
      (event) =>
        event.type === 'departure' &&
        event.kind === 'block-span' &&
        !event.pair,
    )
  ) {
    return undefined
  }

  return emit(timeline.events, timeline.finalSnapshot, timeline.nearest)
}

function gestureOf(
  tokens: string,
  base: unknown,
  patches: ReadonlyArray<Patch>,
): string {
  if (tokens === 'XB' && sameBlock(base, patches)) {
    return 'block-move'
  }
  if (tokens.replaceAll(/[pm]/g, '') === 'X') {
    return 'block-remove'
  }
  if (tokens.includes('X')) {
    return 'block-join'
  }
  if (tokens.includes('B')) {
    return 'block-split-or-insert'
  }
  return 'span-restructure'
}

function tokenOf(
  patch: Patch,
  snapshot: TraversalSnapshot,
): {token: string; blockArray?: Path} | undefined {
  const path = patch.path
  const last = path.at(-1)
  const walk = walkPath(snapshot, path)
  if (walk.status !== 'found') {
    return undefined
  }
  // The walk reaches array entries that are not nodes, such as `null`, so
  // `getNode` is what decides that the path names one.
  const addressed = getNode(snapshot, path)
  const walked = walk.nodes.at(-1)

  switch (patch.type) {
    case 'setIfMissing':
      return typeof last === 'string' && walk.rest.length === 1 && addressed
        ? {token: ''}
        : undefined
    case 'diffMatchPatch': {
      const parent = walk.nodes.at(-2)
      return last === 'text' &&
        walk.rest.length === 1 &&
        parent?.kind === 'text block' &&
        walked?.kind === 'span' &&
        path.at(-3) === 'children'
        ? {token: 't', blockArray: parent.path.slice(0, -1)}
        : undefined
    }
    case 'set': {
      if (last === '_key' && isKeyedSegment(path.at(-2))) {
        const isDirectNodeKey = walk.rest.length === 1
        const isMarkDefKey =
          walked?.kind === 'text block' &&
          walk.rest.length === 3 &&
          walk.rest[0] === 'markDefs' &&
          isKeyedSegment(walk.rest[1])
        if (!isDirectNodeKey && !isMarkDefKey) {
          return undefined
        }
        const owner = walk.nodes.findLast(
          (node) =>
            node.kind === 'text block' && node.path.length < path.length,
        )
        if (!owner) {
          return undefined
        }
        return {token: 'k', blockArray: owner.path.slice(0, -1)}
      }
      if (
        last === 'markDefs' &&
        walk.rest.length === 1 &&
        walked?.kind === 'text block' &&
        isKeyedSegment(path.at(-2))
      ) {
        return {token: 'm', blockArray: path.slice(0, -2)}
      }
      if (
        last === 'marks' &&
        walk.rest.length === 1 &&
        walk.nodes.at(-2)?.kind === 'text block' &&
        path.at(-3) === 'children'
      ) {
        return {token: 'n', blockArray: walk.nodes.at(-2)!.path.slice(0, -1)}
      }
      if (
        (last === 'style' || last === 'level' || last === 'listItem') &&
        walk.rest.length === 1 &&
        walked?.kind === 'text block' &&
        isKeyedSegment(path.at(-2))
      ) {
        return {token: 'p', blockArray: path.slice(0, -2)}
      }
      return undefined
    }
    case 'insert':
    case 'unset': {
      if (
        patch.type === 'unset' &&
        (last === 'listItem' ||
          last === 'level' ||
          last === 'style' ||
          last === 'markDefs') &&
        walk.rest.length === 1 &&
        walked?.kind === 'text block' &&
        isKeyedSegment(path.at(-2))
      ) {
        return {token: 'p', blockArray: path.slice(0, -2)}
      }
      if (!isKeyedSegment(last) || walk.rest.length !== 0 || !addressed) {
        return undefined
      }
      const isSpanLevel =
        walk.nodes.at(-2)?.kind === 'text block' && path.at(-2) === 'children'
      const token =
        patch.type === 'insert'
          ? isSpanLevel
            ? 's'
            : 'B'
          : isSpanLevel
            ? 'x'
            : 'X'
      return {
        token,
        blockArray: isSpanLevel ? path.slice(0, -3) : path.slice(0, -1),
      }
    }
    default:
      return undefined
  }
}

function sameBlock(base: unknown, patches: ReadonlyArray<Patch>): boolean {
  const unset = patches.find((patch) => patch.type === 'unset')
  const insert = patches.find((patch) => patch.type === 'insert')
  if (!unset || insert?.type !== 'insert') {
    return false
  }
  const removed = unset.path.at(-1)
  return (
    isKeyedSegment(removed) &&
    insert.items.length === 1 &&
    deepEqual(insert.items[0], getValue(base, unset.path))
  )
}

type Departure = {
  type: 'departure'
  at: number
  kind: 'suffix' | 'span' | 'block-span'
  path: StepPath
  key: string
  offset: number
  text: string
  pair?: Arrival
}

type Arrival = {
  type: 'arrival'
  at: number
  kind: 'append' | 'node'
  path: StepPath
  key: string
  offset: number
  text: string
  existing?: StepPath
  anchor?: StepPath
  pair?: Departure | 'existing'
}

type Event =
  | Departure
  | Arrival
  | {type: 'step'; at: number; step: Step}
  | {
      type: 'collapse'
      at: number
      path: StepPath
      to?: {path: StepPath; offset: number}
    }
  | {type: 'remove-block'; at: number; path: StepPath; nearest: Point | null}
  | {
      type: 'new-block'
      at: number
      after: StepPath
      path: StepPath
      spans: Array<Arrival>
    }

function readTimeline(
  schema: Schema,
  containers: Containers,
  baseSnapshot: TraversalSnapshot,
  patches: ReadonlyArray<Patch>,
):
  | {
      events: Array<Event>
      finalSnapshot: TraversalSnapshot
      nearest: Map<number, () => Point | null>
    }
  | string {
  const base = baseSnapshot.context.value
  const nearest = new Map<number, () => Point | null>()
  const events: Array<Event> = []
  // The spans a removed span could have moved to are the same for every
  // arrival read against one value, so each value answers the question
  // once, in `spanSources`.
  const sources = new Map<TraversalSnapshot, SpanSources>()
  let value: unknown = base
  let snapshot = baseSnapshot
  let finalValue: unknown
  try {
    finalValue = applyAll(base, [...patches])
  } catch (error) {
    return `patches do not apply: ${String(error)}`
  }

  if (hasInvalidPatchedArrays(finalValue, patches)) {
    return 'patches leave invalid arrays'
  }
  const finalSnapshot = toSnapshot(schema, containers, finalValue)
  // The document right after each patch, read only for the inserts that may
  // carry an inline object, so a carried object is checked where its insert
  // put it, whatever later patches do to the block holding it.
  const afterPatch = new Map<number, TraversalSnapshot>()
  const snapshotAfter = (index: number): TraversalSnapshot => {
    let found = afterPatch.get(index)
    if (found === undefined) {
      found = toSnapshot(
        schema,
        containers,
        applyAll(base, patches.slice(0, index + 1)),
      )
      afterPatch.set(index, found)
    }
    return found
  }

  for (const [index, patch] of patches.entries()) {
    const at = index
    const path = patch.path as StepPath
    const before = value
    const beforeSnapshot = snapshot
    if (patch.type === 'unset') {
      nearest.set(at, () => nearestPoint(beforeSnapshot, path))
    }
    try {
      value = applyAll(before, [patch])
    } catch (error) {
      return `patch ${index} does not apply: ${String(error)}`
    }
    snapshot = toSnapshot(schema, containers, value)
    if (
      hasInvalidChangedArrays(value, path) ||
      (patch.type === 'insert' && hasInvalidArrays(patch.items, true)) ||
      (patch.type === 'set' &&
        hasInvalidArrays(patch.value, path.at(-1) === 'children')) ||
      (patch.type === 'unset' &&
        hasInvalidArrays(getValue(before, path), path.at(-1) === 'children'))
    ) {
      return `patch ${index} leaves duplicate sibling keys`
    }

    if (patch.type === 'diffMatchPatch') {
      const spanPath = path.slice(0, -1)
      const oldText = getValue(before, spanPath as Path)
      if (!isRecord(oldText) || typeof oldText['text'] !== 'string') {
        return `patch ${index} diffs a missing span`
      }
      let text = oldText['text']
      if (applyExactDiff(text, patch.value) === undefined) {
        return 'text diff does not match its source'
      }
      for (const hunk of parsePatch(patch.value)) {
        let offset = hunkStartInUtf16(hunk, text)
        for (const [operation, chunk] of hunk.diffs) {
          if (operation === 0) {
            offset += chunk.length
          } else if (operation === 1) {
            const atEnd = offset === text.length
            events.push(
              atEnd
                ? {
                    type: 'arrival',
                    at,
                    kind: 'append',
                    path: spanPath,
                    key: keyOf(spanPath),
                    offset,
                    text: chunk,
                  }
                : {
                    type: 'step',
                    at,
                    step: {
                      type: 'insert.text',
                      path: spanPath,
                      offset,
                      length: chunk.length,
                    },
                  },
            )
            text = text.slice(0, offset) + chunk + text.slice(offset)
            offset += chunk.length
          } else {
            const atEnd = offset + chunk.length === text.length
            events.push(
              atEnd
                ? {
                    type: 'departure',
                    at,
                    kind: 'suffix',
                    path: spanPath,
                    key: keyOf(spanPath),
                    offset,
                    text: chunk,
                  }
                : {
                    type: 'step',
                    at,
                    step: {
                      type: 'remove.text',
                      path: spanPath,
                      offset,
                      length: chunk.length,
                    },
                  },
            )
            text = text.slice(0, offset) + text.slice(offset + chunk.length)
          }
        }
      }
      continue
    }

    if (patch.type === 'set' && path.at(-1) === '_key') {
      events.push({
        type: 'step',
        at,
        step: {
          type: 'set.key',
          path: path.slice(0, -1),
          newKey: String(patch.value),
        },
      })
      continue
    }

    if (patch.type === 'insert') {
      if (
        patch.position === 'replace' ||
        getValue(before, path as Path) === undefined
      ) {
        return `patch ${index} inserts ${patch.position} a missing or replaced anchor`
      }
      const afterSnapshot = snapshot
      const arrayPath = path.slice(0, -1)
      const isBlockLevel = !isSpanArray(beforeSnapshot, path as Path)
      for (const item of patch.items) {
        if (!isRecord(item) || typeof item['_key'] !== 'string') {
          return `patch ${index} inserts an item without a key`
        }
        const itemPath = [...arrayPath, {_key: item['_key']}]
        const insertedBlock = isBlockLevel
          ? isTextBlockAt(afterSnapshot, itemPath as Path)
          : undefined
        const spans = !isBlockLevel
          ? [{path: itemPath, node: item}]
          : insertedBlock
            ? insertedBlock.node.children.map((child) => ({
                path: [...itemPath, 'children', {_key: child._key}],
                node: child,
              }))
            : []
        const arrivals: Array<Arrival> = []
        for (const span of spans) {
          const spanEntry = isTextSpanAt(afterSnapshot, span.path as Path)
          if (!spanEntry || spanEntry.node.text === '') {
            continue
          }
          const elsewhere = (
            spanSources(beforeSnapshot, patches, sources).get(
              sourceKey(keyOf(span.path), spanEntry.node.text),
            ) ?? []
          ).filter(
            (candidate) =>
              !pathEquals(
                candidate.slice(0, -2) as Path,
                span.path.slice(0, -2) as Path,
              ),
          )
          if (elsewhere.length > 1) {
            return 'ambiguous span source'
          }
          const existing = elsewhere[0]
          const arrival: Arrival = {
            type: 'arrival',
            at,
            kind: 'node',
            path: span.path,
            key: keyOf(span.path),
            offset: 0,
            text: spanEntry.node.text,
            existing,
            anchor: path,
          }
          arrivals.push(arrival)
          events.push(arrival)
        }
        if (isBlockLevel && patch.position === 'after' && insertedBlock) {
          events.push({
            type: 'new-block',
            at,
            after: path,
            path: itemPath,
            spans: arrivals,
          })
        }
      }
      continue
    }

    if (patch.type === 'unset') {
      if (
        path.at(-1) === 'listItem' ||
        path.at(-1) === 'level' ||
        path.at(-1) === 'style' ||
        path.at(-1) === 'markDefs'
      ) {
        continue
      }
      const node = getValue(before, path as Path)
      if (node === undefined) {
        return `patch ${index} unsets a missing node`
      }
      if (isSpanArray(beforeSnapshot, path as Path)) {
        const spanEntry = isTextSpanAt(beforeSnapshot, path as Path)
        if (spanEntry && spanEntry.node.text !== '') {
          events.push({
            type: 'departure',
            at,
            kind: 'span',
            path,
            key: keyOf(path),
            offset: 0,
            text: spanEntry.node.text,
          })
        } else {
          const carried = carriedInlineObject(
            beforeSnapshot,
            snapshotAfter,
            patches,
            path,
            node,
          )
          events.push(
            carried
              ? {
                  type: 'step',
                  at,
                  step: {type: 'move.node', from: path, to: carried},
                }
              : {
                  type: 'collapse',
                  at,
                  path,
                  to: neighborEnd(beforeSnapshot, path),
                },
          )
        }
        continue
      }
      const blockEntry = isTextBlockAt(beforeSnapshot, path as Path)
      if (blockEntry) {
        for (const child of blockEntry.node.children) {
          const childPath = [...path, 'children', {_key: child._key}]
          const carried = carriedInlineObject(
            beforeSnapshot,
            snapshotAfter,
            patches,
            childPath,
            child,
          )
          if (carried) {
            events.push({
              type: 'step',
              at,
              step: {type: 'move.node', from: childPath, to: carried},
            })
          }
          if (
            isSpan({schema}, child) &&
            child.text !== '' &&
            !events.some(
              (event) =>
                event.type === 'arrival' &&
                event.existing &&
                pathEquals(
                  event.existing as Path,
                  [...path, 'children', {_key: child._key}] as Path,
                ),
            )
          ) {
            events.push({
              type: 'departure',
              at,
              kind: 'block-span',
              path: [...path, 'children', {_key: child._key}],
              key: child._key,
              offset: 0,
              text: child.text,
            })
          }
        }
      }
      if (getValue(finalValue, path as Path) === undefined) {
        events.push({
          type: 'remove-block',
          at,
          path,
          nearest: nearest.get(at)!(),
        })
      }
    }
  }

  pairEvents(events)
  return {events, finalSnapshot, nearest}
}

function pairEvents(events: Array<Event>) {
  const departures = events.filter(
    (event): event is Departure => event.type === 'departure',
  )
  for (const arrival of events) {
    if (arrival.type !== 'arrival') {
      continue
    }
    const open = departures.filter(
      (departure) => !departure.pair && departure.text === arrival.text,
    )
    const byKey =
      arrival.kind === 'node'
        ? open.find(
            (departure) =>
              departure.at < arrival.at && departure.key === arrival.key,
          )
        : undefined
    if (byKey) {
      link(byKey, arrival)
      continue
    }
    if (arrival.existing) {
      arrival.pair = 'existing'
      continue
    }

    if (arrival.kind === 'node') {
      const carved = open.find(
        (departure) =>
          departure.kind === 'suffix' && isAdjacent(departure.path, arrival),
      )
      if (carved) {
        link(carved, arrival)
      }
      continue
    }

    const candidates = open.filter((departure) =>
      isFoldSource(departure, arrival),
    )
    const earlier = candidates.filter((departure) => departure.at <= arrival.at)
    const later = candidates.filter(
      (departure) =>
        departure.at > arrival.at &&
        !pathEquals(departure.path as Path, arrival.path as Path),
    )
    const byText = earlier.at(-1) ?? later[0]
    if (byText) {
      link(byText, arrival)
    }
  }
}

function isFoldSource(departure: Departure, arrival: Arrival): boolean {
  const departureBlock = departure.path.slice(0, -2)
  const arrivalBlock = arrival.path.slice(0, -2)
  if (departure.kind === 'span') {
    return pathEquals(departureBlock as Path, arrivalBlock as Path)
  }
  if (departure.kind === 'block-span') {
    return pathEquals(
      departureBlock.slice(0, -1) as Path,
      arrivalBlock.slice(0, -1) as Path,
    )
  }
  return false
}

function isAdjacent(spanPath: StepPath, arrival: Arrival): boolean {
  const anchor = arrival.anchor
  if (!anchor) {
    return false
  }
  const blockPath = spanPath.slice(0, -2)
  const sameBlock =
    pathEquals(anchor.slice(0, -2) as Path, blockPath as Path) &&
    anchor.at(-2) === 'children'
  const nextBlock = pathEquals(anchor as Path, blockPath as Path)
  return sameBlock || nextBlock
}

function link(departure: Departure, arrival: Arrival) {
  departure.pair = arrival
  arrival.pair = departure
}

function emit(
  events: Array<Event>,
  finalSnapshot: TraversalSnapshot,
  nearest: ReadonlyMap<number, () => Point | null>,
): Array<Step> {
  const steps: Array<Step> = []
  const ordered = events
    .map((event, order) => ({
      event,
      order,
      at:
        event.type === 'remove-block'
          ? Math.max(
              event.at,
              ...events
                .filter(
                  (candidate): candidate is Departure =>
                    candidate.type === 'departure' &&
                    pathContains(event.path, candidate.path),
                )
                .map(emitTime),
            ) + 0.25
          : emitTime(event),
    }))
    .sort((left, right) => left.at - right.at || left.order - right.order)

  for (const {event} of ordered) {
    switch (event.type) {
      case 'step':
        steps.push(event.step)
        break
      case 'collapse':
        steps.push(
          event.to
            ? {
                type: 'move.text',
                from: {path: event.path, offset: 0, length: 0},
                to: event.to,
              }
            : {
                type: 'remove.node',
                path: event.path,
                nearest: nearest.get(event.at)!(),
              },
        )
        break
      case 'remove-block':
        steps.push({
          type: 'remove.node',
          path: event.path,
          nearest: event.nearest,
        })
        break
      case 'new-block':
        break
      case 'arrival':
        if (event.pair === 'existing' && event.existing) {
          steps.push({type: 'move.node', from: event.existing, to: event.path})
        } else if (!event.pair && event.kind === 'append') {
          steps.push({
            type: 'insert.text',
            path: event.path,
            offset: event.offset,
            length: event.text.length,
          })
        }
        break
      case 'departure': {
        const arrival = event.pair
        if (!arrival) {
          if (event.kind === 'suffix') {
            steps.push({
              type: 'remove.text',
              path: event.path,
              offset: event.offset,
              length: event.text.length,
            })
          } else if (event.kind === 'span') {
            steps.push({
              type: 'remove.node',
              path: event.path,
              nearest: nearest.get(event.at)!(),
            })
          }
          break
        }
        if (pathEquals(event.path as Path, arrival.path as Path)) {
          break
        }
        if (event.kind !== 'suffix' && arrival.kind === 'node') {
          steps.push({type: 'move.node', from: event.path, to: arrival.path})
          break
        }

        if (
          event.kind === 'suffix' &&
          events.some(
            (other) =>
              other.type === 'departure' &&
              other.kind === 'span' &&
              !other.pair &&
              other.at > arrival.at &&
              pathEquals(other.path as Path, arrival.path as Path),
          ) &&
          !events.some(
            (other) =>
              other.type === 'arrival' &&
              other.pair === 'existing' &&
              other.existing &&
              pathEquals(other.existing as Path, arrival.path as Path),
          )
        ) {
          steps.push({
            type: 'remove.text',
            path: event.path,
            offset: event.offset,
            length: event.text.length,
          })
          break
        }

        if (isTransient(events, event)) {
          steps.push({
            type: 'insert.text',
            path: arrival.path,
            offset: arrival.offset,
            length: event.text.length,
          })
          break
        }
        steps.push(
          {
            type: 'move.text',
            from: {
              path: event.path,
              offset: event.offset,
              length: event.text.length,
            },
            to: {path: arrival.path, offset: arrival.offset},
          },
          {
            type: 'move.text',
            from: {
              path: event.path,
              offset: event.offset + event.text.length,
              length: 0,
            },
            to: {
              path: arrival.path,
              offset: arrival.offset + event.text.length,
            },
          },
        )
        if (event.kind !== 'suffix') {
          steps.push(
            {
              type: 'move.text',
              from: {path: event.path, offset: event.offset, length: 0},
              to: {path: arrival.path, offset: arrival.offset},
            },
            {
              type: 'remove.node',
              path: event.path,
              nearest: nearest.get(event.at)!(),
            },
          )
        }
        break
      }
    }
  }

  steps.push(...carryBlockEnds(events, finalSnapshot))
  return steps
}

function isTransient(events: Array<Event>, departure: Departure): boolean {
  return (
    departure.kind === 'span' &&
    events.some(
      (event) =>
        event.type === 'arrival' &&
        event.kind === 'node' &&
        event.at < departure.at &&
        !event.pair &&
        pathEquals(event.path as Path, departure.path as Path),
    )
  )
}

function carryBlockEnds(
  events: Array<Event>,
  finalSnapshot: TraversalSnapshot,
): Array<Step> {
  const steps: Array<Step> = []
  for (const event of events) {
    if (
      event.type !== 'new-block' ||
      event.spans.some((arrival) => arrival.pair)
    ) {
      continue
    }
    const hadTail = events.some(
      (other) =>
        other.type === 'departure' &&
        other.kind === 'suffix' &&
        pathEquals(other.path.slice(0, -2) as Path, event.after as Path),
    )
    const textGrew = events.some(
      (other) =>
        other.type === 'arrival' &&
        other.kind === 'append' &&
        pathEquals(other.path.slice(0, -2) as Path, event.after as Path),
    )
    if (hadTail || !textGrew) {
      continue
    }
    const from = lastSpanEnd(finalSnapshot, event.after)
    const to = lastSpanEnd(finalSnapshot, lastNewBlock(events, event))
    if (from && to) {
      steps.push({type: 'move.text', from: {...from, length: 0}, to})
    }
  }
  return steps
}

function lastNewBlock(
  events: Array<Event>,
  first: Extract<Event, {type: 'new-block'}>,
): StepPath {
  let last = first.path
  for (const event of events) {
    if (
      event.type === 'new-block' &&
      pathEquals(event.after as Path, last as Path)
    ) {
      last = event.path
    }
  }
  return last
}

function lastSpanEnd(
  snapshot: TraversalSnapshot,
  blockPath: StepPath,
): {path: StepPath; offset: number} | undefined {
  const block = isTextBlockAt(snapshot, blockPath as Path)
  if (!block) {
    return undefined
  }
  const span = block.node.children.at(-1)
  return isSpan({schema: snapshot.context.schema}, span)
    ? {
        path: [...blockPath, 'children', {_key: span._key}],
        offset: span.text.length,
      }
    : undefined
}

function emitTime(event: Event): number {
  if (event.type === 'departure' && event.pair) {
    return Math.max(event.at, event.pair.at) + 0.5
  }
  return event.at
}

/**
 * Where a span an insert could have moved could have come from, by key and
 * text. Only a span the change removes can be a source, so the index is
 * read out of the removals rather than out of the document.
 */
type SpanSources = ReadonlyMap<string, Array<StepPath>>

function spanSources(
  snapshot: TraversalSnapshot,
  patches: ReadonlyArray<Patch>,
  built: Map<TraversalSnapshot, SpanSources>,
): SpanSources {
  const cached = built.get(snapshot)
  if (cached) {
    return cached
  }
  const sources = new Map<string, Array<StepPath>>()
  const seen = new Set<string>()
  for (const patch of patches) {
    const removed =
      patch.type === 'unset' ? getNode(snapshot, patch.path) : undefined
    if (!removed || removed.path.length !== patch.path.length) {
      continue
    }
    for (const entry of [removed, ...getChildren(snapshot, removed.path)]) {
      const serialized = JSON.stringify(entry.path)
      if (
        entry.path.length < 3 ||
        entry.path.at(-2) !== 'children' ||
        !isSpan({schema: snapshot.context.schema}, entry.node) ||
        seen.has(serialized)
      ) {
        continue
      }
      seen.add(serialized)
      const key = sourceKey(entry.node._key, entry.node.text)
      const found = sources.get(key)
      if (found) {
        found.push(entry.path as StepPath)
      } else {
        sources.set(key, [entry.path as StepPath])
      }
    }
  }
  built.set(snapshot, sources)
  return sources
}

function sourceKey(key: string, text: string): string {
  return JSON.stringify([key, text])
}

function carriedInlineObject(
  snapshot: TraversalSnapshot,
  snapshotAfter: (index: number) => TraversalSnapshot,
  patches: ReadonlyArray<Patch>,
  path: StepPath,
  node: unknown,
): StepPath | undefined {
  if (
    isTextSpanAt(snapshot, path as Path) !== undefined ||
    !isRecord(node) ||
    typeof node['_key'] !== 'string'
  ) {
    return undefined
  }
  for (const [index, patch] of patches.entries()) {
    if (patch.type !== 'insert') {
      continue
    }
    if (isSpanArray(snapshot, patch.path)) {
      if (patch.items.some((item) => deepEqual(item, node))) {
        return [...(patch.path.slice(0, -1) as StepPath), {_key: node['_key']}]
      }
      continue
    }
    for (const item of patch.items) {
      if (!isRecord(item) || !Array.isArray(item['children'])) {
        continue
      }
      const copy = item['children'].find(
        (child) => isRecord(child) && child['_key'] === node['_key'],
      )
      if (copy === undefined || !deepEqual(copy, node)) {
        continue
      }
      const destination = [
        ...(patch.path.slice(0, -1) as StepPath),
        {_key: String(item['_key'])},
        'children',
        {_key: node['_key']},
      ]
      const inserted = snapshotAfter(index)
      const arrived = getNode(inserted, destination as Path)
      if (
        arrived &&
        pathEquals(arrived.path, destination as Path) &&
        isTextBlockAt(inserted, destination.slice(0, -2) as Path)
      ) {
        return destination
      }
    }
  }
  return undefined
}

function neighborEnd(
  snapshot: TraversalSnapshot,
  spanPath: StepPath,
): {path: StepPath; offset: number} | undefined {
  const blockPath = spanPath.slice(0, -2)
  const block = isTextBlockAt(snapshot, blockPath as Path)
  if (!block) {
    return undefined
  }
  const index = block.node.children.findIndex(
    (child) => child._key === keyOf(spanPath),
  )
  const previous = block.node.children[index - 1]
  if (isSpan({schema: snapshot.context.schema}, previous)) {
    return {
      path: [...blockPath, 'children', {_key: previous._key}],
      offset: previous.text.length,
    }
  }
  const next = block.node.children[index + 1]
  if (isSpan({schema: snapshot.context.schema}, next)) {
    return {path: [...blockPath, 'children', {_key: next._key}], offset: 0}
  }
  return undefined
}

function hasInvalidPatchedArrays(
  value: unknown,
  patches: ReadonlyArray<Patch>,
): boolean {
  const affected = patches.filter((patch) => !isEnvelope(patch))
  if (affected.length === 0) {
    return false
  }
  if (
    !Array.isArray(value) ||
    affected.some((patch) => patch.path.length === 0)
  ) {
    return hasInvalidArrays(value, true)
  }
  if (hasIndexedEntry(value)) {
    return true
  }
  const paths = new Map(
    affected.map((patch) => [
      JSON.stringify(patch.path[0]),
      patch.path.slice(0, 1),
    ]),
  )
  return [...paths.values()].some((path) =>
    hasInvalidArrays(getValue(value, path)),
  )
}

function hasInvalidChangedArrays(value: unknown, path: Path): boolean {
  for (let depth = 0; depth <= path.length; depth++) {
    const node = getValue(value, path.slice(0, depth))
    if (
      Array.isArray(node) &&
      (depth === 0 ||
        path[depth - 1] === 'children' ||
        node.some((item) => typeof item === 'object' && item !== null)) &&
      hasIndexedEntry(node)
    ) {
      return true
    }
  }
  return false
}

function hasInvalidArrays(node: unknown, strict = false): boolean {
  if (Array.isArray(node)) {
    return (
      ((strict ||
        node.some((item) => typeof item === 'object' && item !== null)) &&
        hasIndexedEntry(node)) ||
      node.some((item) => hasInvalidArrays(item))
    )
  }
  return (
    isRecord(node) &&
    Object.entries(node).some(([field, child]) =>
      hasInvalidArrays(child, field === 'children'),
    )
  )
}

function applyExactDiff(text: string, patch: string): string | undefined {
  const hunks = parsePatch(patch)
  if (hunks.length === 0) {
    return undefined
  }
  let result = text
  for (const hunk of hunks) {
    if (hunk.start2 < 0 || hunk.start2 > textEncoder.encode(result).length) {
      return undefined
    }
    const offset = hunkStartInUtf16(hunk, result)
    const source = hunk.diffs
      .filter(([operation]) => operation !== 1)
      .map(([, chunk]) => chunk)
      .join('')
    if (
      offset < 0 ||
      offset > result.length ||
      result.slice(offset, offset + source.length) !== source
    ) {
      return undefined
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
  return applied === result ? result : undefined
}

function hunkStartInUtf16(hunk: TextPatch, text: string): number {
  // The converter scans forward from `start1`, so pass `start2` for both slots.
  return adjustIndiciesToUcs2([{...hunk, start1: hunk.start2}], text)[0]!.start2
}

function deepEqual(left: unknown, right: unknown): boolean {
  if (left === right) {
    return true
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    return (
      left.length === right.length &&
      left.every((item, index) => deepEqual(item, right[index]))
    )
  }
  if (isRecord(left) && isRecord(right)) {
    return (
      Object.keys(left).length === Object.keys(right).length &&
      Object.keys(left).every(
        (key) => Object.hasOwn(right, key) && deepEqual(left[key], right[key]),
      )
    )
  }
  return false
}

function validGesture(
  baseSnapshot: TraversalSnapshot,
  base: unknown,
  patches: ReadonlyArray<Patch>,
  tokens: string,
  gesture: string,
): boolean {
  if (tokens === 'tB') {
    const edit = patches.find((patch) => patch.type === 'diffMatchPatch')
    const insert = patches.find((patch) => patch.type === 'insert')
    if (
      !edit ||
      insert?.type !== 'insert' ||
      insert.position !== 'after' ||
      !pathEquals(edit.path.slice(0, -3), insert.path)
    ) {
      return false
    }
    const before = getValue(base, edit.path)
    const after =
      typeof before === 'string'
        ? applyExactDiff(before, edit.value)
        : undefined
    const first = insert.items[0]
    if (
      typeof before !== 'string' ||
      after === undefined ||
      !isRecord(first) ||
      !Array.isArray(first['children'])
    ) {
      return false
    }
    if (before.startsWith(after) && before.length > after.length) {
      const span = first['children'][0]
      return isRecord(span) && span['text'] === before.slice(after.length)
    }
    return false
  }
  if (gesture !== 'block-join') {
    return true
  }
  const removed = patches
    .filter(
      (patch) =>
        patch.type === 'unset' && !isSpanArray(baseSnapshot, patch.path),
    )
    .map((patch) => patch.path)
  const receiver = patches
    .map((patch) => enclosingBlockPath(baseSnapshot, patch.path))
    .find((path) => path && !removed.some((other) => pathEquals(other, path)))
  if (!receiver) {
    return false
  }
  if (/^tX+tX$/.test(tokens)) {
    const siblings = getValue(base, receiver.slice(0, -1))
    if (!Array.isArray(siblings)) {
      return false
    }
    const segments = arraySegments(siblings)
    const receiverIndex = segments.findIndex((segment) =>
      pathEquals([segment], receiver.slice(-1)),
    )
    if (
      receiverIndex >= removed.length &&
      removed.every(
        (path) =>
          pathEquals(path.slice(0, -1), receiver.slice(0, -1)) &&
          segments
            .slice(receiverIndex - removed.length, receiverIndex)
            .some((segment) => pathEquals([segment], path.slice(-1))),
      )
    ) {
      return true
    }
  }
  const removedPaths = new Set(removed.map((path) => JSON.stringify(path)))
  let value = base
  for (const patch of patches) {
    if (
      patch.type === 'unset' &&
      removed.some((path) => pathEquals(path, patch.path))
    ) {
      const siblings = getValue(value, receiver.slice(0, -1))
      if (
        !Array.isArray(siblings) ||
        !pathEquals(receiver.slice(0, -1), patch.path.slice(0, -1))
      ) {
        return false
      }
      const segments = arraySegments(siblings)
      const receiverIndex = segments.findIndex((segment) =>
        pathEquals([segment], receiver.slice(-1)),
      )
      const removedIndex = segments.findIndex((segment) =>
        pathEquals([segment], patch.path.slice(-1)),
      )
      if (
        receiverIndex < 0 ||
        removedIndex <= receiverIndex ||
        !segments
          .slice(receiverIndex + 1, removedIndex)
          .every((segment) =>
            removedPaths.has(
              JSON.stringify([...receiver.slice(0, -1), segment]),
            ),
          )
      ) {
        return false
      }
    }
    value = applyAll(value, [patch])
  }
  return true
}

function keyOf(path: StepPath): string {
  const last = path.at(-1)
  return isKeyedSegment(last) ? last._key : ''
}

function toSnapshot(
  schema: Schema,
  containers: Containers,
  value: unknown,
): TraversalSnapshot {
  return {
    context: {
      schema,
      containers,
      value: Array.isArray(value) ? (value as Array<Node>) : [],
    },
  }
}

function isTextBlockAt(
  snapshot: TraversalSnapshot,
  path: Path,
): {node: PortableTextTextBlock; path: Path} | undefined {
  const block = getTextBlock(snapshot, path)
  return block && block.path.length === path.length ? block : undefined
}

function isTextSpanAt(
  snapshot: TraversalSnapshot,
  path: Path,
): {node: PortableTextSpan; path: Path} | undefined {
  const span = getSpan(snapshot, path)
  return span && span.path.length === path.length ? span : undefined
}

function enclosingBlockPath(
  snapshot: TraversalSnapshot,
  path: Path,
): Path | undefined {
  const walk = walkPath(snapshot, path)
  if (walk.status !== 'found') {
    return undefined
  }
  const block = walk.nodes.findLast(
    (node) => node.kind === 'text block' && node.path.length < path.length,
  )
  return block && isTextBlockAt(snapshot, block.path) ? block.path : undefined
}

function isSpanArray(snapshot: TraversalSnapshot, path: Path): boolean {
  return (
    path.at(-2) === 'children' &&
    isTextBlockAt(snapshot, path.slice(0, -2)) !== undefined
  )
}

/**
 * Fill in each dropped node's `nearest`. The answer is the one an `unset` of
 * that node would give, read from the document with every node this `set`
 * drops already emptied. Drops that share an array are answered together:
 * one walk of the array carries the nearest surviving span on each side past
 * every drop in it, and the two spans outside the array are read once.
 */
function resolveDropNearest(
  probe: TraversalSnapshot,
  replacement: Replacement,
): void {
  const byArray = new Map<string, Array<Drop>>()
  for (const drop of replacement.drops) {
    const key = JSON.stringify(drop.path.slice(0, -1))
    const group = byArray.get(key)
    if (group) {
      group.push(drop)
    } else {
      byArray.set(key, [drop])
    }
  }
  for (const group of byArray.values()) {
    const entries = getChildren(probe, group[0]!.path.slice(0, -1) as Path)
    if (entries.length === 0) {
      continue
    }
    // The probe left every dropped node in place with nothing inside it, so
    // it holds no span and needs no walk of its own. Asking anyway would
    // resolve its keyed path against the whole array once per drop.
    const emptied = new Set(group.map((drop) => JSON.stringify(drop.path)))
    const before = new Map<string, SpanEntry>()
    const after = new Map<string, SpanEntry>()
    let carried: SpanEntry | undefined
    for (const entry of entries) {
      const serialized = JSON.stringify(entry.path)
      if (carried) {
        before.set(serialized, carried)
      }
      if (!emptied.has(serialized)) {
        carried = edgeSpan(probe, entry, 'backward') ?? carried
      }
    }
    carried = undefined
    for (const entry of [...entries].reverse()) {
      const serialized = JSON.stringify(entry.path)
      if (carried) {
        after.set(serialized, carried)
      }
      if (!emptied.has(serialized)) {
        carried = edgeSpan(probe, entry, 'forward') ?? carried
      }
    }
    // Nothing in the array lies before its first entry or after its last, so
    // these two look past the array, and every drop with no surviving sibling
    // on that side gets the same answer.
    const outwardBefore = getNearestSpan(probe, entries[0]!.path, {
      direction: 'backward',
    })
    const outwardAfter = getNearestSpan(probe, entries.at(-1)!.path, {
      direction: 'forward',
    })
    for (const drop of group) {
      const serialized = JSON.stringify(drop.path)
      drop.nearest = chooseNearest(
        drop.path,
        before.get(serialized) ?? outwardBefore,
        after.get(serialized) ?? outwardAfter,
      )
    }
  }
}

type SpanEntry = {node: PortableTextSpan; path: Path}

// A copy of `edgeSpanIn`, the private helper `getNearestSpan` reads its
// candidates with (`packages/traversal/src/traversal/get-nearest-span.ts`),
// kept in sync by hand.
function edgeSpan(
  snapshot: TraversalSnapshot,
  entry: {node: Node; path: Path},
  direction: 'forward' | 'backward',
): SpanEntry | undefined {
  if (isSpan({schema: snapshot.context.schema}, entry.node)) {
    return {node: entry.node, path: entry.path}
  }
  for (const descendant of getNodes(snapshot, {
    at: entry.path,
    match: (node) => isSpan({schema: snapshot.context.schema}, node),
    direction,
  })) {
    return descendant as SpanEntry
  }
  return undefined
}

// A copy of the caret rule in `moveSelectionOutOfNode` (`packages/editor/src/engine/core/apply-operation.ts` on `next`) with `getNearestSpan` from `@portabletext/traversal`, `commonPath` and `isSiblingPath`, kept in sync by hand.
function nearestPoint(
  snapshot: TraversalSnapshot,
  removedPath: StepPath,
): Point | null {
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
  // A sibling before the removed node always wins, so the span after it is
  // never asked for: looking forward reads the whole document again.
  const next =
    previous !== undefined &&
    previous.path.length === removedPath.length &&
    pathEquals(previous.path.slice(0, -1), removedPath.slice(0, -1))
      ? undefined
      : getNearestSpan(snapshot, removedPath, {direction: 'forward'})
  return chooseNearest(removedPath, previous, next)
}

/**
 * Where a caret in a removed node goes, given the nearest span on each side.
 * Shared so a node a `set` drops answers exactly as an `unset` of it would.
 */
function chooseNearest(
  removedPath: StepPath,
  previous: SpanEntry | undefined,
  next: SpanEntry | undefined,
): Point | null {
  if (removedPath.length === 1 && next !== undefined) {
    return {path: next.path, offset: 0}
  }
  const candidate =
    previous !== undefined &&
    previous.path.length === removedPath.length &&
    pathEquals(previous.path.slice(0, -1), removedPath.slice(0, -1))
      ? undefined
      : next
  const preferNext =
    candidate !== undefined &&
    (previous === undefined ||
      commonPathLength(previous.path, removedPath) <=
        commonPathLength(candidate.path, removedPath))
  return preferNext && candidate
    ? {path: candidate.path, offset: 0}
    : previous
      ? {path: previous.path, offset: previous.node.text.length}
      : null
}

function commonPathLength(left: Path, right: Path): number {
  let length = 0
  while (
    length < left.length &&
    length < right.length &&
    pathEquals([left[length]!], [right[length]!])
  ) {
    length++
  }
  return length
}

function freezeSteps(steps: ReadonlyArray<Step>): ReadonlyArray<Step> {
  const frozen = structuredClone(steps)
  freezeValue(frozen)
  return frozen
}

function freezeValue(value: unknown): void {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) {
    return
  }
  for (const child of Object.values(value)) {
    freezeValue(child)
  }
  Object.freeze(value)
}

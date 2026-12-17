import {isSpan, isTextBlock} from '@portabletext/schema'
import {
  getNodes,
  getParent,
  getSibling,
  getSpan,
  hasNode,
  pathEquals,
} from '@portabletext/traversal'
import {after} from '../../editor/after'
import type {Editor} from '../../interfaces/editor'
import type {Path} from '../../interfaces/path'
import type {Point} from '../../interfaces/point'
import type {Range} from '../../interfaces/range'
import {isDescendantPath} from '../../path/is-descendant-path'
import {pointEquals} from '../../point/point-equals'
import {
  mapPathThroughSteps,
  mapPointThroughStep,
  mapPointThroughSteps,
  type Step,
} from '../../point/step-mapper'
import {isCollapsedRange} from '../../range/is-collapsed-range'

export type StringDiff = {
  start: number
  end: number
  text: string
}

export type TextDiff = {
  id: number
  path: Path
  diff: StringDiff
}

/**
 * Check whether a text diff was applied in a way we can perform the pending action on /
 * recover the pending selection.
 */
export function verifyDiffState(editor: Editor, textDiff: TextDiff): boolean {
  const {path, diff} = textDiff
  if (!hasNode(editor.snapshot, path)) {
    return false
  }

  const nodeEntry = getSpan(editor.snapshot, path)
  if (!nodeEntry) {
    return false
  }
  const node = nodeEntry.node

  if (diff.start !== node.text.length || diff.text.length === 0) {
    return (
      node.text.slice(diff.start, diff.start + diff.text.length) === diff.text
    )
  }

  const nextSibling = getSibling(editor.snapshot, path, {direction: 'forward'})
  if (!nextSibling) {
    return false
  }

  const nextNodeEntry = getSpan(editor.snapshot, nextSibling.path)
  return !!nextNodeEntry && nextNodeEntry.node.text.startsWith(diff.text)
}

export function applyStringDiff(text: string, ...diffs: StringDiff[]) {
  return diffs.reduce(
    (text, diff) =>
      text.slice(0, diff.start) + diff.text + text.slice(diff.end),
    text,
  )
}

function longestCommonPrefixLength(str: string, another: string) {
  const length = Math.min(str.length, another.length)

  for (let i = 0; i < length; i++) {
    if (str.charAt(i) !== another.charAt(i)) {
      return i
    }
  }

  return length
}

function longestCommonSuffixLength(
  str: string,
  another: string,
  max: number,
): number {
  const length = Math.min(str.length, another.length, max)

  for (let i = 0; i < length; i++) {
    if (
      str.charAt(str.length - i - 1) !== another.charAt(another.length - i - 1)
    ) {
      return i
    }
  }

  return length
}

/**
 * Remove redundant changes from the diff so that it spans the minimal possible range
 */
export function normalizeStringDiff(targetText: string, diff: StringDiff) {
  const {start, end, text} = diff
  const removedText = targetText.slice(start, end)

  const prefixLength = longestCommonPrefixLength(removedText, text)
  const max = Math.min(
    removedText.length - prefixLength,
    text.length - prefixLength,
  )
  const suffixLength = longestCommonSuffixLength(removedText, text, max)

  const normalized: StringDiff = {
    start: start + prefixLength,
    end: end - suffixLength,
    text: text.slice(prefixLength, text.length - suffixLength),
  }

  if (normalized.start === normalized.end && normalized.text.length === 0) {
    return null
  }

  return normalized
}

/**
 * Return a string diff that is equivalent to applying b after a spanning the range of
 * both changes
 */
export function mergeStringDiffs(
  targetText: string,
  a: StringDiff,
  b: StringDiff,
): StringDiff | null {
  const start = Math.min(a.start, b.start)
  const overlap = Math.max(
    0,
    Math.min(a.start + a.text.length, b.end) - b.start,
  )

  const applied = applyStringDiff(targetText, a, b)
  const sliceEnd = Math.max(
    b.start + b.text.length,
    a.start +
      a.text.length +
      (a.start + a.text.length > b.start ? b.text.length : 0) -
      overlap,
  )

  const text = applied.slice(start, sliceEnd)
  const end = Math.max(a.end, b.end - a.text.length + (a.end - a.start))
  return normalizeStringDiff(targetText, {start, end, text})
}

/**
 * Get the range the text diff spans.
 */
export function targetRange(textDiff: TextDiff): Range {
  const {path, diff} = textDiff
  return {
    anchor: {path, offset: diff.start},
    focus: {path, offset: diff.end},
  }
}

/**
 * Normalize a 'pending point' a.k.a a point based on the dom state before applying
 * the pending diffs. Since the pending diffs might have been inserted with different
 * marks we have to 'walk' the offset from the starting position to ensure we still
 * have a valid point inside the document
 */
export function normalizePoint(editor: Editor, point: Point): Point | null {
  let {path, offset} = point
  if (!hasNode(editor.snapshot, path)) {
    return null
  }

  const leafEntry = getSpan(editor.snapshot, path)
  if (!leafEntry) {
    return null
  }
  let leaf = leafEntry.node

  const parentBlock = getParent(editor.snapshot, path, {
    match: (node) =>
      isTextBlock({schema: editor.snapshot.context.schema}, node),
  })

  if (!parentBlock) {
    return null
  }

  while (offset > leaf.text.length) {
    const afterPoint = after(editor, path)
    const [nextEntry] = afterPoint
      ? getNodes(editor.snapshot, {
          from: afterPoint.path,
          match: (n) => isSpan({schema: editor.snapshot.context.schema}, n),
        })
      : []
    if (
      !nextEntry ||
      !isSpan({schema: editor.snapshot.context.schema}, nextEntry.node) ||
      !isDescendantPath(nextEntry.path, parentBlock.path)
    ) {
      return null
    }

    offset -= leaf.text.length
    leaf = nextEntry.node
    path = nextEntry.path
  }

  return {path, offset}
}

/**
 * Normalize a 'pending selection' to ensure it's valid in the current document state.
 */
export function normalizeRange(editor: Editor, range: Range): Range | null {
  const anchor = normalizePoint(editor, range.anchor)
  if (!anchor) {
    return null
  }

  if (isCollapsedRange(range)) {
    return {anchor, focus: anchor}
  }

  const focus = normalizePoint(editor, range.focus)
  if (!focus) {
    return null
  }

  return {anchor, focus}
}

/**
 * Map a pending point through steps like a point ref: a point whose
 * content is removed is `null`. The pending diff on the point's span has
 * not reached the model yet, so the point is converted to model
 * coordinates around it first.
 */
export function transformPendingPoint(
  editor: Editor,
  point: Point,
  steps: ReadonlyArray<Step>,
): Point | null {
  const pendingDiffs = editor.pendingDiffs
  const textDiff = pendingDiffs?.find(({path}) => pathEquals(path, point.path))

  if (!textDiff || point.offset <= textDiff.diff.start) {
    return mapPointThroughSteps(steps, point, {affinity: 'backward'})
  }

  const {diff} = textDiff
  // Point references location inside the diff => transform the point based on the location
  // the diff will be applied to and add the offset inside the diff.
  if (point.offset <= diff.start + diff.text.length) {
    const anchor = {path: point.path, offset: diff.start}
    const transformed = mapPointThroughSteps(steps, anchor, {
      affinity: 'backward',
    })

    if (!transformed) {
      return null
    }

    return {
      path: transformed.path,
      offset: transformed.offset + point.offset - diff.start,
    }
  }

  // Point references location after the diff
  const anchor = {
    path: point.path,
    offset: point.offset - diff.text.length + diff.end - diff.start,
  }
  const transformed = mapPointThroughSteps(steps, anchor, {
    affinity: 'backward',
  })
  if (!transformed) {
    return null
  }

  // A change that shrinks the span can move `anchor` inside the span the
  // pending edit still has to replay over, so the subtraction below would
  // otherwise put the caret before that edit's end, or below zero.
  const diffStart = mapPointThroughSteps(
    steps,
    {path: point.path, offset: diff.start},
    {affinity: 'backward'},
  )

  return {
    path: transformed.path,
    offset: Math.max(
      transformed.offset + diff.text.length - diff.end + diff.start,
      diffStart && pathEquals(diffStart.path, transformed.path)
        ? diffStart.offset + diff.text.length
        : 0,
    ),
  }
}

export function transformPendingRange(
  editor: Editor,
  range: Range,
  steps: ReadonlyArray<Step>,
): Range | null {
  if (!isCollapsedRange(range) && pendingRangeDies(editor, range, steps)) {
    return null
  }

  const anchor = transformPendingPoint(editor, range.anchor, steps)
  if (!anchor) {
    return null
  }

  if (isCollapsedRange(range)) {
    return {anchor, focus: anchor}
  }

  const focus = transformPendingPoint(editor, range.focus, steps)
  if (!focus) {
    return null
  }

  return {anchor, focus}
}

/**
 * Whether an expanded range's content is removed in full by one of the
 * steps, judged one step at a time on the endpoints' model positions, so
 * a later insertion cannot separate them again. A range whose endpoints
 * both sit inside the pending text has no model content to lose.
 */
function pendingRangeDies(
  editor: Editor,
  range: Range,
  steps: ReadonlyArray<Step>,
): boolean {
  let anchor: Point | null = toModelPoint(editor, range.anchor)
  let focus: Point | null = toModelPoint(editor, range.focus)

  if (pointEquals(anchor, focus)) {
    return false
  }

  for (const step of steps) {
    anchor = mapPointThroughStep(step, anchor, {affinity: 'backward'})
    focus = mapPointThroughStep(step, focus, {affinity: 'backward'})

    if (!anchor || !focus || pointEquals(anchor, focus)) {
      return true
    }
  }

  return false
}

/**
 * Where a pending point sits in the model, which does not yet hold the
 * pending diff on its span.
 */
function toModelPoint(editor: Editor, point: Point): Point {
  const textDiff = editor.pendingDiffs?.find(({path}) =>
    pathEquals(path, point.path),
  )

  if (!textDiff || point.offset <= textDiff.diff.start) {
    return point
  }

  const {diff} = textDiff

  if (point.offset <= diff.start + diff.text.length) {
    return {path: point.path, offset: diff.start}
  }

  return {
    path: point.path,
    offset: point.offset - diff.text.length + diff.end - diff.start,
  }
}

/**
 * Map a pending diff through steps. A diff on a span that a step removes
 * is dropped: the text it would replay over is gone.
 */
export function transformTextDiff(
  textDiff: TextDiff,
  steps: ReadonlyArray<Step>,
): TextDiff | null {
  let current: TextDiff | null = textDiff

  for (const step of steps) {
    if (current === null) {
      return null
    }
    current = transformTextDiffThroughStep(current, step)
  }

  return current
}

function transformTextDiffThroughStep(
  textDiff: TextDiff,
  step: Step,
): TextDiff | null {
  const {path, diff, id} = textDiff

  switch (step.type) {
    case 'insert.text': {
      if (!pathEquals(step.path, path) || step.offset >= diff.end) {
        return textDiff
      }

      if (step.offset <= diff.start) {
        return {
          diff: {
            start: step.length + diff.start,
            end: step.length + diff.end,
            text: diff.text,
          },
          id,
          path,
        }
      }

      return {
        diff: {
          start: diff.start,
          end: diff.end + step.length,
          text: diff.text,
        },
        id,
        path,
      }
    }
    case 'remove.text': {
      if (!pathEquals(step.path, path) || step.offset >= diff.end) {
        return textDiff
      }

      const removalEnd = step.offset + step.length

      if (
        diff.start < diff.end &&
        step.offset <= diff.start &&
        removalEnd >= diff.end
      ) {
        // The text the diff would replace is gone, so replaying it would
        // write over content that was never typed over.
        return null
      }

      return {
        diff: {
          start: shiftOffsetPastRemoval(diff.start, step.offset, removalEnd),
          end: shiftOffsetPastRemoval(diff.end, step.offset, removalEnd),
          text: diff.text,
        },
        id,
        path,
      }
    }
  }

  const newPath = mapPathThroughSteps([step], path)
  if (!newPath) {
    return null
  }

  if (newPath === path) {
    return textDiff
  }

  return {
    diff,
    path: newPath,
    id,
  }
}

function shiftOffsetPastRemoval(
  offset: number,
  removalStart: number,
  removalEnd: number,
): number {
  if (offset <= removalStart) {
    return offset
  }

  if (offset >= removalEnd) {
    return offset - (removalEnd - removalStart)
  }

  return removalStart
}

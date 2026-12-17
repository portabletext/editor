import {pathContains, pathEquals} from '@portabletext/traversal'
import type {Path} from '../interfaces/path'
import type {Point} from '../interfaces/point'
import type {TextDirection} from '../types/types'

/**
 * `length` characters were inserted into the span at `path`, at `offset`.
 */
export type InsertTextStep = {
  type: 'insert.text'
  path: Path
  offset: number
  length: number
}

/**
 * `length` characters were removed from the span at `path`, from `offset`.
 */
export type RemoveTextStep = {
  type: 'remove.text'
  path: Path
  offset: number
  length: number
}

/**
 * Everything at or inside `path` is gone. `nearest` is where a caret inside
 * it goes, picked by the producer from the document just before the
 * removal, or `null` when there is nowhere to go. The engine only picks it
 * when the selection sits inside `path`, the one position that falls back
 * to it.
 */
export type RemoveStep = {
  type: 'remove'
  path: Path
  nearest: Point | null
}

/**
 * The span at `at.path` was split at `at.offset`. Its text from there on
 * now lives in the span at `to`.
 */
export type SplitStep = {
  type: 'split'
  at: Point
  to: Path
}

/**
 * The node at `from` was merged into the node at `at.path`, its text
 * appended at `at.offset`.
 */
export type MergeStep = {
  type: 'merge'
  from: Path
  at: Point
}

/**
 * The node at `from` now lives at `path` with its content unchanged.
 * `position` is where it was put, next to the node at `position.path`, or
 * `null` when it kept its place among its siblings (a `_key` rename).
 * Mapping reads only `from` and `path`.
 */
export type MoveStep = {
  type: 'move'
  from: Path
  position: {path: Path; side: 'before' | 'after'} | null
  path: Path
}

export type Step =
  | InsertTextStep
  | RemoveTextStep
  | RemoveStep
  | SplitStep
  | MergeStep
  | MoveStep

/**
 * `fallback` decides what a point inside removed content becomes: `null`
 * with `'none'` (the default), the removal's `nearest` point with
 * `'nearest'`.
 */
export type StepMappingOptions = {
  affinity?: TextDirection | null
  fallback?: 'none' | 'nearest'
}

/**
 * Map a point through one step. Returns the same `point` reference when the
 * step doesn't move it, so callers can use referential equality to detect
 * "nothing changed."
 */
export function mapPointThroughStep(
  step: Step,
  point: Point | null,
  options: StepMappingOptions = {},
): Point | null {
  if (point === null) {
    return null
  }

  const {affinity = 'forward', fallback = 'none'} = options

  switch (step.type) {
    case 'insert.text': {
      if (
        pathEquals(step.path, point.path) &&
        (step.offset < point.offset ||
          (step.offset === point.offset && affinity === 'forward'))
      ) {
        return {path: point.path, offset: point.offset + step.length}
      }

      return point
    }

    case 'remove.text': {
      if (pathEquals(step.path, point.path) && step.offset <= point.offset) {
        return {
          path: point.path,
          offset:
            point.offset - Math.min(point.offset - step.offset, step.length),
        }
      }

      return point
    }

    case 'remove': {
      if (pathContains(step.path, point.path)) {
        return fallback === 'nearest' ? step.nearest : null
      }

      return point
    }

    case 'split': {
      if (
        pathEquals(step.at.path, point.path) &&
        (step.at.offset < point.offset ||
          (step.at.offset === point.offset && affinity === 'forward'))
      ) {
        return {path: step.to, offset: point.offset - step.at.offset}
      }

      return point
    }

    case 'merge': {
      if (pathEquals(step.from, point.path)) {
        return {path: step.at.path, offset: point.offset + step.at.offset}
      }

      const path = replacePrefix(point.path, step.from, step.at.path)

      return path === point.path ? point : {path, offset: point.offset}
    }

    case 'move': {
      const path = replacePrefix(point.path, step.from, step.path)

      return path === point.path ? point : {path, offset: point.offset}
    }
  }
}

/**
 * Map a point through steps, in order. A removed point stays `null`, and a
 * removal's `nearest` point maps through the steps after that removal.
 */
export function mapPointThroughSteps(
  steps: ReadonlyArray<Step>,
  point: Point | null,
  options: StepMappingOptions = {},
): Point | null {
  let current = point

  for (const step of steps) {
    if (current === null) {
      return null
    }
    current = mapPointThroughStep(step, current, options)
  }

  return current
}

/**
 * Map a node path through steps, in order. A removal returns `null` for the
 * removed node and everything inside it. A split moves the split node's own
 * path to the new node under forward affinity. Returns the same `path`
 * reference when no step moves it.
 */
export function mapPathThroughSteps(
  steps: ReadonlyArray<Step>,
  path: Path | null,
  options: {affinity?: TextDirection | null} = {},
): Path | null {
  let current = path

  for (const step of steps) {
    if (current === null) {
      return null
    }
    current = mapPathThroughStep(step, current, options.affinity ?? null)
  }

  return current
}

function mapPathThroughStep(
  step: Step,
  path: Path,
  affinity: TextDirection | null,
): Path | null {
  switch (step.type) {
    case 'insert.text':
    case 'remove.text':
      return path

    case 'remove':
      return pathContains(step.path, path) ? null : path

    case 'split':
      return affinity === 'forward' && pathEquals(step.at.path, path)
        ? step.to
        : path

    case 'merge':
      return replacePrefix(path, step.from, step.at.path)

    case 'move':
      return replacePrefix(path, step.from, step.path)
  }
}

function replacePrefix(path: Path, from: Path, to: Path): Path {
  if (from.length === 0 || !pathContains(from, path) || pathEquals(from, to)) {
    return path
  }

  return [...to, ...path.slice(from.length)]
}

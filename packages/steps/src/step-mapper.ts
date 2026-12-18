import type {Path as PatchPath} from '@portabletext/patches'
import {pathEquals as traversalPathEquals} from '@portabletext/traversal'

/**
 * An address in a Portable Text document: field names and `{_key}` segments.
 * @public
 */
export type Path = ReadonlyArray<string | {_key: string}>

/**
 * A position in a Portable Text document: a span's path plus a UTF-16 offset
 * into its text.
 * @public
 */
export type Point = {path: Path; offset: number}

/**
 * Which way a point at the exact spot of an insertion or split goes:
 * `'forward'` moves with the inserted text or the split's second half,
 * `'backward'` stays where it was.
 * @public
 */
export type Affinity = 'forward' | 'backward'

/**
 * What a point inside a removed node becomes: `'none'` makes it `null`,
 * `'nearest'` moves it to the removal's `nearest` point. A point inside
 * removed text is not affected: it moves to the start of the removal under
 * either fallback.
 * @public
 */
export type Fallback = 'none' | 'nearest'

/**
 * Where positions went in one change. Steps carry no content.
 *
 * - `insert.text` and `remove.text`: `length` UTF-16 units at `offset` in the span at `path`.
 * - `unset`: the node at `path` is gone; `nearest` is the point a caret inside it moves to, or `null` when no span is left.
 * - `split`: the span text after `at` now lives at the start of the span at `to`.
 * - `merge`: the span at `from` was appended to the span at `at.path`, starting at `at.offset`.
 * - `move`: the node at `from` now lives at `to`, including a `_key` change.
 * @public
 */
export type Step =
  | {type: 'insert.text'; path: Path; offset: number; length: number}
  | {type: 'remove.text'; path: Path; offset: number; length: number}
  | {type: 'unset'; path: Path; nearest: Point | null}
  | {type: 'split'; at: Point; to: Path}
  | {type: 'merge'; from: Path; at: Point}
  | {type: 'move'; from: Path; to: Path}

// Traversal takes the mutable patch path; steps only reads, so the readonly
// path is passed as is.
export function pathEquals(a: Path, b: Path): boolean {
  return traversalPathEquals(a as PatchPath, b as PatchPath)
}

function isUnder(prefix: Path, path: Path): boolean {
  return (
    path.length >= prefix.length &&
    pathEquals(path.slice(0, prefix.length), prefix)
  )
}

function replacePrefix(prefix: Path, replacement: Path, path: Path): Path {
  return [...replacement, ...path.slice(prefix.length)]
}

export function mapPointThroughStep(
  step: Step,
  point: Point,
  options: {affinity: Affinity; fallback: Fallback},
): Point | null {
  switch (step.type) {
    case 'insert.text': {
      if (
        pathEquals(step.path, point.path) &&
        (step.offset < point.offset ||
          (step.offset === point.offset && options.affinity === 'forward'))
      ) {
        return {path: point.path, offset: point.offset + step.length}
      }
      return point
    }

    case 'remove.text': {
      if (pathEquals(step.path, point.path) && step.offset < point.offset) {
        return {
          path: point.path,
          offset:
            point.offset - Math.min(point.offset - step.offset, step.length),
        }
      }
      return point
    }

    case 'unset': {
      if (!isUnder(step.path, point.path)) {
        return point
      }
      return options.fallback === 'nearest' ? step.nearest : null
    }

    case 'split': {
      if (
        pathEquals(step.at.path, point.path) &&
        (step.at.offset < point.offset ||
          (step.at.offset === point.offset && options.affinity === 'forward'))
      ) {
        return {path: step.to, offset: point.offset - step.at.offset}
      }
      return point
    }

    case 'merge': {
      if (pathEquals(step.from, point.path)) {
        return {path: step.at.path, offset: step.at.offset + point.offset}
      }
      if (isUnder(step.from, point.path)) {
        return {
          path: replacePrefix(step.from, step.at.path, point.path),
          offset: point.offset,
        }
      }
      return point
    }

    case 'move': {
      if (isUnder(step.from, point.path)) {
        return {
          path: replacePrefix(step.from, step.to, point.path),
          offset: point.offset,
        }
      }
      return point
    }
  }
}

/**
 * Map a point through steps, in order. Affinity defaults to `'forward'` and
 * fallback to `'none'`. Once a point is `null` it stays `null`.
 * @public
 */
export function mapPoint(
  steps: ReadonlyArray<Step>,
  point: Point,
  options?: {affinity?: Affinity; fallback?: Fallback},
): Point | null {
  const resolved = {
    affinity: options?.affinity ?? 'forward',
    fallback: options?.fallback ?? 'none',
  }
  let current: Point | null = point
  for (const step of steps) {
    current = mapPointThroughStep(step, current, resolved)
    if (current === null) {
      return null
    }
  }
  return current
}

/**
 * Map a node's path through steps. A path never follows a split, and is
 * `null` once the node is unset.
 * @public
 */
export function mapPath(steps: ReadonlyArray<Step>, path: Path): Path | null {
  let current = path
  for (const step of steps) {
    switch (step.type) {
      case 'unset':
        if (isUnder(step.path, current)) {
          return null
        }
        break
      case 'merge':
        if (isUnder(step.from, current)) {
          current = replacePrefix(step.from, step.at.path, current)
        }
        break
      case 'move':
        if (isUnder(step.from, current)) {
          current = replacePrefix(step.from, step.to, current)
        }
        break
      case 'insert.text':
      case 'remove.text':
      case 'split':
        break
    }
  }
  return current
}

import type {Operation} from './interpret-patches'
import {
  type Affinity,
  mapPath,
  mapPoint,
  pathEquals,
  type Path,
  type Step,
} from './step-mapper'

/**
 * Move an operation through the steps of later changes, so it applies to the
 * document those changes left. An operation whose node, anchor or target is
 * gone is dropped (`[]`). A text removal keeps only the text still there,
 * which can be several pieces. Inserted text lands after text a later change
 * inserted at the same offset; with `affinity: 'backward'` it stays before it.
 * @public
 */
export function mapOperation(
  steps: ReadonlyArray<Step>,
  operation: Operation,
  options?: {affinity?: Affinity},
): Array<Operation> {
  switch (operation.type) {
    case 'set':
    case 'unset': {
      const path = mapNode(steps, operation.path)
      return path === null ? [] : [{...operation, path}]
    }
    case 'insert': {
      const path = mapAnchor(steps, operation.path)
      return path === null ? [] : [{...operation, path}]
    }
    case 'move': {
      const from = mapNode(steps, operation.from)
      const path = mapAnchor(steps, operation.path)
      return from === null || path === null ? [] : [{...operation, from, path}]
    }
    case 'insert.text': {
      const point = mapPoint(
        steps,
        {path: operation.path, offset: operation.offset},
        {affinity: options?.affinity},
      )
      return point === null
        ? []
        : [{...operation, path: point.path, offset: point.offset}]
    }
    case 'remove.text':
      return mapRemoval(steps, operation)
  }
}

// A node merged into another is gone: its text lives on in the span it went
// to, but an operation on the node itself has nothing left to act on.
function mapNode(steps: ReadonlyArray<Step>, path: Path): Path | null {
  let current: Path | null = path
  for (const step of steps) {
    if (
      step.type === 'merge' &&
      current.length >= step.from.length &&
      pathEquals(step.from, current.slice(0, step.from.length))
    ) {
      return null
    }
    current = mapPath([step], current)
    if (current === null) {
      return null
    }
  }
  return current
}

// An anchor into an empty array ends in index 0; the array's owner decides
// whether it is still there.
function mapAnchor(
  steps: ReadonlyArray<Step>,
  path: Path | readonly [...Path, 0],
): Path | null {
  if (path.at(-1) !== 0) {
    return mapNode(steps, path as Path)
  }
  const array = mapNode(steps, path.slice(0, -1) as Path)
  return array === null ? null : ([...array, 0] as unknown as Path)
}

type TextOperation = Extract<Operation, {type: 'remove.text'}>

type Piece = {path: Path; offset: number; text: string}

// The removed text is tracked as pieces. Each step cuts, moves or removes
// them; text typed inside the removal is kept by cutting the piece around it.
function mapRemoval(
  steps: ReadonlyArray<Step>,
  operation: TextOperation,
): Array<Operation> {
  let pieces: Array<Piece> = [
    {path: operation.path, offset: operation.offset, text: operation.text},
  ]
  for (const step of steps) {
    pieces = pieces.flatMap((piece) => mapPiece(step, piece))
  }
  // Within a span, the piece furthest along goes first, so removing one
  // doesn't move the next. Pieces that a split and a merge bring into one
  // span can arrive in any order, so they are sorted by offset.
  const bySpan = new Map<string, Array<Piece>>()
  for (const piece of pieces
    .filter((piece) => piece.text.length > 0)
    .reverse()) {
    const span = JSON.stringify(piece.path)
    bySpan.set(span, [...(bySpan.get(span) ?? []), piece])
  }
  return [...bySpan.values()]
    .flatMap((span) => span.sort((left, right) => right.offset - left.offset))
    .map((piece) => ({type: 'remove.text', ...piece}))
}

function mapPiece(step: Step, piece: Piece): Array<Piece> {
  const end = piece.offset + piece.text.length
  switch (step.type) {
    case 'insert.text': {
      if (!pathEquals(step.path, piece.path) || step.offset >= end) {
        return [piece]
      }
      if (step.offset <= piece.offset) {
        return [{...piece, offset: piece.offset + step.length}]
      }
      const cut = step.offset - piece.offset
      return [
        {...piece, text: piece.text.slice(0, cut)},
        {
          ...piece,
          offset: step.offset + step.length,
          text: piece.text.slice(cut),
        },
      ]
    }
    case 'remove.text': {
      if (!pathEquals(step.path, piece.path)) {
        return [piece]
      }
      const removedEnd = step.offset + step.length
      if (removedEnd <= piece.offset) {
        return [{...piece, offset: piece.offset - step.length}]
      }
      if (step.offset >= end) {
        return [piece]
      }
      const before = piece.text.slice(
        0,
        Math.max(0, step.offset - piece.offset),
      )
      const after = piece.text.slice(
        Math.min(piece.text.length, removedEnd - piece.offset),
      )
      return [
        {
          ...piece,
          text: before + after,
          offset: Math.min(piece.offset, step.offset),
        },
      ]
    }
    case 'split': {
      if (!pathEquals(step.at.path, piece.path)) {
        return [piece]
      }
      if (step.at.offset >= end) {
        return [piece]
      }
      if (step.at.offset <= piece.offset) {
        return [
          {...piece, path: step.to, offset: piece.offset - step.at.offset},
        ]
      }
      const cut = step.at.offset - piece.offset
      return [
        {...piece, text: piece.text.slice(0, cut)},
        {path: step.to, offset: 0, text: piece.text.slice(cut)},
      ]
    }
    case 'merge': {
      if (pathEquals(step.from, piece.path)) {
        return [
          {...piece, path: step.at.path, offset: piece.offset + step.at.offset},
        ]
      }
      const path = mapPath([step], piece.path)
      return path === null ? [] : [{...piece, path}]
    }
    case 'unset':
    case 'move': {
      const path = mapPath([step], piece.path)
      return path === null ? [] : [{...piece, path}]
    }
  }
}

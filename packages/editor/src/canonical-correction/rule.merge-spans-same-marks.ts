import {isSpan} from '@portabletext/schema'
import {hasChildren, isTextBlockAt} from '../caret-correction/node-kinds'
import {isEqualProps} from '../internal-utils/equality'
import type {
  CanonicalContext,
  CanonicalCorrection,
  CanonicalNodeEntry,
} from './types'

export function getMergeSpansSameMarksCorrection(
  context: CanonicalContext,
  entry: CanonicalNodeEntry,
): CanonicalCorrection | undefined {
  if (!isTextBlockAt(entry.kind, entry.node) || !hasChildren(entry.node)) {
    return undefined
  }

  const children = entry.node.children
  for (let index = 0; index < children.length - 1; index++) {
    const child = children[index]!
    const nextChild = children[index + 1]!
    if (
      isSpan({schema: context.schema}, child) &&
      isSpan({schema: context.schema}, nextChild) &&
      child.marks?.every((mark) => nextChild.marks?.includes(mark)) &&
      nextChild.marks?.every((mark) => child.marks?.includes(mark)) &&
      isEqualProps(child, nextChild, ['_key', 'text', 'marks'])
    ) {
      return {
        rule: 'merge-spans-same-marks',
        type: 'merge',
        path: [...entry.path, 'children', {_key: nextChild._key}],
        position: child.text.length,
      }
    }
  }

  return undefined
}

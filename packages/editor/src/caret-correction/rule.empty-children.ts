import {createSpan} from './create-nodes'
import {hasChildren} from './has-children'
import type {CaretContext, CaretCorrection, CaretEntry} from './types'

export function getEmptyChildrenCorrection(
  context: CaretContext,
  entry: CaretEntry,
): CaretCorrection | undefined {
  const {node, path} = entry

  if (
    entry.kind !== 'text block' ||
    !hasChildren(node) ||
    node.children.length > 0
  ) {
    return undefined
  }

  return {
    rule: 'empty-children',
    type: 'insert',
    path: [...path, 'children', 0],
    node: createSpan(context),
    position: 'before',
  }
}

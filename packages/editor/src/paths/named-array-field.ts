import type {WalkedNode} from '@portabletext/traversal'
import {isNonArrayObject} from '../utils/is-non-array-object'

/**
 * A `walkPath` `childField` that follows the path's own field names: the
 * node's children are whatever array sits in the field the path names
 * after it. For walks over raw values, where the schema does not decide
 * which field holds a node's children.
 */
export function namedArrayField(
  node: WalkedNode<undefined>,
  pathField: string | undefined,
): {name: string} | undefined {
  if (pathField === undefined || !isNonArrayObject(node.node)) {
    return undefined
  }

  return Array.isArray(node.node[pathField]) ? {name: pathField} : undefined
}

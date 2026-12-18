import {isSpan, type PortableTextChild} from '@portabletext/schema'
import {getNode, getNodes, isInline} from '@portabletext/traversal'
import type {EditorSelector} from '../editor/editor-selector'
import type {Path} from '../engine/interfaces/path'
import {getSelectionEndPoint} from '../utils/util.get-selection-end-point'
import {getSelectionStartPoint} from '../utils/util.get-selection-start-point'
import {isEqualPaths} from '../utils/util.is-equal-paths'

type SelectedChild<TChild extends PortableTextChild = PortableTextChild> = {
  node: TChild
  path: Path
}

type GetSelectedChildrenOptions<
  TChild extends PortableTextChild = PortableTextChild,
> = {
  filter?: (child: PortableTextChild) => child is TChild
}

/**
 * Returns the inline children (spans and inline objects) touched by the
 * selection, resolved at any depth.
 *
 * @public
 */
export function getSelectedChildren<
  TChild extends PortableTextChild = PortableTextChild,
>(
  options?: GetSelectedChildrenOptions<TChild>,
): EditorSelector<Array<SelectedChild<TChild>>> {
  const filter = options?.filter

  return (snapshot) => {
    const startPoint = getSelectionStartPoint(snapshot.context.selection)
    const endPoint = getSelectionEndPoint(snapshot.context.selection)

    if (!startPoint || !endPoint) {
      return []
    }

    // Selection paths may address blocks by index, while traversal yields
    // keyed paths, so compare against the resolved paths of the endpoints.
    const startPath = getNode(snapshot, startPoint.path)?.path
    const endPath = getNode(snapshot, endPoint.path)?.path

    const result: Array<SelectedChild<TChild>> = []

    // Fast path: when both endpoints reference the same inline child -
    // the common case for collapsed selections and intra-span selections
    // - resolve that child directly instead of walking the range.
    if (
      startPath &&
      endPath &&
      isEqualPaths(startPath, endPath) &&
      isInline(snapshot, startPath)
    ) {
      const node = getNode(snapshot, startPath)
      if (node) {
        const child = node.node as PortableTextChild
        let skip = false
        if (isSpan(snapshot.context, child)) {
          if (startPoint.offset >= child.text.length) {
            skip = true
          }
          if (endPoint.offset <= 0) {
            skip = true
          }
        }
        if (!skip && (!filter || filter(child))) {
          result.push({node: child as TChild, path: node.path})
        }
      }
      return result
    }

    for (const entry of getNodes(snapshot, {
      from: startPoint.path,
      to: endPoint.path,
      match: (_, path) => isInline(snapshot, path),
    })) {
      const child = entry.node as PortableTextChild

      // Skip the start child when the selection begins exactly at its end
      // and skip the end child when the selection ends exactly at its start.
      if (
        startPath &&
        isEqualPaths(entry.path, startPath) &&
        isSpan(snapshot.context, child)
      ) {
        if (startPoint.offset >= child.text.length) {
          continue
        }
      }

      if (
        endPath &&
        isEqualPaths(entry.path, endPath) &&
        isSpan(snapshot.context, child)
      ) {
        if (endPoint.offset <= 0) {
          continue
        }
      }

      if (filter && !filter(child)) {
        continue
      }

      result.push({node: child as TChild, path: entry.path})
    }

    return result
  }
}

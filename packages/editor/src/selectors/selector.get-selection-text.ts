import {isSpan, type PortableTextBlock} from '@portabletext/schema'
import {isTextBlockIn, type RegisteredContainer} from '@portabletext/traversal'
import type {EditorSelector} from '../editor/editor-selector'
import type {EditorContext} from '../editor/editor-snapshot'
import type {Node} from '../engine/interfaces/node'
import {getNodeChildren} from '../internal-utils/get-node-children'
import {getSelectedValue} from './selector.get-selected-value'

/**
 * @public
 */
export const getSelectionText: EditorSelector<string> = (snapshot) => {
  const selectedValue = getSelectedValue(snapshot)

  return collectText(snapshot.context, selectedValue)
}

function collectText(
  context: Pick<EditorContext, 'schema' | 'containers'>,
  blocks: ReadonlyArray<Node | PortableTextBlock>,
  parent?: RegisteredContainer,
): string {
  let text = ''

  for (const block of blocks) {
    if (isTextBlockIn(context.schema, parent?.field.of, block)) {
      for (const child of block.children) {
        if (isSpan(context, child)) {
          text += child.text
        }
      }
      continue
    }

    const childInfo = getNodeChildren(context, block, parent)

    if (!childInfo) {
      continue
    }

    text += collectText(context, childInfo.children, childInfo.parent)
  }

  return text
}

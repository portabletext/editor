import type {BlockOffset, EditorSnapshot} from '@portabletext/editor'
import {
  getSelectedSpans,
  isActiveDecorator,
} from '@portabletext/editor/selectors'
import {getPathSubSchema} from '@portabletext/editor/traversal'
import {blockOffsetsToSelection} from '@portabletext/editor/utils'
import type {InputRuleGuard} from '@portabletext/plugin-input-rule'
import type {MarkdownShortcutsPluginProps} from './plugin.markdown-shortcuts'

/**
 * Blocks a shortcut whose opening marker, closing marker or caret is in
 * code. The markers are the parts of the match before and after the
 * `content` group. Code inside the content is left alone, so typing the
 * closing `*` of ``*foo `code` bar*`` still italicises across the code
 * span.
 */
export function createNotInCodeGuard(
  codeDecorator: NonNullable<MarkdownShortcutsPluginProps['codeDecorator']>,
  contentGroup: string,
): InputRuleGuard {
  return ({snapshot, event}) => {
    const subSchema = getPathSubSchema(snapshot, event.focusBlock.path)

    if (!subSchema) {
      return false
    }

    const code = codeDecorator({
      context: {schema: subSchema},
    })

    if (code === undefined) {
      return true
    }

    if (isActiveDecorator(code)(snapshot)) {
      return false
    }

    const markerSpans = event.matches.flatMap((match) => {
      const content = match.groups[contentGroup]

      if (!content) {
        return []
      }

      const prefix = {
        anchor: match.targetOffsets.anchor,
        focus: content.targetOffsets.anchor,
      }
      const suffix = {
        anchor: content.targetOffsets.focus,
        focus: match.targetOffsets.focus,
      }

      return [prefix, suffix].flatMap((offsets) =>
        getSpansBetween({
          snapshot,
          offsets,
          endOfText: event.textBefore.length,
        }),
      )
    })

    return !markerSpans.some((span) => span.node.marks?.includes(code))
  }
}

function getSpansBetween({
  snapshot,
  offsets,
  endOfText,
}: {
  snapshot: EditorSnapshot
  offsets: {anchor: BlockOffset; focus: BlockOffset}
  endOfText: number
}) {
  // The character that closes the pair is not in the document yet, so the
  // closing marker's range runs past the end of the text.
  const anchor = Math.min(offsets.anchor.offset, endOfText)
  const focus = Math.min(offsets.focus.offset, endOfText)

  if (anchor >= focus) {
    return []
  }

  const selection = blockOffsetsToSelection({
    snapshot,
    offsets: {
      anchor: {...offsets.anchor, offset: anchor},
      focus: {...offsets.focus, offset: focus},
    },
  })

  return selection
    ? getSelectedSpans({
        ...snapshot,
        context: {...snapshot.context, selection},
      })
    : []
}

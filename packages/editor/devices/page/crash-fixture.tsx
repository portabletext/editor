import {useEditorSelector} from '@portabletext/editor'
import type {
  Decoration,
  DecorationRegistration,
  Editor,
} from '@portabletext/editor'
import {isSpan, isTextBlock} from '@portabletext/editor/utils'
import {useEffect, useRef} from 'react'

export type CrashFixture = {
  text: string
  /** Wraps every occurrence of this text in a decoration, recomputed on every value change. */
  decoration?: string
}

export function parseCrashFixture(value: unknown): CrashFixture {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('text' in value) ||
    typeof value.text !== 'string'
  ) {
    throw new Error('crashFixture requires {text, decoration?}')
  }
  const decoration = 'decoration' in value ? value.decoration : undefined
  if (decoration !== undefined && typeof decoration !== 'string') {
    throw new Error('crashFixture requires {text, decoration?}')
  }
  return {text: value.text, decoration}
}

/**
 * Registers the decoration a `crashFixture` asks for. The decoration follows the
 * text on every value change, so it appears and disappears while the writer types.
 */
export function useCrashFixture(
  editor: Editor,
  fixture: CrashFixture | undefined,
) {
  const match = fixture?.decoration
  const context = useEditorSelector(editor, (snapshot) => snapshot.context)
  const registration = useRef<DecorationRegistration>(null)

  useEffect(() => {
    const current = editor.registerDecorations({decorations: []})
    registration.current = current
    return () => {
      current.unregister()
      registration.current = null
    }
  }, [editor])

  useEffect(() => {
    const decorations: Array<Decoration> = []
    if (match) {
      for (const block of context.value) {
        if (!isTextBlock(context, block)) {
          continue
        }
        for (const child of block.children) {
          if (!isSpan(context, child)) {
            continue
          }
          const path = [{_key: block._key}, 'children', {_key: child._key}]
          for (
            let offset = child.text.indexOf(match);
            offset !== -1;
            offset = child.text.indexOf(match, offset + match.length)
          ) {
            decorations.push({
              id: `crash.${block._key}.${child._key}.${offset}`,
              type: 'range',
              range: {
                anchor: {path, offset},
                focus: {path, offset: offset + match.length},
              },
              render: (props) => (
                <mark style={{background: '#fd0'}}>{props.children}</mark>
              ),
            })
          }
        }
      }
    }
    registration.current?.update(decorations)
  }, [match, context])
}

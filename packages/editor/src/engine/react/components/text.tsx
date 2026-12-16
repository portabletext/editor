import type {
  PortableTextSpan,
  PortableTextTextBlock,
} from '@portabletext/schema'
import {pathEquals} from '@portabletext/traversal'
import React, {useReducer, useState, type JSX} from 'react'
import {serializePath} from '../../../paths/serialize-path'
import {IS_ANDROID} from '../../dom/utils/environment'
import {isTextDecorationsEqual} from '../../dom/utils/range-list'
import type {Path} from '../../interfaces/path'
import type {DecoratedRange} from '../../interfaces/text'
import {getTextDecorations} from '../../text/get-text-decorations'
import {useDecorations} from '../hooks/use-decorations'
import {useEngineStatic} from '../hooks/use-engine-static'
import {useIsomorphicLayoutEffect} from '../hooks/use-isomorphic-layout-effect'
import {subscribeToAndroidLeafRedraw} from '../utils/android-composition'
import type {RenderLeafProps, RenderTextProps} from './editable'
import Leaf from './leaf'

const defaultRenderText = (props: RenderTextProps) => <DefaultText {...props} />

/**
 * Text.
 */

const Text = (props: {
  decorations: DecoratedRange[]
  isLast: boolean
  parent: PortableTextTextBlock
  path: Path
  renderLeaf?: (props: RenderLeafProps) => JSX.Element
  renderText?: (props: RenderTextProps) => JSX.Element
  text: PortableTextSpan
}) => {
  const {
    decorations: parentDecorations,
    isLast,
    parent,
    path,
    renderLeaf,
    renderText = defaultRenderText,
    text,
  } = props

  const editor = useEngineStatic()
  const decorations = useDecorations(text, path, parentDecorations)
  // Chrome owns the composing span's elements until `compositionend`, and
  // rendering a new structure around them (a decoration wrapping the word, a
  // leaf split) makes the keyboard write the whole word again. So the span
  // keeps rendering what it showed when the composition started, and renders
  // the current text and decorations once the composition ends. An empty span
  // still updates, so the placeholder goes with the first character.
  const [shown, setShown] = useState({text, decorations})
  const holding =
    IS_ANDROID &&
    editor.composing &&
    shown.text.text !== '' &&
    (editor.androidComposition?.paths.some((composingPath) =>
      pathEquals(composingPath, path),
    ) ??
      false)
  if (
    IS_ANDROID &&
    !holding &&
    (shown.text !== text ||
      !isTextDecorationsEqual(shown.decorations, decorations))
  ) {
    setShown({text, decorations})
  }
  const [, redraw] = useReducer((version: number) => version + 1, 0)
  useIsomorphicLayoutEffect(() => {
    if (!IS_ANDROID) {
      return
    }
    return subscribeToAndroidLeafRedraw(editor, path, redraw)
  }, [editor, path])
  const renderedText = holding ? shown.text : text
  const decoratedLeaves = getTextDecorations(
    renderedText,
    holding ? shown.decorations : decorations,
  )
  const children = []

  for (let i = 0; i < decoratedLeaves.length; i++) {
    const {leaf, position} = decoratedLeaves[i]!

    children.push(
      <Leaf
        isLast={isLast && i === decoratedLeaves.length - 1}
        key={`${text._key}-${i}`}
        leaf={leaf}
        leafPosition={position}
        text={renderedText}
        path={path}
        parent={parent}
        renderLeaf={renderLeaf}
      />,
    )
  }

  const dataPath = serializePath(path)

  const attributes: {
    'data-pt-path': string
  } = {
    'data-pt-path': dataPath,
  }

  return renderText({
    text: renderedText,
    children,
    attributes,
  })
}

const MemoizedText = React.memo(Text, (prev, next) => {
  return (
    next.parent === prev.parent &&
    next.isLast === prev.isLast &&
    pathEquals(next.path, prev.path) &&
    next.renderText === prev.renderText &&
    next.renderLeaf === prev.renderLeaf &&
    next.text === prev.text &&
    isTextDecorationsEqual(next.decorations, prev.decorations)
  )
})

const DefaultText = (props: RenderTextProps) => {
  const {attributes, children} = props
  return <span {...attributes}>{children}</span>
}

export default MemoizedText

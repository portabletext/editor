import type {PortableTextObject, PortableTextSpan} from '@portabletext/schema'
import {useContext, type CSSProperties, type JSX, type ReactNode} from 'react'
import {RootPlaceholderContext} from '../../../editor/root-placeholder-context'
import {serializePath} from '../../../paths/serialize-path'
import type {ContainerPlaceholder} from '../../../renderers/renderer.types'
import {IS_ANDROID, IS_IOS} from '../../dom/utils/environment'
import type {Path} from '../../interfaces/path'
import {useEngine} from '../hooks/use-engine'
import type {RenderLeafProps} from './editable'

const PLACEHOLDER_STYLE: CSSProperties = {
  userSelect: 'none',
}

const HIDDEN_LINE_BREAK_STYLE: CSSProperties = {
  display: 'none',
}

/**
 * SPIKE: the text block an empty field renders for display and caret only,
 * like the hidden spacer inside a block object. It is not in the value, and
 * its DOM carries the field's path, so a DOM caret in it maps to the field
 * point `{path: fieldPath, offset: 0}`.
 *
 * With a registered placeholder the slot is the caret span followed by a
 * non-editable placeholder element in normal flow.
 */
export function EmptyFieldBlock(props: {
  fieldPath: Path
  owner:
    | {kind: 'root'}
    | {
        kind: 'container'
        node: PortableTextObject
        path: Path
        placeholder: ContainerPlaceholder | undefined
      }
  spanType: string
  renderLeaf?: (props: RenderLeafProps) => JSX.Element
}) {
  const editor = useEngine()
  const renderRootPlaceholder = useContext(RootPlaceholderContext)
  const serializedFieldPath = serializePath(props.fieldPath)
  const selection = editor.snapshot.context.selection
  const focused =
    selection !== null &&
    serializePath(selection.anchor.path) === serializedFieldPath &&
    serializePath(selection.focus.path) === serializedFieldPath

  let placeholder: ReactNode = null
  if (props.owner.kind === 'root') {
    placeholder = renderRootPlaceholder ? renderRootPlaceholder() : null
  } else if (props.owner.placeholder) {
    placeholder = props.owner.placeholder({
      node: props.owner.node,
      path: props.owner.path,
      focused,
    })
  }
  const hasPlaceholder = placeholder !== null && placeholder !== undefined

  // Same caret span as a stored empty line (`string.tsx`): Android and iOS
  // keyboards read a `\uFEFF` before the caret as text and turn Shift off
  // for the first word, so it is left out there. With a placeholder the
  // `<br>` is hidden, because it would push the in-flow placeholder onto the
  // next line; the placeholder text gives the line its height.
  const zeroWidth = (
    <span data-pt-zero-width data-pt-line-break>
      {IS_ANDROID || IS_IOS ? null : '\uFEFF'}
      <br style={hasPlaceholder ? HIDDEN_LINE_BREAK_STYLE : undefined} />
    </span>
  )
  const span: PortableTextSpan = {
    _type: props.spanType as 'span',
    _key: '',
    text: '',
    marks: [],
  }
  const leaf = props.renderLeaf ? (
    props.renderLeaf({
      attributes: {'data-pt-marks': true},
      children: zeroWidth,
      leaf: span,
      text: span,
      path: props.fieldPath,
    })
  ) : (
    <span data-pt-marks>{zeroWidth}</span>
  )

  return (
    <div
      data-pt-block="text"
      data-pt-empty-field={serializedFieldPath}
      data-pt-path={serializedFieldPath}
    >
      <div>
        <span data-pt-inline="span">{leaf}</span>
        {hasPlaceholder ? (
          <span
            contentEditable={false}
            data-pt-placeholder=""
            style={PLACEHOLDER_STYLE}
          >
            {placeholder}
          </span>
        ) : null}
      </div>
    </div>
  )
}

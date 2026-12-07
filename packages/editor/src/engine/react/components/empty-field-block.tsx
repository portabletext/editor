import type {PortableTextSpan} from '@portabletext/schema'
import type {JSX} from 'react'
import {serializePath} from '../../../paths/serialize-path'
import type {Path} from '../../interfaces/path'
import type {RenderLeafProps} from './editable'

/**
 * SPIKE: the text block an empty field renders for display and caret only,
 * like the hidden spacer inside a block object. It is not in the value, and
 * its DOM carries the field's path, so a DOM caret in it maps to the field
 * point `{path: fieldPath, offset: 0}`.
 */
export function EmptyFieldBlock(props: {
  fieldPath: Path
  showPlaceholder: boolean
  spanType: string
  renderLeaf?: (props: RenderLeafProps) => JSX.Element
}) {
  const serializedFieldPath = serializePath(props.fieldPath)
  const zeroWidth = (
    <span data-pt-zero-width data-pt-line-break>
      {'﻿'}
      <br />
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
      leaf: props.showPlaceholder
        ? ({...span, placeholder: true} as PortableTextSpan)
        : span,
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
      </div>
    </div>
  )
}

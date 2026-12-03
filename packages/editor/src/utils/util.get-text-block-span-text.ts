import {
  isSpan,
  type PortableTextTextBlock,
  type Schema,
} from '@portabletext/schema'

export function getTextBlockSpanText(
  context: {schema: Schema},
  block: PortableTextTextBlock,
): string {
  return block.children
    .map((child) => (isSpan(context, child) ? child.text : ''))
    .join('')
}

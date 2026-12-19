import {compileSchema, defineSchema} from '@portabletext/schema'
import {JSDOM} from 'jsdom'
import {describe, test} from 'vitest'
import {htmlToPortableText} from '../index'

describe('Performance', () => {
  test('Converting 1000 HTML paragraphs with links', () => {
    const schema = compileSchema(
      defineSchema({
        decorators: [{name: 'strong'}, {name: 'em'}],
        annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
      }),
    )
    const html = Array.from(
      {length: 1000},
      (_, index) =>
        `<p><strong>Paragraph ${index}</strong> with <a href="https://example.com/${index}">a link</a> and <em>some emphasis</em>.</p>`,
    ).join('')
    const {window} = new JSDOM('')
    const parseHtml = (input: string) =>
      new window.DOMParser().parseFromString(input, 'text/html')

    const start = performance.now()
    const blocks = htmlToPortableText(html, {schema, parseHtml})
    const duration = performance.now() - start

    console.warn(
      `Converted 1000 HTML paragraphs with links to ${blocks.length} blocks in ${duration.toFixed(2)}ms`,
    )
  })
})

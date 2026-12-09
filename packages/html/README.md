# `@portabletext/html`

> Convert HTML to Portable Text

> **Using Sanity?** Convert your compiled Sanity type with [`sanitySchemaToPortableTextSchema(type)`](https://github.com/portabletext/sanity-bridge) and pass the result as `schema`.

## Installation

```bash
npm install @portabletext/html
```

## Quick start

```ts
import {htmlToPortableText} from '@portabletext/html'

const blocks = htmlToPortableText('<h1>Hello <strong>world</strong></h1>')
```

```json
[
  {
    "_type": "block",
    "_key": "f4s8k2",
    "style": "h1",
    "children": [
      {"_type": "span", "_key": "a9c3x1", "text": "Hello ", "marks": []},
      {"_type": "span", "_key": "b7d2m5", "text": "world", "marks": ["strong"]}
    ],
    "markDefs": []
  }
]
```

## Supported features

| Feature              | HTML to Portable Text |
| -------------------- | --------------------- |
| Headings (h1-h6)     | Yes                   |
| Paragraphs           | Yes                   |
| Bold                 | Yes                   |
| Italic               | Yes                   |
| Underline            | Yes                   |
| Strikethrough        | Yes                   |
| Inline code          | Yes                   |
| Code blocks          | Yes\*                 |
| Links                | Yes                   |
| Blockquotes          | Yes                   |
| Ordered lists        | Yes                   |
| Unordered lists      | Yes                   |
| Nested lists         | Yes                   |
| Images               | Yes\*                 |
| Tables               | Yes\*                 |
| Google Docs paste    | Yes                   |
| Microsoft Word paste | Yes                   |
| Word Online paste    | Yes                   |
| Notion paste         | Yes                   |

\* Requires custom configuration (see usage below)

## Usage

### `htmlToPortableText`

```ts
import {htmlToPortableText} from '@portabletext/html'

const blocks = htmlToPortableText(`
  <h1>Hello World</h1>
  <p>This is <strong>bold</strong> and <em>italic</em> text with a <a href="https://example.com">link</a>.</p>
  <ul>
    <li>First item</li>
    <li>Second item</li>
  </ul>
`)
```

### Custom schema

By default, `htmlToPortableText` uses a schema with common styles, decorators, and annotations. You can provide your own schema to control what types are produced:

```ts nocheck
import {htmlToPortableText} from '@portabletext/html'
import {compileSchema, defineSchema} from '@portabletext/schema'

const schema = compileSchema(
  defineSchema({
    decorators: [{name: 'strong'}, {name: 'em'}],
    styles: [{name: 'normal'}, {name: 'h1'}, {name: 'h2'}],
    annotations: [{name: 'link'}],
    blockObjects: [{name: 'image', fields: [{name: 'src', type: 'string'}]}],
  }),
)

const blocks = htmlToPortableText(html, {schema})
```

### Default schema

The schema `htmlToPortableText` uses when no `schema` is passed is exported as `defaultSchema`. It is a compiled schema with:

- Styles: `normal`, `h1` to `h6` and `blockquote`
- Lists: `number` and `bullet`
- Decorators: `strong`, `em`, `code` and `strike-through`
- Annotations: `link` (`href`, `title`)
- Block objects: `code` (`language`, `code`), `horizontal-rule`, `image` (`src`, `alt`, `title`), `html` (`html`) and `table` (`headerRows`, `rows`)
- Inline objects: `image` (`src`, `alt`, `title`)

Pass it on to other code that needs the same schema, or spread it into `compileSchema` to extend it:

```ts nocheck
import {defaultSchema, htmlToPortableText} from '@portabletext/html'
import {compileSchema} from '@portabletext/schema'

const schema = compileSchema({
  ...defaultSchema,
  decorators: [...defaultSchema.decorators, {name: 'underline'}],
})

const blocks = htmlToPortableText(html, {schema})
```

### Custom rules

Rules give you full control over how HTML elements are converted to Portable Text. Custom rules are checked before the built-in rules - the first rule that returns a value wins.

```ts nocheck
import {htmlToPortableText} from '@portabletext/html'

const blocks = htmlToPortableText(html, {
  rules: [
    {
      deserialize(el, _next, createBlock) {
        // Convert <aside class="callout"> to a custom callout block type
        if (
          !isElement(el) ||
          el.tagName.toLowerCase() !== 'aside' ||
          !el.classList.contains('callout')
        ) {
          return undefined
        }
        return createBlock({
          _type: 'callout',
          tone: el.getAttribute('data-tone') ?? 'info',
          text: el.textContent ?? '',
        })
      },
    },
  ],
})

// `el` is a `Node`: narrow it before reading element APIs. `nodeType` works
// with any DOM implementation, including one passed through `parseHtml`.
function isElement(node: Node): node is Element {
  return node.nodeType === 1
}
```

### Whitespace handling

The `whitespaceMode` option controls how whitespace is handled during deserialization:

```ts nocheck
import {htmlToPortableText} from '@portabletext/html'

const blocks = htmlToPortableText(html, {
  whitespaceMode: 'normalize', // 'preserve' | 'remove' | 'normalize'
})
```

- `'preserve'` (default) - keep whitespace as-is
- `'remove'` - strip extra whitespace
- `'normalize'` - normalize whitespace (useful for Google Docs paste)

### HTML parsing

In the browser, `htmlToPortableText` uses the native `DOMParser`. In Node.js, you need to provide a parser:

```ts nocheck
import {htmlToPortableText} from '@portabletext/html'
import {JSDOM} from 'jsdom'

const blocks = htmlToPortableText(html, {
  parseHtml: (html) => new JSDOM(html).window.document,
})
```

### Image handling

Images require a custom matcher since there's no universal way to represent them in Portable Text. The `types.image` option receives an `ObjectMatcher` that's called for every `<img>` element:

```ts nocheck
import {htmlToPortableText, type ObjectMatcher} from '@portabletext/html'
import {compileSchema, defineSchema} from '@portabletext/schema'

const schema = compileSchema(
  defineSchema({
    blockObjects: [{name: 'image', fields: [{name: 'src', type: 'string'}]}],
    inlineObjects: [{name: 'image', fields: [{name: 'src', type: 'string'}]}],
  }),
)

const imageMatcher: ObjectMatcher<{src?: string; alt?: string}> = ({
  context,
  value,
  isInline,
}) => {
  const collection = isInline
    ? context.schema.inlineObjects
    : context.schema.blockObjects

  if (!collection.some((obj) => obj.name === 'image')) {
    return undefined
  }

  return {
    _key: context.keyGenerator(),
    _type: 'image',
    ...(value.src ? {src: value.src} : {}),
  }
}

const blocks = htmlToPortableText(html, {
  schema,
  types: {image: imageMatcher},
})
```

The matcher is called with `isInline: false` for block-level images and `isInline: true` for inline images. Return `undefined` to skip the image.

#### `buildObjectMatcher`

```ts nocheck
function buildObjectMatcher<TDefinition extends {name: string}>(
  definition: TDefinition,
): ObjectMatcher<ExtractValue<TDefinition>>
```

`buildObjectMatcher` builds an `ObjectMatcher` from an object definition. The matcher looks up `definition.name` in `context.schema.inlineObjects` when `isInline` is `true` and in `context.schema.blockObjects` otherwise, and returns `undefined` when the schema has no such object. Otherwise it returns an object with a `_key` from `context.keyGenerator()`, the schema object's name as `_type`, and only the values for fields the schema object declares. Undefined values are left out.

```ts nocheck
import {buildObjectMatcher, htmlToPortableText} from '@portabletext/html'

const imageMatcher = buildObjectMatcher({
  name: 'image',
  fields: [
    {name: 'src', type: 'string'},
    {name: 'alt', type: 'string'},
  ],
})

const blocks = htmlToPortableText(html, {
  schema,
  types: {image: imageMatcher},
})
```

With the schema above, which declares only `src` on `image`, the `alt` value is dropped.

### Code block handling

`<pre>` elements and runs of monospace paragraphs pasted from Google Docs are deserialized into a code block object via the `types.code` matcher. The default matcher resolves against the schema's `code` block object when it declares a `code` string field (the shape of the default schema's code object, and of [`@sanity/code-input`](https://www.npmjs.com/package/@sanity/code-input)). Schemas without such an object fall through to a `code`-decorated text block when the schema defines the decorator, or to plain text otherwise.

Consumers with a different shape can pass their own matcher:

```ts nocheck
import {htmlToPortableText, type ObjectMatcher} from '@portabletext/html'
import {compileSchema, defineSchema} from '@portabletext/schema'

const schema = compileSchema(
  defineSchema({
    blockObjects: [
      {
        name: 'codeSnippet',
        fields: [
          {name: 'source', type: 'string'},
          {name: 'lang', type: 'string'},
        ],
      },
    ],
  }),
)

const codeMatcher: ObjectMatcher<{
  language: string | undefined
  code: string
}> = ({context, value}) => ({
  _key: context.keyGenerator(),
  _type: 'codeSnippet',
  source: value.code,
  lang: value.language,
})

const blocks = htmlToPortableText(html, {
  schema,
  types: {code: codeMatcher},
})
```

The matcher receives `{language: string | undefined, code: string}` and returns the Portable Text Object to emit, or `undefined` to fall through to a `code`-decorated text block.

### Table flattening

The `createFlattenTableRule` helper converts tables into a flat list of blocks:

```ts nocheck
import {htmlToPortableText} from '@portabletext/html'
import {createFlattenTableRule} from '@portabletext/html/rules'

const blocks = htmlToPortableText(html, {
  rules: [
    createFlattenTableRule({
      schema,
      separator: () => ({_type: 'span', text: ': '}),
    }),
  ],
})
```

### Table deserialization

The `createTableRule` helper converts `<table>` elements into a nested table shape (`table` → `rows` → `cells` → `value`), the shape `@portabletext/plugin-table`'s `defineTable` produces:

```ts nocheck
import {htmlToPortableText} from '@portabletext/html'
import {createTableRule} from '@portabletext/html/rules'

const blocks = htmlToPortableText(html, {
  schema,
  rules: [createTableRule({schema})],
})
```

`headerRows` is set to the count of leading rows inside `<thead>`, or whose cells are all `<th>`, and omitted when there are none. Rows shorter than the widest row are padded with empty cells; `colspan`/`rowspan` are ignored, so a spanning cell contributes one cell and the padding fills the rest. Pass `containers` to match a `defineTable` call whose container names were renamed; it is role-keyed like `defineTable`'s own option, and only `type` and `arrayField` are read, so the container definitions given to `defineTable` can be passed through unchanged:

```ts nocheck
import {createTableRule} from '@portabletext/html/rules'

createTableRule({
  schema,
  containers: {
    table: {type: 'richTable', arrayField: 'tableRows'},
    row: {type: 'tableRow', arrayField: 'rowCells'},
    cell: {type: 'tableCell', arrayField: 'content'},
  },
})
```

Rows are read in the DOM's table row order, which places `<thead>` rows first and `<tfoot>` rows last regardless of where they appear in the source markup, so a `<thead>` written after `<tbody>` still counts toward `headerRows`.

### Key generation

By default, random keys are generated for each block and span. You can provide your own key generator for deterministic output:

```ts nocheck
import {htmlToPortableText} from '@portabletext/html'

let i = 0
const blocks = htmlToPortableText(html, {
  keyGenerator: () => `key${i++}`,
})
```

## Paste source support

The package includes built-in preprocessors that detect and handle paste from:

- **Google Docs** - handles inline styles, checkmark lists, and whitespace quirks
- **Microsoft Word** - handles mso-list CSS, heading styles, and list numbering
- **Word Online** - handles WACImage containers, TextRun formatting, and paragraph styles
- **Notion** - handles inline style formatting for single-block copies

These preprocessors run automatically - no configuration needed.

## License

MIT

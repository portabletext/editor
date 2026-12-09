# `@portabletext/plugin-markdown-shortcuts`

> Format as you type with Markdown shortcuts

Type `**bold**` and get bold text. Type `# ` at the start of a block and get a heading. Each prop looks up its type in your schema, so a shortcut only fires where the schema allows the formatting it adds.

## Installation

```sh
npm install @portabletext/plugin-markdown-shortcuts
```

## Usage

Place `MarkdownShortcutsPlugin` inside `EditorProvider` and give it a prop for each shortcut you want. Leave a prop out to turn that shortcut off.

```tsx
import {
  defineSchema,
  EditorProvider,
  PortableTextEditable,
} from '@portabletext/editor'
import {MarkdownShortcutsPlugin} from '@portabletext/plugin-markdown-shortcuts'

const schemaDefinition = defineSchema({
  blockObjects: [{name: 'break'}],
  annotations: [{name: 'link', fields: [{name: 'href', type: 'string'}]}],
  decorators: [
    {name: 'em'},
    {name: 'code'},
    {name: 'strike-through'},
    {name: 'strong'},
  ],
  lists: [{name: 'bullet'}, {name: 'number'}],
  styles: [
    {name: 'normal'},
    {name: 'h1'},
    {name: 'h2'},
    {name: 'h3'},
    {name: 'h4'},
    {name: 'h5'},
    {name: 'h6'},
    {name: 'blockquote'},
  ],
})

function App() {
  return (
    <EditorProvider
      initialConfig={{
        schemaDefinition,
      }}
    >
      <PortableTextEditable />
      <MarkdownShortcutsPlugin
        boldDecorator={({context}) =>
          context.schema.decorators.find((d) => d.name === 'strong')?.name
        }
        codeDecorator={({context}) =>
          context.schema.decorators.find((d) => d.name === 'code')?.name
        }
        italicDecorator={({context}) =>
          context.schema.decorators.find((d) => d.name === 'em')?.name
        }
        strikeThroughDecorator={({context}) =>
          context.schema.decorators.find((d) => d.name === 'strike-through')
            ?.name
        }
        defaultStyle={({context}) =>
          context.schema.styles.find((s) => s.name === 'normal')?.name
        }
        headingStyle={({context, props}) =>
          context.schema.styles.find((s) => s.name === `h${props.level}`)?.name
        }
        blockquoteStyle={({context}) =>
          context.schema.styles.find((s) => s.name === 'blockquote')?.name
        }
        orderedList={({context}) =>
          context.schema.lists.find((s) => s.name === 'number')?.name
        }
        unorderedList={({context}) =>
          context.schema.lists.find((s) => s.name === 'bullet')?.name
        }
        horizontalRuleObject={({context}) => {
          const schemaType = context.schema.blockObjects.find(
            (object) => object.name === 'break',
          )

          if (!schemaType) {
            return undefined
          }

          return {_type: schemaType.name}
        }}
        linkObject={({context, props}) => {
          const schemaType = context.schema.annotations.find(
            (annotation) => annotation.name === 'link',
          )
          const hrefField = schemaType?.fields.find(
            (field) => field.name === 'href' && field.type === 'string',
          )

          if (!schemaType || !hrefField) {
            return undefined
          }

          return {
            _type: schemaType.name,
            [hrefField.name]: props.href,
          }
        }}
      />
    </EditorProvider>
  )
}
```

## Look up types in the schema

Each prop reads `context.schema` and returns what the shortcut inserts. The decorator, style and list props return a name, such as `context.schema.decorators.find((d) => d.name === 'strong')?.name`. `linkObject` and `horizontalRuleObject` return an object. When the schema doesn't have the type, the prop returns `undefined` and the shortcut doesn't fire. A hardcoded `'strong'` would fire anyway and add content the schema doesn't allow.

`context.schema` is the schema at the caret, which inside a [container](../schema/README.md#containers-and-sub-schemas) may not be the top-level one. Inside a code block whose schema has no decorators, a `boldDecorator` that looks up `strong` returns `undefined`, so `**` does nothing there. Read from `context.schema` rather than a schema you captured, and the shortcuts stay correct at every level.

## Shortcuts

| Type                                          | Get                  | Prop                     |
| --------------------------------------------- | -------------------- | ------------------------ |
| `**bold**` or `__bold__`                      | bold                 | `boldDecorator`          |
| `*italic*` or `_italic_`                      | italic               | `italicDecorator`        |
| `` `code` ``                                  | code                 | `codeDecorator`          |
| `~~strike~~`                                  | strike-through       | `strikeThroughDecorator` |
| `[text](https://example.com)`                 | a link on `text`     | `linkObject`             |
| `# ` to `###### ` at the start of a block     | a heading            | `headingStyle`           |
| `> ` at the start of a block                  | a blockquote         | `blockquoteStyle`        |
| `- ` or `* ` at the start of a block          | a bullet list item   | `unorderedList`          |
| `1. ` at the start of a block                 | a numbered list item | `orderedList`            |
| `---`, `***` or `___` at the start of a block | a horizontal rule    | `horizontalRuleObject`   |

Inline shortcuts fire when you type the closing marker. Block shortcuts fire on the space after the marker, and the horizontal rule fires on its third character.

`defaultStyle` is the style that Backspace restores. Backspace at the start of a heading or blockquote turns it back into `defaultStyle`. If the block before it is empty or an object, the editor's normal Backspace handling runs first.

## When a shortcut fires

- Bold and italic use CommonMark's emphasis flanking rules. `_` and `__` don't fire inside a word, so `dataset_assets_upload_from_url` stays as typed. `2*(3+4)*5` also stays as typed.
- Inline shortcuts and links don't fire in code. Typing `` `_id` and `_type` `` gives two code spans and no italics between them. This needs `codeDecorator`.
- A shortcut doesn't span a line break.
- A link destination with spaces needs angle brackets: `[foo](<bar baz>)` links to `bar baz`, and `[foo](bar baz)` stays as typed.

A shortcut reads only what you've typed up to the caret, never the text after it. Typing `_big_` right before `world` still italicises `big`.

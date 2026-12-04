# `@portabletext/schema`

A TypeScript library for defining and compiling Portable Text schemas with full type safety and editor support.

## Installation

```bash
npm install @portabletext/schema
```

## Usage

### Define a schema

```ts
import {defineSchema} from '@portabletext/schema'

const schemaDefinition = defineSchema({
  styles: [{name: 'normal'}, {name: 'h1'}, {name: 'h2'}, {name: 'blockquote'}],
  decorators: [{name: 'strong'}, {name: 'em'}],
  annotations: [{name: 'link'}],
  lists: [{name: 'bullet'}, {name: 'numbered'}],
})
```

### Compile schema

```ts continue
import {compileSchema} from '@portabletext/schema'

const schema = compileSchema(schemaDefinition)
```

## Containers and sub-schemas

A block object can act as a _container_: one of its fields is an array whose
`of` includes a `{type: 'block'}` member, which declares the text sub-schema
allowed inside it. This is how a code block, callout, or table cell restricts
what can be typed within it.

```ts
import {defineSchema} from '@portabletext/schema'

const schemaDefinition = defineSchema({
  decorators: [{name: 'strong'}, {name: 'em'}, {name: 'code'}],
  styles: [{name: 'normal'}, {name: 'h1'}],
  blockObjects: [
    {
      name: 'code-block',
      fields: [
        {
          name: 'lines',
          type: 'array',
          of: [
            // A code line: a `code` style only, and no decorators.
            {type: 'block', styles: [{name: 'code'}], decorators: []},
          ],
        },
      ],
    },
  ],
})
```

Use `getSubSchema` to resolve what is allowed at a position inside a
container. It returns a `Schema` you can treat like any top-level one:

```ts continue
import {compileSchema, getSubSchema} from '@portabletext/schema'

const schema = compileSchema(schemaDefinition)
const codeBlock = schema.blockObjects.find((type) => type.name === 'code-block')
const lines = codeBlock?.fields.find((field) => field.name === 'lines')

if (lines?.type === 'array' && lines.of) {
  const subSchema = getSubSchema(schema, lines.of)
  // subSchema.decorators === []                 (the code line forbids decorators)
  // subSchema.styles     === [{name: 'code', ...}] (only the `code` style)
}
```

### How a nested block overrides and inherits

Each of `styles`, `decorators`, `annotations`, `lists`, and `inlineObjects`
resolves independently:

- **Declared** overrides for that property.
- **Declared empty** (`[]`) overrides to nothing, e.g. `decorators: []`
  forbids every decorator inside the container.
- **Absent** inherits from the nearest enclosing container that declares a
  block, or the root when none does.

There is no merging: a property is either declared here or taken whole from a
single source. An absent property resolves against the **nearest enclosing
container** whose block declares it, so a block nested inside a container that
restricts its own text inherits that restriction rather than the document
root. It falls back to the root only when no enclosing container declares a
block of its own (e.g. structural `table` → `row` → `cell` wrappers, where the
cell's text inherits the document). A nested block never blends multiple
ancestors; it takes exactly one inherited value. When the `of` has no
`{type: 'block'}` member at all, the container allows objects only, with no
text formatting.

### `compileContainers`

```ts
import {
  compileContainers,
  compileSchema,
  defineSchema,
} from '@portabletext/schema'

const schema = compileSchema(
  defineSchema({
    blockObjects: [
      {
        name: 'table',
        fields: [
          {
            name: 'rows',
            type: 'array',
            of: [
              {
                type: 'object',
                name: 'row',
                fields: [
                  {name: 'content', type: 'array', of: [{type: 'block'}]},
                ],
              },
            ],
          },
        ],
      },
    ],
  }),
)

const containers = compileContainers(schema, [
  {
    kind: 'container',
    type: 'table',
    arrayField: 'rows',
    of: [{kind: 'container', type: 'row', arrayField: 'content'}],
  },
])
// containers.get('table')?.field.name === 'rows'
```

`compileContainers` resolves container declarations against a schema into a
`Containers` map, keyed by type. A declaration names an object type and the
array field that holds its child nodes. Declarations nested in `of` apply only
to the children of that container. A `{kind: 'blockObject', type}` entry in
`of` makes `type` a block object among that container's children, even where a
top-level declaration makes it a container. A declaration that doesn't match
the schema is skipped with a `console.warn`, along with the declarations
nested inside it.

## Reference

### Guards

| guard                             | narrows to                                                                              |
| --------------------------------- | --------------------------------------------------------------------------------------- |
| `isTypedObject(object)`           | `TypedObject`, when `object` is a non-null object or function with a string `_type`     |
| `isTextBlock({schema}, block)`    | `PortableTextTextBlock`, when `_type` is `schema.block.name` and `children` is an array |
| `isTextBlockNode({schema}, node)` | a text block shape, when `_type` is `schema.block.name`                                 |
| `isSpan({schema}, child)`         | `PortableTextSpan`, when `_type` is `schema.span.name` and `text` is a string           |
| `isSpanNode({schema}, node)`      | a span shape, when `_type` is `schema.span.name`                                        |

`isTypedObject` takes no schema. The other guards take a `{schema}` context
with a compiled `Schema`.

`isTextBlockNode` and `isSpanNode` check `_type` only, so they also match
structurally incomplete nodes, such as a text block without `children` or a
span without `text`. Their narrowed types mark `children` and `text` as
optional, but `_key` and the remaining fields are not checked. Verify them
before relying on them in a value that may be malformed.

```ts
import {
  compileSchema,
  defineSchema,
  isSpan,
  isSpanNode,
} from '@portabletext/schema'

const schema = compileSchema(defineSchema({}))

isSpan({schema}, {_type: 'span', _key: 'k0'}) // false, `text` is missing
isSpanNode({schema}, {_type: 'span', _key: 'k0'}) // true
```

### Types

Definition types, passed to `defineSchema`:

| type                       | shape                                                                                                                |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `SchemaDefinition`         | `{block?, styles?, lists?, decorators?, annotations?, blockObjects?, inlineObjects?}`                                |
| `BaseDefinition`           | `{name, title?}`                                                                                                     |
| `StyleDefinition`          | `BaseDefinition`                                                                                                     |
| `ListDefinition`           | `BaseDefinition`                                                                                                     |
| `DecoratorDefinition`      | `BaseDefinition`                                                                                                     |
| `AnnotationDefinition`     | `BaseDefinition & {fields?}`                                                                                         |
| `BlockObjectDefinition`    | `BaseDefinition & {fields?}`                                                                                         |
| `InlineObjectDefinition`   | `BaseDefinition & {fields?}`                                                                                         |
| `FieldDefinition`          | `BaseDefinition & {type: 'array', of?}`, or `BaseDefinition & {type: 'string' \| 'number' \| 'boolean' \| 'object'}` |
| `OfDefinition`             | `BlockOfDefinition \| InlineObjectOfDefinition \| ReferenceOfDefinition`                                             |
| `BlockOfDefinition`        | `{type: 'block', name?, title?, styles?, decorators?, annotations?, lists?, inlineObjects?}`                         |
| `InlineObjectOfDefinition` | `{type: 'object', name, title?, fields}`                                                                             |
| `ReferenceOfDefinition`    | `{type, name?, title?}`, where `type` names a declared type                                                          |

`StyleDefinition`, `ListDefinition`, `DecoratorDefinition`,
`AnnotationDefinition`, `BlockObjectDefinition` and `InlineObjectDefinition`
take an optional type parameter that extends `BaseDefinition` and defaults to
it.

Compiled schema types, returned by `compileSchema`:

| type                     | shape                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `Schema`                 | `{block: {name, fields?}, span: {name}, styles, lists, decorators, annotations, blockObjects, inlineObjects}` |
| `StyleSchemaType`        | `BaseDefinition`                                                                                              |
| `ListSchemaType`         | `BaseDefinition`                                                                                              |
| `DecoratorSchemaType`    | `BaseDefinition`                                                                                              |
| `AnnotationSchemaType`   | `BaseDefinition & {fields}`                                                                                   |
| `BlockObjectSchemaType`  | `BaseDefinition & {fields}`                                                                                   |
| `InlineObjectSchemaType` | `BaseDefinition & {fields}`                                                                                   |

Portable Text node types:

| type                    | shape                                                           |
| ----------------------- | --------------------------------------------------------------- |
| `TypedObject`           | `{_type, [key: string]: unknown}`                               |
| `PortableTextBlock`     | `PortableTextTextBlock \| PortableTextObject`                   |
| `PortableTextTextBlock` | `{_type, _key, children, markDefs?, listItem?, style?, level?}` |
| `PortableTextListBlock` | `PortableTextTextBlock` with required `listItem` and `level`    |
| `PortableTextSpan`      | `{_type: 'span', _key, text, marks?}`                           |
| `PortableTextObject`    | `{_type, _key, [other: string]: unknown}`                       |
| `PortableTextChild`     | `PortableTextSpan \| PortableTextObject`                        |

`PortableTextTextBlock` takes an optional `TChild` type parameter for its
`children`, defaulting to `PortableTextSpan | PortableTextObject`.

---
'@portabletext/schema': minor
---

feat: compile container declarations with `compileContainers`

`compileContainers` resolves declarations of which object types hold child nodes, and in which array field, against a compiled schema. It returns a `Containers` map keyed by type, with each entry's resolved `field` and any declarations scoped to its children:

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
        name: 'callout',
        fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
      },
    ],
  }),
)

const containers = compileContainers(schema, [
  {kind: 'container', type: 'callout', arrayField: 'content'},
])
```

Resolution order:

- A declaration nested in a container's `of` applies to that container's children and takes precedence there over a top-level declaration of the same type.
- Top-level declarations apply everywhere else.
- When a top-level type is declared more than once, the first declaration that resolves is kept and later ones are skipped with a `console.warn`.

A declaration that doesn't match the schema is skipped with a `console.warn`, and so is a declaration of the text block type, which holds spans, not blocks. New exported types: `ContainerDeclaration`, `BlockObjectDeclaration`, `Containers`, `RegisteredContainer` and `RegisteredPositional`.

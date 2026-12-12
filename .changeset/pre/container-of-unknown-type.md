---
'@portabletext/editor': patch
---

fix: warn and skip a container's `of` entry whose type is not in the schema

A `defineBlockObject` or `defineTextBlock` entry in a container's `of` now warns and is skipped when its type isn't in the schema, the same way a nested `defineContainer` with an unknown type already is. The container and its other `of` entries are kept. Previously an unknown block object was kept without a warning and showed up in the container's `of` in `context.containers`.

```tsx
const schemaDefinition = defineSchema({
  blockObjects: [
    {
      name: 'callout',
      fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
    },
  ],
})

<NodePlugin
  nodes={[
    defineContainer({
      type: 'callout',
      arrayField: 'content',
      of: [defineBlockObject({type: 'imgae'})],
    }),
  ]}
/>
// Now warns: registerNode: type "imgae" not found in the schema (nested inside "callout"). Registration skipped.
```

---
'@portabletext/editor': patch
---

fix: render a block object or text block registered in a container's `of` instead of a global container of the same type

With these registrations, a `note` inside a callout rendered through the global `note` container, with its `body` editable, instead of through the callout's block-object `render`:

```tsx
<NodePlugin
  nodes={[
    defineContainer({
      type: 'callout',
      arrayField: 'content',
      of: [defineBlockObject({type: 'note', render: renderCompactNote})],
    }),
    defineContainer({type: 'note', arrayField: 'body'}),
  ]}
/>
```

The same applies to a `defineTextBlock({type: 'note'})` entry for a field that renames its text block to `note`: it now renders as that text block. A `'*'` block-object entry in `of` still leaves the global container in place.

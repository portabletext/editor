---
'@portabletext/editor': major
---

feat!: remove `getText` from `@portabletext/editor/traversal`

`getText` is no longer exported from `@portabletext/editor/traversal`. To get a text block's text, join the `text` of its spans:

```ts
const text = block.children
  .filter((child) => child._type === 'span')
  .map((child) => child.text)
  .join('')
```

To collect text across a subtree, walk with `getChildren` and join the spans of each text block you reach.

---
'@portabletext/traversal': minor
---

feat: add `getEnclosingContainer`

`getEnclosingContainer` gets the registered container a path sits inside, together with the `of` of the field that holds the node: the schema definitions that field accepts there. The container is the nearest ancestor registered as a container at its own position, so a container registered only inside another one is found where it applies. Text blocks and spans on the way up are skipped, so a span gets the container holding its text block. A path at the document root, a path with no registered container above it, and a path that names no node all return `undefined`:

```ts
getEnclosingContainer(snapshot, [
  {_key: 'c1'},
  'content',
  {_key: 'b2'},
  'children',
  {_key: 's2'},
])
// {of: [{type: 'block', styles: [...], ...}], path: [{_key: 'c1'}]}
```

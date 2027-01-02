---
'@portabletext/editor': patch
---

fix: apply edits at paths into nested arrays in a node's data

A remote patch, or a `set` or `unset` event, at a path that goes into an array inside an array in a node's data now changes that data, the way Sanity applies it. Previously the editor dropped it. Lookups in `@portabletext/editor/traversal`, such as `getNode`, also resolve such a path to the node that owns the data, where they returned nothing before.

With an editor whose value is `[{_type: 'image', _key: 'i0', data: {matrix: [[{text: 'foo'}]]}}]`:

```ts
editor.send({
  type: 'set',
  at: [{_key: 'i0'}, 'data', 'matrix', 0, 0, 'text'],
  value: 'bar',
})
// Now: data is {matrix: [[{text: 'bar'}]]}
// Previously: nothing changed
```

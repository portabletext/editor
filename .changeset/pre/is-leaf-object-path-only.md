---
'@portabletext/editor': major
---

fix!: take only a path in `isLeafObject`

`isLeafObject` from `@portabletext/editor/traversal` now takes a snapshot and a path, like `isBlock` and `isInline`. It looks up the node at the path itself. Drop the node argument:

```ts
// Before
isLeafObject(snapshot, node, path)
// Now
isLeafObject(snapshot, path)
```

A path that ends in data is judged as the node that owns the data, so an annotation at `[{_key: 'b1'}, 'markDefs', {_key: 'link1'}]` is no longer a leaf object, because its text block isn't one. A path that names no node returns `false`. `isLeafObject` now returns `boolean`, so it no longer narrows a node to `PortableTextObject`.

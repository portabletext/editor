---
'@portabletext/editor': patch
---

fix: return paths that name the node they came from in traversal lookups

When siblings share a `_key`, a keyed path segment names the first of them. The node lookups in `@portabletext/editor/traversal` (`getNode`, `getChildren`, `getSibling`, `getParent`, `getAncestors` and the other lookups built on them that return a node and its path) now give a later sibling with the same key its index in the path they return. Given a `blockIndexMap` built from the snapshot's value, passing that path back to `getNode` returns the same node. The first sibling with the key keeps its keyed segment. `getAnnotation` is not one of these lookups: it returns a `markDefs` path, which `getNode` resolves to the block that owns the annotation.

```ts
// value: [{_type: 'image', _key: 'd'}, {_type: 'box', _key: 'd'}]
getNode(snapshot, [1])
// Now: {node: box, path: [1]}
// Previously: {node: box, path: [{_key: 'd'}]}, a path that names the image
```

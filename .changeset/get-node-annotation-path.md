---
'@portabletext/editor': major
---

fix!: resolve data paths to the owning node in traversal lookups

The lookups in `@portabletext/editor/traversal` now resolve any path that ends in data to the node that owns the data. That covers an annotation in a text block's `markDefs`, the content of a block object that is not registered as a container, and an inline object's own array, at any depth. Previously only a primitive field such as `[{_key: 'b1'}, 'style']` resolved this way, and the others named no node. A path into a registered container's child field, or a text block's `children`, still names no node when that field is missing or not an array.

```ts
getNode(snapshot, [{_key: 'b1'}, 'markDefs', {_key: 'link1'}])
// Now: {node: b1, path: [{_key: 'b1'}]}. Previously: `undefined`.

// `callout` is not registered as a container
getNode(snapshot, [{_key: 'c1'}, 'content', {_key: 'b2'}])
// Now: {node: c1, path: [{_key: 'c1'}]}. Previously: `undefined`.
```

`getNode`, `hasNode`, `getBlock`, `getTextBlock`, `getInline`, `getContainer`, `isBlock`, `isInline`, `getChildren`, `getFirstChild`, `getLastChild` and `getSibling` now answer for the owning node where they returned `undefined`, `false` or `[]`. `getText` returns the owning node's text instead of `undefined`, and `getLeaf` descends from the owning node. `isLeafObject` judges the owning node at its own path, so a registered container given with a path into its own data is no longer a leaf object.

Operations that act on a node follow `getNode`. Given a data path, `block.set`, `block.unset`, `child.set`, `child.unset`, `delete` with `unit: 'block'` and `move.block` now act on the owning node. Previously they threw or did nothing.

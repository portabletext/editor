---
'@portabletext/editor': major
---

fix!: return no parent or ancestors when a path names no node

`getParent`, `getAncestor`, `getAncestors` and `getEnclosingBlock` from `@portabletext/editor/traversal` now return `undefined` (or `[]` for `getAncestors`) for a path that names no node: a missing key, or an index outside the array. Previously they walked up from the missing node and answered with the nodes above it.

A path that ends in data, such as an annotation in a text block's `markDefs`, now means the text block that owns it. `getParent` and `getAncestors` answer with the text block's parent and ancestors, so an annotation on a top-level text block has none. Previously they counted the text block itself as the annotation's parent. `getEnclosingBlock` still returns the text block. Every path that ends in data now resolves to its owner, so some data paths that used to resolve to nothing, such as one keyed into data below an annotation, now get the owner's enclosing block.

`getPathSubSchema` now returns the root schema for a slot that names no node inside a container, such as `[...containerPath, 'content', 0]` of an empty field, where it used to return the container's sub-schema. To get the schema of a field you are about to insert into, resolve it from the declaration of the container that owns the field.

With a document holding a text block `b1` (with a link annotation `link1`):

```ts
import {
  getAncestors,
  getEnclosingBlock,
  getParent,
} from '@portabletext/editor/traversal'

const snapshot = editor.getSnapshot()

getParent(snapshot, [{_key: 'b1'}, 'children', {_key: 'missing'}])
// Now: `undefined`. Previously: the `b1` entry.

getParent(snapshot, [0, 'children', 99])
// Now: `undefined`. Previously: the `b1` entry.

getEnclosingBlock(snapshot, [{_key: 'b1'}, 'children', {_key: 'missing'}])
// Now: `undefined`. Previously: the `b1` entry.

getParent(snapshot, [{_key: 'b1'}, 'markDefs', {_key: 'link1'}])
// Now: `undefined`. Previously: the `b1` entry.

getAncestors(snapshot, [{_key: 'b1'}, 'markDefs', {_key: 'link1'}])
// Now: `[]`. Previously: `[b1 entry]`.
```

Code that looks up the parent of a node it is about to insert, or of a node a collaborator may have removed, now gets `undefined` and needs to look up the parent from a path that exists, such as the container's own path.

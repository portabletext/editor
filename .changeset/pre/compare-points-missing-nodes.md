---
'@portabletext/editor': major
---

fix!: return `undefined` from `comparePoints` when a point names no node

`comparePoints` from `@portabletext/editor/traversal` now returns `-1 | 0 | 1 | undefined`, and `undefined` when either point names no node: a missing key, an index outside the array, or the empty path. Previously it still answered, ordering a missing key by comparing key strings and an index past the end by its number. `rangeIntersects` returns `false` for any path that names no node.

Both now order keys and indexes by where the node sits. A negative index counts from the end, and a key and an index that name the same node are the same position. A path that ends in data, such as an annotation in a text block's `markDefs`, means the node that owns it.

With a document holding text blocks `b1` and `b2` around an image `image1`:

```ts
import {comparePoints, rangeIntersects} from '@portabletext/editor/traversal'

const snapshot = editor.getSnapshot()

comparePoints(snapshot, {path: [{_key: 'missing'}], offset: 0}, {path: [{_key: 'b1'}], offset: 0})
// Now: `undefined`. Previously: `1`.

comparePoints(snapshot, {path: [-1], offset: 0}, {path: [0], offset: 0})
// Now: `1`. Previously: `-1`.

comparePoints(snapshot, {path: [{_key: 'b2'}], offset: 0}, {path: [0], offset: 0})
// Now: `1`. Previously: `0`.

rangeIntersects(snapshot, {anchor: {path: [0], offset: 0}, focus: {path: [2], offset: 0}}, [-2])
// Now: `true`. Previously: `false`.
```

Code that stores the result in a `-1 | 0 | 1` type or compares it with `<` and `>` needs to handle `undefined`.

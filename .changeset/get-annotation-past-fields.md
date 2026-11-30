---
'@portabletext/editor': patch
---

fix: return no annotation from `getAnnotation` for a path past its fields

`getAnnotation` now returns `undefined` when a keyed segment, an index or a range follows the annotation key, because such a path names a node inside the annotation that does not exist. Previously it ignored everything after the annotation key and returned the annotation. Field names after the annotation key still resolve to the annotation.

Against a document with one text block `b0` whose `markDefs` holds a link annotation `l0`:

```ts
import {getAnnotation} from '@portabletext/editor/traversal'

const snapshot = editor.getSnapshot()

getAnnotation(snapshot, [{_key: 'b0'}, 'markDefs', {_key: 'l0'}, 'missing', {_key: 'absent'}])
// Now: `undefined`. Previously: `{node: l0, path: [{_key: 'b0'}, 'markDefs', {_key: 'l0'}]}`.

getAnnotation(snapshot, [{_key: 'b0'}, 'markDefs', {_key: 'l0'}, 'href'])
// `{node: l0, path: [{_key: 'b0'}, 'markDefs', {_key: 'l0'}]}`, as before.
```

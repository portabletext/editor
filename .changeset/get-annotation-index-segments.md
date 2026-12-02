---
'@portabletext/editor': patch
---

fix: find an annotation by its index in `markDefs` with `getAnnotation`

`getAnnotation` from `@portabletext/editor/traversal` now resolves a path that names the annotation by its index in the text block's `markDefs`, like it does a path that names it by key. A negative index counts from the end. An index outside `markDefs` names nothing. The returned `path` names the annotation by its key, or by its index when an earlier annotation in the block has the same key.

With a text block `b1` whose `markDefs` hold links `l1` and `l2`:

```ts
import {getAnnotation} from '@portabletext/editor/traversal'

getAnnotation(editor.getSnapshot(), [{_key: 'b1'}, 'markDefs', -1])
// Now: {node: l2, path: [{_key: 'b1'}, 'markDefs', {_key: 'l2'}]}
// Previously: undefined
```

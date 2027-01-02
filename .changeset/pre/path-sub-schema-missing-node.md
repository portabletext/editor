---
'@portabletext/editor': major
---

fix!: return `undefined` from `getPathSubSchema` when a path names no node

`getPathSubSchema` from `@portabletext/editor/traversal` now returns `undefined` for a path that names no node: a missing key, an index outside the array, or a slot in an empty container field such as `[...containerPath, 'content', 0]`. Previously it returned the root schema, or the container's sub-schema when the missing node sat inside an existing container. A path that ends in data, such as an annotation in a text block's `markDefs`, still gets the schema of the block that owns it.

```ts
import {getPathSubSchema} from '@portabletext/editor/traversal'

getPathSubSchema(editor.getSnapshot(), [{_key: 'missing'}])
// Now: `undefined`. Previously: the root schema.
```

The return type is now `Schema | undefined`. To get the schema of a field you are about to insert into, resolve it from the declaration of the container that owns the field.

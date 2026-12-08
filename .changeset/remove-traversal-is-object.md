---
'@portabletext/editor': major
---

feat!: remove `isObject` from `@portabletext/editor/traversal`

`isObject` was an alias for `isObjectNode` from `@portabletext/schema`, which takes the schema context instead of the whole snapshot:

```ts
// Before
import {isObject} from '@portabletext/editor/traversal'
isObject(snapshot, node)

// After
import {isObjectNode} from '@portabletext/schema'
isObjectNode(snapshot.context, node)
```

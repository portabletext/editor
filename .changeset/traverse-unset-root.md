---
'@portabletext/traversal': major
---

feat!: read an unset `TraversalSnapshot` root as zero blocks

`TraversalSnapshot.context.value` is required and now accepts `undefined` for an unset field. Traversal treats an unset field as holding no blocks and leaves the value unset. `getChildren` returns `[]` for the root, and `walkPath` reports a missing block for `[0]`.

```ts
import {compileSchema} from '@portabletext/schema'
import {compileContainers, getChildren, walkPath} from '@portabletext/traversal'

const schema = compileSchema({})
const containers = compileContainers(schema, [])
const snapshot = {context: {schema, containers, value: undefined}}

getChildren(snapshot, [])
// []

walkPath(snapshot, [0])
// {status: 'missing', nodes: [], siblings: [], segmentIndex: 0}
```

Code that reads `context.value` from a `TraversalSnapshot`, or from a type derived from it such as `Parameters<typeof getChildren>[0]`, must handle `undefined`. Count blocks with `snapshot.context.value?.length ?? 0`. When you build a snapshot from a known array, write `satisfies TraversalSnapshot` instead of annotating the variable, so the array type is kept.

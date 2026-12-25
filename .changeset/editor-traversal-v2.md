---
'@portabletext/editor': major
---

feat!: accept unset fields in `@portabletext/editor/utils`

`blockOffsetsToSelection`, `blockOffsetToSpanSelectionPoint`, `spanSelectionPointToBlockOffset`, `childSelectionPointToBlockOffset`, `getBlockStartPoint` and `getBlockEndPoint` take a `TraversalSnapshot` from `@portabletext/traversal` v2, whose `context.value` can be `undefined`. On an unset field they behave as on `[]`: `blockOffsetsToSelection` returns `null` and the other five return `undefined`.

Passing an `EditorSnapshot` still works. Its `context.value` remains an array. If you derive the snapshot type from a utility, check for `undefined` before indexing `context.value`:

```ts
import {blockOffsetsToSelection} from '@portabletext/editor/utils'

type Snapshot = Parameters<typeof blockOffsetsToSelection>[0]['snapshot']

// Before: snapshot.context.value[0]?._key
const firstKey = (snapshot: Snapshot) => snapshot.context.value?.[0]?._key
```

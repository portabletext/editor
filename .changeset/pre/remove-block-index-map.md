---
'@portabletext/editor': major
---

feat!: remove `blockIndexMap` from the editor snapshot

`EditorSnapshot.blockIndexMap` is gone. Read `indexMap` instead. It is the same map:

```ts
const snapshot = editor.getSnapshot()

// Previously: snapshot.blockIndexMap.get('[_key=="b0"]')
const index = snapshot.indexMap.get('[_key=="b0"]')
```

Code that builds `EditorSnapshot` objects by hand (for example in tests) no longer sets `blockIndexMap`.

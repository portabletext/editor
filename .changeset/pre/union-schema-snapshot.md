---
'@portabletext/editor': major
---

feat!: take a snapshot in `getUnionSchema`

`getUnionSchema` from `@portabletext/editor/traversal` now takes a snapshot, like the other traversal functions, instead of a schema and a container map:

```ts
// Before
getUnionSchema(snapshot.context.schema, snapshot.context.containers)

// After
getUnionSchema(snapshot)
```

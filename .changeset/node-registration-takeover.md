---
'@portabletext/editor': patch
---

fix: let the next node registration take over when the first unmounts

When two `NodePlugin`s register the same type, the first still wins, and the second now takes over once the first unmounts instead of leaving the type unregistered. Unmounting the second, skipped registration no longer removes the first one:

```tsx
<NodePlugin nodes={[defineBlockObject({type: 'image', render: renderA})]} />
<NodePlugin nodes={[defineBlockObject({type: 'image', render: renderB})]} />
// Unmount the first plugin: images now render with `renderB`.
// Previously they fell back to the default rendering.
// Unmount the second plugin instead: images keep `renderA`.
// Previously they fell back to the default rendering.
```

Each `NodePlugin` mount counts as its own registration, even when several plugins share one node definition, so the takeover follows mount order. A `NodePlugin` that re-renders with a new `nodes` array keeps its place ahead of later registrations.

This applies to every node kind, including a registration that was rejected because the same type was already registered as another kind, such as a block object blocked by a container: it takes over once the container unmounts.

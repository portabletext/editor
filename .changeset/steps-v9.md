---
'@portabletext/steps': major
---

feat!: read every change as operations and steps, whether you receive patches or apply operations

Steps 2.0 reads a change as two things: the operations that say what changed, and the steps that say where positions went. It does this for patches you receive and for operations you apply yourself, so a caret, a selection or a comment is mapped the same way whoever made the edit. Every change is read, so you no longer have to handle an `undefined` result.

`interpretChange` is now `interpretPatches`. It takes a snapshot of the document before the change, with a compiled schema and containers next to the value, and returns `{operations, steps}`:

```ts
import {compileSchema, defineSchema} from '@portabletext/schema'
import {interpretPatches, mapPoint} from '@portabletext/steps'
import {compileContainers} from '@portabletext/traversal'

// Before
const steps = interpretChange({value}, patches)
mapPoint(steps, caret)

// Now
const schema = compileSchema(defineSchema({}))
const snapshot = {
  context: {schema, containers: compileContainers(schema, []), value},
}
const {operations, steps} = interpretPatches(snapshot, patches)
mapPoint(steps, caret)
```

A position inside a node that the change removed now maps to `null` instead of moving to the nearest position. A position inside deleted text still moves to the start of the deletion, and a range whose text is deleted so it collapses now maps to `null` too. Pass `fallback: 'nearest'` where you want the old result, for example for a caret:

```ts
// A collaborator deletes "world", the word your comment covers
mapRange(steps, comment)
// Before: a collapsed range at offset 0. Now: null

mapRange(steps, comment, {fallback: 'nearest'})
// {anchor: {path: span, offset: 0}, focus: {path: span, offset: 0}}
```

`mapRange` takes an optional `affinity` for each end, `{anchor, focus}`. By default text typed at the edges of a range stays outside it, as before, and a collapsed range such as a caret stays in front of text typed at its offset.

For edits you make yourself, `interpretOperations` gives the steps and the patches to send:

```ts
const {steps, patches} = interpretOperations(snapshot, [
  {type: 'insert.text', path: span, offset: 5, text: '!'},
])
```

`interpretChange` required an array in `value`. In Steps 2, `Snapshot` is an alias for `TraversalSnapshot`. Pass the array in `context.value`, or pass `undefined` for an unset field. Check for `undefined` before indexing `snapshot.context.value`. Both interpreters accept an insert before `[0]` on `[]` but ignore it on an unset field. To insert there, initialize the root first with `{type: 'set', path: [], value: []}`, or with a `setIfMissing` patch of the same shape.

`mapPath(steps, path)` maps a node's path and returns `null` when the node is gone. `mapOperation(steps, operation)` carries an operation through later steps and returns `[]` when what it acts on is gone, which is what an undo needs after other edits. Its `affinity` option puts inserted text before text someone else inserted at the same offset.

If you switch over step types, they are now `insert.text`, `remove.text`, `unset`, `split`, `merge` and `move`. `move.text`, `remove.node`, `move.node` and `set.key` are gone: a removed node is an `unset`, and a changed `_key` is a `move`. A `set` now replaces what it addresses, so positions inside the old value no longer carry over when the new value has the same keys or text. When a node arrives with a `_key` the document already has, the node that held the key before the change keeps it.

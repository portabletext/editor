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

A position inside content that the change removed now maps to `null` instead of moving to the nearest position. That includes a range whose text is deleted so it collapses. Pass `fallback: 'nearest'` where you want the old result, for example for a caret:

```ts
// A collaborator deletes "world", the word your comment covers
mapRange(steps, comment)
// Before: a collapsed range at offset 0. Now: null

mapRange(steps, comment, {fallback: 'nearest'})
// {anchor: {path: span, offset: 0}, focus: {path: span, offset: 0}}
```

`mapRange` takes an affinity for each end instead of always mapping inward. Both ends default to `'forward'`, so text typed at the end of a range now extends it. A comment that should keep text typed at its edges outside passes `{anchor: 'forward', focus: 'backward'}`:

```ts
// A collaborator types "!" after "world"
mapRange(steps, comment)
// Before: offsets 0 to 5. Now: offsets 0 to 6

mapRange(steps, comment, {affinity: {anchor: 'forward', focus: 'backward'}})
// offsets 0 to 5
```

Ranges are `{anchor, focus}` without the `backward` flag.

For edits you make yourself, `interpretOperations` gives the steps and the patches to send:

```ts
const {steps, patches} = interpretOperations(snapshot, [
  {type: 'insert.text', path: span, offset: 5, text: '!'},
])
```

`mapPath(steps, path)` maps a node's path and returns `null` when the node is gone. `mapOperation(steps, operation)` carries an operation through later steps and returns `[]` when what it acts on is gone, which is what an undo needs after other edits.

If you switch over step types, they are now `insert.text`, `remove.text`, `unset`, `split`, `merge` and `move`. `move.text`, `remove.node`, `move.node` and `set.key` are gone: a removed node is an `unset`, and a changed `_key` is a `move`. A `set` now replaces what it addresses, so positions inside the old value no longer carry over when the new value has the same keys or text. When a node arrives with a `_key` the document already has, the node that held the key before the change keeps it.

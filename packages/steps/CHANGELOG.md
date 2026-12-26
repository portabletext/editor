# @portabletext/steps

## 2.0.0-next.0

### Major Changes

- [#3973](https://github.com/portabletext/editor/pull/3973) [`ea7836d`](https://github.com/portabletext/editor/commit/ea7836dca215add59e708c4413239fdf51b3e5f7) Thanks [@christianhg](https://github.com/christianhg)! - feat!: read every change as operations and steps, whether you receive patches or apply operations
  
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
  
  `mapPath(steps, path)` maps a node's path and returns `null` when the node is gone. `mapOperation(steps, operation)` carries an operation through later steps and returns `[]` when what it acts on is gone, which is what an undo needs after other edits. Its `affinity` option puts inserted text before text someone else inserted at the same offset.
  
  If you switch over step types, they are now `insert.text`, `remove.text`, `unset`, `split`, `merge` and `move`. `move.text`, `remove.node`, `move.node` and `set.key` are gone: a removed node is an `unset`, and a changed `_key` is a `move`. A `set` now replaces what it addresses, so positions inside the old value no longer carry over when the new value has the same keys or text. When a node arrives with a `_key` the document already has, the node that held the key before the change keeps it.

### Patch Changes

- Updated dependencies [[`c0a8b5e`](https://github.com/portabletext/editor/commit/c0a8b5e4e5751047c3d7e77ba6d19d1813e0b028), [`5fa8cd4`](https://github.com/portabletext/editor/commit/5fa8cd4801cde6026d727e9873206b42b5792904), [`8c00802`](https://github.com/portabletext/editor/commit/8c00802706dca649f243217631231df393e58013), [`a79f6c6`](https://github.com/portabletext/editor/commit/a79f6c6d71a1053f2107545d2aba11366b5f7f27), [`172940c`](https://github.com/portabletext/editor/commit/172940c15bfd5ab050e49812607a9ce17fa2abb9), [`0de18e6`](https://github.com/portabletext/editor/commit/0de18e669c64ce4c2106aaf8d25a44c0e4da0b55), [`01972c0`](https://github.com/portabletext/editor/commit/01972c070a13bfeeb7c79818b011a90d9026aac5), [`1dde58b`](https://github.com/portabletext/editor/commit/1dde58bae9333e3838dbcc2e113ac7302ae04439), [`9dee8aa`](https://github.com/portabletext/editor/commit/9dee8aa36e4cc3095853cf54fea825e0d3732ad5), [`52621af`](https://github.com/portabletext/editor/commit/52621afef9f60fea2a9dc63d5f1cade06fe28995), [`f8004c3`](https://github.com/portabletext/editor/commit/f8004c33a48e730e074c1508ae1cb6dc693a26bb), [`6245b7a`](https://github.com/portabletext/editor/commit/6245b7aa4bd6342d691d8cc11e25857efcd6cb7f), [`ce7f880`](https://github.com/portabletext/editor/commit/ce7f880cf2e0bb98849dce73cf259175348c9353)]:
  - @portabletext/patches@4.0.1-next.0
  - @portabletext/traversal@1.2.0-next.0
  - @portabletext/schema@3.2.0-next.0

## 1.0.3

### Patch Changes

- Updated dependencies [[`58c3344`](https://github.com/portabletext/editor/commit/58c33442824699850fb90cf7cb5b779f2fffacee), [`dec49f6`](https://github.com/portabletext/editor/commit/dec49f6e3b095e870e9899153c366d7260f376d8), [`af41a64`](https://github.com/portabletext/editor/commit/af41a6411e2e873a1325ccdf9320ebb28b7bf789), [`07628e1`](https://github.com/portabletext/editor/commit/07628e1002b732b8f12a669cb4f5263dda6bbcf3)]:
  - @portabletext/traversal@1.1.0

## 1.0.2

### Patch Changes

- Updated dependencies [[`fe227d2`](https://github.com/portabletext/editor/commit/fe227d2fc048822f02543cae1201a05e2fe3a568)]:
  - @portabletext/patches@4.0.0
  - @portabletext/traversal@1.0.2

## 1.0.1

### Patch Changes

- [#3765](https://github.com/portabletext/editor/pull/3765) [`e145a79`](https://github.com/portabletext/editor/commit/e145a79ea31e4afb475daf5b8fbdf87c8254dc50) Thanks [@christianhg](https://github.com/christianhg)! - fix: use `@portabletext/traversal` for path helpers
  
  `@portabletext/steps` now depends on `@portabletext/traversal` and imports `isKeyedSegment`, `pathEquals` and `pathContains` from it instead of keeping its own copies. Behavior is unchanged.
- Updated dependencies [[`99979cf`](https://github.com/portabletext/editor/commit/99979cf5dc3c124ae210625363849418cce0ad8e), [`10d944b`](https://github.com/portabletext/editor/commit/10d944b9aca118ba71423a4fb990b5cf58513b7a)]:
  - @portabletext/patches@3.0.7
  - @portabletext/schema@3.1.2
  - @portabletext/traversal@1.0.1

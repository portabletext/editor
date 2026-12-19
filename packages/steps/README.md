# `@portabletext/steps`

> Keep carets, selections and comments in place while a Portable Text document changes under them

Comments, highlights and remote cursors point at text by position. When the document changes, those positions go stale. `@portabletext/steps` reads a change and returns steps: a list of where positions went. Map any point, range or path through the steps and it stays on the same content.

```ts
import type {Patch} from '@portabletext/patches'
import {compileSchema, defineSchema} from '@portabletext/schema'
import {interpretPatches, mapPoint, mapRange} from '@portabletext/steps'
import {compileContainers} from '@portabletext/traversal'

const schema = compileSchema(defineSchema({}))
const span = [{_key: 'b1'}, 'children', {_key: 's1'}]

// "world", with your caret at the end and a comment on the whole word
const snapshot = {
  context: {
    schema,
    containers: compileContainers(schema, []),
    value: [
      {
        _key: 'b1',
        _type: 'block',
        children: [{_key: 's1', _type: 'span', marks: [], text: 'world'}],
        markDefs: [],
      },
    ],
  },
}
const caret = {path: span, offset: 5}
const comment = {
  anchor: {path: span, offset: 0},
  focus: {path: span, offset: 5},
}

// A collaborator types "Hello " at the start
const patches: Array<Patch> = [
  {
    type: 'diffMatchPatch',
    path: [...span, 'text'],
    value: '@@ -1,5 +1,11 @@\n+Hello \n world\n',
  },
]

const {steps} = interpretPatches(snapshot, patches)

mapPoint(steps, caret)
// {path: span, offset: 11}, still after "world"

mapRange(steps, comment, {affinity: {anchor: 'forward', focus: 'backward'}})
// offsets 6 to 11, still around "world"
```

If the collaborator had deleted "world" instead, the comment has nothing left to cover. `mapRange` returns `null`, or a collapsed range where the text was when you ask for the nearest position:

```ts continue
const deletion = interpretPatches(snapshot, [
  {
    type: 'diffMatchPatch',
    path: [...span, 'text'],
    value: '@@ -1,5 +0,0 @@\n-world\n',
  },
])
mapRange(deletion.steps, comment)
// null
mapRange(deletion.steps, comment, {fallback: 'nearest'})
// {anchor: {path: span, offset: 0}, focus: {path: span, offset: 0}}
```

## You might not need this

If you edit with the Portable Text Editor, it already moves its own selection. If you only need to apply patches, use [`@portabletext/patches`](https://www.npmjs.com/package/@portabletext/patches).

## Installation

```bash
npm install @portabletext/steps
```

## Reference

### Functions

| function                                         | returns                                                                                                                  |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `interpretPatches(snapshot, patches)`            | `{operations, steps}`: the operations that reproduce the change, and its steps                                           |
| `interpretOperations(snapshot, operations)`      | `{steps, patches}`: the steps for operations you apply, and the patches to send                                          |
| `mapPoint(steps, point, {affinity?, fallback?})` | the point after the change, or `null`                                                                                    |
| `mapRange(steps, range, {affinity?, fallback?})` | the range after the change, or `null`                                                                                    |
| `mapPath(steps, path)`                           | the node's path after the change, or `null` when the node is gone                                                        |
| `mapOperation(steps, operation)`                 | the operation as it applies after the change; `[]` when what it acts on is gone; a text removal can come back as several |

`snapshot` is the document before the change: `{context: {schema, containers, value}}`, with `schema` from `compileSchema` in `@portabletext/schema` and `containers` from `compileContainers` in `@portabletext/traversal`. Call `interpretPatches` once per change, and pass the document as it was before that change. Both interpreters read the change one patch or operation at a time against the document the earlier ones left, never change their input and never create keys.

### Affinity and fallback

`affinity` decides where a point goes when text is inserted or a span is split exactly at it. `'forward'` (the default) moves with the inserted text or the second half of the split. `'backward'` stays where it was. `mapRange` takes one affinity per end, `{anchor, focus}`. A comment passes `{anchor: 'forward', focus: 'backward'}` (for a comment written left to right) so text typed at either edge stays outside it.

`fallback` decides what a point inside removed content becomes. `'none'` (the default) returns `null`. `'nearest'` moves it to the position a caret goes to: the end of the span before the removed node, or the start of the span after it. A range that covered text and collapses to one point is `null` under `'none'` and stays collapsed under `'nearest'`.

### Operations

| type          | shape                                         |
| ------------- | --------------------------------------------- |
| `insert`      | `{path, position: 'before' \| 'after', node}` |
| `set`         | `{path, value}`                               |
| `unset`       | `{path}`                                      |
| `insert.text` | `{path, offset, text}`                        |
| `remove.text` | `{path, offset, text}`                        |
| `move`        | `{from, position: 'before' \| 'after', path}` |

An `insert` or `move` names the sibling it goes before or after. Into an empty array, `path` is `[...array, 0]` with `'before'`. A `set` replaces the value it addresses: positions inside the old value don't carry over, even when the new value has the same keys or text. Setting a node's `_key` is a move to the new key.

### Steps

| type          | shape                    |
| ------------- | ------------------------ |
| `insert.text` | `{path, offset, length}` |
| `remove.text` | `{path, offset, length}` |
| `unset`       | `{path, nearest}`        |
| `split`       | `{at, to}`               |
| `merge`       | `{from, at}`             |
| `move`        | `{from, to}`             |

Steps carry no content. `split` moves the text after `at` to the start of the span at `to`. `merge` appends the span at `from` to the point `at`. `move` gives a node a new address: a block dragged to another place, or a node whose `_key` changed. Points inside a moved node keep their offset. `unset` carries `nearest`, the point a caret inside the removed node goes to, or `null` when no span is left.

Paths address nodes by `_key`. When a change brings in a node whose `_key` is already taken, the node that held the key before the change keeps it.

The public exports are `interpretPatches`, `interpretOperations`, `mapPoint`, `mapRange`, `mapPath`, `mapOperation` and the types `Operation`, `Snapshot`, `Step`, `Point`, `Range`, `Path`, `Affinity` and `Fallback`.

---
'@portabletext/editor': minor
---

feat: add the `move` operation

`Operation` gains a sixth member, `move`, for a node that changes place without changing content. `editor.on('operation')` listeners and the `operations` of a `change` event receive it for `move.block`, for deleting or typing over a selection that spans text blocks (the spans of the last block move into the first), and for inserting a block object inside a text block (the spans after the insertion point move into a new text block):

```ts
editor.on('operation', ({operation}) => {
  if (operation.type === 'move') {
    // {type: 'move', from: [{_key: 'b1'}], position: 'after', path: [{_key: 'b2'}]}
  }
})
```

`from` is the node's path and `path` is the sibling it goes before or after, with `position` `'before'` or `'after'`. Index `0` of an empty array is a valid `'before'` anchor, as it is for `insert`. Both paths address the document as it was before the move, and listeners receive them keyed: a numeric segment you send arrives as the `_key` of the node it names, except for a node without a `_key`. The node keeps its `_key`. Exhaustive switches over `operation.type` gain a case.

The `patches` of a local `change` express a move as an `unset` of the node followed by an `insert` of it, so the patches of those last two actions change: each moved span is now its own `unset` and `insert`, the new text block is inserted empty before its spans, and the emptied text block is unset after its spans have moved. The resulting value is the same.

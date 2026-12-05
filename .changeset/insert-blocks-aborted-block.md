---
'@portabletext/editor': patch
---

fix: keep the blocks of `insert.blocks` together when a Behavior aborts one of them

When a Behavior aborts the `insert.block` event of one block, the blocks after it now land right after the last block that was inserted, or at the original insert point when none was. Previously they could land at the end of the document:

```ts
// The editor starts with the text blocks `foo` (key `b0`, span `s0`) and `bar`.
editor.registerBehavior({
  behavior: defineBehavior({
    on: 'insert.block',
    guard: ({snapshot, event}) =>
      isTextBlock(snapshot.context, event.block) &&
      getTextBlockText(event.block) === 'x2',
    actions: [],
  }),
})

const endOfFoo = {path: [{_key: 'b0'}, 'children', {_key: 's0'}], offset: 3}

editor.send({
  type: 'insert.blocks',
  placement: 'after',
  at: {anchor: endOfFoo, focus: endOfFoo},
  blocks: ['x1', 'x2', 'x3'].map((text) => ({
    _type: 'block',
    children: [{_type: 'span', text}],
  })),
})
// Now: foo, x1, x3, bar
// Previously: foo, x1, bar, x3
```

When the final block is aborted, the caret (with `select: 'end'`, the default) lands at the end of the last block that was inserted, where it previously stayed put. With `placement: 'auto'` in the middle of a text block, the text after the insert point now follows the last block that was inserted, where it could previously end up in the block the selection was in. With `placement: 'auto'` over a selection made left to right across blocks, the inserted blocks now stay together ahead of the rest of the document, where the block after the selection could previously land between them.

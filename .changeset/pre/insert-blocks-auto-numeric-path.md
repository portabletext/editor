---
'@portabletext/editor': patch
---

fix: stop repeating the text before the insert point when `insert.blocks` with `placement: 'auto'` gets a numeric `at`

Inserting blocks in the middle of a text block with `placement: 'auto'` and an `at` that uses numeric path segments now moves only the text after the insert point behind the inserted blocks. Previously the whole text of the block was copied there. Starting from a text block `foo`:

```ts
const point = {path: [0, 'children', 0], offset: 1}

editor.send({
  type: 'insert.blocks',
  placement: 'auto',
  at: {anchor: point, focus: point},
  blocks: ['x1', 'x2'].map((text) => ({
    _type: 'block',
    children: [{_type: 'span', text}],
  })),
})
// Now: fx1, x2oo
// Previously: fx1, x2foo
```

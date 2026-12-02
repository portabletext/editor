---
'@portabletext/editor': patch
---

fix: move the caret like a collaborator's delete when a `set` removes its block

When a `set` replaces the blocks at the root or in a container's content and leaves out the block the caret is in, the caret now moves where a collaborator's delete of that block would put it: the start of the next block, or the end of the previous block when the removed block was the last one. A range with one end in a removed block keeps its other end. Previously the caret could land at the end of the next block, so typing went to the wrong place:

```ts
// Blocks "foo", "bar" and "baz", caret in "foo"
editor.send({type: 'set', at: [], value: [barBlock, bazBlock]})
editor.send({type: 'insert.text', text: 'x'})
// Now: "xbar". Previously: "barx"
```

---
'@portabletext/editor': patch
---

fix: keep a key pointing at the first block that has it after a later block takes it

When a block takes an earlier sibling's `_key`, a path with that key still names the earlier block, the first one that has it. Such a value exists until the editor normalizes it, for example between the actions of one behavior. Previously the path moved to the block that had just taken the key, so a following action addressed the wrong block:

```tsx
// Text blocks a, b and c, each with one span (a1 in a, c1 in c)
defineBehavior({
  on: 'custom.rename and bold',
  actions: [
    () => [
      // block b takes block a's key
      execute({type: 'block.set', at: [{_key: 'b'}], props: {_key: 'a'}}),
      execute({
        type: 'decorator.add',
        decorator: 'strong',
        at: {
          anchor: {path: [{_key: 'a'}, 'children', {_key: 'a1'}], offset: 0},
          focus: {path: [{_key: 'c'}, 'children', {_key: 'c1'}], offset: 3},
        },
      }),
    ],
  ],
})
// Previously: b and c were bold, a was not
```

Paths also keep naming the first block with a key when a block with a repeated key is inserted, removed, given a new key or has its content replaced.

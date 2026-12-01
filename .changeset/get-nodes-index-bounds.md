---
'@portabletext/editor': patch
---

fix: include every node in a range when a node in it repeats a sibling's key

Adding and removing decorators and annotations over a range, and the `getSelectedBlocks`, `getSelectedChildren` and `getSelectedTextBlocks` selectors, now reach every node between the range's start and end when one of them shares its `_key` with an earlier sibling. Such a value exists until the editor normalizes it, for example between the actions of one behavior. Previously the node with the repeated key, and its children, were skipped:

```tsx
// Text blocks z, a, b and c, each with one span (a1 in a, c1 in c)
defineBehavior({
  on: 'custom.rename and bold',
  actions: [
    () => [
      // block b takes block z's key
      execute({type: 'block.set', at: [{_key: 'b'}], props: {_key: 'z'}}),
      execute({
        type: 'decorator.add',
        decorator: 'strong',
        at: {
          anchor: {path: [{_key: 'a'}, 'children', {_key: 'a1'}], offset: 0},
          focus: {path: [{_key: 'c'}, 'children', {_key: 'c1'}], offset: 1},
        },
      }),
    ],
  ],
})
// Previously: a and c were bold, b was not
```

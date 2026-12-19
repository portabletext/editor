---
'@portabletext/editor': patch
---

fix: rebase undo and redo only against remote patches that changed the value

Undo after a remote patch that changed nothing, such as a stale `diffMatchPatch` whose hunks don't match the current text, now undoes the local edit. Previously the edit could stay in place:

```ts
// The span reads 'foobar', and the user types 'x' at the end
editor.send({
  type: 'apply',
  patches: [diffMatchPatch('bazbazbaz', 'qbazbazbaz', textPath)],
})
editor.send({type: 'history.undo'})
// Previously the span still read 'foobarx'. It now reads 'foobar'
```

A remote whole-value `unset` still clears the undo and redo stacks.

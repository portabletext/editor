---
'@portabletext/editor': minor
---

feat: carry the document value on every change

Every `change` event carries `value`: the document your host holds after the change. That is the initial value with every incoming `apply` patch and every local change's `patches` applied, in order. `undefined` means the field is absent; an empty array remains an empty array.

```ts
editor.on('change', (event) => {
  renderPreview(event.value)
})
```

A remote change's `value` holds the collaborator's patches as they arrived, so it can contain entries the editor then removes or repairs. The local change that follows carries the repaired document. Unchanged blocks keep their object identity, and later edits do not mutate an emitted value. Read `event.value` for the document your host holds. `editor.getSnapshot().context.value` can also include the empty paragraph the editor shows in an empty field.

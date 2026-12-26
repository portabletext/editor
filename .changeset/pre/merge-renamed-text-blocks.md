---
'@portabletext/editor': patch
---

fix: merge text blocks when deleting across them in a field that renames its text block

Deleting a selection that spans two text blocks in an array field whose text block has its own `name` now joins them into one block, as it already did without `name`.

- Backspace from offset 1 in `foo` to offset 1 in `bar`: was two blocks `f` and `ar`, now one block `far`

---
'@portabletext/editor': patch
---

fix: keep text inserted right after the last block is deleted

A custom behavior that raises `delete.block` for the only block and then `insert.text` lost the text.

- `delete.block` then `insert.text` with `bar`: was an empty text block, now a text block holding `bar`

In an empty editor, a behavior that forwards `insert.text` now sees the event twice: once before the text block is created and once after.

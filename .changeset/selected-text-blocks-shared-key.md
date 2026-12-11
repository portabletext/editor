---
'@portabletext/editor': patch
---

fix: return all selected text blocks when containers reuse a block key

`getSelectedTextBlocks` returned only the first block when a selection started and ended in blocks from different containers that shared a `_key`.

- Selection from `c1.content[p1]` to `c2.content[p1]`: was only the first block, now both blocks

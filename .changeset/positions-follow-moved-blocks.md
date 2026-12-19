---
'@portabletext/editor': patch
---

fix: keep decorations and the caret on their text when a block is moved or split

Moving a block with `move.block`, `move.block up` or `move.block down` no longer ends the decorations inside it: a registered decoration stays on the same text and `onMapped` is not called. Moving a block with the caret in it into a container keeps the caret at the same place in the moved block, so typing afterwards goes there instead of into a neighbouring block. Inserting a block object between two spans keeps a decoration in the span after it on that span in the new text block.

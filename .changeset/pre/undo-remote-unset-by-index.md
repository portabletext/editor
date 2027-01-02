---
'@portabletext/editor': patch
---

fix: record remote patches with keyed paths for undo and redo

Undoing a local edit no longer changes a block a collaborator put in place of the edited one. If you typed in a block and a collaborator then removed it by index (`{type: 'unset', path: [1]}`) and inserted a new block with the same `_key`, undo removed characters from the collaborator's new text. Undo now skips edits to blocks a collaborator removed, whether the patch names the block by key or by a non-negative index.

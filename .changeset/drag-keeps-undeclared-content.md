---
'@portabletext/editor': patch
---

fix: keep what the schema does not declare when a block is dragged inside the editor

Dragging a whole block, block object or container and dropping it before or after another block now moves the block the document holds, so fields, styles, list values, marks, annotations and inline objects the schema does not declare survive the move. Such a drop no longer raises `insert.blocks` or `insert.block`, so a Behavior watching for one should listen for `drag.drop` instead.

Dropping a block into the middle of a text block still splits that block through `insert.blocks`, and still loses what the schema does not declare.

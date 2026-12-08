---
'@portabletext/editor': patch
---

fix: keep content the schema doesn't declare when Backspace or Delete merges blocks

Merging two text blocks with Backspace or Delete used to drop values the schema doesn't declare from the text that moves into the first block: decorators, custom fields on spans, inline objects and annotations, and annotations or inline objects of undeclared types. The merged block now keeps them.

Backspace and Delete no longer raise `insert.block` when they merge blocks. A Behavior that should react to the merge can listen to `delete.backward` or `delete.forward` instead.

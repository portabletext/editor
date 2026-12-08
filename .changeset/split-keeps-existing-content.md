---
'@portabletext/editor': patch
---

fix: keep content the schema doesn't declare when Enter splits a block

Pressing Enter in the middle of a text block used to drop values the schema doesn't declare from the new block: styles, list types, decorators, custom fields, and annotations or inline objects of undeclared types. The new block now keeps them.

Enter no longer raises `insert.block` for the new block. A Behavior that should react when Enter splits a block can listen to `insert.break` or `split` instead.

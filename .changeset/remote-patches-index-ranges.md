---
'@portabletext/editor': patch
---

fix: apply remote `set` and `insert` patches at an index range

A remote `set` or `insert` whose path holds an index range, such as `[[1, 3]]` or `[[1, '']]`, now changes each item the range covers. Previously the editor dropped such a patch at the top level, and inside a block object's array field a `set` replaced the whole array while an `insert` logged an error and changed nothing.

A remote `unset` at a reversed range such as `[[3, 1]]` now copies the items between the bounds back in at the start bound, and the editor renames the copies that would otherwise share a `_key` with their original.

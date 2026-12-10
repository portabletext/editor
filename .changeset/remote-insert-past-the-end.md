---
'@portabletext/editor': patch
---

fix: leave the value unchanged on a remote `insert` past the end of an array

A remote `insert` patch whose path ends in an index with no item at it, such as `[3]` on an array of three blocks, now leaves the value unchanged instead of adding its items at the end, with position `before`, `after` and `replace` alike. With `after` it also no longer logs an error. Paths that address the item by `_key` are unaffected.

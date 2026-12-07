---
'@portabletext/editor': patch
---

fix: use `@portabletext/traversal` for the editor's traversal lookups

`@portabletext/editor` now depends on `@portabletext/traversal`, and the lookups exported from `@portabletext/editor/traversal` (`getNode`, `getParent`, `getSibling`, `comparePoints` and the rest) are the ones from `@portabletext/traversal`. Their snapshot parameter is `@portabletext/traversal`'s `TraversalSnapshot`, where `indexMap` is optional, so a snapshot built without an `indexMap` now type-checks. `isObject` still comes from the editor.

---
'@portabletext/plugin-table': patch
---

fix: import the table plugin's traversal lookups from `@portabletext/traversal`

`@portabletext/plugin-table` now depends on `@portabletext/traversal` and imports its traversal lookups from it, not from `@portabletext/editor/traversal`, which editor 9 removes. Behavior is unchanged.

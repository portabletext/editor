---
'@portabletext/plugin-list-index': patch
---

fix: import `getContainerChildren` from `@portabletext/traversal`

`@portabletext/plugin-list-index` now depends on `@portabletext/traversal` and imports `getContainerChildren` from it, not from `@portabletext/editor/traversal`, which editor 9 removes. Behavior is unchanged.

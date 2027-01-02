---
'@portabletext/toolbar': patch
---

fix: import `getUnionSchema` from `@portabletext/traversal`

`@portabletext/toolbar` now depends on `@portabletext/traversal` and imports `getUnionSchema` from it, not from `@portabletext/editor/traversal`, which editor 9 removes. Behavior is unchanged.

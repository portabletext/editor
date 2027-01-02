---
'@portabletext/plugin-typography': patch
---

fix: import the typography guard's `getPathSubSchema` from `@portabletext/traversal`

`@portabletext/plugin-typography` now depends on `@portabletext/traversal` and imports `getPathSubSchema` from it, not from `@portabletext/editor/traversal`, which editor 9 removes. Behavior is unchanged.

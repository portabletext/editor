---
'@portabletext/plugin-markdown-shortcuts': patch
---

fix: import `getPathSubSchema` and `getSibling` from `@portabletext/traversal`

`@portabletext/plugin-markdown-shortcuts` now depends on `@portabletext/traversal` and imports `getPathSubSchema` and `getSibling` from it, not from `@portabletext/editor/traversal`, which editor 9 removes. Behavior is unchanged.

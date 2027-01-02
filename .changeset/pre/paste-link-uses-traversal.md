---
'@portabletext/plugin-paste-link': patch
---

fix: import the paste link plugin's `getPathSubSchema` from `@portabletext/traversal`

`@portabletext/plugin-paste-link` now depends on `@portabletext/traversal` and imports `getPathSubSchema` from it, not from `@portabletext/editor/traversal`, which editor 9 removes. Behavior is unchanged.

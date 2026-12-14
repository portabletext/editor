---
'@portabletext/plugin-character-pair-decorator': patch
---

fix: import the character pair rule's `getPathSubSchema` from `@portabletext/traversal`

`@portabletext/plugin-character-pair-decorator` now depends on `@portabletext/traversal` and imports `getPathSubSchema` from it, not from `@portabletext/editor/traversal`, which editor 9 removes. Behavior is unchanged.

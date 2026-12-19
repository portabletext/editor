---
'@portabletext/plugin-input-rule': patch
---

fix: import the stock ticker rule's `getPathSubSchema` from `@portabletext/traversal`

`@portabletext/plugin-input-rule` now depends on `@portabletext/traversal` and imports `getPathSubSchema` from it, not from `@portabletext/editor/traversal`, which editor 9 removes. Behavior is unchanged.

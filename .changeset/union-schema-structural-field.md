---
'@portabletext/traversal': patch
'@portabletext/editor': patch
---

fix: leave structural fields out of `getUnionSchema` when the root block is renamed

With a renamed root block, such as `defineSchema({block: {name: 'text'}})`, a container field holding `{type: 'text'}` as an object was counted as a place where text is edited, so its block objects joined the union. `getUnionSchema` now counts only fields that declare a `{type: 'block'}` member.

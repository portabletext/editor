---
'@portabletext/traversal': patch
---

fix: leave structural fields out of `getUnionSchema` when the root block is renamed

With a renamed root block, such as `defineSchema({block: {name: 'text'}})`, `getUnionSchema` now leaves out a container field that holds `{type: 'text'}` only as an object member, so that field's block objects are not added to the union. Only fields that declare a `{type: 'block'}` member add to it.

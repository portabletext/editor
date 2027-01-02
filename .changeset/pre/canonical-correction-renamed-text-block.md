---
'@portabletext/editor': patch
---

fix: canonicalize text blocks by the name their container field gives them

A container field can accept text blocks under its own name with an `of` member such as `{type: 'block', name: 'paragraph'}`. An edit inside one of those blocks now tidies it the way it tidies a root `block`: a missing `style` gets the field's default style and a missing `markDefs` gets `[]`, adjacent spans carrying the same marks merge, empty spans drop their annotations, and duplicate or unused `markDefs` are pruned.

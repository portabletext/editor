---
'@portabletext/editor': patch
---

fix: remove non-object entries in a text block a container field renames

A `null` or other non-object entry in the `children` or `markDefs` of a text block renamed by a container field's `of` (for example `{type: 'block', name: 'paragraph'}`) is now removed with an `unset` patch, as it already is for text blocks at the root.

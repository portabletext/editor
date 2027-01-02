---
'@portabletext/editor': patch
---

fix: classify text blocks a container field renames in the selection selectors

The selection selectors treated a field-renamed text block (`{type: 'block', name: 'paragraph'}`) as a block object instead of a text block.

- Caret in a `paragraph`: was `undefined`/`[]` and a block object, now a text block
- Expanded range over a partial link in it: was active, now inactive
- Toggling off its style or list: was no change, now removed
- A `block` in that field: was a text block, now a block object

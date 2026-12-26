---
'@portabletext/editor': patch
---

fix: `getSelectedValue` slices renamed text blocks inside containers

When a container field renames its text block (`{type: 'block', name: 'paragraph'}` in its `of`), a selection inside that block now returns only the selected text, as it does for a root text block. Before, the whole block was returned.

---
'@portabletext/editor': patch
---

fix: render a root-named block as a block object inside a field that renames the text block

In a container field with `of: [{type: 'block', name: 'paragraph'}]`, only `paragraph` is a text block. A node there that still carries the root `block` name now renders as a block object instead of as editable text, matching the field's schema. Fields with a plain `{type: 'block'}`, and the document root, are unchanged.

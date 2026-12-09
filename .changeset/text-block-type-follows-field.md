---
'@portabletext/traversal': patch
'@portabletext/editor': patch
---

fix: treat only the names a container field declares as text blocks inside it

In a field with `of: [{type: 'block', name: 'paragraph'}]`, only `paragraph` is a text block now, matching `getSubSchema`. A node that still carries the root `block` name there is an object, so `getTextBlock` returns `undefined` for it and `getChildren` returns `[]`, and the editor renders it as a block object rather than as editable text. A field that declares no `{type: 'block'}` member holds no text blocks. Fields with a plain `{type: 'block'}`, and the document root, are unchanged.

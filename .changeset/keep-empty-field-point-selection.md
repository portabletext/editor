---
'@portabletext/editor': patch
---

fix: keep a selection placed at an empty field

Selecting an empty root (`{path: [], offset: 0}`) or an empty container field (`{path: [{_key: 'c1'}, 'content'], offset: 0}`) now keeps that selection instead of clearing it or normalizing a block into the field. Moving selection out of or into a root field point, undoing or redoing a history step that carries one, and reading `PortableTextEditor.focusBlock` there no longer throw.

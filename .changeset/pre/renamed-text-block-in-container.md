---
'@portabletext/editor': patch
---

fix: edit text blocks that a container field renames

A container field can accept text blocks under its own name with an `of` member such as `{type: 'block', name: 'paragraph'}`. Those blocks now render and edit as text blocks: typing, `insert.text`, select-all delete and a remote `diffMatchPatch` on their spans change them, and they get the empty span a caret needs after a trailing inline object or in place of emptied children. Previously they rendered as block objects and these edits did nothing. Splitting, merging, `insert.block`, pasting, decorators, annotations and the text-block selectors don't support them yet.

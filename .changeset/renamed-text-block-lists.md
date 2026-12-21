---
'@portabletext/editor': patch
---

fix: list items in a field that renames its text block behave as lists

In a container field such as `{type: 'block', name: 'paragraph', lists: [...]}`, list items were treated as plain text blocks.

- Tab / Shift+Tab on a list item: was nothing, now changes its level.
- Backspace at the start of a block after an empty list item: was nothing, now merges into that list item.
- Delete from the start of one list item into another: was the second item's list type and level kept, now the first item's.
- Inserting list blocks after a list item: was they kept their own level and list type, now they take the list item's level offset (keeping their relative levels), and the list type of the list item at their level when it isn't empty.
- `PortableTextEditor.hasListStyle` on a list item: was `false`, now `true`.

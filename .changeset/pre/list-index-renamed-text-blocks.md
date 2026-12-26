---
'@portabletext/plugin-list-index': patch
---

fix: number list items in a field that renames the text block

List items inside a container field whose `of` renames the text block, such as `{type: 'block', name: 'paragraph'}`, now get list numbers. Before, `useListIndex` returned `undefined` for them, so a numbered list in such a field showed no numbers.

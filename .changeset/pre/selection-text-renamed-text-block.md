---
'@portabletext/editor': patch
---

fix: read the text of text blocks that a container field renames

`getSelectionText`, `getBlockTextBefore` and `getBlockTextAfter` ignored the text inside a text block that its container field renames, for example `{type: 'block', name: 'paragraph'}`, so they returned an empty string there. They now return the text, the same as for a field that doesn't rename the text block.

- `getSelectionText` in a renamed text block: was `''`, now the selected text
- `getBlockTextBefore` / `getBlockTextAfter` in a renamed text block: was `''`, now the text before / after the caret

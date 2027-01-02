---
'@portabletext/plugin-markdown-shortcuts': patch
---

fix: clear the style on Backspace after a renamed text block

In a field whose `of` renames the text block, such as `{type: 'block', name: 'paragraph'}`, Backspace at the start of a styled block now resets its style when the block before it has text, as it does at the root. Before, the block before it was not recognised as a text block, so Backspace merged the two blocks instead.

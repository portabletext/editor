---
'@portabletext/editor': patch
---

fix: edit a text block a container field renames with the keyboard and the block events

A text block a field renames with `{type: 'block', name: 'paragraph'}` could be read but not edited: arrow keys left the caret where it was, Backspace and Delete left the text alone, Backspace at the start of a `paragraph` and Delete at the end of one did not merge it with its neighbour, and `style.toggle` and `list item.toggle` set nothing. All of those now work there as they do in a root `block`. A merge keeps the annotations of the block it folds in, Delete in an empty renamed list item merges the next block into it and keeps the bullet, and Delete in an empty `paragraph` removes it and puts the caret at the start of the next one.

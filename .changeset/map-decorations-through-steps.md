---
'@portabletext/editor': patch
---

fix: map range decorations once per change with `@portabletext/steps`

Comments, highlights and remote carets drawn with `rangeDecorations` or `editor.registerDecorations` now stay on their text when a collaborator splits, merges or moves a block. Before, a decoration inside a block split by remote patches could be cut short at the split, and undoing a merge could drop a decoration that covered the second block. Ranges are also kept across tables and block objects: a highlight that runs through an image or into a table cell follows typing on either side, and a text block moved between its edges is drawn as part of it. A block move, at the root or inside a container such as a table cell, that carries one end of a decoration past the other removes the decoration.

A decoration whose `selection` is `null` no longer calls `onMoved`, and a registered decoration that an edit leaves where it was no longer reports a mapping to `onMapped`. Changing a field on a block that holds a decoration's ends, such as its style or an annotation in its `markDefs`, no longer reports a mapping with `contentTouched: true`.

---
'@portabletext/plugin-dnd': patch
---

fix(plugin-dnd): write drop position keys in the editor's path format

`useDropPosition` no longer mixes up an array index with a field of the same name: a path with the index `2` no longer reports the drop position of a block whose path has a field named `"2"` in the same place. Drop positions for keyed paths, including blocks inside a field named `true`, `false` or `null`, are found as before.

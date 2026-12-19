---
'@portabletext/plugin-list-index': patch
---

fix(plugin-list-index): write list index keys in the editor's path format

`useListIndex` no longer mixes up an array index with a field of the same name: a path with the index `2` no longer returns the list number of a block whose path has a field named `"2"` in the same place. List numbers for keyed paths, including blocks inside a field named `true`, `false` or `null`, are unchanged.

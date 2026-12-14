---
'@portabletext/steps': minor
---

feat: read `set` and `unset` of a span's text, a node's children and a key

Previously `interpretChange` returned `undefined` for four edits, leaving every point `null`.

- Span text `set`/`unset`: was caret lost, now clamped (`'foobarbaz'` at offset 6 set to `'foo'` gives 3, unset/`null` gives 0).
- Replacing children wholesale (root, text block, or declared container like a table cell): was caret lost, now surviving span keys keep their point (clamped if shorter) and vanished text carries to spans holding it.
- Array `set` dropping a node: was caret lost, now its points move like `unset`.
- Setting `_key` on a node inside a declared container, such as a table cell: was caret lost, now points follow the new key. An empty or duplicate key still returns `undefined`.

Several of these in one change are read in order. Mixing with another patch still returns `undefined`.

One of these changes that moves no point, such as setting a span's text to the text it already has, now returns `[]` instead of `undefined`.
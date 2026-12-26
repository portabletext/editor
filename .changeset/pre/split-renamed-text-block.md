---
'@portabletext/editor': patch
---

fix: split and break text blocks in a field that renames its text block

In a container field declared as `{type: 'block', name: 'paragraph'}`, Enter did not behave as it does in a field that keeps the default name.

- Enter at the end, at the start, or at the end of a list item: was nothing, now adds a `paragraph` after or before it, keeping the list item and level.
- Enter after the `f` of `foo`: was `oo` and `oo`, now `f` and `oo`.
- Enter then Backspace: was `oooo`, now `foo`.
- Enter over a selected `bar` in `foobarbaz`: was `foobaz`, now `foo` and `baz`.

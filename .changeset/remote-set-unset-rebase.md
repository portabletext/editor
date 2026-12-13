---
'@portabletext/editor': patch
---

fix: rebase undo and redo onto a remote `set` or `unset` at any path

When a collaborator replaces content you have edited, undo leaves their value alone instead of replaying your step onto it. A remote `set` or `unset` replaces everything under its path for undo and redo too: a step left with nothing to undo is skipped, so the next press undoes the step before it.

- Type `x` after `foo`, receive `set` of `barbaz` at the root, then undo: was `baraz`, now `barbaz`.
- Set a block object's `title` to `baz`, receive `set` of `bar` on that field, then undo: was `foo` (the value before your edit), now `bar`.
- Edit text in a block, receive `set` of that whole block as `barbaz`, then undo: was `baraz`, now `barbaz`.
- Set `title` on two block objects, receive `set` of `baz` on the second, then undo: was `foobaz` and `bar` (your undo overwrote the received value), now `foo` and `baz`.

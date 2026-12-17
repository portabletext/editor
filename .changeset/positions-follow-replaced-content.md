---
'@portabletext/editor': patch
---

fix: move the caret and end range decorations when a remote patch replaces the text under them

When a remote patch replaces a span's text, a whole block, or a block's children with a `set`, the editor now treats the old content as gone. The caret lands at the end of the new text for a span text `set`, on the nearest span for a replaced block, and at the start of the first new span for replaced children, instead of being clamped onto the new content. A range decoration on replaced content now reports `newSelection: null` to `onMoved` (and `newRange: null` to `onMapped` for registered decorations), even when the new text happens to equal the old. A remote patch that renames a block's `_key` now keeps the caret and decorations in the renamed block. Deleting all the text a range decoration covers now reports it as gone (`newSelection: null`) instead of moving it to a collapsed range.

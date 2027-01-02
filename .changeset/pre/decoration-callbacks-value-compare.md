---
'@portabletext/editor': patch
---

fix: only call `onMapped` and `onMoved` when a decoration moves or its content changes

An edit that leaves a range decoration where it was, such as deleting text that starts right at its end, no longer calls `registerDecorations`' `onMapped` or a `rangeDecorations` entry's `onMoved` with an unchanged range.

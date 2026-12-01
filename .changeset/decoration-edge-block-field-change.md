---
'@portabletext/editor': patch
---

fix: ignore field changes on the block that holds a range decoration's edge

Changing a field such as `style` or `markDefs` on the block that holds a range decoration's start or end span no longer reports `contentTouched: true` to `registerDecorations`' `onMapped`. Previously the answer depended on how the field name sorted against `children`, so the same edit counted on one end of the range and not the other. Changing the text or a span's marks inside the range, or any field on a block between the range's ends or on a block that is itself an end of the range, still counts.

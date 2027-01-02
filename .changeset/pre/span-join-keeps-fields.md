---
'@portabletext/editor': patch
---

fix: keep custom fields on spans when the editor joins spans with the same marks

When an edit left two spans with the same marks next to each other, the editor joined them and dropped the second span's custom fields. Now it only joins them when their custom fields match, so spans with different custom fields stay separate.

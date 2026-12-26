---
'@portabletext/editor': patch
---

fix: `getSelectedChildren` and `getSelectedSpans` tell apart spans that share a key in different blocks

A selection across blocks whose children reuse the same `_key` now returns every child it touches. Before, the span it ended in or the span it started in could be dropped.

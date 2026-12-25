---
'@portabletext/editor': patch
---

fix: keep a range decoration given by index on the node it named

A range decoration whose selection uses a block or child index now paints only the node it names, where before it painted every child of the block. It also stays on that node when content is inserted or removed before it.

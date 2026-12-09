---
'@portabletext/plugin-markdown-shortcuts': patch
---

fix: keep the link shortcut from firing across a line break

The link text now stops at a line break, like the other shortcuts. Typing `[foo`, a soft break and `bar](baz)` now stays as typed. Before, it added a link to `foo` and `bar` across the break.

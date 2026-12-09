---
'@portabletext/plugin-markdown-shortcuts': patch
---

fix: only accept a link destination with spaces inside `<…>`

The link shortcut follows CommonMark for the destination. Typing `[foo](bar baz)` now stays as typed. Before, it added a link to `bar baz`. A destination with spaces still works when wrapped in angle brackets: `[foo](<bar baz>)` links to `bar baz`.

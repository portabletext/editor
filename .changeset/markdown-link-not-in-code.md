---
'@portabletext/plugin-markdown-shortcuts': patch
---

fix: keep the `MarkdownShortcutsPlugin` link shortcut from firing in code

When the `codeDecorator` prop is set, typing `[text](href)` no longer adds a link when the caret, the `[` or the `](href)` is in code. Code inside the link text still gets linked.

---
'@portabletext/editor': patch
---

fix: use the latest selection for keyboard shortcuts, editing and clipboard actions

Select `foo` in `foobar` with Shift+ArrowRight and immediately press Ctrl+B or Cmd+B. The editor now bolds all of `foo` instead of just `f` or `fo`. Copy, cut, paste, Backspace and starting an IME composition also use the text or caret you just selected.

---
'@portabletext/plugin-character-pair-decorator': patch
'@portabletext/plugin-markdown-shortcuts': patch
---

fix: decorate a character pair only where CommonMark flanking rules allow emphasis

Typing `dataset_assets_upload_from_url` no longer italicises `assets` and `from`, and typing `my_var and other_var` no longer italicises `var and other`. Both now stay as typed. A pair now decorates only where CommonMark would read it as emphasis:

- An `_` pair only opens after whitespace, punctuation or the start of the block, so `_` and `__` never decorate inside a word: `foo_bar_` and `foo__bar__` stay as typed, while `foo _bar_` still decorates.
- A pair of any other character still decorates inside a word (`2*3*4`, `foo*bar*`), except when the text between the markers starts with punctuation: `foo*(bar)*` stays as typed, while `foo *(bar)*` still decorates.
- A `` ` `` pair is exempt, since CommonMark reads it as a code span. ``foo`(bar)` `` still gives a code span.

This changes what typing produces, not documents you already have, and it applies to every `CharacterPairDecoratorPlugin`, whatever character you configured, including the bold, italic and strikethrough shortcuts of `MarkdownShortcutsPlugin`. Tests that type intra-word `_` or a punctuation-leading pair and assert the decorated result need their expectations updated. There is no option to restore the old matching.

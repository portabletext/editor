---
'@portabletext/plugin-markdown-shortcuts': patch
---

fix: keep `MarkdownShortcutsPlugin` pair shortcuts from firing in code

When the `codeDecorator` prop is set, the bold, italic, code and strikethrough shortcuts no longer fire when the caret, or either of the pair's two markers, is in code. Typing this line:

```md
`_id == '<example>'` and `_type`
```

now gives two code spans with plain text between them. Before, the two `_` paired up and italicised everything from the first code span to the second. Typing `_bar_` inside text already marked as code also stays as typed.

Code between the two markers still gets decorated: typing the final `*` of ``*foo `code` bar*`` italicises `foo`, the `code` span and `bar`.

This needs no change if you already pass `codeDecorator`, the prop that tells the plugin which decorator is code:

```tsx
<MarkdownShortcutsPlugin
  codeDecorator={({context}) =>
    context.schema.decorators.find((decorator) => decorator.name === 'code')
      ?.name
  }
/>
```

Without it the plugin has no way to tell code from anything else, and the shortcuts behave as before.

# AGENTS.md

Guidance for coding agents working on `@portabletext/plugin-markdown-shortcuts`. The rules in the root [AGENTS.md](../../AGENTS.md) apply here too.

## Shortcuts act on what you type

A shortcut fires when you type the character that completes it, and it decides only from the text before the caret. The text after the caret never decides whether a shortcut fires, and text that is already in the block is never reformatted on its own.

For example, a block holds `world` with the caret before `w`. Typing `_big_` removes the underscores and makes `big` italic, so the block reads `bigworld` with only `big` in italics. A Markdown parser reading the finished `_big_world` would leave it plain, because the closing `_` sits inside a word, but the shortcut follows what was typed. This is by design: don't change a rule to decide from the text after the caret, and don't report it as a bug.

## Working on the package

- Build the package and its workspace dependencies first: `pnpm --filter '@portabletext/plugin-markdown-shortcuts...' build`.
- The tests are browser tests: `pnpm --filter @portabletext/plugin-markdown-shortcuts test:browser:chromium`. They use the built `dist` of workspace dependencies such as `@portabletext/plugin-character-pair-decorator`, so rebuild a dependency after editing its source.
- The `.feature` files in `src/` specify the shortcuts. Add a scenario to the existing file for a shortcut before creating a new test file.

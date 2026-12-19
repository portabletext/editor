---
'@portabletext/editor': patch
---

fix: render large block lists in chunks at every depth

Typing in large documents is faster. At 20,000 root blocks, a keystroke improves from about 180ms to 81ms. Typing 20 keys in a 2,000-block callout improves from about 930ms to 660ms. Splitting a block with Enter at 8,000 root blocks improves from about 104ms to 51ms. This applies to block lists at the editor root and inside registered containers. The rendered DOM is unchanged, existing blocks keep their DOM nodes when other blocks are inserted or removed, and the caret, selection and IME composition are unaffected.

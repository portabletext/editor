---
'@portabletext/editor': patch
---

fix: make path lookups faster

Lookups in `@portabletext/editor/traversal`, and the editing, selection and rendering work in the editor that uses them, are faster. Resolving every span in a document of 1,000 text blocks with `getNode` takes about 0.93ms instead of 2.4ms, and getting every block's children with `getChildren` takes about 0.86ms instead of 1.6ms. Lookups inside containers improve by the same ratio. Return values are unchanged.

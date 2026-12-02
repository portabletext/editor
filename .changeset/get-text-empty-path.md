---
'@portabletext/editor': patch
---

fix: return the whole document's text from `getText` at the empty path

`getText` from `@portabletext/editor/traversal` now treats the empty path as the document, the way `getChildren`, `getFirstChild`, `getLastChild` and `getLeaf` already do. It returns the text of every block, nested blocks included, joined with no separator. Previously it returned `undefined`:

```ts
import {getText} from '@portabletext/editor/traversal'

// The editor's value is two text blocks with the text "foo" and "bar"
getText(editor.getSnapshot(), [])
// Previously: undefined
// Now: 'foobar'
```

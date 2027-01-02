---
'@portabletext/editor': major
---

feat!: take `'forward'` and `'backward'` as `getSibling` directions

`getSibling` from `@portabletext/editor/traversal` now takes `direction: 'forward' | 'backward'`, the same words the editor uses for selection and delete directions. Like those, the direction is document order, not writing direction: `'forward'` returns the next sibling in right-to-left text too. Rename `'next'` to `'forward'` and `'previous'` to `'backward'`:

```ts
import {getSibling} from '@portabletext/editor/traversal'

// Before
getSibling(snapshot, path, {direction: 'next'})
getSibling(snapshot, path, {direction: 'previous'})

// After
getSibling(snapshot, path, {direction: 'forward'})
getSibling(snapshot, path, {direction: 'backward'})
```

`'next'` and `'previous'` are no longer accepted.

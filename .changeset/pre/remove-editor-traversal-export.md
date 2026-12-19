---
'@portabletext/editor': major
---

feat!: remove the `@portabletext/editor/traversal` subpath

The subpath only re-exported `@portabletext/traversal`, so add that package and change the import. Every name is the same: `comparePoints`, `getAncestor`, `getAncestors`, `getAnnotation`, `getBlock`, `getChildren`, `getContainer`, `getContainerChildren`, `getEnclosingBlock`, `getFirstChild`, `getLastChild`, `getLeaf`, `getNode`, `getParent`, `getPathSubSchema`, `getSibling`, `getSpan`, `getTextBlock`, `getUnionSchema`, `hasNode`, `isBlock`, `isInline`, `isLeafObject`, `pathContains` and `rangeIntersects`.

```ts
// Before
import {getNode, getParent} from '@portabletext/editor/traversal'

// After
import {getNode, getParent} from '@portabletext/traversal'
```

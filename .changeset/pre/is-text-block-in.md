---
'@portabletext/traversal': minor
---

feat: add `isTextBlockIn`

`isTextBlockIn(schema, of, node)` tells you whether a node you already hold is a text block in an array field, given the field's `of`, or at the document root when `of` is `undefined`. A field that renames the text block accepts only the new name:

```ts
import {isTextBlockIn} from '@portabletext/traversal'

const of = [{type: 'block', name: 'paragraph'}]

isTextBlockIn(schema, of, {_type: 'paragraph', _key: 'p1', children: []}) // true
isTextBlockIn(schema, of, {_type: 'block', _key: 'b1', children: []}) // false
```

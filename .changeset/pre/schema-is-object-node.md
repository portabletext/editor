---
'@portabletext/schema': minor
---

feat: add `isObjectNode`

`isObjectNode(context, node)` checks whether a node is an object in the schema: any typed object whose `_type` is neither the text block nor the span name. Like `isTextBlockNode` and `isSpanNode`, it checks `_type` only.

```ts
import {compileSchema, defineSchema, isObjectNode} from '@portabletext/schema'

const schema = compileSchema(defineSchema({blockObjects: [{name: 'image'}]}))

isObjectNode({schema}, {_type: 'image', _key: 'i1'}) // true
isObjectNode({schema}, {_type: 'block', _key: 'b1', children: []}) // false
```

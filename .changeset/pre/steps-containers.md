---
'@portabletext/steps': minor
---

feat: accept `containers` in `interpretChange` and read only declared containers

Pass `containers` (built with `compileContainers` from `@portabletext/traversal`) to `interpretChange({value, schema?, containers?}, patches)` to read nested content inside containers:

```ts
import {compileSchema} from '@portabletext/schema'
import {interpretChange} from '@portabletext/steps'
import {compileContainers} from '@portabletext/traversal'

const schema = compileSchema({
  blockObjects: [
    {
      name: 'callout',
      fields: [{name: 'content', type: 'array', of: [{type: 'block'}]}],
    },
  ],
})
const containers = compileContainers(schema, [
  {kind: 'container', type: 'callout', arrayField: 'content'},
])

const steps = interpretChange({value, schema, containers}, patches)
```

Without `containers`, `interpretChange` reads only root text blocks and their children:

- Change inside an undeclared container (or when `containers` is omitted): was mapped into steps, now returns `undefined`
- Change behind an object field on the way to content (such as `faq.details.body`): was mapped into steps, now returns `undefined`
- Change in a second array field on a declared container type: was mapped into steps, now returns `undefined`
- Nearest span when the only surviving spans sit outside declared containers: was a span inside that nested array, now `null`

# @portabletext/steps

## 1.1.0-next.0

### Minor Changes

- [#3931](https://github.com/portabletext/editor/pull/3931) [`0a13518`](https://github.com/portabletext/editor/commit/0a135181178f94020285ff18cd6afc98ad68d207) Thanks [@christianhg](https://github.com/christianhg)! - feat: accept `containers` in `interpretChange` and read only declared containers
  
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

- [#3926](https://github.com/portabletext/editor/pull/3926) [`32d3309`](https://github.com/portabletext/editor/commit/32d33096e58675fa25bffa45df76b58d98cddad7) Thanks [@christianhg](https://github.com/christianhg)! - feat: address the first sibling with a duplicate `_key` by key
  
  An array segment in returned steps now uses `{_key}` when an item has a non-empty string `_key` that no earlier sibling has, and falls back to the numeric index only for later duplicates and keyless items. For siblings `[{_key: 'a'}, {_key: 'a'}]`:
  
  - Before: `0` and `1`
  - After: `{_key: 'a'}` and `1`

### Patch Changes

- Updated dependencies [[`c0a8b5e`](https://github.com/portabletext/editor/commit/c0a8b5e4e5751047c3d7e77ba6d19d1813e0b028), [`5fa8cd4`](https://github.com/portabletext/editor/commit/5fa8cd4801cde6026d727e9873206b42b5792904), [`8c00802`](https://github.com/portabletext/editor/commit/8c00802706dca649f243217631231df393e58013), [`a79f6c6`](https://github.com/portabletext/editor/commit/a79f6c6d71a1053f2107545d2aba11366b5f7f27), [`172940c`](https://github.com/portabletext/editor/commit/172940c15bfd5ab050e49812607a9ce17fa2abb9), [`0de18e6`](https://github.com/portabletext/editor/commit/0de18e669c64ce4c2106aaf8d25a44c0e4da0b55), [`01972c0`](https://github.com/portabletext/editor/commit/01972c070a13bfeeb7c79818b011a90d9026aac5), [`1dde58b`](https://github.com/portabletext/editor/commit/1dde58bae9333e3838dbcc2e113ac7302ae04439), [`9dee8aa`](https://github.com/portabletext/editor/commit/9dee8aa36e4cc3095853cf54fea825e0d3732ad5), [`52621af`](https://github.com/portabletext/editor/commit/52621afef9f60fea2a9dc63d5f1cade06fe28995), [`f8004c3`](https://github.com/portabletext/editor/commit/f8004c33a48e730e074c1508ae1cb6dc693a26bb), [`6245b7a`](https://github.com/portabletext/editor/commit/6245b7aa4bd6342d691d8cc11e25857efcd6cb7f), [`ce7f880`](https://github.com/portabletext/editor/commit/ce7f880cf2e0bb98849dce73cf259175348c9353)]:
  - @portabletext/patches@4.0.1-next.0
  - @portabletext/traversal@1.2.0-next.0
  - @portabletext/schema@3.2.0-next.0

## 1.0.3

### Patch Changes

- Updated dependencies [[`58c3344`](https://github.com/portabletext/editor/commit/58c33442824699850fb90cf7cb5b779f2fffacee), [`dec49f6`](https://github.com/portabletext/editor/commit/dec49f6e3b095e870e9899153c366d7260f376d8), [`af41a64`](https://github.com/portabletext/editor/commit/af41a6411e2e873a1325ccdf9320ebb28b7bf789), [`07628e1`](https://github.com/portabletext/editor/commit/07628e1002b732b8f12a669cb4f5263dda6bbcf3)]:
  - @portabletext/traversal@1.1.0

## 1.0.2

### Patch Changes

- Updated dependencies [[`fe227d2`](https://github.com/portabletext/editor/commit/fe227d2fc048822f02543cae1201a05e2fe3a568)]:
  - @portabletext/patches@4.0.0
  - @portabletext/traversal@1.0.2

## 1.0.1

### Patch Changes

- [#3765](https://github.com/portabletext/editor/pull/3765) [`e145a79`](https://github.com/portabletext/editor/commit/e145a79ea31e4afb475daf5b8fbdf87c8254dc50) Thanks [@christianhg](https://github.com/christianhg)! - fix: use `@portabletext/traversal` for path helpers
  
  `@portabletext/steps` now depends on `@portabletext/traversal` and imports `isKeyedSegment`, `pathEquals` and `pathContains` from it instead of keeping its own copies. Behavior is unchanged.
- Updated dependencies [[`99979cf`](https://github.com/portabletext/editor/commit/99979cf5dc3c124ae210625363849418cce0ad8e), [`10d944b`](https://github.com/portabletext/editor/commit/10d944b9aca118ba71423a4fb990b5cf58513b7a)]:
  - @portabletext/patches@3.0.7
  - @portabletext/schema@3.1.2
  - @portabletext/traversal@1.0.1

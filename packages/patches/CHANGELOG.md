# Changelog

## 4.0.1-next.0

### Patch Changes

- [#3811](https://github.com/portabletext/editor/pull/3811) [`c0a8b5e`](https://github.com/portabletext/editor/commit/c0a8b5e4e5751047c3d7e77ba6d19d1813e0b028) Thanks [@christianhg](https://github.com/christianhg)! - fix: create missing parent objects on `set` and `setIfMissing` in `applyAll`
  
  `applyAll` ignored a `set` or `setIfMissing` whose path goes through fields that don't exist. It now creates them as objects, as Sanity does, when the rest of the path is field names: `set` at `[0, 'analysis', 'status']` on a block without `analysis` gives the block `analysis: {status}`. A path that continues into an array still leaves the value unchanged. A remote `set` sent with `editor.send({type: 'apply', patches})` on a path through a missing field, such as a field inside a markDef, now creates the field too.

- [#3873](https://github.com/portabletext/editor/pull/3873) [`5fa8cd4`](https://github.com/portabletext/editor/commit/5fa8cd4801cde6026d727e9873206b42b5792904) Thanks [@christianhg](https://github.com/christianhg)! - fix: apply index range paths in `applyAll`
  
  An `unset`, `set` or `insert` whose path ends in an index range, such as `items[1:3]` (`[[1, 3]]`) or `items[1:]` (`[[1, '']]`), now changes the items the range covers, as Sanity does. So does a `set` one field below the range, such as `items[1:3].title`. Previously `applyAll` left the array unchanged, so a host mirroring patches with it drifted from the stored document.
  
  ```ts
  const items = [{_key: 'a'}, {_key: 'b'}, {_key: 'c'}, {_key: 'd'}]
  
  applyAll(items, [{type: 'unset', path: [[1, 3]]}])
  // [{_key: 'a'}, {_key: 'd'}] (previously unchanged)
  ```
  
  `unset` removes the covered items, `set` applies to each covered item, and `insert` places its items before the first covered item, after the last one, or in place of the whole range. The start is inclusive and the end exclusive, `''` leaves a side open, negative bounds count from the end, and bounds clamp to the array. A range that covers nothing, such as `[2, 2]`, leaves the array unchanged. Reversed ranges follow Sanity too: an `unset` at `[3, 1]` copies the items between the bounds in at the start bound (`[a, b, c, d]` becomes `[a, b, c, b, c, d]`), unless the start is past the last item or the end is at 0, an `insert` at a reversed range throws, and `set` leaves the array unchanged. Other patch types at a range, and paths that go more than one field past a range, still leave the array unchanged.

- [#3886](https://github.com/portabletext/editor/pull/3886) [`0de18e6`](https://github.com/portabletext/editor/commit/0de18e669c64ce4c2106aaf8d25a44c0e4da0b55) Thanks [@christianhg](https://github.com/christianhg)! - fix: change nothing in `applyAll` when a path segment's `_key` is not a string
  
  `applyAll` now changes nothing when a path segment's `_key` is not a string, such as `{_key: undefined}` or `{_key: 1}`. Previously such a segment matched an item with the same `_key` value, so `{_key: undefined}` matched the first item without a `_key`:
  
  ```ts
  applyAll([{_type: 'image'}], [{type: 'unset', path: [{_key: undefined}]}])
  // Previously `[]`, now `[{_type: 'image'}]`
  ```

- [#3961](https://github.com/portabletext/editor/pull/3961) [`01972c0`](https://github.com/portabletext/editor/commit/01972c070a13bfeeb7c79818b011a90d9026aac5) Thanks [@christianhg](https://github.com/christianhg)! - fix: treat a field holding `null` as missing
  
  `setIfMissing` now replaces a `null` value, and a `set` or `setIfMissing` whose path goes on through a `null` field by field names creates that field as an object holding the value.
  
  - `setIfMissing` of `'A cat'` at `['alt']` on `{alt: null}`: was `{alt: null}`, now `{alt: 'A cat'}`
  - `set` of `'done'` at `['target', 'status']` on `{target: null}`: was `{target: null}`, now `{target: {status: 'done'}}`

## 4.0.0

### Major Changes

- [#3777](https://github.com/portabletext/editor/pull/3777) [`fe227d2`](https://github.com/portabletext/editor/commit/fe227d2fc048822f02543cae1201a05e2fe3a568) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove `prefixPath`
  
  `prefixPath` is no longer exported from `@portabletext/patches`. It was tagged `@internal` and was never meant to be part of the public API. The other exports (`applyAll`, `setIfMissing`, `diffMatchPatch`, `insert`, `set`, `unset` and the patch types) are unchanged. Code that imported `prefixPath` can build the prefixed patch inline:
  
  ```ts
  import {set, type PathSegment} from '@portabletext/patches'
  
  const patch = set('Hello', ['title'])
  const segment: PathSegment = {_key: 'abc'}
  
  const prefixed = {...patch, path: [segment, ...patch.path]}
  ```

## 3.0.7

### Patch Changes

- [#3743](https://github.com/portabletext/editor/pull/3743) [`99979cf`](https://github.com/portabletext/editor/commit/99979cf5dc3c124ae210625363849418cce0ad8e) Thanks [@christianhg](https://github.com/christianhg)! - fix: list `sanity` in the npm keywords of @portabletext/patches
  
  npm search and keyword filters now find it under `sanity`.

## 3.0.6

### Patch Changes

- [#3714](https://github.com/portabletext/editor/pull/3714) [`20bfea0`](https://github.com/portabletext/editor/commit/20bfea025c45480b2046f7d6ae4ffc7c64945f03) Thanks [@christianhg](https://github.com/christianhg)! - fix(patches): point the npm homepage to www.portabletext.org
  
  The package's npm page now links to https://www.portabletext.org.

## 3.0.5

### Patch Changes

- [#3610](https://github.com/portabletext/editor/pull/3610) [`ee00bd0`](https://github.com/portabletext/editor/commit/ee00bd04df1b2b00af581a2a48ad029cff505e48) Thanks [@christianhg](https://github.com/christianhg)! - fix: skip `null` items when `applyAll` looks an item up by `_key`
  
  A patch that addresses an array item by `_key` threw when the array also held a `null` item. `applyAll` now skips items that aren't objects and applies the patch to the keyed item, as Sanity does.

## 3.0.4

### Patch Changes

- [#3595](https://github.com/portabletext/editor/pull/3595) [`3729248`](https://github.com/portabletext/editor/commit/3729248acac220c3a5327ad9b85b6faf69aeda4d) Thanks [@christianhg](https://github.com/christianhg)! - fix: change nothing for a path without a field name between two array items

## 3.0.3

### Patch Changes

- [#3417](https://github.com/portabletext/editor/pull/3417) [`91e6bcb`](https://github.com/portabletext/editor/commit/91e6bcbe8871bd2af96de15ca6b279895dbdf2ea) Thanks [@christianhg](https://github.com/christianhg)! - fix: resolve array indexes in `applyAll` as Sanity does
  
  `applyAll` now reads an array index the way Sanity does. A negative index counts from the end, and a patch aimed at an index outside the array leaves the value unchanged:
  
  ```ts
  const value = [{_key: 'a'}, {_key: 'b', style: 'normal'}]
  
  applyAll(value, [set('h1', [-1, 'style'])])
  // [{_key: 'a'}, {_key: 'b', style: 'h1'}]
  // Previously wrote a `-1` property on the array instead
  
  applyAll(value, [unset([-5])])
  // [{_key: 'a'}, {_key: 'b', style: 'normal'}]
  // Previously removed the first item
  ```
  
  Every patch type that addresses an item by index is affected:
  
  | Patch | Index | Previously | Now |
  | --- | --- | --- | --- |
  | `set`, `setIfMissing`, `unset` or `diffMatchPatch` on an item's field | negative | missed the item | changes the item counted from the end |
  | `set` of a whole item | negative | missed the item | replaces the item counted from the end |
  | `set` or `setIfMissing` of a whole item | past the end | grew the array, padding any gap with `null` | leaves the value unchanged |
  | `unset` of a whole item | before the start | removed the first item | leaves the value unchanged |
  | `insert` `before` or `after` | outside the array | inserted at a wrapped-around position | leaves the value unchanged |
  | `insert` into an empty array | anything but `[0]` or `[-1]` | inserted the items | leaves the value unchanged |
  
  An `insert` into an empty array still lands when it addresses `[0]` or `[-1]`. An `insert` with position `replace`, which `applyAll` does not support, also leaves the value unchanged instead of throwing when its index falls outside the array.

- [#3419](https://github.com/portabletext/editor/pull/3419) [`59d4ee0`](https://github.com/portabletext/editor/commit/59d4ee0cf130ca791a3d4f7474d175b53c7a40a6) Thanks [@christianhg](https://github.com/christianhg)! - fix: apply `insert` with position `replace` in `applyAll`
  
  `applyAll` now applies an `insert` patch with position `replace` the way Sanity does: the items take the place of the item at the path. It previously threw `Invalid position "replace"` for every path, even though `InsertPosition` includes `'replace'` and the README documents it.
  
  ```ts
  const value = [{_key: 'a'}, {_key: 'b'}, {_key: 'c'}]
  
  applyAll(value, [insert([{_key: 'y'}, {_key: 'z'}], 'replace', [{_key: 'b'}])])
  // [{_key: 'a'}, {_key: 'y'}, {_key: 'z'}, {_key: 'c'}]
  // Previously threw: Invalid position "replace", must be either before or after
  ```
  
  An empty list of items removes the item. A path to a missing key or an index outside the array leaves the value unchanged, and in an empty array the items land at `[0]` or `[-1]`.

## 3.0.2

### Patch Changes

- [#3345](https://github.com/portabletext/editor/pull/3345) [`a2c9bb2`](https://github.com/portabletext/editor/commit/a2c9bb2d59f87d50387526314e9578c030d5a5ee) Thanks [@christianhg](https://github.com/christianhg)! - fix: apply a deep patch into a missing value as a no-op, as Content Lake does
  
  `applyAll` no longer throws when a patch's path leads into `undefined` or `null`, for example a `set`, `unset`, `insert` or `diffMatchPatch` addressed to a keyed block after the whole field was unset. The value is returned unchanged and the remaining patches in the list still apply. This matches how Content Lake evaluates the same patch: a path that selects nothing is a no-op, and the transaction is still recorded. A deep patch into a string, number or boolean still throws, since Content Lake fails that request too.

## 3.0.1

### Patch Changes

- [#3290](https://github.com/portabletext/editor/pull/3290) [`0f95709`](https://github.com/portabletext/editor/commit/0f95709d8038a4fc6768758ae11fae6e246c0be0) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @sanity/diff-match-patch to ^3.2.1

## 3.0.0

### Major Changes

- [#3110](https://github.com/portabletext/editor/pull/3110) [`09aa881`](https://github.com/portabletext/editor/commit/09aa8813211bc26d1a75f94a2ff619fae6e132cb) Thanks [@christianhg](https://github.com/christianhg)! - feat!: drop the legacy `main` and `module` fields

  Every package now declares its entry points through the `exports` map only. Node, all maintained bundlers, and TypeScript (`moduleResolution: 'bundler'`, 'node16', or 'nodenext') resolve through `exports`; only tooling that predates `exports` support read `main` or `module` and can no longer resolve these packages.

- [#3106](https://github.com/portabletext/editor/pull/3106) [`3ce5a1d`](https://github.com/portabletext/editor/commit/3ce5a1d00caec9593a4f8d240d05df90505ca655) Thanks [@christianhg](https://github.com/christianhg)! - feat!: require node 22.12 or later

  Node.js 22.12 or later is now required. The previous range also allowed Node.js 20.19 and later; Node.js 20 reached end of life in April 2026 and is no longer supported. `@portabletext/editor` and `@portabletext/markdown` also move to `@portabletext/to-html` v6 and `@portabletext/toolkit` v6, which carry the same Node.js requirement.

## 2.0.6

### Patch Changes

- [#3042](https://github.com/portabletext/editor/pull/3042) [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c) Thanks [@stipsan](https://github.com/stipsan)! - fix: add a `module` entry point

  Every package now declares `module` alongside `main`, pointing at the ESM build.
  Bundlers that predate `exports` use it to pick the ESM output instead of falling
  back to `main`.

## 2.0.5

### Patch Changes

- [#2847](https://github.com/portabletext/editor/pull/2847) [`76af976`](https://github.com/portabletext/editor/commit/76af9766fd17334a40b24140e08d114967a31645) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update vitest to ^4.1.9

## 2.0.4

### Patch Changes

- [#2062](https://github.com/portabletext/editor/pull/2062) [`70aef20`](https://github.com/portabletext/editor/commit/70aef20670920d3f659c6858d1664c3679533f92) Thanks [@christianhg](https://github.com/christianhg)! - fix: handle `setIfMissing` patch type on existing objects

  Previously, applying a `setIfMissing` patch to an existing object would throw
  an error. Now it correctly returns the existing object unchanged.

## 2.0.3

### Patch Changes

- [#2043](https://github.com/portabletext/editor/pull/2043) [`6af9559`](https://github.com/portabletext/editor/commit/6af9559d273b85113d9eba92ca85d6322a581764) Thanks [@stipsan](https://github.com/stipsan)! - Implement `publishConfig.exports`

## 2.0.2

### Patch Changes

- [#1969](https://github.com/portabletext/editor/pull/1969) [`4931b87`](https://github.com/portabletext/editor/commit/4931b87a595b0876db72e5e58650af5047d58754) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove `lodash` dependency
  1. Simple `lodash` usages like `uniq` and `flatten` have been replaced with
     vanilla alternatives.
  2. Many cases of `isEqual` have been replaced by new domain-specific equality
     functions.
  3. Remaining, generic deep equality checks have been replaced by a copy/pasted
     version of `remeda`s `isDeepEqual`.

  This reduces bundle size and dependency surface while improving type-safety and
  maintainability.

## 2.0.1

### Patch Changes

- [#1984](https://github.com/portabletext/editor/pull/1984) [`56168e5`](https://github.com/portabletext/editor/commit/56168e5a84f38bbb1ab9f2d85c8d5745b15e22da) Thanks [@stipsan](https://github.com/stipsan)! - Stop publishing src folder to npm

## 2.0.0

### Major Changes

- [#1814](https://github.com/portabletext/editor/pull/1814) [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89) Thanks [@stipsan](https://github.com/stipsan)! - Require node v20.19 or later, or v22.12 or later

### Minor Changes

- [#1814](https://github.com/portabletext/editor/pull/1814) [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89) Thanks [@stipsan](https://github.com/stipsan)! - Remove CJS exports, this package is now ESM-only

### Patch Changes

- [#1814](https://github.com/portabletext/editor/pull/1814) [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89) Thanks [@stipsan](https://github.com/stipsan)! - Upgrade @sanity/pkg-utils to v9

## 1.1.8

### Patch Changes

- [#1566](https://github.com/portabletext/editor/pull/1566) [`377b923`](https://github.com/portabletext/editor/commit/377b9233ab0f778159a1abef22c0c50b5cd7fd3a) Thanks [@christianhg](https://github.com/christianhg)! - fix: fail gracefully when trying to set unknown nested object path

## 1.1.7

### Patch Changes

- [#1542](https://github.com/portabletext/editor/pull/1542) [`7f1d5a2`](https://github.com/portabletext/editor/commit/7f1d5a2e7576e51cba249721e9279d1b42f8bd99) Thanks [@stipsan](https://github.com/stipsan)! - Update LICENSE year from 2024 to 2025

## [1.1.6](https://github.com/portabletext/editor/compare/patches-v1.1.5...patches-v1.1.6) (2025-07-17)

### Bug Fixes

- use `rolldown` instead of `api-extractor` for dts generation ([#1445](https://github.com/portabletext/editor/issues/1445)) ([6dd6b51](https://github.com/portabletext/editor/commit/6dd6b51729b53479e9dd16fedbc8fc9bda73e6c1))

## [1.1.5](https://github.com/portabletext/editor/compare/patches-v1.1.4...patches-v1.1.5) (2025-06-20)

### Bug Fixes

- account for nullable path head ([a773337](https://github.com/portabletext/editor/commit/a77333732533eba3199d43432a085b84a2f47f27))

## [1.1.4](https://github.com/portabletext/editor/compare/patches-v1.1.3...patches-v1.1.4) (2025-05-29)

### Bug Fixes

- improve internal and external types ([e490f29](https://github.com/portabletext/editor/commit/e490f295df95f4f90456dd59f4908e7c8daac598))

## [1.1.3](https://github.com/portabletext/editor/compare/patches-v1.1.2...patches-v1.1.3) (2025-02-11)

### Bug Fixes

- make sure you can set block object properties using patches ([268dec9](https://github.com/portabletext/editor/commit/268dec92e30a0e5c6ba7a49acac627b92db08d0e))

## [1.1.2](https://github.com/portabletext/editor/compare/patches-v1.1.1...patches-v1.1.2) (2025-01-22)

### Bug Fixes

- **deps:** update dependency @sanity/diff-match-patch to ^3.2.0 ([371ac30](https://github.com/portabletext/editor/commit/371ac30d5ae8d3eece2fa9789a227a34ae35afc6))

## [1.1.1](https://github.com/portabletext/editor/compare/patches-v1.1.0...patches-v1.1.1) (2024-12-18)

### Bug Fixes

- **deps:** update dependency @sanity/diff-match-patch to ^3.1.2 ([29af4b0](https://github.com/portabletext/editor/commit/29af4b00c2d2631d38252125a2312e8c5e4c83d1))

## [1.1.0](https://github.com/portabletext/editor/compare/patches-v1.0.2...patches-v1.1.0) (2024-08-01)

### Features

- **patches:** remove @sanity/types dependency ([068d796](https://github.com/portabletext/editor/commit/068d79658150def5aa3d76335a967d3a0ac301ec))

## [1.0.2](https://github.com/portabletext/editor/compare/patches-v1.0.1...patches-v1.0.2) (2024-06-27)

### Bug Fixes

- upgrade `[@sanity](https://github.com/sanity)` dependencies ([b167312](https://github.com/portabletext/editor/commit/b1673125c3539f0e93ff40bc8c8ac5e4908ef1f1))

## [1.0.1](https://github.com/portabletext/editor/compare/patches-v1.0.0...patches-v1.0.1) (2024-06-27)

### Miscellaneous Chores

- **patches:** release 1.0.1 ([097182d](https://github.com/portabletext/editor/commit/097182dbb5be4723d5004ff92e2318b27d07ac3b))

## 1.0.0 (2024-06-27)

### Features

- **patches:** initial release ([a087dd6](https://github.com/portabletext/editor/commit/a087dd6368f3c7f3f01ec5c9f66f6a419faf6311))

# @portabletext/test

## 3.0.2-next.0

### Patch Changes

- Updated dependencies [[`1dde58b`](https://github.com/portabletext/editor/commit/1dde58bae9333e3838dbcc2e113ac7302ae04439)]:
  - @portabletext/schema@3.2.0-next.0

## 3.0.1

### Patch Changes

- [#3743](https://github.com/portabletext/editor/pull/3743) [`0de4518`](https://github.com/portabletext/editor/commit/0de4518c08ad901cb4a2028f78acd9c0bd84d303) Thanks [@christianhg](https://github.com/christianhg)! - fix: list `portable-text-editor` in the npm keywords of @portabletext/test
  
  npm search and keyword filters now find it under `portable-text-editor`.
- Updated dependencies [[`10d944b`](https://github.com/portabletext/editor/commit/10d944b9aca118ba71423a4fb990b5cf58513b7a)]:
  - @portabletext/schema@3.1.2

## 3.0.0

### Major Changes

- [#3717](https://github.com/portabletext/editor/pull/3717) [`4d5e694`](https://github.com/portabletext/editor/commit/4d5e6940724c9a1446ef4f2ed767c8e12df2f409) Thanks [@christianhg](https://github.com/christianhg)! - fix(test)!: use @textspec/notation 2.0.0
  
  `toTextspec` writes an empty text block as `B:` instead of `B: `, with or without attributes, for example `B style="h1":`, and at any depth inside containers. Expected strings that end a block with `B: ` (followed by the end of the string, a line break, `;;` or `}`) need the space removed. An empty block that holds the caret is still `B: |`.
  
  In multiline output, when a text block's line ends in a space, that last space is written as `\s`: `B: foo \nB: bar` becomes `B: foo\s\nB: bar`. Single-line output (`{singleLine: true}`) keeps a final content space as a plain space.
  
  `fromTextspec` and `selectionFromTextspec` accept both `B:` and `B: ` for an empty text block. A block type followed by `:` with no indented children, such as `CALLOUT:`, is now read as an empty text block instead of failing with "Container has no children".

## 2.1.4

### Patch Changes

- [#3714](https://github.com/portabletext/editor/pull/3714) [`5251365`](https://github.com/portabletext/editor/commit/525136572614b11c3ad6e7a0e42ea8e83deb976b) Thanks [@christianhg](https://github.com/christianhg)! - fix(test): point the npm homepage to www.portabletext.org
  
  The package's npm page now links to https://www.portabletext.org.
- Updated dependencies [[`4b15514`](https://github.com/portabletext/editor/commit/4b155140891f0b93ce56ae6b4f4eec0274d94dd7)]:
  - @portabletext/schema@3.1.1

## 2.1.3

### Patch Changes

- [#3580](https://github.com/portabletext/editor/pull/3580) [`0ddb091`](https://github.com/portabletext/editor/commit/0ddb0916d6792cf7be267863b0ab423d05cb3def) Thanks [@christianhg](https://github.com/christianhg)! - fix: resolve the schema and container registration at every depth in `toTextspec` and `fromTextspec`

## 2.1.2

### Patch Changes

- Updated dependencies [[`329cd2e`](https://github.com/portabletext/editor/commit/329cd2e27dc27f81ff4577e9d02c95471a56c846)]:
  - @portabletext/schema@3.1.0

## 2.1.1

### Patch Changes

- Updated dependencies [[`e81e09e`](https://github.com/portabletext/editor/commit/e81e09e5885039fd3891ae0b091d9ae0d487f293)]:
  - @portabletext/schema@3.0.1

## 2.1.0

### Minor Changes

- [#3209](https://github.com/portabletext/editor/pull/3209) [`433dd97`](https://github.com/portabletext/editor/commit/433dd97061b7d3b717b5facb21d2fa63e2ff9d4b) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `fromTextspec`, `toTextspec`, and `selectionFromTextspec`

  Write test seeds and assertions as textspec notation instead of block literals. `fromTextspec` parses notation into Portable Text blocks and a selection, deterministic under the supplied key generator:

  ```ts
  const {blocks, selection} = fromTextspec(
    {schema: compiledSchema, keyGenerator: createTestKeyGenerator()},
    'B: foo [strong:bar] b|az',
  )
  // blocks: one text block with spans 'foo ', 'bar' (strong), ' baz'
  // selection: collapsed after the 'b' in ' baz'
  ```

  `toTextspec` is the inverse: it serializes blocks and a selection back to one notation string, so an editor state can be asserted in a single `toEqual`. `selectionFromTextspec` resolves a pattern's selection markers (`|` caret, `^...|` range) against an existing value, for placing a selection in an editor that already has content.

  Both directions take an optional `containers` map to resolve container schemas. The supporting types (`TextspecContainers`, `TextspecContainerRegistration`, `TextspecSelection`, `TextspecSelectionPoint`) are exported; the editor's own `Containers` and `EditorSelection` satisfy them structurally.

## 2.0.0

### Major Changes

- [#3110](https://github.com/portabletext/editor/pull/3110) [`09aa881`](https://github.com/portabletext/editor/commit/09aa8813211bc26d1a75f94a2ff619fae6e132cb) Thanks [@christianhg](https://github.com/christianhg)! - feat!: drop the legacy `main` and `module` fields

  Every package now declares its entry points through the `exports` map only. Node, all maintained bundlers, and TypeScript (`moduleResolution: 'bundler'`, 'node16', or 'nodenext') resolve through `exports`; only tooling that predates `exports` support read `main` or `module` and can no longer resolve these packages.

- [#3106](https://github.com/portabletext/editor/pull/3106) [`3ce5a1d`](https://github.com/portabletext/editor/commit/3ce5a1d00caec9593a4f8d240d05df90505ca655) Thanks [@christianhg](https://github.com/christianhg)! - feat!: require node 22.12 or later

  Node.js 22.12 or later is now required. The previous range also allowed Node.js 20.19 and later; Node.js 20 reached end of life in April 2026 and is no longer supported. `@portabletext/editor` and `@portabletext/markdown` also move to `@portabletext/to-html` v6 and `@portabletext/toolkit` v6, which carry the same Node.js requirement.

## 1.0.5

### Patch Changes

- [#3042](https://github.com/portabletext/editor/pull/3042) [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c) Thanks [@stipsan](https://github.com/stipsan)! - fix: add a `module` entry point

  Every package now declares `module` alongside `main`, pointing at the ESM build.
  Bundlers that predate `exports` use it to pick the ESM output instead of falling
  back to `main`.

- [#3042](https://github.com/portabletext/editor/pull/3042) [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c) Thanks [@stipsan](https://github.com/stipsan)! - fix: publish an export map without the unresolvable `source` condition

  The published `exports` map carried a `source` condition pointing at
  `./src/index.ts`, which this package does not publish, so resolvers configured
  for that condition — bundlers and monorepo tooling — resolved to a file the
  tarball does not contain. The published map points at `dist` only now.

## 1.0.4

### Patch Changes

- [#2847](https://github.com/portabletext/editor/pull/2847) [`76af976`](https://github.com/portabletext/editor/commit/76af9766fd17334a40b24140e08d114967a31645) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update vitest to ^4.1.9

## 1.0.3

### Patch Changes

- [#2024](https://github.com/portabletext/editor/pull/2024) [`2ca1d79`](https://github.com/portabletext/editor/commit/2ca1d7922e75f2f046b99cc96b432dd1b0d98431) Thanks [@christianhg](https://github.com/christianhg)! - fix: remove unused `@sanity/types` dependency

## 1.0.2

### Patch Changes

- [#1984](https://github.com/portabletext/editor/pull/1984) [`56168e5`](https://github.com/portabletext/editor/commit/56168e5a84f38bbb1ab9f2d85c8d5745b15e22da) Thanks [@stipsan](https://github.com/stipsan)! - Stop publishing src folder to npm

## 1.0.1

### Patch Changes

- [#1981](https://github.com/portabletext/editor/pull/1981) [`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6) Thanks [@stipsan](https://github.com/stipsan)! - Move `@sanity/types` to a regular dependency instead of a peer

- [#1981](https://github.com/portabletext/editor/pull/1981) [`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6) Thanks [@stipsan](https://github.com/stipsan)! - Use relative `^` semver for react compiler deps

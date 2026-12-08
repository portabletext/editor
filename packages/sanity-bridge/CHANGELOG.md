# Changelog

## 5.0.3

### Patch Changes

- [#3883](https://github.com/portabletext/editor/pull/3883) [`a1ec7fb`](https://github.com/portabletext/editor/commit/a1ec7fb5ae4dbe20cc535c6f31c7270e26ce2df3) Thanks [@stipsan](https://github.com/stipsan)! - fix: widen the `@sanity/types` range to `^6.9.1 || ^7.0.0`
  
  `@portabletext/sanity-bridge` and `@portabletext/block-tools` now accept `@sanity/types` v7 as well as v6. An app on `sanity` v7 no longer installs a second, v6 copy of `@sanity/types` for them, and an app on `sanity` v6 keeps sharing the copy it already has.

## 5.0.2

### Patch Changes

- Updated dependencies [[`10d944b`](https://github.com/portabletext/editor/commit/10d944b9aca118ba71423a4fb990b5cf58513b7a)]:
  - @portabletext/schema@3.1.2

## 5.0.1

### Patch Changes

- [#3714](https://github.com/portabletext/editor/pull/3714) [`cd876cc`](https://github.com/portabletext/editor/commit/cd876ccb22995b98e27ed828c69e9197e7b55967) Thanks [@christianhg](https://github.com/christianhg)! - fix(sanity-bridge): point the npm homepage to www.portabletext.org
  
  The package's npm page now links to https://www.portabletext.org.
- Updated dependencies [[`4b15514`](https://github.com/portabletext/editor/commit/4b155140891f0b93ce56ae6b4f4eec0274d94dd7)]:
  - @portabletext/schema@3.1.1

## 5.0.0

### Major Changes

- [#3599](https://github.com/portabletext/editor/pull/3599) [`ebf263a`](https://github.com/portabletext/editor/commit/ebf263a1384c1818cd6d609a7625804e2d7ac26b) Thanks [@christianhg](https://github.com/christianhg)! - feat!: convert compiled Sanity schema types only in `@portabletext/sanity-bridge`
  
  `sanitySchemaToPortableTextSchema` now takes a compiled Sanity array type only, and `sanitySchemaDefinitionToPortableTextSchema` is removed. Passing a raw (uncompiled) definition throws an error telling you to compile it first, where it was previously compiled for you. The package no longer depends on `@sanity/schema` at runtime.
  
  To migrate, compile your definitions with `Schema.compile` from `@sanity/schema`, together with every type they reference by name, and pass the array type you get from `.get(name)`:
  
  ```ts
  import {sanitySchemaToPortableTextSchema} from '@portabletext/sanity-bridge'
  import {Schema} from '@sanity/schema'
  
  // Before
  sanitySchemaToPortableTextSchema(richText)
  sanitySchemaDefinitionToPortableTextSchema(richText, {types: [customUrl]})
  
  // After
  const sanitySchema = Schema.compile({
    name: 'default',
    types: [richText, customUrl],
  })
  sanitySchemaToPortableTextSchema(sanitySchema.get('richText'))
  ```
  
  Passing a compiled type that is not an array still throws, and still explains when the name collides with one of Sanity's built-in types. A field or array member type that is merely named like a built-in, such as a `string` field, no longer gets that collision hint.

## 4.1.5

### Patch Changes

- [#3515](https://github.com/portabletext/editor/pull/3515) [`a7b6ff9`](https://github.com/portabletext/editor/commit/a7b6ff92357df76f67e29a6464ba986d93a30ec0) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep fields of an inline object nested in a same-named inline object in `sanitySchemaToPortableTextSchema`
  
  An inline object declared inside another inline object with the same name but different fields now converts with its own fields:
  
  ```ts
  import {sanitySchemaToPortableTextSchema} from '@portabletext/sanity-bridge'
  import {Schema} from '@sanity/schema'
  
  const schema = Schema.compile({
    name: 'default',
    types: [
      {
        name: 'body',
        type: 'array',
        of: [
          {type: 'block'},
          {
            name: 'card',
            type: 'object',
            fields: [
              {
                name: 'cards',
                type: 'array',
                of: [
                  {
                    name: 'card',
                    type: 'object',
                    fields: [{name: 'label', type: 'string'}],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  })
  
  sanitySchemaToPortableTextSchema(schema.get('body')).blockObjects
  // The inner `card` in the `cards` field now converts as
  // {type: 'object', name: 'card', title: 'Card', fields: [{name: 'label', ...}]}
  // Previously: {type: 'card', title: 'Card'}
  ```
  
  The inner `card` used to come out as a bare reference to the name `card`, so the editor gave it the outer `card`'s `cards` field instead of its own `label` field. Schemas where a type really contains itself convert as before.

## 4.1.4

### Patch Changes

- Updated dependencies [[`329cd2e`](https://github.com/portabletext/editor/commit/329cd2e27dc27f81ff4577e9d02c95471a56c846)]:
  - @portabletext/schema@3.1.0

## 4.1.3

### Patch Changes

- [#3372](https://github.com/portabletext/editor/pull/3372) [`4f89794`](https://github.com/portabletext/editor/commit/4f89794b1e7bfd59cfac6b7073951ef0b6b44904) Thanks [@christianhg](https://github.com/christianhg)! - fix: fall back to a compact conversion for recursive schemas in `sanitySchemaToPortableTextSchema`
  
  A schema where several inline objects or annotations carry a rich-text field that allows them again now converts in about 100 ms. Every nested block used to expand all of those types again, so the output multiplied with each one: five inline objects ran out of memory, which in Studio left the document on "Loading" until the tab crashed or the conversion gave up:
  
  ```ts
  import {compileSchema} from '@portabletext/schema'
  import {sanitySchemaToPortableTextSchema} from '@portabletext/sanity-bridge'
  import {Schema} from '@sanity/schema'
  
  const inlineObjects = ['callout', 'footnote', 'quote', 'sidenote', 'aside']
  
  const schema = Schema.compile({
    name: 'default',
    types: [
      {
        name: 'body',
        type: 'array',
        of: [{type: 'block', of: inlineObjects.map((name) => ({type: name}))}],
      },
      ...inlineObjects.map((name) => ({
        name,
        type: 'object',
        fields: [{name: 'content', type: 'body'}],
      })),
    ],
  })
  
  // Previously ran out of memory
  compileSchema(sanitySchemaToPortableTextSchema(schema.get('body')))
  ```
  
  A schema whose full conversion expands inline objects and annotations at most 100,000 times produces exactly the same output as before. Past that, the schema gets a compact form, which reuses each inline object and annotation instead of expanding it again, and leaves out a nested block's lists where `compileSchema` fills them in from the root. In the compact form, some positions nested several levels deep inside recursive structures resolve an object type with no fields, so content inserted there, for example by pasting, loses those fields.
- Updated dependencies [[`e81e09e`](https://github.com/portabletext/editor/commit/e81e09e5885039fd3891ae0b091d9ae0d487f293)]:
  - @portabletext/schema@3.0.1

## 4.1.2

### Patch Changes

- [#3353](https://github.com/portabletext/editor/pull/3353) [`3fd76cb`](https://github.com/portabletext/editor/commit/3fd76cb23bdda07e9225591feb4039be2feef6a9) Thanks [@christianhg](https://github.com/christianhg)! - fix: expand anonymous objects nested inside anonymous objects in `sanitySchemaToPortableTextSchema`
  
  An anonymous object inside another anonymous object now converts with its fields. A table block object with anonymous rows and cells is the common shape, and compiling its conversion used to throw:
  
  ```ts
  import {compileSchema} from '@portabletext/schema'
  import {sanitySchemaToPortableTextSchema} from '@portabletext/sanity-bridge'
  import {Schema} from '@sanity/schema'
  
  const schema = Schema.compile({
    name: 'default',
    types: [
      {
        name: 'body',
        type: 'array',
        of: [
          {type: 'block'},
          {
            name: 'table',
            type: 'object',
            fields: [
              {
                name: 'rows',
                type: 'array',
                of: [
                  {
                    type: 'object',
                    fields: [
                      {
                        name: 'cells',
                        type: 'array',
                        of: [
                          {
                            type: 'object',
                            fields: [{name: 'content', type: 'string'}],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  })
  
  compileSchema(sanitySchemaToPortableTextSchema(schema.get('body')))
  // Previously threw: TypeError: Cannot read properties of undefined (reading 'map')
  ```
  
  The cells came out without `fields`, and the editor runs the same `compileSchema` on its `schemaDefinition`, so an editor given this schema failed to start.
  
  An anonymous object that contains itself through a named array type now converts too: it expands once, and its repeat inside itself has an empty field list.
  
  ```ts
  const schema = Schema.compile({
    name: 'default',
    types: [
      {
        name: 'rows',
        type: 'array',
        of: [{type: 'object', fields: [{name: 'children', type: 'rows'}]}],
      },
      {
        name: 'body',
        type: 'array',
        of: [
          {type: 'block'},
          {name: 'table', type: 'object', fields: [{name: 'rows', type: 'rows'}]},
        ],
      },
    ],
  })
  
  compileSchema(sanitySchemaToPortableTextSchema(schema.get('body')))
  // Previously threw the same `TypeError`
  ```

## 4.1.1

### Patch Changes

- [#3280](https://github.com/portabletext/editor/pull/3280) [`cdca034`](https://github.com/portabletext/editor/commit/cdca034fc6b734f8d6c76dd70a78e9d44276d968) Thanks [@christianhg](https://github.com/christianhg)! - fix: compile Portable Text fields named after Sanity built-in types

  A Portable Text field whose `name` is one of Sanity's built-in type names (`text`, `image`, `url`, `slug`, ...) previously failed to compile with `Block type is not defined in this schema (required)`, even though the block was defined: the built-in type silently replaced the field's own definition. Any field name compiles now.

  Passing an already-compiled schema type that is not an array throws a clear diagnostic, `Expected an array schema type but received '<name>' (jsonType: '<type>').`, with an added sentence naming the collision when the name matches one of Sanity's built-ins.

## 4.1.0

### Minor Changes

- [#3278](https://github.com/portabletext/editor/pull/3278) [`7a9a566`](https://github.com/portabletext/editor/commit/7a9a566e95fa599cc31011dabfa760f345727a2f) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `sanitySchemaDefinitionToPortableTextSchema` for raw definitions with named type references

  A raw (uncompiled) array definition whose fields reference another type by name (for example a `customLink` annotation field typed `customUrl`) cannot resolve that reference on its own: the definition only carries the types nested inside it. `sanitySchemaDefinitionToPortableTextSchema` takes the sibling definitions through its `options` argument:

  ```ts
  const schema = sanitySchemaDefinitionToPortableTextSchema(
    richTextDefinition,
    {
      types: [customUrl],
    },
  )
  ```

  `options.types` can be your complete schema type list, including the portable text field itself: an entry sharing the definition's own name is dropped in favor of the passed definition. When a reference still cannot be resolved, the error names the fix: ``Unknown type: customUrl. Define 'customUrl' in the schema or pass it via `options.types`.``

## 4.0.0

### Major Changes

- [#3110](https://github.com/portabletext/editor/pull/3110) [`09aa881`](https://github.com/portabletext/editor/commit/09aa8813211bc26d1a75f94a2ff619fae6e132cb) Thanks [@christianhg](https://github.com/christianhg)! - feat!: drop the legacy `main` and `module` fields

  Every package now declares its entry points through the `exports` map only. Node, all maintained bundlers, and TypeScript (`moduleResolution: 'bundler'`, 'node16', or 'nodenext') resolve through `exports`; only tooling that predates `exports` support read `main` or `module` and can no longer resolve these packages.

- [#3106](https://github.com/portabletext/editor/pull/3106) [`3ce5a1d`](https://github.com/portabletext/editor/commit/3ce5a1d00caec9593a4f8d240d05df90505ca655) Thanks [@christianhg](https://github.com/christianhg)! - feat!: require node 22.12 or later

  Node.js 22.12 or later is now required. The previous range also allowed Node.js 20.19 and later; Node.js 20 reached end of life in April 2026 and is no longer supported. `@portabletext/editor` and `@portabletext/markdown` also move to `@portabletext/to-html` v6 and `@portabletext/toolkit` v6, which carry the same Node.js requirement.

### Patch Changes

- Updated dependencies [[`09aa881`](https://github.com/portabletext/editor/commit/09aa8813211bc26d1a75f94a2ff619fae6e132cb), [`3ce5a1d`](https://github.com/portabletext/editor/commit/3ce5a1d00caec9593a4f8d240d05df90505ca655)]:
  - @portabletext/schema@3.0.0

## 3.2.5

### Patch Changes

- [#2852](https://github.com/portabletext/editor/pull/2852) [`95ea591`](https://github.com/portabletext/editor/commit/95ea591402fe8febc8402b6033baf2ddf1cee6db) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^6.9.1

## 3.2.4

### Patch Changes

- [#3042](https://github.com/portabletext/editor/pull/3042) [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c) Thanks [@stipsan](https://github.com/stipsan)! - fix: add a `module` entry point

  Every package now declares `module` alongside `main`, pointing at the ESM build.
  Bundlers that predate `exports` use it to pick the ESM output instead of falling
  back to `main`.

- Updated dependencies [[`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c)]:
  - @portabletext/schema@2.2.4

## 3.2.3

### Patch Changes

- [#2993](https://github.com/portabletext/editor/pull/2993) [`d0470bf`](https://github.com/portabletext/editor/commit/d0470bfbcb9d7da60ec2a79ebcff0d2ef2db1dd4) Thanks [@christianhg](https://github.com/christianhg)! - fix: reference root block objects by name at every nested position

  Converting a Sanity schema whose types recurse back into the shared Portable Text array (containers, table cells, sidebars embedding `blockContent`) produced a definition that was cheap to build but factorially large as a tree: each type's single expansion inlined the expansions of every other type not on its first-visit path. Studios with wide mutually recursive schemas froze and ran out of memory on document open, not during the conversion itself but when the result was compiled, rendered, or serialized downstream.

  Members that are root block objects now emit a bare `{type: name}` reference at every nested position, and their fields are materialized exactly once in the root `blockObjects`. The emitted definition is linear in the schema size, and `getSubSchema` (which has resolved bare references against root block objects since `@portabletext/schema` 2.2.3) resolves them as before. Inline declarations that merely share a name with a root type keep their own inline shape. Resolving these references requires `@portabletext/schema` 2.2.3 or later in the tree: guaranteed from `@portabletext/editor` 7.10.7, and satisfied by any fresh install of earlier 7.x releases (their `^2.2.2` range accepts it), so only lockfiles that pin `@portabletext/schema` at 2.2.2 or older need a refresh.

## 3.2.2

### Patch Changes

- Updated dependencies [[`dd6b40c`](https://github.com/portabletext/editor/commit/dd6b40c3a34df1added8637e4163f4cd970ac310)]:
  - @portabletext/schema@2.2.3

## 3.2.1

### Patch Changes

- [#2956](https://github.com/portabletext/editor/pull/2956) [`dd01538`](https://github.com/portabletext/editor/commit/dd01538cea711d6f58a7581346faf7a91ad39966) Thanks [@christianhg](https://github.com/christianhg)! - fix: convert cyclic Portable Text schemas without recursing forever

  If a block had an inline object or annotation that carried rich text
  of its own, say a footnote whose body can contain another footnote,
  converting the schema would spin forever and freeze the studio as
  soon as a Portable Text field rendered. Now it converts: when the
  same type comes around a second time, it is cut off instead of
  expanded again. Schemas with well over a thousand types embedding
  each other also no longer overflow the call stack.

  If your schema converted fine before, the output is exactly the same.

## 3.2.0

### Minor Changes

- [#2856](https://github.com/portabletext/editor/pull/2856) [`f940e6a`](https://github.com/portabletext/editor/commit/f940e6a35bcf6094bff2c931385c7e2d1312b394) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `getSanitySubSchema` walk

  `getSanitySubSchema(rootPortableTextType, value, path)` returns the `PortableTextMemberSchemaTypes` view that applies at `path`. Sanity-side counterpart to `@portabletext/schema`'s `getSubSchema`. Walks the path against the Portable Text value to find the nearest container ancestor (or the root) and bucketizes its `of` declaration into the same shape as `createPortableTextMemberSchemaTypes`.

  Studio integrations rendering Portable Text at container depth can resolve their schema view per-position instead of always reading from the root. `path`s that traverse only text blocks and their span children, stale `_key` references, and unregistered `_type`s all fall back to the root bucketization.

## 3.1.6

### Patch Changes

- [#2847](https://github.com/portabletext/editor/pull/2847) [`76af976`](https://github.com/portabletext/editor/commit/76af9766fd17334a40b24140e08d114967a31645) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update vitest to ^4.1.9

- Updated dependencies [[`76af976`](https://github.com/portabletext/editor/commit/76af9766fd17334a40b24140e08d114967a31645)]:
  - @portabletext/schema@2.2.2

## 3.1.5

### Patch Changes

- Updated dependencies [[`95e2b8d`](https://github.com/portabletext/editor/commit/95e2b8d51525adf5ff16a2930aee569a6f05da8a)]:
  - @portabletext/schema@2.2.1

## 3.1.4

### Patch Changes

- [#2819](https://github.com/portabletext/editor/pull/2819) [`64ae058`](https://github.com/portabletext/editor/commit/64ae0588a59efbe329f47da51db0ccae1912cbb3) Thanks [@christianhg](https://github.com/christianhg)! - fix: resolve container block members from their own schema in `sanitySchemaToPortableTextSchema`

  A container block member now resolves its sub-schema from its own declared styles, decorators, annotations, lists, and inline objects. A code-block line that declares `of: []` no longer inherits the root block's inline objects, and a container that declares a same-named but differently-shaped annotation or inline object (e.g. a `widget` whose fields differ from the root's `widget`) keeps its own shape instead of the root's.

## 3.1.3

### Patch Changes

- [#2817](https://github.com/portabletext/editor/pull/2817) [`0cf0e97`](https://github.com/portabletext/editor/commit/0cf0e975d9707ca5a46c4e8e1f84974f6c690946) Thanks [@christianhg](https://github.com/christianhg)! - fix: preserve container block-member schema restrictions in `sanitySchemaToPortableTextSchema`

  Converting a Sanity schema with a container (e.g. a code block) whose block member restricts decorators, annotations, styles, or lists now carries those restrictions into the resulting sub-schema. Previously every restricted list fell back to the root schema, so schema-driven plugins like `@portabletext/plugin-markdown-shortcuts` and `@portabletext/plugin-character-pair-decorator` would fire inside the container (turning `# ` into a heading, `**bold**` into bold) and produce schema-invalid content.

## 3.1.2

### Patch Changes

- [#2781](https://github.com/portabletext/editor/pull/2781) [`78fef3d`](https://github.com/portabletext/editor/commit/78fef3d0210c0940274263bb4e853955b79dcb72) Thanks [@renovate](https://github.com/apps/renovate)! - Add changeset for the Sanity v6 dependency update.

## 3.1.1

### Patch Changes

- [#2774](https://github.com/portabletext/editor/pull/2774) [`ba0f5e9`](https://github.com/portabletext/editor/commit/ba0f5e99bd060dffd18bdc94f891ab0f820d5941) Thanks [@tfreeborough](https://github.com/tfreeborough)! - fix: avoid combinatorial blow-up converting mutually-embedding types

## 3.1.0

### Minor Changes

- [#2630](https://github.com/portabletext/editor/pull/2630) [`3a9fc2b`](https://github.com/portabletext/editor/commit/3a9fc2b2db364a3d46b30c02754f5cfa6bf8696c) Thanks [@christianhg](https://github.com/christianhg)! - feat: emit Sanity-aligned `OfDefinition` shape with cycle stubs

  The bridge now emits inline declarations as `{type: 'object', name: 'X', fields: [...]}` (matching `@portabletext/schema`'s grammar) and cycle stubs as bare references `{type: 'X'}`. Recursive Sanity schemas (where a type's `of` array contains itself) walk through ancestor-name cycle detection: the bridge inlines until it sees the type again, then emits a bare reference. The editor's resolver picks up the reference and terminates against its own ancestor chain. Two layers, same primitive.

### Patch Changes

- Updated dependencies [[`239e100`](https://github.com/portabletext/editor/commit/239e100b1760c0f20fdeefa659bd8c81c749d7a7), [`c6103e0`](https://github.com/portabletext/editor/commit/c6103e005a527c8e2717d9d8ad11da49cee9e942), [`fea850c`](https://github.com/portabletext/editor/commit/fea850c5feab41097dc65f92b56e48b765257559)]:
  - @portabletext/schema@2.2.0

## 3.0.0

### Major Changes

- [#2207](https://github.com/portabletext/editor/pull/2207) [`e83d990`](https://github.com/portabletext/editor/commit/e83d990c3f8db67fc7d33c653455c5ea52a19490) Thanks [@christianhg](https://github.com/christianhg)! - Remove `compileSchemaDefinitionToPortableTextMemberSchemaTypes`, `portableTextMemberSchemaTypesToSchema`, and the intermediate `PortableTextMemberSchemaTypes` conversion step from `sanitySchemaToPortableTextSchema`.

  `sanitySchemaToPortableTextSchema` now produces a PTE `Schema` directly from the Sanity schema without going through `PortableTextMemberSchemaTypes` as an intermediate representation.

  `createPortableTextMemberSchemaTypes` and the `PortableTextMemberSchemaTypes` type are still exported for consumers that need Sanity-specific schema types.

## 2.0.2

### Patch Changes

- [#2205](https://github.com/portabletext/editor/pull/2205) [`d095284`](https://github.com/portabletext/editor/commit/d095284d59ce0a3f1d4faf8836d9c9ddde817a46) Thanks [@christianhg](https://github.com/christianhg)! - fix: harden schema compilation against built-in name collisions and restore inline object type names

  Adds `file`, `slug`, and `geopoint` to the set of Sanity built-in names that need temporary names during `SanitySchema.compile()`. Without this, schemas using these names as block or inline objects get extra fields injected by the Sanity schema compiler.

  Fixes inline object `type.name` restoration for shared and built-in names. Previously only `inlineObject.name` was restored from the temporary name, leaving `inlineObject.type.name` with the `tmp-` prefix.

  Simplifies the name restoration pass to mutate shared references directly instead of mapping over `portableText.of` separately.

## 2.0.1

### Patch Changes

- [#2198](https://github.com/portabletext/editor/pull/2198) [`5f1b1fb`](https://github.com/portabletext/editor/commit/5f1b1fb44152f6fc9f674a917916d57fdf0496a7) Thanks [@christianhg](https://github.com/christianhg)! - fix: deduplicate shared block/inline object names in schema compilation

  When a type name appears in both `blockObjects` and `inlineObjects` of a `SchemaDefinition`, `compileSchemaDefinitionToPortableTextMemberSchemaTypes` would pass duplicate type names to `SanitySchema.compile()`, causing a "Duplicate type name added to schema" error. This generalizes the existing temporary-name pattern (previously only handling `image` and `url`) to dynamically detect and rename any shared names before compilation, then map them back afterward.

## 2.0.0

### Major Changes

- [#2043](https://github.com/portabletext/editor/pull/2043) [`6af9559`](https://github.com/portabletext/editor/commit/6af9559d273b85113d9eba92ca85d6322a581764) Thanks [@stipsan](https://github.com/stipsan)! - Require v5 of sanity studio dependencies

### Patch Changes

- Updated dependencies [[`6af9559`](https://github.com/portabletext/editor/commit/6af9559d273b85113d9eba92ca85d6322a581764)]:
  - @portabletext/schema@2.1.1

## 1.2.14

### Patch Changes

- Updated dependencies [[`c2c566d`](https://github.com/portabletext/editor/commit/c2c566ddf3a47dcf3a089cce8375679942b920f8)]:
  - @portabletext/schema@2.1.0

## 1.2.13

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

## 1.2.12

### Patch Changes

- [#1984](https://github.com/portabletext/editor/pull/1984) [`56168e5`](https://github.com/portabletext/editor/commit/56168e5a84f38bbb1ab9f2d85c8d5745b15e22da) Thanks [@stipsan](https://github.com/stipsan)! - Stop publishing src folder to npm

- Updated dependencies [[`56168e5`](https://github.com/portabletext/editor/commit/56168e5a84f38bbb1ab9f2d85c8d5745b15e22da)]:
  - @portabletext/schema@2.0.1

## 1.2.11

### Patch Changes

- [#1981](https://github.com/portabletext/editor/pull/1981) [`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6) Thanks [@stipsan](https://github.com/stipsan)! - Move `@sanity/schema` to a regular dependency instead of a peer

- [#1981](https://github.com/portabletext/editor/pull/1981) [`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6) Thanks [@stipsan](https://github.com/stipsan)! - Move `@sanity/types` to a regular dependency instead of a peer

- [#1981](https://github.com/portabletext/editor/pull/1981) [`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6) Thanks [@stipsan](https://github.com/stipsan)! - Use relative `^` semver for react compiler deps

## 1.2.10

### Patch Changes

- [#1961](https://github.com/portabletext/editor/pull/1961) [`b99833c`](https://github.com/portabletext/editor/commit/b99833c77502e8f1bfa59c80522b2ee22585a8b6) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @sanity/schema to ^4.20.3

## 1.2.9

### Patch Changes

- [#1955](https://github.com/portabletext/editor/pull/1955) [`5aff467`](https://github.com/portabletext/editor/commit/5aff467d3a0a607514224edcc2ed6ea3a8b17b4b) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.20.2

- [#1957](https://github.com/portabletext/editor/pull/1957) [`4be12e4`](https://github.com/portabletext/editor/commit/4be12e44447d8dc749c8efe4e76de26f4c0300f6) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @sanity/types to ^4.20.3

## 1.2.8

### Patch Changes

- [#1933](https://github.com/portabletext/editor/pull/1933) [`ba5c3f6`](https://github.com/portabletext/editor/commit/ba5c3f6943f4d23ba102b97fedf4fa7e787ca6e6) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.20.1

## 1.2.7

### Patch Changes

- [#1930](https://github.com/portabletext/editor/pull/1930) [`d7a7c89`](https://github.com/portabletext/editor/commit/d7a7c892b929194dcc335a7e291e0a9c20c5160e) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.20.0

## 1.2.6

### Patch Changes

- [#1913](https://github.com/portabletext/editor/pull/1913) [`cb190ec`](https://github.com/portabletext/editor/commit/cb190ec4d90e7ba2b4805e993b138436f7c1c83b) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.19.0

## 1.2.5

### Patch Changes

- [#1908](https://github.com/portabletext/editor/pull/1908) [`5fec0bd`](https://github.com/portabletext/editor/commit/5fec0bdefe69bef404037c57e7668e049434fc06) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.18.0

## 1.2.4

### Patch Changes

- [#1904](https://github.com/portabletext/editor/pull/1904) [`72f4cfb`](https://github.com/portabletext/editor/commit/72f4cfb74101aa176a094f440b81a51b748333c8) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.17.0

## 1.2.3

### Patch Changes

- [#1875](https://github.com/portabletext/editor/pull/1875) [`9ac5955`](https://github.com/portabletext/editor/commit/9ac5955011432373fb1eddf1e9501ea9d49cb667) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.16.0

## 1.2.2

### Patch Changes

- [#1858](https://github.com/portabletext/editor/pull/1858) [`746acd3`](https://github.com/portabletext/editor/commit/746acd3a64cd8d05ee171e069f2a20c35a4e1ccf) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.14.2

## 1.2.1

### Patch Changes

- [#1843](https://github.com/portabletext/editor/pull/1843) [`c0075a3`](https://github.com/portabletext/editor/commit/c0075a34e2d17a2616461ac6789daf52740926c1) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.14.1

## 1.2.0

### Minor Changes

- [#1814](https://github.com/portabletext/editor/pull/1814) [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89) Thanks [@stipsan](https://github.com/stipsan)! - Remove CJS exports, this package is now ESM-only

### Patch Changes

- [#1814](https://github.com/portabletext/editor/pull/1814) [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89) Thanks [@stipsan](https://github.com/stipsan)! - Upgrade @sanity/pkg-utils to v9

- [#1808](https://github.com/portabletext/editor/pull/1808) [`e7f0d69`](https://github.com/portabletext/editor/commit/e7f0d6993abbdf2a6aeecad22bab970c0810eca1) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.13.0

- Updated dependencies [[`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89), [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89), [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89)]:
  - @portabletext/schema@2.0.0

## 1.1.17

### Patch Changes

- [#1799](https://github.com/portabletext/editor/pull/1799) [`ab4ac2d`](https://github.com/portabletext/editor/commit/ab4ac2d5dd29c65cdab7c328bdae70665d36bb9e) Thanks [@chuttam](https://github.com/chuttam)! - fix: remove `get-random-values-esm`

## 1.1.16

### Patch Changes

- [#1788](https://github.com/portabletext/editor/pull/1788) [`5f4cac4`](https://github.com/portabletext/editor/commit/5f4cac440d766cf8415e7392dc9f72e6327fdb8c) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.12.0

## 1.1.15

### Patch Changes

- [#1757](https://github.com/portabletext/editor/pull/1757) [`657f0e1`](https://github.com/portabletext/editor/commit/657f0e13138f51f1c8aa5a249b9c2ffa0fe0fb65) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.11.0

## 1.1.14

### Patch Changes

- [#1729](https://github.com/portabletext/editor/pull/1729) [`7eab00e`](https://github.com/portabletext/editor/commit/7eab00ee9b1f1186fdac76210daa1953edc2847c) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.10.3

## 1.1.13

### Patch Changes

- [#1698](https://github.com/portabletext/editor/pull/1698) [`c4fd0cd`](https://github.com/portabletext/editor/commit/c4fd0cd273cb95e1d5769514c730cf9397dc279f) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.10.2

## 1.1.12

### Patch Changes

- [#1686](https://github.com/portabletext/editor/pull/1686) [`dfe17a1`](https://github.com/portabletext/editor/commit/dfe17a1a307b1a512818b37645a8efd05407a0a5) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.10.1

## 1.1.11

### Patch Changes

- [#1672](https://github.com/portabletext/editor/pull/1672) [`b7997e1`](https://github.com/portabletext/editor/commit/b7997e1f37cc65a4cebc90967a81852690980262) Thanks [@christianhg](https://github.com/christianhg)! - fix: handle `ArrayDefinition` with image field

## 1.1.10

### Patch Changes

- [#1654](https://github.com/portabletext/editor/pull/1654) [`6071455`](https://github.com/portabletext/editor/commit/6071455249417866398439cc707d94d6baf97cbf) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.9.0

## 1.1.9

### Patch Changes

- [#1638](https://github.com/portabletext/editor/pull/1638) [`d7f34d4`](https://github.com/portabletext/editor/commit/d7f34d4191d3248c69ef14125670db89517772d5) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.8.1

## 1.1.8

### Patch Changes

- [#1622](https://github.com/portabletext/editor/pull/1622) [`6539bfc`](https://github.com/portabletext/editor/commit/6539bfc45ef0f31d38d475a2461725529b24f2f3) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.6.1

## 1.1.7

### Patch Changes

- [#1594](https://github.com/portabletext/editor/pull/1594) [`8ebc392`](https://github.com/portabletext/editor/commit/8ebc39284ac3c286c73046e99fef4e77193d4608) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update sanity monorepo to ^4.6.0

## 1.1.6

### Patch Changes

- Updated dependencies [[`7da6d79`](https://github.com/portabletext/editor/commit/7da6d790eab1566de522f65bf98410cc778fd303)]:
  - @portabletext/schema@1.2.0

## 1.1.5

### Patch Changes

- [#1582](https://github.com/portabletext/editor/pull/1582) [`b1acd3f`](https://github.com/portabletext/editor/commit/b1acd3f6e118195b3cbbc46c8dde619116ef4774) Thanks [@christianhg](https://github.com/christianhg)! - Mitigate `compileSchemaDefinitionToPortableTextMemberSchemaTypes` crashing for block object array fields

## 1.1.4

### Patch Changes

- Updated dependencies [[`1121f93`](https://github.com/portabletext/editor/commit/1121f9306b10481d10954f95211eed2ca20446f3)]:
  - @portabletext/schema@1.1.0

## 1.1.3

### Patch Changes

- [#1542](https://github.com/portabletext/editor/pull/1542) [`7f1d5a2`](https://github.com/portabletext/editor/commit/7f1d5a2e7576e51cba249721e9279d1b42f8bd99) Thanks [@stipsan](https://github.com/stipsan)! - Update LICENSE year from 2024 to 2025

- Updated dependencies [[`7f1d5a2`](https://github.com/portabletext/editor/commit/7f1d5a2e7576e51cba249721e9279d1b42f8bd99)]:
  - @portabletext/schema@1.0.1

## [1.1.2](https://github.com/portabletext/editor/compare/sanity-bridge-v1.1.1...sanity-bridge-v1.1.2) (2025-08-15)

### Bug Fixes

- reduce peer deps duplication and set min node 22 version ([#1532](https://github.com/portabletext/editor/issues/1532)) ([41aae56](https://github.com/portabletext/editor/commit/41aae568c208a3512683280319dbb018d13286da))

## [1.1.1](https://github.com/portabletext/editor/compare/sanity-bridge-v1.1.0...sanity-bridge-v1.1.1) (2025-08-14)

### Bug Fixes

- allow block objects and inline objects with the same name ([7c0beea](https://github.com/portabletext/editor/commit/7c0beeaa8fdc7167fc4c6b86bf9e668c20a5d6d4))
- **deps:** update sanity monorepo to ^4.4.0 ([6ba20dd](https://github.com/portabletext/editor/commit/6ba20dd704a244f4da157e1b543f89a6b4cb89db))
- **deps:** update sanity monorepo to ^4.4.1 ([697ec61](https://github.com/portabletext/editor/commit/697ec61fb74ad08ab0693377d483ab8765e2b8bd))
- make `sanitySchemaToPortableTextSchema` input more lax ([3162b5f](https://github.com/portabletext/editor/commit/3162b5f96e24cf6a0f17623365e4c07f557b1e25))

## [1.1.0](https://github.com/portabletext/editor/compare/sanity-bridge-v1.0.0...sanity-bridge-v1.1.0) (2025-08-13)

### Features

- add `sanitySchemaToPortableTextSchema` ([3f6e7be](https://github.com/portabletext/editor/commit/3f6e7be813e3c393db9637fd58da5bc02b40b277))

## 1.0.0 (2025-08-13)

### Features

- introduce `@portabletext/sanity-bridge` package ([a7c0ca7](https://github.com/portabletext/editor/commit/a7c0ca757c3d171a8b879e5c669bfc5264fd7fcd))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/schema bumped to 1.0.0

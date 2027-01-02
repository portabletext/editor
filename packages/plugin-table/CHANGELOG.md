# @portabletext/plugin-table

## 2.1.0-next.0

### Minor Changes

- [#3878](https://github.com/portabletext/editor/pull/3878) [`930a306`](https://github.com/portabletext/editor/commit/930a3067fa76d83d77fb6d48806c3296ec4181cf) Thanks [@christianhg](https://github.com/christianhg)! - feat: add a `blockName` option to `table.createBlock` for schemas that rename the text block

### Patch Changes

- [#3978](https://github.com/portabletext/editor/pull/3978) [`72dfa79`](https://github.com/portabletext/editor/commit/72dfa794334f85961045cdc1cc004c0589a64a60) Thanks [@christianhg](https://github.com/christianhg)! - fix: show cell text in the drag ghost when the cell field renames the text block
  
  When a cell's field renames the text block, such as `of: [{type: 'block', name: 'paragraph'}]`, dragging a row or column now shows the cell text in the ghost. Before, the ghost showed empty cells.

- [#3877](https://github.com/portabletext/editor/pull/3877) [`2bed828`](https://github.com/portabletext/editor/commit/2bed8286cc28632685ea5e2db20b35229741e586) Thanks [@christianhg](https://github.com/christianhg)! - fix: pad pasted table rows and columns with the schema's text block type
  
  Pasting a table fragment that grows the table now fills the new empty cells with the schema's text block (for example `text` in `defineSchema({block: {name: 'text'}})`) instead of always inserting a `block`, which a schema with a renamed text block does not allow.

- [#3942](https://github.com/portabletext/editor/pull/3942) [`0af014a`](https://github.com/portabletext/editor/commit/0af014aa477582214de5f197e7f478d2b8610883) Thanks [@christianhg](https://github.com/christianhg)! - fix: import the table plugin's traversal lookups from `@portabletext/traversal`
  
  `@portabletext/plugin-table` now depends on `@portabletext/traversal` and imports its traversal lookups from it, not from `@portabletext/editor/traversal`, which editor 9 removes. Behavior is unchanged.
- Updated dependencies [[`8e5e6aa`](https://github.com/portabletext/editor/commit/8e5e6aaa919fa02956c7e6633905dab10539326a), [`4f839c6`](https://github.com/portabletext/editor/commit/4f839c685c66eab79fc6ed022df39c5c73444d21), [`c0a8b5e`](https://github.com/portabletext/editor/commit/c0a8b5e4e5751047c3d7e77ba6d19d1813e0b028), [`a3ac734`](https://github.com/portabletext/editor/commit/a3ac7340e01c7e293644bf777fe684be77ca3bb4), [`12991a3`](https://github.com/portabletext/editor/commit/12991a3df9867e07ac24c571b8400c33906d49de), [`45640c9`](https://github.com/portabletext/editor/commit/45640c9803af8db9804ddf05a4c399dbe63d6652), [`235012a`](https://github.com/portabletext/editor/commit/235012a56496e9e9a1f29a5f8008ddff14a5fe0f), [`c38f990`](https://github.com/portabletext/editor/commit/c38f990709772a782c715742a5dcb8de0133317b), [`216fb52`](https://github.com/portabletext/editor/commit/216fb5210eec66f79e6c070b218be1e23aa05f59), [`8f6e3e2`](https://github.com/portabletext/editor/commit/8f6e3e239b5161aa01935929327f4c1ef29e96a9), [`91d91a4`](https://github.com/portabletext/editor/commit/91d91a4af5e4a4c7f97eb340981a84afe43770c8), [`c5de84c`](https://github.com/portabletext/editor/commit/c5de84c60df1ef0a03083d02426dd33343bfe4ea), [`785e32b`](https://github.com/portabletext/editor/commit/785e32bee94a7e52b43887908814c979dcdf8d7f), [`83ef2f0`](https://github.com/portabletext/editor/commit/83ef2f0676605a2b46b9620e5e126fc128eab77f), [`a7434ea`](https://github.com/portabletext/editor/commit/a7434ea6471a54699390e6c52026986ff0b44072), [`63ec683`](https://github.com/portabletext/editor/commit/63ec683ddbc15371efb1ae4307cba83617f6e1d9), [`d77bca2`](https://github.com/portabletext/editor/commit/d77bca264b9623a6113546d50d99336e5d78c8b4), [`6ea5c0a`](https://github.com/portabletext/editor/commit/6ea5c0a139ea7c1a8ad1be8997e92380e355135d), [`ab74d34`](https://github.com/portabletext/editor/commit/ab74d34d82ba598d8e75987ac3002dc449ef3f10), [`a8e5f6b`](https://github.com/portabletext/editor/commit/a8e5f6bef83793ed7885d5f61221eead8d79e90a), [`d27a376`](https://github.com/portabletext/editor/commit/d27a376f031f274052556840c8d05fceea9445cb), [`3c015c2`](https://github.com/portabletext/editor/commit/3c015c2159a8dee7f60b457c6467672bbf06d6cd), [`77b4cda`](https://github.com/portabletext/editor/commit/77b4cda5764d7b392d710c6578060d623b9e5507), [`e8ff5ae`](https://github.com/portabletext/editor/commit/e8ff5ae3823747b9e549354c4c3e579d4f70aaaa), [`da255f4`](https://github.com/portabletext/editor/commit/da255f42ec0c59bfc405ad46e5f2b1933c38630c), [`f6f0b4a`](https://github.com/portabletext/editor/commit/f6f0b4aee1788b6b894e5a146a60bb8376a7422c), [`2a773fa`](https://github.com/portabletext/editor/commit/2a773fa3ec398d763cd2af9367aa87d136951e9e), [`fb6e494`](https://github.com/portabletext/editor/commit/fb6e4941952717742e5606e21578b1286f01956d), [`5c5f64f`](https://github.com/portabletext/editor/commit/5c5f64f0cbfe358085bab8c5de9e30742761a590), [`8c00802`](https://github.com/portabletext/editor/commit/8c00802706dca649f243217631231df393e58013), [`a79f6c6`](https://github.com/portabletext/editor/commit/a79f6c6d71a1053f2107545d2aba11366b5f7f27), [`f8dcc76`](https://github.com/portabletext/editor/commit/f8dcc76caeb3aa787f642eeb14cbcd1134707fcf), [`e0921e8`](https://github.com/portabletext/editor/commit/e0921e878643fdd7177c1e78ec90fe91b982e3cb), [`ccf9b52`](https://github.com/portabletext/editor/commit/ccf9b52b2151a2d3b1280aa6b86a5836e840b562), [`95e8b35`](https://github.com/portabletext/editor/commit/95e8b3580c8fef682bbd8badcfeb40e5906eae0e), [`ac6121d`](https://github.com/portabletext/editor/commit/ac6121d21c5373a11dfaa1bcda6c1131a2ade56e), [`718d2be`](https://github.com/portabletext/editor/commit/718d2be010375ba9dd23d70a536530aae5f8dd9e), [`7208a1b`](https://github.com/portabletext/editor/commit/7208a1bc56ca59049b8c7cda99f77128933beb3d), [`8937a8d`](https://github.com/portabletext/editor/commit/8937a8d69e426a4a3f3f284873a529bc2202ea76), [`7bcc1e8`](https://github.com/portabletext/editor/commit/7bcc1e8d1c1ef581b13986b01531f9dc351a2655), [`79045f1`](https://github.com/portabletext/editor/commit/79045f1d57b66da3d9a20831c07440a9fdd173a8), [`172940c`](https://github.com/portabletext/editor/commit/172940c15bfd5ab050e49812607a9ce17fa2abb9), [`be03281`](https://github.com/portabletext/editor/commit/be03281252910647eb369d18092bcfaa164cdea7), [`79f5fd4`](https://github.com/portabletext/editor/commit/79f5fd4498af0274ee3deff5e007e4857bff0cfa), [`c952baa`](https://github.com/portabletext/editor/commit/c952baa0442be646eb1ed877a0f9908a7a8666cb), [`4d885d6`](https://github.com/portabletext/editor/commit/4d885d643a6985a5b98473ade6c6fefa166cfc54), [`8eb0f78`](https://github.com/portabletext/editor/commit/8eb0f78e9b73efe306cc825981cd2f1c2bc37393), [`9758101`](https://github.com/portabletext/editor/commit/97581019a8024c583ea12e4ee4f998ec2aff2197), [`3698843`](https://github.com/portabletext/editor/commit/36988435d55fed7d79bcfa8bebc81403ac4989cc), [`c0a31eb`](https://github.com/portabletext/editor/commit/c0a31eb421e9ea84e2ef55a16c4e2d3c22be0c35), [`efb9be6`](https://github.com/portabletext/editor/commit/efb9be661021b6adf7b0e22098f3285970ac55d6), [`8c33634`](https://github.com/portabletext/editor/commit/8c33634faca9f017739df1cab4a4c3fe25d06038), [`c822e68`](https://github.com/portabletext/editor/commit/c822e68640ec33342bb790909193300bbc3a330a), [`51cdc44`](https://github.com/portabletext/editor/commit/51cdc447456833b9b1d6562a30c328a3d51b8f96), [`aa46263`](https://github.com/portabletext/editor/commit/aa462630bc374e0790b34d7186d0a7ba87558f43), [`71c15cc`](https://github.com/portabletext/editor/commit/71c15cc81af2cbc7a0ae9b3ad500b9bd6efe4479), [`cc32bda`](https://github.com/portabletext/editor/commit/cc32bda0a6b2408741cf337ee278e09db341f8e4), [`40b8126`](https://github.com/portabletext/editor/commit/40b812660ced56d878947debb2cda8694d507760), [`19856ca`](https://github.com/portabletext/editor/commit/19856ca446ce98cf002e5a065d158603491660dd), [`0a36e0d`](https://github.com/portabletext/editor/commit/0a36e0d6c0148e77c7bf89049daf76b4b6bde172), [`0cd334d`](https://github.com/portabletext/editor/commit/0cd334d8d963b2645a76bfc3d4eee04fe1e25aff), [`85fd677`](https://github.com/portabletext/editor/commit/85fd6775b49996596dc53d98be21f82f004aefcb), [`8c8bc18`](https://github.com/portabletext/editor/commit/8c8bc18a8ab948c7fd551bf69aa11177240d73ea), [`b560b03`](https://github.com/portabletext/editor/commit/b560b031bd8549d254f1c200518df22447646546), [`e4e4d1b`](https://github.com/portabletext/editor/commit/e4e4d1bc8cff842e5e4176979479a4bafc5061a8), [`0bab687`](https://github.com/portabletext/editor/commit/0bab6879efdd0443bb5d9295130927e64799190c), [`5824234`](https://github.com/portabletext/editor/commit/5824234bd36536248d2ef9082b6eb7cee65ad0dc), [`e8ab5c0`](https://github.com/portabletext/editor/commit/e8ab5c01fa6e8d844664e650c1dd4761655c7687), [`c18aa28`](https://github.com/portabletext/editor/commit/c18aa2803ede7589a54ec66a8acdb8b640d399aa), [`00f3a82`](https://github.com/portabletext/editor/commit/00f3a82d0fd5afd472b661e6947e1846181ea4b5), [`5534198`](https://github.com/portabletext/editor/commit/5534198fe9efd1eeb31f454e0c5b8a9baf0f46d8), [`64d4a87`](https://github.com/portabletext/editor/commit/64d4a87adbca26b220e35427abb96fdf6d4dd9f8), [`b3125b6`](https://github.com/portabletext/editor/commit/b3125b657a0b1d186b0a22f9224cea3db93c385c), [`5fa709c`](https://github.com/portabletext/editor/commit/5fa709c1e76c0eb6ef44aec4445b854e0babd8d5), [`e99d949`](https://github.com/portabletext/editor/commit/e99d9493249eb80078033527e523b7339340b2d4), [`b993cec`](https://github.com/portabletext/editor/commit/b993cec04e90ffaf0c44292a2671f6d6f026d5c9), [`6e05c5c`](https://github.com/portabletext/editor/commit/6e05c5ca76c7986d998d0fc1ad1940ed1ebc75f6), [`2bf2651`](https://github.com/portabletext/editor/commit/2bf26518ada25606f108ece38f3db4b86f6ce85c), [`0b3524c`](https://github.com/portabletext/editor/commit/0b3524c6aeb6bb0705de1d7b742708056b5c9509), [`74e75b7`](https://github.com/portabletext/editor/commit/74e75b7495211e515e6fc976818da8d32b40b762), [`5163c58`](https://github.com/portabletext/editor/commit/5163c5868836243f8376118f6b221c20a173f431), [`ebe9076`](https://github.com/portabletext/editor/commit/ebe9076329e65a7713a8b89337a3724a69448e56), [`9f30c5e`](https://github.com/portabletext/editor/commit/9f30c5e370c906fcaa3231124b7ff73e15588d8f), [`7c30121`](https://github.com/portabletext/editor/commit/7c30121b3fb4041a01dfea27602e9bb1a06b2c4c), [`3d295cc`](https://github.com/portabletext/editor/commit/3d295ccec1b7f7477d1bf7a9a475b34652d0869b), [`52acd4b`](https://github.com/portabletext/editor/commit/52acd4b6ea3ee184c41408b98678c70e9ffa5d75), [`23b0aec`](https://github.com/portabletext/editor/commit/23b0aec551c25d7f7c624ab511301fe270b5b41a), [`65f223b`](https://github.com/portabletext/editor/commit/65f223ba0dd9eb937c0d83485975d2bb5c4679da), [`788b0e7`](https://github.com/portabletext/editor/commit/788b0e744176aafc5a40d91f21c3ab6389cf6c48), [`3844071`](https://github.com/portabletext/editor/commit/38440711f355ecebb1bd7e89df8894d956d585e3), [`958dcec`](https://github.com/portabletext/editor/commit/958dcec77afc1dd8d4d59b165193e31f1b5f0bd7), [`323b638`](https://github.com/portabletext/editor/commit/323b6381f2c6c429a0324c2338f6839e01a2d1c6), [`61fe0c3`](https://github.com/portabletext/editor/commit/61fe0c316718739688ba432d0cd7e4ee35c3c17b), [`9dee8aa`](https://github.com/portabletext/editor/commit/9dee8aa36e4cc3095853cf54fea825e0d3732ad5), [`9273d10`](https://github.com/portabletext/editor/commit/9273d108a014943f51b965b1c61f6fe04ff7f8e2), [`52621af`](https://github.com/portabletext/editor/commit/52621afef9f60fea2a9dc63d5f1cade06fe28995), [`b77354f`](https://github.com/portabletext/editor/commit/b77354f1c912c9f929e61cf341af4f7007f54c48), [`f8004c3`](https://github.com/portabletext/editor/commit/f8004c33a48e730e074c1508ae1cb6dc693a26bb), [`6245b7a`](https://github.com/portabletext/editor/commit/6245b7aa4bd6342d691d8cc11e25857efcd6cb7f), [`f89f6be`](https://github.com/portabletext/editor/commit/f89f6be3ce1552704bc1803f807a92417d9f25a9), [`4e29a19`](https://github.com/portabletext/editor/commit/4e29a1923a5cfaf5ddd76acbd3bd73513c39ab2d), [`fcc695b`](https://github.com/portabletext/editor/commit/fcc695bb73c358589fe71fd337551af46b7b01ef), [`ce7f880`](https://github.com/portabletext/editor/commit/ce7f880cf2e0bb98849dce73cf259175348c9353), [`b8148b3`](https://github.com/portabletext/editor/commit/b8148b3e503930276ca1c53621ca3a6928d4e86f)]:
  - @portabletext/editor@9.0.0-next.0
  - @portabletext/traversal@1.2.0-next.0

## 2.0.31

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.3.0`

## 2.0.30

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.17`

## 2.0.29

### Patch Changes

- [#3743](https://github.com/portabletext/editor/pull/3743) [`2691d09`](https://github.com/portabletext/editor/commit/2691d09fe05f21a154a98b5e9fd9ed503677e3e8) Thanks [@christianhg](https://github.com/christianhg)! - fix: list `portable-text` and `portable-text-editor` in the npm keywords of @portabletext/plugin-table
  
  npm search and keyword filters now find it under `portable-text` and `portable-text-editor`. It no longer lists `portabletext`.
- Updated dependencies [[`f5ac5a0`](https://github.com/portabletext/editor/commit/f5ac5a0cc8ad6ce18f54147a90e7be898868aa5e)]:
  - @portabletext/keyboard-shortcuts@3.0.2

## 2.0.28

### Patch Changes

- [#3714](https://github.com/portabletext/editor/pull/3714) [`cbacd9a`](https://github.com/portabletext/editor/commit/cbacd9a3dc50404e9b1bbac5c04dacb7f0229532) Thanks [@christianhg](https://github.com/christianhg)! - fix(plugin-table): point the npm homepage to www.portabletext.org
  
  The package's npm page now links to https://www.portabletext.org.
- Updated dependencies [[`20bea8f`](https://github.com/portabletext/editor/commit/20bea8fc2afe8fe3a00405dc3bada443211034b7)]:
  - @portabletext/keyboard-shortcuts@3.0.1

## 2.0.27

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.14`

## 2.0.26

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.13`

## 2.0.25

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.12`

## 2.0.24

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.11`

## 2.0.23

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.10`

## 2.0.22

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.9`

## 2.0.21

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.8`

## 2.0.20

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.7`

## 2.0.19

### Patch Changes

- [#3260](https://github.com/portabletext/editor/pull/3260) [`dabaea4`](https://github.com/portabletext/editor/commit/dabaea4a182054032a83324799a1d480cd2b7c9e) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react to ^19.3.1

## 2.0.18

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.5`

## 2.0.17

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.4`

## 2.0.16

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.3`

## 2.0.15

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.2`

## 2.0.14

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.1`

## 2.0.13

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.0`

## 2.0.12

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.8`

## 2.0.11

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.7`

## 2.0.10

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.6`

## 2.0.9

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.5`

## 2.0.8

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.4`

## 2.0.7

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.3`

## 2.0.6

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.2`

## 2.0.5

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.1`

## 2.0.4

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.0`

## 2.0.3

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.0.3`

## 2.0.2

### Patch Changes

- Updated dependencies [[`b5739d5`](https://github.com/portabletext/editor/commit/b5739d55389ed2b47546cb5309a237c353d8335c)]:
  - @portabletext/editor@8.0.2

## 2.0.1

### Patch Changes

- Updated dependencies [[`34717cf`](https://github.com/portabletext/editor/commit/34717cf511de9485b265ce53eec57be5eaf07d95)]:
  - @portabletext/editor@8.0.1

## 2.0.0

### Major Changes

- [#3110](https://github.com/portabletext/editor/pull/3110) [`09aa881`](https://github.com/portabletext/editor/commit/09aa8813211bc26d1a75f94a2ff619fae6e132cb) Thanks [@christianhg](https://github.com/christianhg)! - feat!: drop the legacy `main` and `module` fields

  Every package now declares its entry points through the `exports` map only. Node, all maintained bundlers, and TypeScript (`moduleResolution: 'bundler'`, 'node16', or 'nodenext') resolve through `exports`; only tooling that predates `exports` support read `main` or `module` and can no longer resolve these packages.

- [#3106](https://github.com/portabletext/editor/pull/3106) [`3ce5a1d`](https://github.com/portabletext/editor/commit/3ce5a1d00caec9593a4f8d240d05df90505ca655) Thanks [@christianhg](https://github.com/christianhg)! - feat!: require node 22.12 or later

  Node.js 22.12 or later is now required. The previous range also allowed Node.js 20.19 and later; Node.js 20 reached end of life in April 2026 and is no longer supported. `@portabletext/editor` and `@portabletext/markdown` also move to `@portabletext/to-html` v6 and `@portabletext/toolkit` v6, which carry the same Node.js requirement.

### Patch Changes

- Updated dependencies [[`09aa881`](https://github.com/portabletext/editor/commit/09aa8813211bc26d1a75f94a2ff619fae6e132cb), [`7718cf0`](https://github.com/portabletext/editor/commit/7718cf049b96fd8d3461211bc1dabc7bbcbb81f8), [`bf3373a`](https://github.com/portabletext/editor/commit/bf3373ae78698ab0dd69f2705bde864732d03e18), [`59d71ca`](https://github.com/portabletext/editor/commit/59d71ca58eeb1289f0cef65b8fde3841bbcb99e0), [`7892af2`](https://github.com/portabletext/editor/commit/7892af22d1144f2ebe32fb6f857c671330c6ab6a), [`2db496d`](https://github.com/portabletext/editor/commit/2db496dc53c22b7961d1121009032145429b9653), [`e2d081e`](https://github.com/portabletext/editor/commit/e2d081e5b9a257ec09299d8e2f9f0b9389fdc7a6), [`09c5741`](https://github.com/portabletext/editor/commit/09c5741b4a8186f64fa5523e5324b751c051d1ad), [`83a0438`](https://github.com/portabletext/editor/commit/83a04382ed4f79bec3b4cf8e741e4478c68b7f6f), [`3ce5a1d`](https://github.com/portabletext/editor/commit/3ce5a1d00caec9593a4f8d240d05df90505ca655), [`73cf0e1`](https://github.com/portabletext/editor/commit/73cf0e1b48d35dbfc348d8556154a61a7890dde3), [`6fde634`](https://github.com/portabletext/editor/commit/6fde634789e87f97d42d428d823e1cbc4f060367), [`fe7de91`](https://github.com/portabletext/editor/commit/fe7de913129d807c0e05464c0df33dc6a189e0e2)]:
  - @portabletext/editor@8.0.0
  - @portabletext/keyboard-shortcuts@3.0.0

## 1.3.18

### Patch Changes

- Updated dependencies [[`e6a55a9`](https://github.com/portabletext/editor/commit/e6a55a9918e7ca78c5d3e9a2ef95854ec2df2e66), [`51e4bfe`](https://github.com/portabletext/editor/commit/51e4bfe39f7e25fd1d36305a95b5816ae02e7126)]:
  - @portabletext/editor@7.12.0

## 1.3.17

### Patch Changes

- Updated dependencies [[`5c61867`](https://github.com/portabletext/editor/commit/5c618674c28627ad742f326076d9e27d4a09ddf1), [`9e3b7be`](https://github.com/portabletext/editor/commit/9e3b7be9cf95772a32724acea69cee233f0d9f9f), [`fbb9a98`](https://github.com/portabletext/editor/commit/fbb9a9824dcea07aad66a4c69bb33db6c3fe0be8), [`2c97777`](https://github.com/portabletext/editor/commit/2c97777c56746a418b582258268b452b6168a32b), [`2f5c148`](https://github.com/portabletext/editor/commit/2f5c148b42a0f1dc5c1efb535ca4afd680e831b0), [`e7df9b8`](https://github.com/portabletext/editor/commit/e7df9b8ffcf51f984bb14439dbeaaa9a348b9b45), [`eb8cb6c`](https://github.com/portabletext/editor/commit/eb8cb6cff6c793e107cc1d5f4c85b78ba565b74b), [`75d2dc4`](https://github.com/portabletext/editor/commit/75d2dc4ddfd5ae7f6be0630339d5fb34f6e0a750), [`45fd070`](https://github.com/portabletext/editor/commit/45fd0706b72b92e5a663bdc019e1e464972eafb5), [`bfd7058`](https://github.com/portabletext/editor/commit/bfd7058700754ba7ac5af35aae99b2bc8ce70dfb), [`8c72f76`](https://github.com/portabletext/editor/commit/8c72f7622108f406d7930a9905f9c517a2e9c181), [`db10bb7`](https://github.com/portabletext/editor/commit/db10bb7a3659f02d11b8aca5cc2424e62314faec)]:
  - @portabletext/editor@7.11.0

## 1.3.16

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@7.10.19

## 1.3.15

### Patch Changes

- [#3012](https://github.com/portabletext/editor/pull/3012) [`94b4106`](https://github.com/portabletext/editor/commit/94b4106a22fd44096fd8b8bcc594ebf8918ff60d) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react to ^19.2.8

- [#3061](https://github.com/portabletext/editor/pull/3061) [`093a86f`](https://github.com/portabletext/editor/commit/093a86fac7c178d16d0543fe731294ba9f0cba53) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @floating-ui/dom to ^1.8.0

- Updated dependencies [[`94b4106`](https://github.com/portabletext/editor/commit/94b4106a22fd44096fd8b8bcc594ebf8918ff60d), [`5f073b5`](https://github.com/portabletext/editor/commit/5f073b53ae184606e52cb52567f688c7805a7515)]:
  - @portabletext/editor@7.10.18

## 1.3.14

### Patch Changes

- [#3042](https://github.com/portabletext/editor/pull/3042) [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c) Thanks [@stipsan](https://github.com/stipsan)! - fix: add a `module` entry point

  Every package now declares `module` alongside `main`, pointing at the ESM build.
  Bundlers that predate `exports` use it to pick the ESM output instead of falling
  back to `main`.

- [#3042](https://github.com/portabletext/editor/pull/3042) [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c) Thanks [@stipsan](https://github.com/stipsan)! - fix: stop publishing `src` on npm

  The tarball carried `src/ui/styles.css` and a hand-written Node stub, because
  `@portabletext/plugin-table/ui/styles.css` resolved into `src`. The stylesheet
  now ships minified from `dist` next to a generated no-op shim for runtimes that
  cannot load `.css` files, and `src` is gone from the package. The import
  specifier is unchanged, and the `light-dark()` tokens still resolve against the
  consumer's `color-scheme`.

  The package also declares `sideEffects: ["*.css"]`, so bundlers keep the
  stylesheet instead of tree-shaking the import away.

- Updated dependencies [[`7e1bc11`](https://github.com/portabletext/editor/commit/7e1bc11554247318356aef8f36151763674c6dcb), [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c), [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c), [`46c019c`](https://github.com/portabletext/editor/commit/46c019cc3ae1112c1027059b06d80432fd2ca1d7)]:
  - @portabletext/editor@7.10.17
  - @portabletext/keyboard-shortcuts@2.1.4

## 1.3.13

### Patch Changes

- Updated dependencies [[`b18469f`](https://github.com/portabletext/editor/commit/b18469f7c73ef036c633142f3864ed16a70fa93c)]:
  - @portabletext/editor@7.10.16

## 1.3.12

### Patch Changes

- Updated dependencies [[`520e1be`](https://github.com/portabletext/editor/commit/520e1bebae3aa6853262b66775f9e941217c7eaf), [`ff7e095`](https://github.com/portabletext/editor/commit/ff7e095f681967031bd84d586a7a0f0f7a27e671), [`03a0aaa`](https://github.com/portabletext/editor/commit/03a0aaa8861debda4d1ba81f8af3b3e73409588d)]:
  - @portabletext/editor@7.10.15

## 1.3.11

### Patch Changes

- Updated dependencies [[`04bc38e`](https://github.com/portabletext/editor/commit/04bc38ebc01a7dad7824bf1654306186475364af)]:
  - @portabletext/editor@7.10.14

## 1.3.10

### Patch Changes

- Updated dependencies [[`68b5d17`](https://github.com/portabletext/editor/commit/68b5d174f5be776c4e9304ba53af0ef95e60ee3b)]:
  - @portabletext/editor@7.10.13

## 1.3.9

### Patch Changes

- Updated dependencies [[`5ddcc5b`](https://github.com/portabletext/editor/commit/5ddcc5b42ec2560cde1650489d9219212c5d67b1), [`c600e92`](https://github.com/portabletext/editor/commit/c600e92bb94ec52762f63983bbd48f7b64654bfb)]:
  - @portabletext/editor@7.10.12

## 1.3.8

### Patch Changes

- Updated dependencies [[`86bf426`](https://github.com/portabletext/editor/commit/86bf426af85f54c3acab61bffa3e3bfa8d976d5b)]:
  - @portabletext/editor@7.10.11

## 1.3.7

### Patch Changes

- Updated dependencies [[`1aea458`](https://github.com/portabletext/editor/commit/1aea458849ecbb2ee5c88e97bfba1fc0ab6adbc7)]:
  - @portabletext/editor@7.10.10

## 1.3.6

### Patch Changes

- Updated dependencies [[`fae7074`](https://github.com/portabletext/editor/commit/fae7074fb1617a7da35bb22a1a18e473ce1cc0b9), [`1676271`](https://github.com/portabletext/editor/commit/16762713632e5fe66e6a58f9214cc9ccd89e6f31), [`6592c0d`](https://github.com/portabletext/editor/commit/6592c0d82742c28bd2f4f27f78997456653bd8c8)]:
  - @portabletext/editor@7.10.9

## 1.3.5

### Patch Changes

- Updated dependencies [[`32c622e`](https://github.com/portabletext/editor/commit/32c622eb6c377a28646195ada69e8a47d30bb690)]:
  - @portabletext/editor@7.10.8

## 1.3.4

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@7.10.7

## 1.3.3

### Patch Changes

- Updated dependencies [[`44fd221`](https://github.com/portabletext/editor/commit/44fd221b6e2e13d6debda5d443f9f4ec596dca50)]:
  - @portabletext/editor@7.10.6

## 1.3.2

### Patch Changes

- Updated dependencies [[`c94a206`](https://github.com/portabletext/editor/commit/c94a206be68bf35ec3db9b9b260ff82ee50ef3d9)]:
  - @portabletext/editor@7.10.5

## 1.3.1

### Patch Changes

- Updated dependencies [[`e3997a4`](https://github.com/portabletext/editor/commit/e3997a4f8d86304767d0ba0eafb2845be126dd9a), [`3e199ef`](https://github.com/portabletext/editor/commit/3e199ef38b969b5c993e16466872a561de0e6e0f)]:
  - @portabletext/editor@7.10.4

## 1.3.0

### Minor Changes

- [#2951](https://github.com/portabletext/editor/pull/2951) [`ede35c4`](https://github.com/portabletext/editor/commit/ede35c464b2bb25b58fe56b34d50fbf28ce1e722) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `tokens` to the reference `Table` for per-instance theming

  Themes that only exist as runtime objects could not reach the plugin's
  custom properties without writing them to a shared DOM scope themselves,
  which breaks down when multiple tables need different values and when the
  chrome portals outside the host's wrapper. `Table` now takes an optional
  `tokens` record keyed by the documented `--pt-plugin-table-*` names and
  applies the values inline to its own roots, including the portal layers.
  The `TableTokens` type is exported from `@portabletext/plugin-table/ui`.

## 1.2.0

### Minor Changes

- [#2949](https://github.com/portabletext/editor/pull/2949) [`ef8699c`](https://github.com/portabletext/editor/commit/ef8699cc6753ceb1b4189a5ea9ef6af5c96ca625) Thanks [@christianhg](https://github.com/christianhg)! - feat: add `labels` to the reference `Table` for chrome string overrides

  The chrome's rendered strings (aria-labels and tooltips) were hardcoded
  English. `Table` now takes an optional `labels` record, merged over the
  defaults, with keys `add-column`, `add-row`, `column-handle`,
  `delete-column`, `delete-row`, `insert-here`, `menu-delete-table`,
  `menu-header-row`, `menu-select-table`, `row-handle`, and
  `table-options`. The `TableLabels` type is exported from
  `@portabletext/plugin-table/ui`. The `menu-*` keys only render when the
  built-in menu does; a `renderMenu` widget carries its own strings.

## 1.1.4

### Patch Changes

- [#2947](https://github.com/portabletext/editor/pull/2947) [`e1e8254`](https://github.com/portabletext/editor/commit/e1e82548951df714808275682f02324f56712a50) Thanks [@christianhg](https://github.com/christianhg)! - fix: ship the `styles.css` Node stub in the published package

  1.1.3 pointed the `node`/`default` conditions of the `./ui/styles.css`
  export at a file excluded from the tarball, so resolving the stylesheet
  outside a browser bundler failed with a module-not-found error instead of
  the intended no-op.

## 1.1.3

### Patch Changes

- [#2945](https://github.com/portabletext/editor/pull/2945) [`5f41177`](https://github.com/portabletext/editor/commit/5f411773504cfe3bbf56d9fa7a4447d182497559) Thanks [@christianhg](https://github.com/christianhg)! - fix: resolve the `./ui/styles.css` export to a no-op module in Node

  Importing the stylesheet from code that also runs outside a browser
  bundler (server-side rendering, Node scripts importing a consuming
  package) crashed Node's ESM loader, which cannot import CSS. The export
  now carries resolution conditions: bundlers resolve `browser`/`style` to
  the real stylesheet, Node and unknown resolvers get an empty JS module.

## 1.1.2

### Patch Changes

- [#2943](https://github.com/portabletext/editor/pull/2943) [`fe5f93a`](https://github.com/portabletext/editor/commit/fe5f93a0c47d3d432771f828540ae92b030af465) Thanks [@christianhg](https://github.com/christianhg)! - fix: re-measure chrome geometry when rows or columns are reordered

  Moving a row (or column) of a different size than its neighbors left the
  gutter dots, handles, and lanes at their old positions: the reorder swaps
  offsets without resizing any element, so nothing triggered a re-measure.
  The chrome now re-measures whenever the table's row or cell order changes.

## 1.1.1

### Patch Changes

- [#2942](https://github.com/portabletext/editor/pull/2942) [`2ffe479`](https://github.com/portabletext/editor/commit/2ffe479e5e601a76d585e33f00ee79be8080d843) Thanks [@christianhg](https://github.com/christianhg)! - fix: chrome buttons activate with `Space` and `Enter`

  The extend lanes, boundary insert dots, row and column handles, the trash
  chip, and the built-in menu trigger could be focused with the keyboard but
  not activated: they acted on pointer presses only. They now activate on
  `click`, which serves pointer and keyboard alike; a handle activation
  selects its row or column, same as a press without a drag. For pointers
  this moves the action from press to release, matching platform buttons and
  allowing drag-off to cancel.

- [#2941](https://github.com/portabletext/editor/pull/2941) [`d227474`](https://github.com/portabletext/editor/commit/d2274749562077697804250d56471b1f266a50af) Thanks [@christianhg](https://github.com/christianhg)! - fix: mark header cells with `data-pt-plugin-table-header` for host CSS

  Header cells set their weight through an inline style, which only reaches
  text that inherits. Hosts whose text components declare their own weight
  can now restore it with a rule against the new attribute (see the README's
  Theming section). The weight itself becomes a theming token,
  `--pt-plugin-table-header-weight` (default `600`), consumed by the cell and
  the drag ghost alike.

  All plugin-rendered state attributes now carry the full
  `data-pt-plugin-table-` prefix: the previously undocumented `data-selected`
  (selected rows) and `data-cell-range` (the table while a rectangle is
  active) become `data-pt-plugin-table-selected` and
  `data-pt-plugin-table-cell-range`.

- Updated dependencies [[`b1bb99e`](https://github.com/portabletext/editor/commit/b1bb99e06b6af10914578e86ae325addce8a0016)]:
  - @portabletext/editor@7.10.3

## 1.1.0

### Minor Changes

- [#2910](https://github.com/portabletext/editor/pull/2910) [`53335e2`](https://github.com/portabletext/editor/commit/53335e2a60fe1b44cf88204bcb48684b9459f823) Thanks [@christianhg](https://github.com/christianhg)! - feat(plugin-table): arrow navigation escapes the table when nothing lies beyond

  `ArrowDown` from any bottom-row cell and `ArrowUp` from any top-row cell now exit the table: into the neighboring block when one exists, entering at the caret's horizontal position, or by inserting an empty text block beyond the table and moving the caret into it when nothing lies there. Previously the caret could walk sideways through the edge row's cells or get stuck inside the table.

### Patch Changes

- [#2934](https://github.com/portabletext/editor/pull/2934) [`2ff6709`](https://github.com/portabletext/editor/commit/2ff670971c8460b566ed11a5e7921ed311391a2f) Thanks [@christianhg](https://github.com/christianhg)! - fix: hide the portaled chrome when its anchor scrolls out of view

  The trash chip and the table menu tracked the table on scroll but never clipped against it, so scrolling the table out of the editor's scrollport left them floating over unrelated UI. The chrome now anchors through `@floating-ui/dom`: the trash chip hides when its handle is clipped, the built-in menu closes when its trigger scrolls out, and a menu rendered through `renderMenu` closes the same way (its anchor unmounts it).

- [#2910](https://github.com/portabletext/editor/pull/2910) [`53335e2`](https://github.com/portabletext/editor/commit/53335e2a60fe1b44cf88204bcb48684b9459f823) Thanks [@christianhg](https://github.com/christianhg)! - fix: `Tab` inside a list item in a cell indents instead of navigating

  Cell navigation yields `Tab`/`Shift+Tab` to the editor's list handling when the caret sits in a list item, so indenting and unindenting inside cells works; navigation keeps `Tab` everywhere else in a cell.

- Updated dependencies [[`b339b25`](https://github.com/portabletext/editor/commit/b339b254444512d8de9a92eeb4773fb2777c4f96), [`2be9720`](https://github.com/portabletext/editor/commit/2be972078e0936bc7b52d4384edf723291faa47c)]:
  - @portabletext/editor@7.10.2

## 1.0.1

### Patch Changes

- Updated dependencies [[`4ecfa0c`](https://github.com/portabletext/editor/commit/4ecfa0cfa97539657b61cf40b3f6d41593f0e7b7)]:
  - @portabletext/editor@7.10.1

## 0.0.23

### Patch Changes

- Updated dependencies [[`067d3e8`](https://github.com/portabletext/editor/commit/067d3e805b7f0b0c01c1e5dbf0c08e800363cf83), [`cbdf301`](https://github.com/portabletext/editor/commit/cbdf3017be649430a7deb0159c1af3a8c83b8704), [`0b82b78`](https://github.com/portabletext/editor/commit/0b82b78ec06c2e000892e1283cdca57fb37d424e), [`f42372f`](https://github.com/portabletext/editor/commit/f42372f1fb8fdacb0b4f250d16a9adaeb9b42574), [`ebff16b`](https://github.com/portabletext/editor/commit/ebff16b56ca7659f806da8b49f75f890e651ff93), [`ebb41dc`](https://github.com/portabletext/editor/commit/ebb41dc0536390f3d1aa2a53bee7ba606306900f), [`2f2d6e9`](https://github.com/portabletext/editor/commit/2f2d6e9ff47c2bc8dad14679939599e26610afaf), [`98f8340`](https://github.com/portabletext/editor/commit/98f83404ec6813b294c09f3ea879a8e7a8792952), [`2831cd9`](https://github.com/portabletext/editor/commit/2831cd9aaa84124bcdb1bd3012bd70a56108f899), [`5dc3030`](https://github.com/portabletext/editor/commit/5dc3030a570710650e838cfcc375e3f0da392b0e), [`f242007`](https://github.com/portabletext/editor/commit/f2420072a74004239502da2413b45d200c1a8022), [`70c90d1`](https://github.com/portabletext/editor/commit/70c90d1db79f3272692012ea99a8e104b736a7f0)]:
  - @portabletext/editor@7.10.0

## 0.0.22

### Patch Changes

- Updated dependencies [[`e8b43db`](https://github.com/portabletext/editor/commit/e8b43db6f14358904a2a328dc17a01f011010ac5), [`50424f9`](https://github.com/portabletext/editor/commit/50424f921d2b6d484cec190b974c28b551ebc1e8), [`24996df`](https://github.com/portabletext/editor/commit/24996df6b0471233a7adeeefbddda4a0965a1ae7)]:
  - @portabletext/editor@7.9.0

## 0.0.21

### Patch Changes

- Updated dependencies [[`1fbedd4`](https://github.com/portabletext/editor/commit/1fbedd4bf013fcb76dbcfb36b3e8d9fa3e163f39), [`e71e642`](https://github.com/portabletext/editor/commit/e71e642956c6b6988416a02ddf71db2dc53a9483), [`ed1845e`](https://github.com/portabletext/editor/commit/ed1845ef9c7075b58596405c62435de14389893e), [`39f9c40`](https://github.com/portabletext/editor/commit/39f9c406b371ce546df0629f9abc684941245c3c), [`cd56b64`](https://github.com/portabletext/editor/commit/cd56b641480a00125d098ff09472394aba631f13), [`46593d5`](https://github.com/portabletext/editor/commit/46593d537ff9d4aa1ef7f3e0ab3333266c749bbb)]:
  - @portabletext/editor@7.8.2

## 0.0.20

### Patch Changes

- Updated dependencies [[`8a84ef6`](https://github.com/portabletext/editor/commit/8a84ef66b97560d00884b63e41cc4d4dd5e90ce4)]:
  - @portabletext/editor@7.8.1

## 0.0.19

### Patch Changes

- [#2845](https://github.com/portabletext/editor/pull/2845) [`6958b15`](https://github.com/portabletext/editor/commit/6958b15f6aba430a65630b2a6aef4db2d6eeb79e) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react monorepo

- Updated dependencies [[`6958b15`](https://github.com/portabletext/editor/commit/6958b15f6aba430a65630b2a6aef4db2d6eeb79e), [`76af976`](https://github.com/portabletext/editor/commit/76af9766fd17334a40b24140e08d114967a31645), [`4c41139`](https://github.com/portabletext/editor/commit/4c41139245fe2e496465a6ef46bbcd70f1ef56c9), [`80c6a80`](https://github.com/portabletext/editor/commit/80c6a8032c0295109c2729b4b9426fc31da59aa5)]:
  - @portabletext/editor@7.8.0

## 0.0.18

### Patch Changes

- Updated dependencies [[`38867cb`](https://github.com/portabletext/editor/commit/38867cb45f3c024cdb402a7caf98511121f88383), [`cdf16f9`](https://github.com/portabletext/editor/commit/cdf16f909eea6fdff36a49265884324e9881eaab), [`b268769`](https://github.com/portabletext/editor/commit/b26876928247ef3357b3c238dc069e569289e555), [`3aa6a39`](https://github.com/portabletext/editor/commit/3aa6a398534e71a01a9c711cbeb474eb815d4fdd)]:
  - @portabletext/editor@7.7.0

## 0.0.17

### Patch Changes

- Updated dependencies [[`29091fe`](https://github.com/portabletext/editor/commit/29091fe7c4d11c5bfc2907d24d921c3a0206bf8a)]:
  - @portabletext/editor@7.6.2

## 0.0.16

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@7.6.1

## 0.0.15

### Patch Changes

- Updated dependencies [[`2668d66`](https://github.com/portabletext/editor/commit/2668d66c7eb23bed7e4f5f6ad04ed6753f8a0d68), [`0768dc5`](https://github.com/portabletext/editor/commit/0768dc5ecff4a5ee90b58242f35a54ac3f6cfbb0), [`737d618`](https://github.com/portabletext/editor/commit/737d618ac78a3ae133701862861f03b9c39a3656)]:
  - @portabletext/editor@7.6.0

## 0.0.14

### Patch Changes

- Updated dependencies [[`c98ddb6`](https://github.com/portabletext/editor/commit/c98ddb6a99829cd6fb14b4b84b65b0857699f0a1)]:
  - @portabletext/editor@7.5.2

## 0.0.13

### Patch Changes

- Updated dependencies [[`68e1f0b`](https://github.com/portabletext/editor/commit/68e1f0b64e59c5923a8cd715cf4fbd59d16f011c)]:
  - @portabletext/editor@7.5.1

## 0.0.12

### Patch Changes

- Updated dependencies [[`5ee8bff`](https://github.com/portabletext/editor/commit/5ee8bffd81826885930b78c35144726fe36b7eb1)]:
  - @portabletext/editor@7.5.0

## 0.0.11

### Patch Changes

- Updated dependencies [[`8ed6233`](https://github.com/portabletext/editor/commit/8ed623380c516add8851fedec26eba62edd13198)]:
  - @portabletext/editor@7.4.0

## 0.0.10

### Patch Changes

- Updated dependencies [[`9173892`](https://github.com/portabletext/editor/commit/91738928cf069ba7b6bf33bb60afea14de678af7)]:
  - @portabletext/editor@7.3.4

## 0.0.9

### Patch Changes

- Updated dependencies [[`1e0d25d`](https://github.com/portabletext/editor/commit/1e0d25d2e909272298c80193f71b604dfde9d7ea)]:
  - @portabletext/editor@7.3.3

## 0.0.8

### Patch Changes

- Updated dependencies [[`c92beef`](https://github.com/portabletext/editor/commit/c92beefeb17631046ea1b5e04c3aa9c4274f520e)]:
  - @portabletext/editor@7.3.2

## 0.0.7

### Patch Changes

- Updated dependencies [[`cfcb9ec`](https://github.com/portabletext/editor/commit/cfcb9ecf2b683bf7c71fb32daa63bbd1935a4d05)]:
  - @portabletext/editor@7.3.1

## 0.0.6

### Patch Changes

- Updated dependencies [[`2b4d9a2`](https://github.com/portabletext/editor/commit/2b4d9a215dfaf2417afec3d9b097776e4637f331)]:
  - @portabletext/editor@7.3.0

## 0.0.5

### Patch Changes

- Updated dependencies [[`e0ee0f6`](https://github.com/portabletext/editor/commit/e0ee0f68ae8936bca7a158c2828c9b17ba468ec2), [`5c183b3`](https://github.com/portabletext/editor/commit/5c183b39b1482d0a83b0b9f98ebe99186560d511), [`f4f2a73`](https://github.com/portabletext/editor/commit/f4f2a73666923dba62f0f8e88f87df956fe655b5), [`3229002`](https://github.com/portabletext/editor/commit/32290029c7e5eed4b8c96833b21181937efcf2a4), [`0fb1f28`](https://github.com/portabletext/editor/commit/0fb1f285fdd54ad9e67a9411829dfa2da283390c), [`ceb179f`](https://github.com/portabletext/editor/commit/ceb179f16e3a218e4e86b05331ab4593d9133602), [`ae60599`](https://github.com/portabletext/editor/commit/ae60599a6eb8514af2c80240f029688dc08bcfc0), [`6540641`](https://github.com/portabletext/editor/commit/65406416e151044913784a11f7a0567e82be48fe), [`492fb7d`](https://github.com/portabletext/editor/commit/492fb7dd390409d4267833ce5f86356a59e38c90)]:
  - @portabletext/editor@7.2.0

## 0.0.4

### Patch Changes

- Updated dependencies [[`4121c36`](https://github.com/portabletext/editor/commit/4121c365871569f7ca0afe54e8400534be54b8e7)]:
  - @portabletext/editor@7.1.1

## 0.0.3

### Patch Changes

- Updated dependencies [[`8ef89bd`](https://github.com/portabletext/editor/commit/8ef89bd074ebcc0484183d69458e5c16bee1398f)]:
  - @portabletext/editor@7.1.0

## 0.0.2

### Patch Changes

- Updated dependencies [[`f0a46d1`](https://github.com/portabletext/editor/commit/f0a46d1362395ff2d10b07c12577212ce5946086)]:
  - @portabletext/editor@7.0.6

## 0.0.1

### Patch Changes

- Updated dependencies [[`e0e974e`](https://github.com/portabletext/editor/commit/e0e974e2ece2590dfd7c7fa908d25290300899fc)]:
  - @portabletext/editor@7.0.5

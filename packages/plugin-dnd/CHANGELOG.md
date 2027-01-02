# @portabletext/plugin-dnd

## 2.0.34-next.0

### Patch Changes

- [#3702](https://github.com/portabletext/editor/pull/3702) [`ff692fc`](https://github.com/portabletext/editor/commit/ff692fc8d56a59f4b655b3c38a6ddf9725bb2c2f) Thanks [@christianhg](https://github.com/christianhg)! - fix(plugin-dnd): write drop position keys in the editor's path format
  
  `useDropPosition` no longer mixes up an array index with a field of the same name: a path with the index `2` no longer reports the drop position of a block whose path has a field named `"2"` in the same place. Drop positions for keyed paths, including blocks inside a field named `true`, `false` or `null`, are found as before.
- Updated dependencies [[`8e5e6aa`](https://github.com/portabletext/editor/commit/8e5e6aaa919fa02956c7e6633905dab10539326a), [`4f839c6`](https://github.com/portabletext/editor/commit/4f839c685c66eab79fc6ed022df39c5c73444d21), [`c0a8b5e`](https://github.com/portabletext/editor/commit/c0a8b5e4e5751047c3d7e77ba6d19d1813e0b028), [`a3ac734`](https://github.com/portabletext/editor/commit/a3ac7340e01c7e293644bf777fe684be77ca3bb4), [`12991a3`](https://github.com/portabletext/editor/commit/12991a3df9867e07ac24c571b8400c33906d49de), [`45640c9`](https://github.com/portabletext/editor/commit/45640c9803af8db9804ddf05a4c399dbe63d6652), [`235012a`](https://github.com/portabletext/editor/commit/235012a56496e9e9a1f29a5f8008ddff14a5fe0f), [`c38f990`](https://github.com/portabletext/editor/commit/c38f990709772a782c715742a5dcb8de0133317b), [`216fb52`](https://github.com/portabletext/editor/commit/216fb5210eec66f79e6c070b218be1e23aa05f59), [`8f6e3e2`](https://github.com/portabletext/editor/commit/8f6e3e239b5161aa01935929327f4c1ef29e96a9), [`91d91a4`](https://github.com/portabletext/editor/commit/91d91a4af5e4a4c7f97eb340981a84afe43770c8), [`c5de84c`](https://github.com/portabletext/editor/commit/c5de84c60df1ef0a03083d02426dd33343bfe4ea), [`785e32b`](https://github.com/portabletext/editor/commit/785e32bee94a7e52b43887908814c979dcdf8d7f), [`83ef2f0`](https://github.com/portabletext/editor/commit/83ef2f0676605a2b46b9620e5e126fc128eab77f), [`a7434ea`](https://github.com/portabletext/editor/commit/a7434ea6471a54699390e6c52026986ff0b44072), [`63ec683`](https://github.com/portabletext/editor/commit/63ec683ddbc15371efb1ae4307cba83617f6e1d9), [`d77bca2`](https://github.com/portabletext/editor/commit/d77bca264b9623a6113546d50d99336e5d78c8b4), [`6ea5c0a`](https://github.com/portabletext/editor/commit/6ea5c0a139ea7c1a8ad1be8997e92380e355135d), [`ab74d34`](https://github.com/portabletext/editor/commit/ab74d34d82ba598d8e75987ac3002dc449ef3f10), [`a8e5f6b`](https://github.com/portabletext/editor/commit/a8e5f6bef83793ed7885d5f61221eead8d79e90a), [`d27a376`](https://github.com/portabletext/editor/commit/d27a376f031f274052556840c8d05fceea9445cb), [`3c015c2`](https://github.com/portabletext/editor/commit/3c015c2159a8dee7f60b457c6467672bbf06d6cd), [`77b4cda`](https://github.com/portabletext/editor/commit/77b4cda5764d7b392d710c6578060d623b9e5507), [`e8ff5ae`](https://github.com/portabletext/editor/commit/e8ff5ae3823747b9e549354c4c3e579d4f70aaaa), [`da255f4`](https://github.com/portabletext/editor/commit/da255f42ec0c59bfc405ad46e5f2b1933c38630c), [`f6f0b4a`](https://github.com/portabletext/editor/commit/f6f0b4aee1788b6b894e5a146a60bb8376a7422c), [`2a773fa`](https://github.com/portabletext/editor/commit/2a773fa3ec398d763cd2af9367aa87d136951e9e), [`fb6e494`](https://github.com/portabletext/editor/commit/fb6e4941952717742e5606e21578b1286f01956d), [`5c5f64f`](https://github.com/portabletext/editor/commit/5c5f64f0cbfe358085bab8c5de9e30742761a590), [`f8dcc76`](https://github.com/portabletext/editor/commit/f8dcc76caeb3aa787f642eeb14cbcd1134707fcf), [`e0921e8`](https://github.com/portabletext/editor/commit/e0921e878643fdd7177c1e78ec90fe91b982e3cb), [`ccf9b52`](https://github.com/portabletext/editor/commit/ccf9b52b2151a2d3b1280aa6b86a5836e840b562), [`95e8b35`](https://github.com/portabletext/editor/commit/95e8b3580c8fef682bbd8badcfeb40e5906eae0e), [`ac6121d`](https://github.com/portabletext/editor/commit/ac6121d21c5373a11dfaa1bcda6c1131a2ade56e), [`718d2be`](https://github.com/portabletext/editor/commit/718d2be010375ba9dd23d70a536530aae5f8dd9e), [`7208a1b`](https://github.com/portabletext/editor/commit/7208a1bc56ca59049b8c7cda99f77128933beb3d), [`8937a8d`](https://github.com/portabletext/editor/commit/8937a8d69e426a4a3f3f284873a529bc2202ea76), [`7bcc1e8`](https://github.com/portabletext/editor/commit/7bcc1e8d1c1ef581b13986b01531f9dc351a2655), [`79045f1`](https://github.com/portabletext/editor/commit/79045f1d57b66da3d9a20831c07440a9fdd173a8), [`be03281`](https://github.com/portabletext/editor/commit/be03281252910647eb369d18092bcfaa164cdea7), [`79f5fd4`](https://github.com/portabletext/editor/commit/79f5fd4498af0274ee3deff5e007e4857bff0cfa), [`c952baa`](https://github.com/portabletext/editor/commit/c952baa0442be646eb1ed877a0f9908a7a8666cb), [`4d885d6`](https://github.com/portabletext/editor/commit/4d885d643a6985a5b98473ade6c6fefa166cfc54), [`8eb0f78`](https://github.com/portabletext/editor/commit/8eb0f78e9b73efe306cc825981cd2f1c2bc37393), [`9758101`](https://github.com/portabletext/editor/commit/97581019a8024c583ea12e4ee4f998ec2aff2197), [`3698843`](https://github.com/portabletext/editor/commit/36988435d55fed7d79bcfa8bebc81403ac4989cc), [`c0a31eb`](https://github.com/portabletext/editor/commit/c0a31eb421e9ea84e2ef55a16c4e2d3c22be0c35), [`efb9be6`](https://github.com/portabletext/editor/commit/efb9be661021b6adf7b0e22098f3285970ac55d6), [`8c33634`](https://github.com/portabletext/editor/commit/8c33634faca9f017739df1cab4a4c3fe25d06038), [`c822e68`](https://github.com/portabletext/editor/commit/c822e68640ec33342bb790909193300bbc3a330a), [`51cdc44`](https://github.com/portabletext/editor/commit/51cdc447456833b9b1d6562a30c328a3d51b8f96), [`aa46263`](https://github.com/portabletext/editor/commit/aa462630bc374e0790b34d7186d0a7ba87558f43), [`71c15cc`](https://github.com/portabletext/editor/commit/71c15cc81af2cbc7a0ae9b3ad500b9bd6efe4479), [`cc32bda`](https://github.com/portabletext/editor/commit/cc32bda0a6b2408741cf337ee278e09db341f8e4), [`40b8126`](https://github.com/portabletext/editor/commit/40b812660ced56d878947debb2cda8694d507760), [`19856ca`](https://github.com/portabletext/editor/commit/19856ca446ce98cf002e5a065d158603491660dd), [`0a36e0d`](https://github.com/portabletext/editor/commit/0a36e0d6c0148e77c7bf89049daf76b4b6bde172), [`0cd334d`](https://github.com/portabletext/editor/commit/0cd334d8d963b2645a76bfc3d4eee04fe1e25aff), [`85fd677`](https://github.com/portabletext/editor/commit/85fd6775b49996596dc53d98be21f82f004aefcb), [`8c8bc18`](https://github.com/portabletext/editor/commit/8c8bc18a8ab948c7fd551bf69aa11177240d73ea), [`b560b03`](https://github.com/portabletext/editor/commit/b560b031bd8549d254f1c200518df22447646546), [`e4e4d1b`](https://github.com/portabletext/editor/commit/e4e4d1bc8cff842e5e4176979479a4bafc5061a8), [`0bab687`](https://github.com/portabletext/editor/commit/0bab6879efdd0443bb5d9295130927e64799190c), [`5824234`](https://github.com/portabletext/editor/commit/5824234bd36536248d2ef9082b6eb7cee65ad0dc), [`e8ab5c0`](https://github.com/portabletext/editor/commit/e8ab5c01fa6e8d844664e650c1dd4761655c7687), [`c18aa28`](https://github.com/portabletext/editor/commit/c18aa2803ede7589a54ec66a8acdb8b640d399aa), [`00f3a82`](https://github.com/portabletext/editor/commit/00f3a82d0fd5afd472b661e6947e1846181ea4b5), [`5534198`](https://github.com/portabletext/editor/commit/5534198fe9efd1eeb31f454e0c5b8a9baf0f46d8), [`64d4a87`](https://github.com/portabletext/editor/commit/64d4a87adbca26b220e35427abb96fdf6d4dd9f8), [`b3125b6`](https://github.com/portabletext/editor/commit/b3125b657a0b1d186b0a22f9224cea3db93c385c), [`5fa709c`](https://github.com/portabletext/editor/commit/5fa709c1e76c0eb6ef44aec4445b854e0babd8d5), [`e99d949`](https://github.com/portabletext/editor/commit/e99d9493249eb80078033527e523b7339340b2d4), [`b993cec`](https://github.com/portabletext/editor/commit/b993cec04e90ffaf0c44292a2671f6d6f026d5c9), [`6e05c5c`](https://github.com/portabletext/editor/commit/6e05c5ca76c7986d998d0fc1ad1940ed1ebc75f6), [`2bf2651`](https://github.com/portabletext/editor/commit/2bf26518ada25606f108ece38f3db4b86f6ce85c), [`0b3524c`](https://github.com/portabletext/editor/commit/0b3524c6aeb6bb0705de1d7b742708056b5c9509), [`74e75b7`](https://github.com/portabletext/editor/commit/74e75b7495211e515e6fc976818da8d32b40b762), [`5163c58`](https://github.com/portabletext/editor/commit/5163c5868836243f8376118f6b221c20a173f431), [`ebe9076`](https://github.com/portabletext/editor/commit/ebe9076329e65a7713a8b89337a3724a69448e56), [`9f30c5e`](https://github.com/portabletext/editor/commit/9f30c5e370c906fcaa3231124b7ff73e15588d8f), [`7c30121`](https://github.com/portabletext/editor/commit/7c30121b3fb4041a01dfea27602e9bb1a06b2c4c), [`3d295cc`](https://github.com/portabletext/editor/commit/3d295ccec1b7f7477d1bf7a9a475b34652d0869b), [`52acd4b`](https://github.com/portabletext/editor/commit/52acd4b6ea3ee184c41408b98678c70e9ffa5d75), [`23b0aec`](https://github.com/portabletext/editor/commit/23b0aec551c25d7f7c624ab511301fe270b5b41a), [`65f223b`](https://github.com/portabletext/editor/commit/65f223ba0dd9eb937c0d83485975d2bb5c4679da), [`788b0e7`](https://github.com/portabletext/editor/commit/788b0e744176aafc5a40d91f21c3ab6389cf6c48), [`3844071`](https://github.com/portabletext/editor/commit/38440711f355ecebb1bd7e89df8894d956d585e3), [`958dcec`](https://github.com/portabletext/editor/commit/958dcec77afc1dd8d4d59b165193e31f1b5f0bd7), [`323b638`](https://github.com/portabletext/editor/commit/323b6381f2c6c429a0324c2338f6839e01a2d1c6), [`61fe0c3`](https://github.com/portabletext/editor/commit/61fe0c316718739688ba432d0cd7e4ee35c3c17b), [`9273d10`](https://github.com/portabletext/editor/commit/9273d108a014943f51b965b1c61f6fe04ff7f8e2), [`b77354f`](https://github.com/portabletext/editor/commit/b77354f1c912c9f929e61cf341af4f7007f54c48), [`f89f6be`](https://github.com/portabletext/editor/commit/f89f6be3ce1552704bc1803f807a92417d9f25a9), [`4e29a19`](https://github.com/portabletext/editor/commit/4e29a1923a5cfaf5ddd76acbd3bd73513c39ab2d), [`fcc695b`](https://github.com/portabletext/editor/commit/fcc695bb73c358589fe71fd337551af46b7b01ef), [`b8148b3`](https://github.com/portabletext/editor/commit/b8148b3e503930276ca1c53621ca3a6928d4e86f)]:
  - @portabletext/editor@9.0.0-next.0

## 2.0.33

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.3.0`

## 2.0.32

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.17`

## 2.0.31

### Patch Changes

- [#3743](https://github.com/portabletext/editor/pull/3743) [`6ce3e6c`](https://github.com/portabletext/editor/commit/6ce3e6ccd853a516d2b55b339e2fa010fe00ccc3) Thanks [@christianhg](https://github.com/christianhg)! - fix: list `portable-text` and `portable-text-editor` in the npm keywords of @portabletext/plugin-dnd
  
  npm search and keyword filters now find it under `portable-text` and `portable-text-editor`. It no longer lists `portabletext`.

## 2.0.30

### Patch Changes

- [#3714](https://github.com/portabletext/editor/pull/3714) [`6e9e65d`](https://github.com/portabletext/editor/commit/6e9e65d6c432873127599c9522ea0e3833d8cae5) Thanks [@christianhg](https://github.com/christianhg)! - fix(plugin-dnd): point the npm homepage to www.portabletext.org
  
  The package's npm page now links to https://www.portabletext.org.

## 2.0.29

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.14`

## 2.0.28

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.13`

## 2.0.27

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.12`

## 2.0.26

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.11`

## 2.0.25

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.10`

## 2.0.24

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.9`

## 2.0.23

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.8`

## 2.0.22

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.7`

## 2.0.21

### Patch Changes

- [#3260](https://github.com/portabletext/editor/pull/3260) [`dabaea4`](https://github.com/portabletext/editor/commit/dabaea4a182054032a83324799a1d480cd2b7c9e) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react to ^19.3.1

## 2.0.20

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.5`

## 2.0.19

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.4`

## 2.0.18

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.3`

## 2.0.17

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.2`

## 2.0.16

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.1`

## 2.0.15

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.2.0`

## 2.0.14

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.8`

## 2.0.13

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.7`

## 2.0.12

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.6`

## 2.0.11

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.5`

## 2.0.10

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.4`

## 2.0.9

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.3`

## 2.0.8

### Patch Changes

- [#3218](https://github.com/portabletext/editor/pull/3218) [`8a71561`](https://github.com/portabletext/editor/commit/8a715616bdb49ca1e57b950979859f3eb35232e0) Thanks [@christianhg](https://github.com/christianhg)! - fix: derive the dragged-block facts once per drag instead of per `dragover`

  The `dragover` guard no longer re-derives which blocks are being dragged (the drag selection, the dragged block keys, and the entire-blocks check, all of which scan the document) on every pointer move. These facts are now computed once per drag and reused, so dragging over large documents does less work per `dragover`. They are recomputed when the document changes mid-drag, for example when a remote edit lands, so the indicator keeps reflecting the current document.

- [#3218](https://github.com/portabletext/editor/pull/3218) [`a448def`](https://github.com/portabletext/editor/commit/a448def18dfd1471c7cbf615d1616cf3b5bc6146) Thanks [@christianhg](https://github.com/christianhg)! - fix: stop clearing the drop position on `dragenter`

  Crossing a block boundary during a drag no longer clears and re-sets the drop position. `dragenter` precedes every `dragover` on a crossing, so clearing on it toggled the indicator and wrote the editor's caret color twice per crossing; on large pages each style write costs a layout reflow. The caret color and the indicator now only change when the drop position genuinely transitions, and the drop position still clears on `dragstart`, `dragend`, `dragleave`, and `drop`.

## 2.0.7

### Patch Changes

- fix(deps): require `@portabletext/editor@^8.1.2`

## 2.0.6

### Patch Changes

- [#3214](https://github.com/portabletext/editor/pull/3214) [`e7e3a13`](https://github.com/portabletext/editor/commit/e7e3a1304318215128432bb09a6a3e1b1492c620) Thanks [@christianhg](https://github.com/christianhg)! - fix: stop clearing the drop position on continuous `drag` events

  Dragging a block no longer forces a layout reflow on every pointer move. The browser fires `drag` on the dragged element continuously during a drag, and the plugin treated each one as an end-of-drag signal: it cleared the drop position and restored the editor's caret color, only for the next `dragover` to set both back. The two style writes per pointer move invalidated layout right before the editor's own drag handling read element rects, so every move paid a full-page reflow that grew with document size, and the drop indicator visibly trailed the pointer in large documents (~12ms per event at 300 blocks with sibling fields mounted, now ~1.5ms, flat across document sizes). The drop position now clears on `dragend`, `dragleave`, `drop`, and `dragstart`, not on `drag`.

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

- [#3156](https://github.com/portabletext/editor/pull/3156) [`46330e3`](https://github.com/portabletext/editor/commit/46330e303c9173742c3837c0541fe93b49c1a51f) Thanks [@christianhg](https://github.com/christianhg)! - fix: clear a stale drop indicator when a block is dragged over itself

  Hovering a dragged block over itself cancels the drop, but an indicator activated on a previous hover kept pointing at the block. The self-hover now clears the drop position, at the root and inside containers alike.

- [#3150](https://github.com/portabletext/editor/pull/3150) [`04a0567`](https://github.com/portabletext/editor/commit/04a05674565575e5b5307868f4d458f382ea217f) Thanks [@christianhg](https://github.com/christianhg)! - fix: suppress the drop indicator when dragging a nested block over itself

  Dragging a block nested inside a container (a callout's paragraph, a table cell's content) and hovering it over its own position no longer shows a drop indicator there. Indicators already rendered on the correct nested block for drops elsewhere in a container; only the self-drop suppression was still comparing at the container's root level and missed the nested case.

- [#3153](https://github.com/portabletext/editor/pull/3153) [`c418485`](https://github.com/portabletext/editor/commit/c418485155b30eb85e1ae120e0082227b5b795b8) Thanks [@christianhg](https://github.com/christianhg)! - fix: suppress the native drop caret while an edge indicator is shown

  The browser's own drop caret used to keep rendering at the hovered text position even while an edge indicator was shown, suggesting a mid-text split that would never happen: the drop snaps to the block edge instead. The native caret now hides exactly while an edge position is active and returns as soon as the drag hovers mid-text, where it's the honest affordance again.

- [#3140](https://github.com/portabletext/editor/pull/3140) [`73cf0e1`](https://github.com/portabletext/editor/commit/73cf0e1b48d35dbfc348d8556154a61a7890dde3) Thanks [@christianhg](https://github.com/christianhg)! - fix: hide the edge indicator while hovering inside a text block

  The native drop caret is the affordance there; edge lines only show for boundary, void, and unresolved positions.

- Updated dependencies [[`09aa881`](https://github.com/portabletext/editor/commit/09aa8813211bc26d1a75f94a2ff619fae6e132cb), [`7718cf0`](https://github.com/portabletext/editor/commit/7718cf049b96fd8d3461211bc1dabc7bbcbb81f8), [`bf3373a`](https://github.com/portabletext/editor/commit/bf3373ae78698ab0dd69f2705bde864732d03e18), [`59d71ca`](https://github.com/portabletext/editor/commit/59d71ca58eeb1289f0cef65b8fde3841bbcb99e0), [`7892af2`](https://github.com/portabletext/editor/commit/7892af22d1144f2ebe32fb6f857c671330c6ab6a), [`2db496d`](https://github.com/portabletext/editor/commit/2db496dc53c22b7961d1121009032145429b9653), [`e2d081e`](https://github.com/portabletext/editor/commit/e2d081e5b9a257ec09299d8e2f9f0b9389fdc7a6), [`09c5741`](https://github.com/portabletext/editor/commit/09c5741b4a8186f64fa5523e5324b751c051d1ad), [`83a0438`](https://github.com/portabletext/editor/commit/83a04382ed4f79bec3b4cf8e741e4478c68b7f6f), [`3ce5a1d`](https://github.com/portabletext/editor/commit/3ce5a1d00caec9593a4f8d240d05df90505ca655), [`73cf0e1`](https://github.com/portabletext/editor/commit/73cf0e1b48d35dbfc348d8556154a61a7890dde3), [`6fde634`](https://github.com/portabletext/editor/commit/6fde634789e87f97d42d428d823e1cbc4f060367), [`fe7de91`](https://github.com/portabletext/editor/commit/fe7de913129d807c0e05464c0df33dc6a189e0e2)]:
  - @portabletext/editor@8.0.0

## 1.0.33

### Patch Changes

- Updated dependencies [[`e6a55a9`](https://github.com/portabletext/editor/commit/e6a55a9918e7ca78c5d3e9a2ef95854ec2df2e66), [`51e4bfe`](https://github.com/portabletext/editor/commit/51e4bfe39f7e25fd1d36305a95b5816ae02e7126)]:
  - @portabletext/editor@7.12.0

## 1.0.32

### Patch Changes

- Updated dependencies [[`5c61867`](https://github.com/portabletext/editor/commit/5c618674c28627ad742f326076d9e27d4a09ddf1), [`9e3b7be`](https://github.com/portabletext/editor/commit/9e3b7be9cf95772a32724acea69cee233f0d9f9f), [`fbb9a98`](https://github.com/portabletext/editor/commit/fbb9a9824dcea07aad66a4c69bb33db6c3fe0be8), [`2c97777`](https://github.com/portabletext/editor/commit/2c97777c56746a418b582258268b452b6168a32b), [`2f5c148`](https://github.com/portabletext/editor/commit/2f5c148b42a0f1dc5c1efb535ca4afd680e831b0), [`e7df9b8`](https://github.com/portabletext/editor/commit/e7df9b8ffcf51f984bb14439dbeaaa9a348b9b45), [`eb8cb6c`](https://github.com/portabletext/editor/commit/eb8cb6cff6c793e107cc1d5f4c85b78ba565b74b), [`75d2dc4`](https://github.com/portabletext/editor/commit/75d2dc4ddfd5ae7f6be0630339d5fb34f6e0a750), [`45fd070`](https://github.com/portabletext/editor/commit/45fd0706b72b92e5a663bdc019e1e464972eafb5), [`bfd7058`](https://github.com/portabletext/editor/commit/bfd7058700754ba7ac5af35aae99b2bc8ce70dfb), [`8c72f76`](https://github.com/portabletext/editor/commit/8c72f7622108f406d7930a9905f9c517a2e9c181), [`db10bb7`](https://github.com/portabletext/editor/commit/db10bb7a3659f02d11b8aca5cc2424e62314faec)]:
  - @portabletext/editor@7.11.0

## 1.0.31

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@7.10.19

## 1.0.30

### Patch Changes

- [#3012](https://github.com/portabletext/editor/pull/3012) [`94b4106`](https://github.com/portabletext/editor/commit/94b4106a22fd44096fd8b8bcc594ebf8918ff60d) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react to ^19.2.8

- Updated dependencies [[`94b4106`](https://github.com/portabletext/editor/commit/94b4106a22fd44096fd8b8bcc594ebf8918ff60d), [`5f073b5`](https://github.com/portabletext/editor/commit/5f073b53ae184606e52cb52567f688c7805a7515)]:
  - @portabletext/editor@7.10.18

## 1.0.29

### Patch Changes

- [#3042](https://github.com/portabletext/editor/pull/3042) [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c) Thanks [@stipsan](https://github.com/stipsan)! - fix: add a `module` entry point

  Every package now declares `module` alongside `main`, pointing at the ESM build.
  Bundlers that predate `exports` use it to pick the ESM output instead of falling
  back to `main`.

- Updated dependencies [[`7e1bc11`](https://github.com/portabletext/editor/commit/7e1bc11554247318356aef8f36151763674c6dcb), [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c), [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c), [`46c019c`](https://github.com/portabletext/editor/commit/46c019cc3ae1112c1027059b06d80432fd2ca1d7)]:
  - @portabletext/editor@7.10.17

## 1.0.28

### Patch Changes

- Updated dependencies [[`b18469f`](https://github.com/portabletext/editor/commit/b18469f7c73ef036c633142f3864ed16a70fa93c)]:
  - @portabletext/editor@7.10.16

## 1.0.27

### Patch Changes

- Updated dependencies [[`520e1be`](https://github.com/portabletext/editor/commit/520e1bebae3aa6853262b66775f9e941217c7eaf), [`ff7e095`](https://github.com/portabletext/editor/commit/ff7e095f681967031bd84d586a7a0f0f7a27e671), [`03a0aaa`](https://github.com/portabletext/editor/commit/03a0aaa8861debda4d1ba81f8af3b3e73409588d)]:
  - @portabletext/editor@7.10.15

## 1.0.26

### Patch Changes

- Updated dependencies [[`04bc38e`](https://github.com/portabletext/editor/commit/04bc38ebc01a7dad7824bf1654306186475364af)]:
  - @portabletext/editor@7.10.14

## 1.0.25

### Patch Changes

- Updated dependencies [[`68b5d17`](https://github.com/portabletext/editor/commit/68b5d174f5be776c4e9304ba53af0ef95e60ee3b)]:
  - @portabletext/editor@7.10.13

## 1.0.24

### Patch Changes

- Updated dependencies [[`5ddcc5b`](https://github.com/portabletext/editor/commit/5ddcc5b42ec2560cde1650489d9219212c5d67b1), [`c600e92`](https://github.com/portabletext/editor/commit/c600e92bb94ec52762f63983bbd48f7b64654bfb)]:
  - @portabletext/editor@7.10.12

## 1.0.23

### Patch Changes

- Updated dependencies [[`86bf426`](https://github.com/portabletext/editor/commit/86bf426af85f54c3acab61bffa3e3bfa8d976d5b)]:
  - @portabletext/editor@7.10.11

## 1.0.22

### Patch Changes

- Updated dependencies [[`1aea458`](https://github.com/portabletext/editor/commit/1aea458849ecbb2ee5c88e97bfba1fc0ab6adbc7)]:
  - @portabletext/editor@7.10.10

## 1.0.21

### Patch Changes

- Updated dependencies [[`fae7074`](https://github.com/portabletext/editor/commit/fae7074fb1617a7da35bb22a1a18e473ce1cc0b9), [`1676271`](https://github.com/portabletext/editor/commit/16762713632e5fe66e6a58f9214cc9ccd89e6f31), [`6592c0d`](https://github.com/portabletext/editor/commit/6592c0d82742c28bd2f4f27f78997456653bd8c8)]:
  - @portabletext/editor@7.10.9

## 1.0.20

### Patch Changes

- Updated dependencies [[`32c622e`](https://github.com/portabletext/editor/commit/32c622eb6c377a28646195ada69e8a47d30bb690)]:
  - @portabletext/editor@7.10.8

## 1.0.19

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@7.10.7

## 1.0.18

### Patch Changes

- Updated dependencies [[`44fd221`](https://github.com/portabletext/editor/commit/44fd221b6e2e13d6debda5d443f9f4ec596dca50)]:
  - @portabletext/editor@7.10.6

## 1.0.17

### Patch Changes

- Updated dependencies [[`c94a206`](https://github.com/portabletext/editor/commit/c94a206be68bf35ec3db9b9b260ff82ee50ef3d9)]:
  - @portabletext/editor@7.10.5

## 1.0.16

### Patch Changes

- Updated dependencies [[`e3997a4`](https://github.com/portabletext/editor/commit/e3997a4f8d86304767d0ba0eafb2845be126dd9a), [`3e199ef`](https://github.com/portabletext/editor/commit/3e199ef38b969b5c993e16466872a561de0e6e0f)]:
  - @portabletext/editor@7.10.4

## 1.0.15

### Patch Changes

- Updated dependencies [[`b1bb99e`](https://github.com/portabletext/editor/commit/b1bb99e06b6af10914578e86ae325addce8a0016)]:
  - @portabletext/editor@7.10.3

## 1.0.14

### Patch Changes

- Updated dependencies [[`b339b25`](https://github.com/portabletext/editor/commit/b339b254444512d8de9a92eeb4773fb2777c4f96), [`2be9720`](https://github.com/portabletext/editor/commit/2be972078e0936bc7b52d4384edf723291faa47c)]:
  - @portabletext/editor@7.10.2

## 1.0.13

### Patch Changes

- Updated dependencies [[`4ecfa0c`](https://github.com/portabletext/editor/commit/4ecfa0cfa97539657b61cf40b3f6d41593f0e7b7)]:
  - @portabletext/editor@7.10.1

## 1.0.12

### Patch Changes

- Updated dependencies [[`067d3e8`](https://github.com/portabletext/editor/commit/067d3e805b7f0b0c01c1e5dbf0c08e800363cf83), [`cbdf301`](https://github.com/portabletext/editor/commit/cbdf3017be649430a7deb0159c1af3a8c83b8704), [`0b82b78`](https://github.com/portabletext/editor/commit/0b82b78ec06c2e000892e1283cdca57fb37d424e), [`f42372f`](https://github.com/portabletext/editor/commit/f42372f1fb8fdacb0b4f250d16a9adaeb9b42574), [`ebff16b`](https://github.com/portabletext/editor/commit/ebff16b56ca7659f806da8b49f75f890e651ff93), [`ebb41dc`](https://github.com/portabletext/editor/commit/ebb41dc0536390f3d1aa2a53bee7ba606306900f), [`2f2d6e9`](https://github.com/portabletext/editor/commit/2f2d6e9ff47c2bc8dad14679939599e26610afaf), [`98f8340`](https://github.com/portabletext/editor/commit/98f83404ec6813b294c09f3ea879a8e7a8792952), [`2831cd9`](https://github.com/portabletext/editor/commit/2831cd9aaa84124bcdb1bd3012bd70a56108f899), [`5dc3030`](https://github.com/portabletext/editor/commit/5dc3030a570710650e838cfcc375e3f0da392b0e), [`f242007`](https://github.com/portabletext/editor/commit/f2420072a74004239502da2413b45d200c1a8022), [`70c90d1`](https://github.com/portabletext/editor/commit/70c90d1db79f3272692012ea99a8e104b736a7f0)]:
  - @portabletext/editor@7.10.0

## 1.0.11

### Patch Changes

- Updated dependencies [[`e8b43db`](https://github.com/portabletext/editor/commit/e8b43db6f14358904a2a328dc17a01f011010ac5), [`50424f9`](https://github.com/portabletext/editor/commit/50424f921d2b6d484cec190b974c28b551ebc1e8), [`24996df`](https://github.com/portabletext/editor/commit/24996df6b0471233a7adeeefbddda4a0965a1ae7)]:
  - @portabletext/editor@7.9.0

## 1.0.10

### Patch Changes

- Updated dependencies [[`1fbedd4`](https://github.com/portabletext/editor/commit/1fbedd4bf013fcb76dbcfb36b3e8d9fa3e163f39), [`e71e642`](https://github.com/portabletext/editor/commit/e71e642956c6b6988416a02ddf71db2dc53a9483), [`ed1845e`](https://github.com/portabletext/editor/commit/ed1845ef9c7075b58596405c62435de14389893e), [`39f9c40`](https://github.com/portabletext/editor/commit/39f9c406b371ce546df0629f9abc684941245c3c), [`cd56b64`](https://github.com/portabletext/editor/commit/cd56b641480a00125d098ff09472394aba631f13), [`46593d5`](https://github.com/portabletext/editor/commit/46593d537ff9d4aa1ef7f3e0ab3333266c749bbb)]:
  - @portabletext/editor@7.8.2

## 1.0.9

### Patch Changes

- Updated dependencies [[`8a84ef6`](https://github.com/portabletext/editor/commit/8a84ef66b97560d00884b63e41cc4d4dd5e90ce4)]:
  - @portabletext/editor@7.8.1

## 1.0.8

### Patch Changes

- [#2845](https://github.com/portabletext/editor/pull/2845) [`6958b15`](https://github.com/portabletext/editor/commit/6958b15f6aba430a65630b2a6aef4db2d6eeb79e) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react monorepo

- [#2847](https://github.com/portabletext/editor/pull/2847) [`76af976`](https://github.com/portabletext/editor/commit/76af9766fd17334a40b24140e08d114967a31645) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update vitest to ^4.1.9

- Updated dependencies [[`6958b15`](https://github.com/portabletext/editor/commit/6958b15f6aba430a65630b2a6aef4db2d6eeb79e), [`76af976`](https://github.com/portabletext/editor/commit/76af9766fd17334a40b24140e08d114967a31645), [`4c41139`](https://github.com/portabletext/editor/commit/4c41139245fe2e496465a6ef46bbcd70f1ef56c9), [`80c6a80`](https://github.com/portabletext/editor/commit/80c6a8032c0295109c2729b4b9426fc31da59aa5)]:
  - @portabletext/editor@7.8.0

## 1.0.7

### Patch Changes

- Updated dependencies [[`38867cb`](https://github.com/portabletext/editor/commit/38867cb45f3c024cdb402a7caf98511121f88383), [`cdf16f9`](https://github.com/portabletext/editor/commit/cdf16f909eea6fdff36a49265884324e9881eaab), [`b268769`](https://github.com/portabletext/editor/commit/b26876928247ef3357b3c238dc069e569289e555), [`3aa6a39`](https://github.com/portabletext/editor/commit/3aa6a398534e71a01a9c711cbeb474eb815d4fdd)]:
  - @portabletext/editor@7.7.0

## 1.0.6

### Patch Changes

- Updated dependencies [[`29091fe`](https://github.com/portabletext/editor/commit/29091fe7c4d11c5bfc2907d24d921c3a0206bf8a)]:
  - @portabletext/editor@7.6.2

## 1.0.5

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@7.6.1

## 1.0.4

### Patch Changes

- Updated dependencies [[`2668d66`](https://github.com/portabletext/editor/commit/2668d66c7eb23bed7e4f5f6ad04ed6753f8a0d68), [`0768dc5`](https://github.com/portabletext/editor/commit/0768dc5ecff4a5ee90b58242f35a54ac3f6cfbb0), [`737d618`](https://github.com/portabletext/editor/commit/737d618ac78a3ae133701862861f03b9c39a3656)]:
  - @portabletext/editor@7.6.0

## 1.0.3

### Patch Changes

- Updated dependencies [[`c98ddb6`](https://github.com/portabletext/editor/commit/c98ddb6a99829cd6fb14b4b84b65b0857699f0a1)]:
  - @portabletext/editor@7.5.2

## 1.0.2

### Patch Changes

- Updated dependencies [[`68e1f0b`](https://github.com/portabletext/editor/commit/68e1f0b64e59c5923a8cd715cf4fbd59d16f011c)]:
  - @portabletext/editor@7.5.1

## 1.0.1

### Patch Changes

- Updated dependencies [[`5ee8bff`](https://github.com/portabletext/editor/commit/5ee8bffd81826885930b78c35144726fe36b7eb1)]:
  - @portabletext/editor@7.5.0

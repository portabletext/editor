# Changelog

## 10.0.0-next.0

### Major Changes

- [#3712](https://github.com/portabletext/editor/pull/3712) [`f8f688b`](https://github.com/portabletext/editor/commit/f8f688bf946890c77523a7962be793143010317e) Thanks [@christianhg](https://github.com/christianhg)! - feat!: remove the deprecated `schema` and `level` arguments from the config callbacks
  
  The callbacks of `MarkdownShortcutsPlugin` (`blockquoteStyle`, `defaultStyle`, `headingStyle`, `unorderedList`, `orderedList`, `boldDecorator`, `codeDecorator`, `italicDecorator` and `strikeThroughDecorator`) no longer receive a top-level `schema`. Read `context.schema` instead, which is the schema at the caret. `headingStyle` no longer receives a top-level `level` either, so read `props.level`.
  
  ```tsx
  // Before
  <MarkdownShortcutsPlugin
    headingStyle={({schema, level}) =>
      schema.styles.find((style) => style.name === `h${level}`)?.name
    }
  />
  
  // After
  <MarkdownShortcutsPlugin
    headingStyle={({context, props}) =>
      context.schema.styles.find((style) => style.name === `h${props.level}`)
        ?.name
    }
  />
  ```

### Patch Changes

- [#3977](https://github.com/portabletext/editor/pull/3977) [`749c123`](https://github.com/portabletext/editor/commit/749c123b94f3e480592ff9210c2adf4599f446b1) Thanks [@christianhg](https://github.com/christianhg)! - fix: clear the style on Backspace after a renamed text block
  
  In a field whose `of` renames the text block, such as `{type: 'block', name: 'paragraph'}`, Backspace at the start of a styled block now resets its style when the block before it has text, as it does at the root. Before, the block before it was not recognised as a text block, so Backspace merged the two blocks instead.

- [#3942](https://github.com/portabletext/editor/pull/3942) [`7593135`](https://github.com/portabletext/editor/commit/75931359fdc4737db47188f7d832b74cfd3e3c0b) Thanks [@christianhg](https://github.com/christianhg)! - fix: import `getPathSubSchema` and `getSibling` from `@portabletext/traversal`
  
  `@portabletext/plugin-markdown-shortcuts` now depends on `@portabletext/traversal` and imports `getPathSubSchema` and `getSibling` from it, not from `@portabletext/editor/traversal`, which editor 9 removes. Behavior is unchanged.
- Updated dependencies [[`8e5e6aa`](https://github.com/portabletext/editor/commit/8e5e6aaa919fa02956c7e6633905dab10539326a), [`4f839c6`](https://github.com/portabletext/editor/commit/4f839c685c66eab79fc6ed022df39c5c73444d21), [`c0a8b5e`](https://github.com/portabletext/editor/commit/c0a8b5e4e5751047c3d7e77ba6d19d1813e0b028), [`a3ac734`](https://github.com/portabletext/editor/commit/a3ac7340e01c7e293644bf777fe684be77ca3bb4), [`12991a3`](https://github.com/portabletext/editor/commit/12991a3df9867e07ac24c571b8400c33906d49de), [`45640c9`](https://github.com/portabletext/editor/commit/45640c9803af8db9804ddf05a4c399dbe63d6652), [`235012a`](https://github.com/portabletext/editor/commit/235012a56496e9e9a1f29a5f8008ddff14a5fe0f), [`c38f990`](https://github.com/portabletext/editor/commit/c38f990709772a782c715742a5dcb8de0133317b), [`33da7ad`](https://github.com/portabletext/editor/commit/33da7ad5de00f3919834bdb61fe72b168bf2427f), [`216fb52`](https://github.com/portabletext/editor/commit/216fb5210eec66f79e6c070b218be1e23aa05f59), [`8f6e3e2`](https://github.com/portabletext/editor/commit/8f6e3e239b5161aa01935929327f4c1ef29e96a9), [`91d91a4`](https://github.com/portabletext/editor/commit/91d91a4af5e4a4c7f97eb340981a84afe43770c8), [`c5de84c`](https://github.com/portabletext/editor/commit/c5de84c60df1ef0a03083d02426dd33343bfe4ea), [`785e32b`](https://github.com/portabletext/editor/commit/785e32bee94a7e52b43887908814c979dcdf8d7f), [`83ef2f0`](https://github.com/portabletext/editor/commit/83ef2f0676605a2b46b9620e5e126fc128eab77f), [`a7434ea`](https://github.com/portabletext/editor/commit/a7434ea6471a54699390e6c52026986ff0b44072), [`63ec683`](https://github.com/portabletext/editor/commit/63ec683ddbc15371efb1ae4307cba83617f6e1d9), [`d77bca2`](https://github.com/portabletext/editor/commit/d77bca264b9623a6113546d50d99336e5d78c8b4), [`6ea5c0a`](https://github.com/portabletext/editor/commit/6ea5c0a139ea7c1a8ad1be8997e92380e355135d), [`ab74d34`](https://github.com/portabletext/editor/commit/ab74d34d82ba598d8e75987ac3002dc449ef3f10), [`a8e5f6b`](https://github.com/portabletext/editor/commit/a8e5f6bef83793ed7885d5f61221eead8d79e90a), [`d27a376`](https://github.com/portabletext/editor/commit/d27a376f031f274052556840c8d05fceea9445cb), [`3c015c2`](https://github.com/portabletext/editor/commit/3c015c2159a8dee7f60b457c6467672bbf06d6cd), [`77b4cda`](https://github.com/portabletext/editor/commit/77b4cda5764d7b392d710c6578060d623b9e5507), [`e8ff5ae`](https://github.com/portabletext/editor/commit/e8ff5ae3823747b9e549354c4c3e579d4f70aaaa), [`da255f4`](https://github.com/portabletext/editor/commit/da255f42ec0c59bfc405ad46e5f2b1933c38630c), [`f6f0b4a`](https://github.com/portabletext/editor/commit/f6f0b4aee1788b6b894e5a146a60bb8376a7422c), [`2a773fa`](https://github.com/portabletext/editor/commit/2a773fa3ec398d763cd2af9367aa87d136951e9e), [`fb6e494`](https://github.com/portabletext/editor/commit/fb6e4941952717742e5606e21578b1286f01956d), [`5c5f64f`](https://github.com/portabletext/editor/commit/5c5f64f0cbfe358085bab8c5de9e30742761a590), [`8c00802`](https://github.com/portabletext/editor/commit/8c00802706dca649f243217631231df393e58013), [`a79f6c6`](https://github.com/portabletext/editor/commit/a79f6c6d71a1053f2107545d2aba11366b5f7f27), [`f8dcc76`](https://github.com/portabletext/editor/commit/f8dcc76caeb3aa787f642eeb14cbcd1134707fcf), [`e0921e8`](https://github.com/portabletext/editor/commit/e0921e878643fdd7177c1e78ec90fe91b982e3cb), [`ccf9b52`](https://github.com/portabletext/editor/commit/ccf9b52b2151a2d3b1280aa6b86a5836e840b562), [`95e8b35`](https://github.com/portabletext/editor/commit/95e8b3580c8fef682bbd8badcfeb40e5906eae0e), [`492b5a2`](https://github.com/portabletext/editor/commit/492b5a2adf04f4bc47a3ceffa2cdc66f52fb39ce), [`ac6121d`](https://github.com/portabletext/editor/commit/ac6121d21c5373a11dfaa1bcda6c1131a2ade56e), [`718d2be`](https://github.com/portabletext/editor/commit/718d2be010375ba9dd23d70a536530aae5f8dd9e), [`7208a1b`](https://github.com/portabletext/editor/commit/7208a1bc56ca59049b8c7cda99f77128933beb3d), [`8937a8d`](https://github.com/portabletext/editor/commit/8937a8d69e426a4a3f3f284873a529bc2202ea76), [`7bcc1e8`](https://github.com/portabletext/editor/commit/7bcc1e8d1c1ef581b13986b01531f9dc351a2655), [`79045f1`](https://github.com/portabletext/editor/commit/79045f1d57b66da3d9a20831c07440a9fdd173a8), [`172940c`](https://github.com/portabletext/editor/commit/172940c15bfd5ab050e49812607a9ce17fa2abb9), [`be03281`](https://github.com/portabletext/editor/commit/be03281252910647eb369d18092bcfaa164cdea7), [`79f5fd4`](https://github.com/portabletext/editor/commit/79f5fd4498af0274ee3deff5e007e4857bff0cfa), [`c952baa`](https://github.com/portabletext/editor/commit/c952baa0442be646eb1ed877a0f9908a7a8666cb), [`4d885d6`](https://github.com/portabletext/editor/commit/4d885d643a6985a5b98473ade6c6fefa166cfc54), [`8eb0f78`](https://github.com/portabletext/editor/commit/8eb0f78e9b73efe306cc825981cd2f1c2bc37393), [`9758101`](https://github.com/portabletext/editor/commit/97581019a8024c583ea12e4ee4f998ec2aff2197), [`3698843`](https://github.com/portabletext/editor/commit/36988435d55fed7d79bcfa8bebc81403ac4989cc), [`c0a31eb`](https://github.com/portabletext/editor/commit/c0a31eb421e9ea84e2ef55a16c4e2d3c22be0c35), [`efb9be6`](https://github.com/portabletext/editor/commit/efb9be661021b6adf7b0e22098f3285970ac55d6), [`8c33634`](https://github.com/portabletext/editor/commit/8c33634faca9f017739df1cab4a4c3fe25d06038), [`c822e68`](https://github.com/portabletext/editor/commit/c822e68640ec33342bb790909193300bbc3a330a), [`51cdc44`](https://github.com/portabletext/editor/commit/51cdc447456833b9b1d6562a30c328a3d51b8f96), [`aa46263`](https://github.com/portabletext/editor/commit/aa462630bc374e0790b34d7186d0a7ba87558f43), [`71c15cc`](https://github.com/portabletext/editor/commit/71c15cc81af2cbc7a0ae9b3ad500b9bd6efe4479), [`cc32bda`](https://github.com/portabletext/editor/commit/cc32bda0a6b2408741cf337ee278e09db341f8e4), [`40b8126`](https://github.com/portabletext/editor/commit/40b812660ced56d878947debb2cda8694d507760), [`19856ca`](https://github.com/portabletext/editor/commit/19856ca446ce98cf002e5a065d158603491660dd), [`0a36e0d`](https://github.com/portabletext/editor/commit/0a36e0d6c0148e77c7bf89049daf76b4b6bde172), [`0cd334d`](https://github.com/portabletext/editor/commit/0cd334d8d963b2645a76bfc3d4eee04fe1e25aff), [`fb698c6`](https://github.com/portabletext/editor/commit/fb698c6fc184cf7f60ec9164595212889a388dc3), [`85fd677`](https://github.com/portabletext/editor/commit/85fd6775b49996596dc53d98be21f82f004aefcb), [`8c8bc18`](https://github.com/portabletext/editor/commit/8c8bc18a8ab948c7fd551bf69aa11177240d73ea), [`b560b03`](https://github.com/portabletext/editor/commit/b560b031bd8549d254f1c200518df22447646546), [`e4e4d1b`](https://github.com/portabletext/editor/commit/e4e4d1bc8cff842e5e4176979479a4bafc5061a8), [`0bab687`](https://github.com/portabletext/editor/commit/0bab6879efdd0443bb5d9295130927e64799190c), [`5824234`](https://github.com/portabletext/editor/commit/5824234bd36536248d2ef9082b6eb7cee65ad0dc), [`e8ab5c0`](https://github.com/portabletext/editor/commit/e8ab5c01fa6e8d844664e650c1dd4761655c7687), [`c18aa28`](https://github.com/portabletext/editor/commit/c18aa2803ede7589a54ec66a8acdb8b640d399aa), [`00f3a82`](https://github.com/portabletext/editor/commit/00f3a82d0fd5afd472b661e6947e1846181ea4b5), [`b32d78a`](https://github.com/portabletext/editor/commit/b32d78acdbb248a0cf038482f317ca40dfd1bc54), [`5534198`](https://github.com/portabletext/editor/commit/5534198fe9efd1eeb31f454e0c5b8a9baf0f46d8), [`64d4a87`](https://github.com/portabletext/editor/commit/64d4a87adbca26b220e35427abb96fdf6d4dd9f8), [`b3125b6`](https://github.com/portabletext/editor/commit/b3125b657a0b1d186b0a22f9224cea3db93c385c), [`5fa709c`](https://github.com/portabletext/editor/commit/5fa709c1e76c0eb6ef44aec4445b854e0babd8d5), [`e99d949`](https://github.com/portabletext/editor/commit/e99d9493249eb80078033527e523b7339340b2d4), [`b993cec`](https://github.com/portabletext/editor/commit/b993cec04e90ffaf0c44292a2671f6d6f026d5c9), [`6e05c5c`](https://github.com/portabletext/editor/commit/6e05c5ca76c7986d998d0fc1ad1940ed1ebc75f6), [`2bf2651`](https://github.com/portabletext/editor/commit/2bf26518ada25606f108ece38f3db4b86f6ce85c), [`0b3524c`](https://github.com/portabletext/editor/commit/0b3524c6aeb6bb0705de1d7b742708056b5c9509), [`74e75b7`](https://github.com/portabletext/editor/commit/74e75b7495211e515e6fc976818da8d32b40b762), [`5163c58`](https://github.com/portabletext/editor/commit/5163c5868836243f8376118f6b221c20a173f431), [`ebe9076`](https://github.com/portabletext/editor/commit/ebe9076329e65a7713a8b89337a3724a69448e56), [`9f30c5e`](https://github.com/portabletext/editor/commit/9f30c5e370c906fcaa3231124b7ff73e15588d8f), [`7c30121`](https://github.com/portabletext/editor/commit/7c30121b3fb4041a01dfea27602e9bb1a06b2c4c), [`3d295cc`](https://github.com/portabletext/editor/commit/3d295ccec1b7f7477d1bf7a9a475b34652d0869b), [`52acd4b`](https://github.com/portabletext/editor/commit/52acd4b6ea3ee184c41408b98678c70e9ffa5d75), [`23b0aec`](https://github.com/portabletext/editor/commit/23b0aec551c25d7f7c624ab511301fe270b5b41a), [`65f223b`](https://github.com/portabletext/editor/commit/65f223ba0dd9eb937c0d83485975d2bb5c4679da), [`788b0e7`](https://github.com/portabletext/editor/commit/788b0e744176aafc5a40d91f21c3ab6389cf6c48), [`3844071`](https://github.com/portabletext/editor/commit/38440711f355ecebb1bd7e89df8894d956d585e3), [`958dcec`](https://github.com/portabletext/editor/commit/958dcec77afc1dd8d4d59b165193e31f1b5f0bd7), [`323b638`](https://github.com/portabletext/editor/commit/323b6381f2c6c429a0324c2338f6839e01a2d1c6), [`61fe0c3`](https://github.com/portabletext/editor/commit/61fe0c316718739688ba432d0cd7e4ee35c3c17b), [`9dee8aa`](https://github.com/portabletext/editor/commit/9dee8aa36e4cc3095853cf54fea825e0d3732ad5), [`9273d10`](https://github.com/portabletext/editor/commit/9273d108a014943f51b965b1c61f6fe04ff7f8e2), [`52621af`](https://github.com/portabletext/editor/commit/52621afef9f60fea2a9dc63d5f1cade06fe28995), [`b77354f`](https://github.com/portabletext/editor/commit/b77354f1c912c9f929e61cf341af4f7007f54c48), [`f8004c3`](https://github.com/portabletext/editor/commit/f8004c33a48e730e074c1508ae1cb6dc693a26bb), [`6245b7a`](https://github.com/portabletext/editor/commit/6245b7aa4bd6342d691d8cc11e25857efcd6cb7f), [`f89f6be`](https://github.com/portabletext/editor/commit/f89f6be3ce1552704bc1803f807a92417d9f25a9), [`4e29a19`](https://github.com/portabletext/editor/commit/4e29a1923a5cfaf5ddd76acbd3bd73513c39ab2d), [`fcc695b`](https://github.com/portabletext/editor/commit/fcc695bb73c358589fe71fd337551af46b7b01ef), [`ce7f880`](https://github.com/portabletext/editor/commit/ce7f880cf2e0bb98849dce73cf259175348c9353), [`b8148b3`](https://github.com/portabletext/editor/commit/b8148b3e503930276ca1c53621ca3a6928d4e86f)]:
  - @portabletext/editor@9.0.0-next.0
  - @portabletext/plugin-character-pair-decorator@10.0.0-next.0
  - @portabletext/traversal@1.2.0-next.0
  - @portabletext/plugin-input-rule@7.0.33-next.0

## 9.0.35

### Patch Changes

- [#3897](https://github.com/portabletext/editor/pull/3897) [`2b3d921`](https://github.com/portabletext/editor/commit/2b3d921e51f5e6856bef27e6c6aca682f0d16d3e) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep the link shortcut from firing across a line break
  
  The link text now stops at a line break, like the other shortcuts. Typing `[foo`, a soft break and `bar](baz)` now stays as typed. Before, it added a link to `foo` and `bar` across the break.

## 9.0.34

### Patch Changes

- [#3893](https://github.com/portabletext/editor/pull/3893) [`1fb69ff`](https://github.com/portabletext/editor/commit/1fb69ff27473c1a4f8a7528a8e696e00e2ae3fb8) Thanks [@christianhg](https://github.com/christianhg)! - fix: only accept a link destination with spaces inside `<…>`
  
  The link shortcut follows CommonMark for the destination. Typing `[foo](bar baz)` now stays as typed. Before, it added a link to `bar baz`. A destination with spaces still works when wrapped in angle brackets: `[foo](<bar baz>)` links to `bar baz`.

- [#3893](https://github.com/portabletext/editor/pull/3893) [`1604b4e`](https://github.com/portabletext/editor/commit/1604b4edeb2e25f46102a71f93afb900f2cc0846) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep the `MarkdownShortcutsPlugin` link shortcut from firing in code
  
  When the `codeDecorator` prop is set, typing `[text](href)` no longer adds a link when the caret, the `[` or the `](href)` is in code. Code inside the link text still gets linked.

## 9.0.33

### Patch Changes

- [#3885](https://github.com/portabletext/editor/pull/3885) [`62f4e9c`](https://github.com/portabletext/editor/commit/62f4e9c588be1b8bcdbdb9c0b198b15009df24f6) Thanks [@christianhg](https://github.com/christianhg)! - fix: decorate a character pair only where CommonMark flanking rules allow emphasis
  
  Typing `dataset_assets_upload_from_url` no longer italicises `assets` and `from`, and typing `my_var and other_var` no longer italicises `var and other`. Both now stay as typed. A pair now decorates only where CommonMark would read it as emphasis:
  
  - An `_` pair only opens after whitespace, punctuation or the start of the block, so `_` and `__` never decorate inside a word: `foo_bar_` and `foo__bar__` stay as typed, while `foo _bar_` still decorates.
  - A pair of any other character still decorates inside a word (`2*3*4`, `foo*bar*`), except when the text between the markers starts with punctuation: `foo*(bar)*` stays as typed, while `foo *(bar)*` still decorates.
  - A `` ` `` pair is exempt, since CommonMark reads it as a code span. ``foo`(bar)` `` still gives a code span.
  
  This changes what typing produces, not documents you already have, and it applies to every `CharacterPairDecoratorPlugin`, whatever character you configured, including the bold, italic and strikethrough shortcuts of `MarkdownShortcutsPlugin`. Tests that type intra-word `_` or a punctuation-leading pair and assert the decorated result need their expectations updated. There is no option to restore the old matching.

- [#3885](https://github.com/portabletext/editor/pull/3885) [`84fe21a`](https://github.com/portabletext/editor/commit/84fe21a2facdfc9c8a6b8fab328245dfca666e38) Thanks [@christianhg](https://github.com/christianhg)! - fix: keep `MarkdownShortcutsPlugin` pair shortcuts from firing in code
  
  When the `codeDecorator` prop is set, the bold, italic, code and strikethrough shortcuts no longer fire when the caret, or either of the pair's two markers, is in code. Typing this line:
  
  ```md
  `_id == '<example>'` and `_type`
  ```
  
  now gives two code spans with plain text between them. Before, the two `_` paired up and italicised everything from the first code span to the second. Typing `_bar_` inside text already marked as code also stays as typed.
  
  Code between the two markers still gets decorated: typing the final `*` of ``*foo `code` bar*`` italicises `foo`, the `code` span and `bar`.
  
  This needs no change if you already pass `codeDecorator`, the prop that tells the plugin which decorator is code:
  
  ```tsx
  <MarkdownShortcutsPlugin
    codeDecorator={({context}) =>
      context.schema.decorators.find((decorator) => decorator.name === 'code')
        ?.name
    }
  />
  ```
  
  Without it the plugin has no way to tell code from anything else, and the shortcuts behave as before.
- Updated dependencies [[`62f4e9c`](https://github.com/portabletext/editor/commit/62f4e9c588be1b8bcdbdb9c0b198b15009df24f6), [`a11f0be`](https://github.com/portabletext/editor/commit/a11f0bede64b50a5c26f7557b5e0dc8b3165159f)]:
  - @portabletext/plugin-character-pair-decorator@9.1.0

## 9.0.32

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.32
  - @portabletext/plugin-input-rule@7.0.32

## 9.0.31

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.31
  - @portabletext/plugin-input-rule@7.0.31

## 9.0.30

### Patch Changes

- [#3743](https://github.com/portabletext/editor/pull/3743) [`2c9e0a4`](https://github.com/portabletext/editor/commit/2c9e0a474b0b5a5b817a613ee015afa30dd137fb) Thanks [@christianhg](https://github.com/christianhg)! - fix: list `portable-text` and `portable-text-editor` in the npm keywords of @portabletext/plugin-markdown-shortcuts
  
  npm search and keyword filters now find it under `portable-text` and `portable-text-editor`. It no longer lists `portabletext`.
- Updated dependencies [[`0cf6d73`](https://github.com/portabletext/editor/commit/0cf6d739e5bec615e660f640eab7466bb183b352), [`45ad6ee`](https://github.com/portabletext/editor/commit/45ad6ee71dc254de4a090acea6de4283c9176103)]:
  - @portabletext/plugin-character-pair-decorator@9.0.30
  - @portabletext/plugin-input-rule@7.0.30

## 9.0.29

### Patch Changes

- [#3714](https://github.com/portabletext/editor/pull/3714) [`9d96b2d`](https://github.com/portabletext/editor/commit/9d96b2d7ce6eb0c963a6533dc3195e72fc2de58a) Thanks [@christianhg](https://github.com/christianhg)! - fix(plugin-markdown-shortcuts): point the npm homepage to www.portabletext.org
  
  The package's npm page now links to https://www.portabletext.org.
- Updated dependencies [[`39fa1b7`](https://github.com/portabletext/editor/commit/39fa1b7471750218df8f7722505df2e402556860), [`0e6eca4`](https://github.com/portabletext/editor/commit/0e6eca43211286a259587ef91d7690bc85881574)]:
  - @portabletext/plugin-character-pair-decorator@9.0.29
  - @portabletext/plugin-input-rule@7.0.29

## 9.0.28

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.28
  - @portabletext/plugin-input-rule@7.0.28

## 9.0.27

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.27
  - @portabletext/plugin-input-rule@7.0.27

## 9.0.26

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.26
  - @portabletext/plugin-input-rule@7.0.26

## 9.0.25

### Patch Changes

- Updated dependencies [[`22bf5a9`](https://github.com/portabletext/editor/commit/22bf5a902b3201e6a324cde61f300fca3f5318d6)]:
  - @portabletext/plugin-input-rule@7.0.25
  - @portabletext/plugin-character-pair-decorator@9.0.25

## 9.0.24

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.24
  - @portabletext/plugin-input-rule@7.0.24

## 9.0.23

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.23
  - @portabletext/plugin-input-rule@7.0.23

## 9.0.22

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.22
  - @portabletext/plugin-input-rule@7.0.22

## 9.0.21

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.21
  - @portabletext/plugin-input-rule@7.0.21

## 9.0.20

### Patch Changes

- [#3260](https://github.com/portabletext/editor/pull/3260) [`dabaea4`](https://github.com/portabletext/editor/commit/dabaea4a182054032a83324799a1d480cd2b7c9e) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react to ^19.3.1
- Updated dependencies [[`dabaea4`](https://github.com/portabletext/editor/commit/dabaea4a182054032a83324799a1d480cd2b7c9e)]:
  - @portabletext/plugin-character-pair-decorator@9.0.20
  - @portabletext/plugin-input-rule@7.0.20

## 9.0.19

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.19
  - @portabletext/plugin-input-rule@7.0.19

## 9.0.18

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.18
  - @portabletext/plugin-input-rule@7.0.18

## 9.0.17

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.17
  - @portabletext/plugin-input-rule@7.0.17

## 9.0.16

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.16
  - @portabletext/plugin-input-rule@7.0.16

## 9.0.15

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.15
  - @portabletext/plugin-input-rule@7.0.15

## 9.0.14

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.14
  - @portabletext/plugin-input-rule@7.0.14

## 9.0.13

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.13
  - @portabletext/plugin-input-rule@7.0.13

## 9.0.12

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.12
  - @portabletext/plugin-input-rule@7.0.12

## 9.0.11

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.11
  - @portabletext/plugin-input-rule@7.0.11

## 9.0.10

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.10
  - @portabletext/plugin-input-rule@7.0.10

## 9.0.9

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.9
  - @portabletext/plugin-input-rule@7.0.9

## 9.0.8

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.8
  - @portabletext/plugin-input-rule@7.0.8

## 9.0.7

### Patch Changes

- Updated dependencies [[`076205f`](https://github.com/portabletext/editor/commit/076205fb4f71d78032f71d4ab68b4c5597ddfb39)]:
  - @portabletext/plugin-input-rule@7.0.7
  - @portabletext/plugin-character-pair-decorator@9.0.7

## 9.0.6

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.6
  - @portabletext/plugin-input-rule@7.0.6

## 9.0.5

### Patch Changes

- [#3202](https://github.com/portabletext/editor/pull/3202) [`910bf16`](https://github.com/portabletext/editor/commit/910bf163e7ee4d073a3c626ac78cb781dd5890f5) Thanks [@christianhg](https://github.com/christianhg)! - fix: only clear style on Backspace when nothing above the block can be removed

  Backspace at the start of a heading below an empty line now removes the empty line and keeps the heading's style. If the heading is also a list item, the first press clears the list instead, per the editor's existing list behavior, and the empty line above only goes on a second press. Below an image or other block object, it follows the editor's own object-removal handling instead. Below a block with content, and at the top of the document, it still clears the style as before.

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.5
  - @portabletext/plugin-input-rule@7.0.5

## 9.0.4

### Patch Changes

- Updated dependencies [[`dbd46f9`](https://github.com/portabletext/editor/commit/dbd46f9307fdee65748addd9a340e4e7bf8cfcb4)]:
  - @portabletext/plugin-input-rule@7.0.4
  - @portabletext/plugin-character-pair-decorator@9.0.4

## 9.0.3

### Patch Changes

- Updated dependencies []:
  - @portabletext/plugin-character-pair-decorator@9.0.3
  - @portabletext/plugin-input-rule@7.0.3

## 9.0.2

### Patch Changes

- Updated dependencies [[`b5739d5`](https://github.com/portabletext/editor/commit/b5739d55389ed2b47546cb5309a237c353d8335c)]:
  - @portabletext/editor@8.0.2
  - @portabletext/plugin-character-pair-decorator@9.0.2
  - @portabletext/plugin-input-rule@7.0.2

## 9.0.1

### Patch Changes

- Updated dependencies [[`34717cf`](https://github.com/portabletext/editor/commit/34717cf511de9485b265ce53eec57be5eaf07d95)]:
  - @portabletext/editor@8.0.1
  - @portabletext/plugin-character-pair-decorator@9.0.1
  - @portabletext/plugin-input-rule@7.0.1

## 9.0.0

### Major Changes

- [#3110](https://github.com/portabletext/editor/pull/3110) [`09aa881`](https://github.com/portabletext/editor/commit/09aa8813211bc26d1a75f94a2ff619fae6e132cb) Thanks [@christianhg](https://github.com/christianhg)! - feat!: drop the legacy `main` and `module` fields

  Every package now declares its entry points through the `exports` map only. Node, all maintained bundlers, and TypeScript (`moduleResolution: 'bundler'`, 'node16', or 'nodenext') resolve through `exports`; only tooling that predates `exports` support read `main` or `module` and can no longer resolve these packages.

- [#3106](https://github.com/portabletext/editor/pull/3106) [`3ce5a1d`](https://github.com/portabletext/editor/commit/3ce5a1d00caec9593a4f8d240d05df90505ca655) Thanks [@christianhg](https://github.com/christianhg)! - feat!: require node 22.12 or later

  Node.js 22.12 or later is now required. The previous range also allowed Node.js 20.19 and later; Node.js 20 reached end of life in April 2026 and is no longer supported. `@portabletext/editor` and `@portabletext/markdown` also move to `@portabletext/to-html` v6 and `@portabletext/toolkit` v6, which carry the same Node.js requirement.

### Patch Changes

- Updated dependencies [[`09aa881`](https://github.com/portabletext/editor/commit/09aa8813211bc26d1a75f94a2ff619fae6e132cb), [`7718cf0`](https://github.com/portabletext/editor/commit/7718cf049b96fd8d3461211bc1dabc7bbcbb81f8), [`bf3373a`](https://github.com/portabletext/editor/commit/bf3373ae78698ab0dd69f2705bde864732d03e18), [`59d71ca`](https://github.com/portabletext/editor/commit/59d71ca58eeb1289f0cef65b8fde3841bbcb99e0), [`7892af2`](https://github.com/portabletext/editor/commit/7892af22d1144f2ebe32fb6f857c671330c6ab6a), [`2db496d`](https://github.com/portabletext/editor/commit/2db496dc53c22b7961d1121009032145429b9653), [`e2d081e`](https://github.com/portabletext/editor/commit/e2d081e5b9a257ec09299d8e2f9f0b9389fdc7a6), [`09c5741`](https://github.com/portabletext/editor/commit/09c5741b4a8186f64fa5523e5324b751c051d1ad), [`83a0438`](https://github.com/portabletext/editor/commit/83a04382ed4f79bec3b4cf8e741e4478c68b7f6f), [`3ce5a1d`](https://github.com/portabletext/editor/commit/3ce5a1d00caec9593a4f8d240d05df90505ca655), [`73cf0e1`](https://github.com/portabletext/editor/commit/73cf0e1b48d35dbfc348d8556154a61a7890dde3), [`6fde634`](https://github.com/portabletext/editor/commit/6fde634789e87f97d42d428d823e1cbc4f060367), [`fe7de91`](https://github.com/portabletext/editor/commit/fe7de913129d807c0e05464c0df33dc6a189e0e2)]:
  - @portabletext/editor@8.0.0
  - @portabletext/plugin-character-pair-decorator@9.0.0
  - @portabletext/plugin-input-rule@7.0.0

## 8.0.49

### Patch Changes

- Updated dependencies [[`e6a55a9`](https://github.com/portabletext/editor/commit/e6a55a9918e7ca78c5d3e9a2ef95854ec2df2e66), [`51e4bfe`](https://github.com/portabletext/editor/commit/51e4bfe39f7e25fd1d36305a95b5816ae02e7126)]:
  - @portabletext/editor@7.12.0
  - @portabletext/plugin-character-pair-decorator@8.0.49
  - @portabletext/plugin-input-rule@6.0.18

## 8.0.48

### Patch Changes

- Updated dependencies [[`5c61867`](https://github.com/portabletext/editor/commit/5c618674c28627ad742f326076d9e27d4a09ddf1), [`9e3b7be`](https://github.com/portabletext/editor/commit/9e3b7be9cf95772a32724acea69cee233f0d9f9f), [`fbb9a98`](https://github.com/portabletext/editor/commit/fbb9a9824dcea07aad66a4c69bb33db6c3fe0be8), [`2c97777`](https://github.com/portabletext/editor/commit/2c97777c56746a418b582258268b452b6168a32b), [`2f5c148`](https://github.com/portabletext/editor/commit/2f5c148b42a0f1dc5c1efb535ca4afd680e831b0), [`e7df9b8`](https://github.com/portabletext/editor/commit/e7df9b8ffcf51f984bb14439dbeaaa9a348b9b45), [`eb8cb6c`](https://github.com/portabletext/editor/commit/eb8cb6cff6c793e107cc1d5f4c85b78ba565b74b), [`75d2dc4`](https://github.com/portabletext/editor/commit/75d2dc4ddfd5ae7f6be0630339d5fb34f6e0a750), [`45fd070`](https://github.com/portabletext/editor/commit/45fd0706b72b92e5a663bdc019e1e464972eafb5), [`bfd7058`](https://github.com/portabletext/editor/commit/bfd7058700754ba7ac5af35aae99b2bc8ce70dfb), [`8c72f76`](https://github.com/portabletext/editor/commit/8c72f7622108f406d7930a9905f9c517a2e9c181), [`db10bb7`](https://github.com/portabletext/editor/commit/db10bb7a3659f02d11b8aca5cc2424e62314faec)]:
  - @portabletext/editor@7.11.0
  - @portabletext/plugin-character-pair-decorator@8.0.48
  - @portabletext/plugin-input-rule@6.0.17

## 8.0.47

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@7.10.19
  - @portabletext/plugin-character-pair-decorator@8.0.47
  - @portabletext/plugin-input-rule@6.0.16

## 8.0.46

### Patch Changes

- [#3012](https://github.com/portabletext/editor/pull/3012) [`94b4106`](https://github.com/portabletext/editor/commit/94b4106a22fd44096fd8b8bcc594ebf8918ff60d) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react to ^19.2.8

- Updated dependencies [[`94b4106`](https://github.com/portabletext/editor/commit/94b4106a22fd44096fd8b8bcc594ebf8918ff60d), [`5f073b5`](https://github.com/portabletext/editor/commit/5f073b53ae184606e52cb52567f688c7805a7515)]:
  - @portabletext/editor@7.10.18
  - @portabletext/plugin-character-pair-decorator@8.0.46
  - @portabletext/plugin-input-rule@6.0.15

## 8.0.45

### Patch Changes

- [#3042](https://github.com/portabletext/editor/pull/3042) [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c) Thanks [@stipsan](https://github.com/stipsan)! - fix: add a `module` entry point

  Every package now declares `module` alongside `main`, pointing at the ESM build.
  Bundlers that predate `exports` use it to pick the ESM output instead of falling
  back to `main`.

- Updated dependencies [[`7e1bc11`](https://github.com/portabletext/editor/commit/7e1bc11554247318356aef8f36151763674c6dcb), [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c), [`cddbf04`](https://github.com/portabletext/editor/commit/cddbf041ded81ac7fe3ee6e5aed0869f014f420c), [`46c019c`](https://github.com/portabletext/editor/commit/46c019cc3ae1112c1027059b06d80432fd2ca1d7)]:
  - @portabletext/editor@7.10.17
  - @portabletext/plugin-character-pair-decorator@8.0.45
  - @portabletext/plugin-input-rule@6.0.14

## 8.0.44

### Patch Changes

- Updated dependencies [[`b18469f`](https://github.com/portabletext/editor/commit/b18469f7c73ef036c633142f3864ed16a70fa93c)]:
  - @portabletext/editor@7.10.16
  - @portabletext/plugin-character-pair-decorator@8.0.44
  - @portabletext/plugin-input-rule@6.0.13

## 8.0.43

### Patch Changes

- Updated dependencies [[`520e1be`](https://github.com/portabletext/editor/commit/520e1bebae3aa6853262b66775f9e941217c7eaf), [`ff7e095`](https://github.com/portabletext/editor/commit/ff7e095f681967031bd84d586a7a0f0f7a27e671), [`03a0aaa`](https://github.com/portabletext/editor/commit/03a0aaa8861debda4d1ba81f8af3b3e73409588d)]:
  - @portabletext/editor@7.10.15
  - @portabletext/plugin-character-pair-decorator@8.0.43
  - @portabletext/plugin-input-rule@6.0.12

## 8.0.42

### Patch Changes

- Updated dependencies [[`04bc38e`](https://github.com/portabletext/editor/commit/04bc38ebc01a7dad7824bf1654306186475364af)]:
  - @portabletext/editor@7.10.14
  - @portabletext/plugin-character-pair-decorator@8.0.42
  - @portabletext/plugin-input-rule@6.0.11

## 8.0.41

### Patch Changes

- Updated dependencies [[`68b5d17`](https://github.com/portabletext/editor/commit/68b5d174f5be776c4e9304ba53af0ef95e60ee3b)]:
  - @portabletext/editor@7.10.13
  - @portabletext/plugin-character-pair-decorator@8.0.41
  - @portabletext/plugin-input-rule@6.0.10

## 8.0.40

### Patch Changes

- Updated dependencies [[`5ddcc5b`](https://github.com/portabletext/editor/commit/5ddcc5b42ec2560cde1650489d9219212c5d67b1), [`c600e92`](https://github.com/portabletext/editor/commit/c600e92bb94ec52762f63983bbd48f7b64654bfb)]:
  - @portabletext/editor@7.10.12
  - @portabletext/plugin-character-pair-decorator@8.0.40
  - @portabletext/plugin-input-rule@6.0.9

## 8.0.39

### Patch Changes

- Updated dependencies [[`86bf426`](https://github.com/portabletext/editor/commit/86bf426af85f54c3acab61bffa3e3bfa8d976d5b)]:
  - @portabletext/editor@7.10.11
  - @portabletext/plugin-character-pair-decorator@8.0.39
  - @portabletext/plugin-input-rule@6.0.8

## 8.0.38

### Patch Changes

- Updated dependencies [[`1aea458`](https://github.com/portabletext/editor/commit/1aea458849ecbb2ee5c88e97bfba1fc0ab6adbc7)]:
  - @portabletext/editor@7.10.10
  - @portabletext/plugin-character-pair-decorator@8.0.38
  - @portabletext/plugin-input-rule@6.0.7

## 8.0.37

### Patch Changes

- Updated dependencies [[`fae7074`](https://github.com/portabletext/editor/commit/fae7074fb1617a7da35bb22a1a18e473ce1cc0b9), [`1676271`](https://github.com/portabletext/editor/commit/16762713632e5fe66e6a58f9214cc9ccd89e6f31), [`6592c0d`](https://github.com/portabletext/editor/commit/6592c0d82742c28bd2f4f27f78997456653bd8c8)]:
  - @portabletext/editor@7.10.9
  - @portabletext/plugin-character-pair-decorator@8.0.37
  - @portabletext/plugin-input-rule@6.0.6

## 8.0.36

### Patch Changes

- Updated dependencies [[`32c622e`](https://github.com/portabletext/editor/commit/32c622eb6c377a28646195ada69e8a47d30bb690)]:
  - @portabletext/editor@7.10.8
  - @portabletext/plugin-character-pair-decorator@8.0.36
  - @portabletext/plugin-input-rule@6.0.5

## 8.0.35

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@7.10.7
  - @portabletext/plugin-character-pair-decorator@8.0.35
  - @portabletext/plugin-input-rule@6.0.4

## 8.0.34

### Patch Changes

- Updated dependencies [[`44fd221`](https://github.com/portabletext/editor/commit/44fd221b6e2e13d6debda5d443f9f4ec596dca50)]:
  - @portabletext/editor@7.10.6
  - @portabletext/plugin-character-pair-decorator@8.0.34
  - @portabletext/plugin-input-rule@6.0.3

## 8.0.33

### Patch Changes

- Updated dependencies [[`c94a206`](https://github.com/portabletext/editor/commit/c94a206be68bf35ec3db9b9b260ff82ee50ef3d9)]:
  - @portabletext/editor@7.10.5
  - @portabletext/plugin-character-pair-decorator@8.0.33
  - @portabletext/plugin-input-rule@6.0.2

## 8.0.32

### Patch Changes

- Updated dependencies [[`e3997a4`](https://github.com/portabletext/editor/commit/e3997a4f8d86304767d0ba0eafb2845be126dd9a), [`3e199ef`](https://github.com/portabletext/editor/commit/3e199ef38b969b5c993e16466872a561de0e6e0f)]:
  - @portabletext/editor@7.10.4
  - @portabletext/plugin-character-pair-decorator@8.0.32
  - @portabletext/plugin-input-rule@6.0.1

## 8.0.31

### Patch Changes

- [#2916](https://github.com/portabletext/editor/pull/2916) [`6baa02e`](https://github.com/portabletext/editor/commit/6baa02e214fee4cee9f874c71f1b942a3e021dc1) Thanks [@christianhg](https://github.com/christianhg)! - fix: linkify markdown links whose text spans an inline object

  Typing `[foo ⟨inline object⟩ bar](url)` now creates the link: the text spans are annotated and the inline object between them is left intact, where previously the markdown link shortcut silently did not trigger when the link text contained an inline object. An inline object inside the href region still keeps the text literal, the shortcut never deletes across an inline object and never captures an href that would silently omit one.

- Updated dependencies [[`5edfe12`](https://github.com/portabletext/editor/commit/5edfe126b8772b8bd884819a030cdb02409a2fd8), [`7681674`](https://github.com/portabletext/editor/commit/7681674a3961a367820446b9298a69edb4f1b8e0)]:
  - @portabletext/plugin-character-pair-decorator@8.0.31
  - @portabletext/plugin-input-rule@6.0.0

## 8.0.30

### Patch Changes

- Updated dependencies [[`b1bb99e`](https://github.com/portabletext/editor/commit/b1bb99e06b6af10914578e86ae325addce8a0016)]:
  - @portabletext/editor@7.10.3
  - @portabletext/plugin-character-pair-decorator@8.0.30
  - @portabletext/plugin-input-rule@5.0.30

## 8.0.29

### Patch Changes

- [#2928](https://github.com/portabletext/editor/pull/2928) [`e94e676`](https://github.com/portabletext/editor/commit/e94e676638015bf6eff339e4b77e5095a9fee894) Thanks [@christianhg](https://github.com/christianhg)! - fix: only query `defaultStyle` when backspace can clear a style

  The `defaultStyle` callback (and the sub-schema resolution feeding it) ran on every backspace with a collapsed text-block selection; it now runs only when the caret sits at the start of the block, the one position where a style can clear. Consumers with throwing or expensive callbacks see them called far less often.

- Updated dependencies [[`b339b25`](https://github.com/portabletext/editor/commit/b339b254444512d8de9a92eeb4773fb2777c4f96), [`2be9720`](https://github.com/portabletext/editor/commit/2be972078e0936bc7b52d4384edf723291faa47c)]:
  - @portabletext/editor@7.10.2
  - @portabletext/plugin-character-pair-decorator@8.0.29
  - @portabletext/plugin-input-rule@5.0.29

## 8.0.28

### Patch Changes

- Updated dependencies [[`4ecfa0c`](https://github.com/portabletext/editor/commit/4ecfa0cfa97539657b61cf40b3f6d41593f0e7b7)]:
  - @portabletext/editor@7.10.1
  - @portabletext/plugin-character-pair-decorator@8.0.28
  - @portabletext/plugin-input-rule@5.0.28

## 8.0.27

### Patch Changes

- Updated dependencies [[`067d3e8`](https://github.com/portabletext/editor/commit/067d3e805b7f0b0c01c1e5dbf0c08e800363cf83), [`cbdf301`](https://github.com/portabletext/editor/commit/cbdf3017be649430a7deb0159c1af3a8c83b8704), [`0b82b78`](https://github.com/portabletext/editor/commit/0b82b78ec06c2e000892e1283cdca57fb37d424e), [`f42372f`](https://github.com/portabletext/editor/commit/f42372f1fb8fdacb0b4f250d16a9adaeb9b42574), [`ebff16b`](https://github.com/portabletext/editor/commit/ebff16b56ca7659f806da8b49f75f890e651ff93), [`ebb41dc`](https://github.com/portabletext/editor/commit/ebb41dc0536390f3d1aa2a53bee7ba606306900f), [`2f2d6e9`](https://github.com/portabletext/editor/commit/2f2d6e9ff47c2bc8dad14679939599e26610afaf), [`98f8340`](https://github.com/portabletext/editor/commit/98f83404ec6813b294c09f3ea879a8e7a8792952), [`2831cd9`](https://github.com/portabletext/editor/commit/2831cd9aaa84124bcdb1bd3012bd70a56108f899), [`5dc3030`](https://github.com/portabletext/editor/commit/5dc3030a570710650e838cfcc375e3f0da392b0e), [`f242007`](https://github.com/portabletext/editor/commit/f2420072a74004239502da2413b45d200c1a8022), [`70c90d1`](https://github.com/portabletext/editor/commit/70c90d1db79f3272692012ea99a8e104b736a7f0)]:
  - @portabletext/editor@7.10.0
  - @portabletext/plugin-character-pair-decorator@8.0.27
  - @portabletext/plugin-input-rule@5.0.27

## 8.0.26

### Patch Changes

- Updated dependencies [[`e8b43db`](https://github.com/portabletext/editor/commit/e8b43db6f14358904a2a328dc17a01f011010ac5), [`50424f9`](https://github.com/portabletext/editor/commit/50424f921d2b6d484cec190b974c28b551ebc1e8), [`24996df`](https://github.com/portabletext/editor/commit/24996df6b0471233a7adeeefbddda4a0965a1ae7)]:
  - @portabletext/editor@7.9.0
  - @portabletext/plugin-character-pair-decorator@8.0.26
  - @portabletext/plugin-input-rule@5.0.26

## 8.0.25

### Patch Changes

- Updated dependencies [[`1fbedd4`](https://github.com/portabletext/editor/commit/1fbedd4bf013fcb76dbcfb36b3e8d9fa3e163f39), [`f8ce668`](https://github.com/portabletext/editor/commit/f8ce6684e5d257328d762ef303bf03f18f5a17ef), [`e71e642`](https://github.com/portabletext/editor/commit/e71e642956c6b6988416a02ddf71db2dc53a9483), [`ed1845e`](https://github.com/portabletext/editor/commit/ed1845ef9c7075b58596405c62435de14389893e), [`39f9c40`](https://github.com/portabletext/editor/commit/39f9c406b371ce546df0629f9abc684941245c3c), [`cd56b64`](https://github.com/portabletext/editor/commit/cd56b641480a00125d098ff09472394aba631f13), [`46593d5`](https://github.com/portabletext/editor/commit/46593d537ff9d4aa1ef7f3e0ab3333266c749bbb)]:
  - @portabletext/editor@7.8.2
  - @portabletext/plugin-character-pair-decorator@8.0.25
  - @portabletext/plugin-input-rule@5.0.25

## 8.0.24

### Patch Changes

- Updated dependencies [[`8a84ef6`](https://github.com/portabletext/editor/commit/8a84ef66b97560d00884b63e41cc4d4dd5e90ce4)]:
  - @portabletext/editor@7.8.1
  - @portabletext/plugin-character-pair-decorator@8.0.24
  - @portabletext/plugin-input-rule@5.0.24

## 8.0.23

### Patch Changes

- [#2845](https://github.com/portabletext/editor/pull/2845) [`6958b15`](https://github.com/portabletext/editor/commit/6958b15f6aba430a65630b2a6aef4db2d6eeb79e) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react monorepo

- [#2847](https://github.com/portabletext/editor/pull/2847) [`76af976`](https://github.com/portabletext/editor/commit/76af9766fd17334a40b24140e08d114967a31645) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update vitest to ^4.1.9

- Updated dependencies [[`6958b15`](https://github.com/portabletext/editor/commit/6958b15f6aba430a65630b2a6aef4db2d6eeb79e), [`76af976`](https://github.com/portabletext/editor/commit/76af9766fd17334a40b24140e08d114967a31645), [`4c41139`](https://github.com/portabletext/editor/commit/4c41139245fe2e496465a6ef46bbcd70f1ef56c9), [`80c6a80`](https://github.com/portabletext/editor/commit/80c6a8032c0295109c2729b4b9426fc31da59aa5)]:
  - @portabletext/editor@7.8.0
  - @portabletext/plugin-character-pair-decorator@8.0.23
  - @portabletext/plugin-input-rule@5.0.23

## 8.0.22

### Patch Changes

- Updated dependencies [[`38867cb`](https://github.com/portabletext/editor/commit/38867cb45f3c024cdb402a7caf98511121f88383), [`cdf16f9`](https://github.com/portabletext/editor/commit/cdf16f909eea6fdff36a49265884324e9881eaab), [`b268769`](https://github.com/portabletext/editor/commit/b26876928247ef3357b3c238dc069e569289e555), [`3aa6a39`](https://github.com/portabletext/editor/commit/3aa6a398534e71a01a9c711cbeb474eb815d4fdd)]:
  - @portabletext/editor@7.7.0
  - @portabletext/plugin-character-pair-decorator@8.0.22
  - @portabletext/plugin-input-rule@5.0.22

## 8.0.21

### Patch Changes

- Updated dependencies [[`29091fe`](https://github.com/portabletext/editor/commit/29091fe7c4d11c5bfc2907d24d921c3a0206bf8a)]:
  - @portabletext/editor@7.6.2
  - @portabletext/plugin-character-pair-decorator@8.0.21
  - @portabletext/plugin-input-rule@5.0.21

## 8.0.20

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@7.6.1
  - @portabletext/plugin-character-pair-decorator@8.0.20
  - @portabletext/plugin-input-rule@5.0.20

## 8.0.19

### Patch Changes

- Updated dependencies [[`2668d66`](https://github.com/portabletext/editor/commit/2668d66c7eb23bed7e4f5f6ad04ed6753f8a0d68), [`0768dc5`](https://github.com/portabletext/editor/commit/0768dc5ecff4a5ee90b58242f35a54ac3f6cfbb0), [`737d618`](https://github.com/portabletext/editor/commit/737d618ac78a3ae133701862861f03b9c39a3656)]:
  - @portabletext/editor@7.6.0
  - @portabletext/plugin-character-pair-decorator@8.0.19
  - @portabletext/plugin-input-rule@5.0.19

## 8.0.18

### Patch Changes

- Updated dependencies [[`c98ddb6`](https://github.com/portabletext/editor/commit/c98ddb6a99829cd6fb14b4b84b65b0857699f0a1)]:
  - @portabletext/editor@7.5.2
  - @portabletext/plugin-character-pair-decorator@8.0.18
  - @portabletext/plugin-input-rule@5.0.18

## 8.0.17

### Patch Changes

- Updated dependencies [[`68e1f0b`](https://github.com/portabletext/editor/commit/68e1f0b64e59c5923a8cd715cf4fbd59d16f011c)]:
  - @portabletext/editor@7.5.1
  - @portabletext/plugin-character-pair-decorator@8.0.17
  - @portabletext/plugin-input-rule@5.0.17

## 8.0.16

### Patch Changes

- Updated dependencies [[`5ee8bff`](https://github.com/portabletext/editor/commit/5ee8bffd81826885930b78c35144726fe36b7eb1)]:
  - @portabletext/editor@7.5.0
  - @portabletext/plugin-character-pair-decorator@8.0.16
  - @portabletext/plugin-input-rule@5.0.16

## 8.0.15

### Patch Changes

- Updated dependencies [[`8ed6233`](https://github.com/portabletext/editor/commit/8ed623380c516add8851fedec26eba62edd13198)]:
  - @portabletext/editor@7.4.0
  - @portabletext/plugin-character-pair-decorator@8.0.15
  - @portabletext/plugin-input-rule@5.0.15

## 8.0.14

### Patch Changes

- Updated dependencies [[`9173892`](https://github.com/portabletext/editor/commit/91738928cf069ba7b6bf33bb60afea14de678af7)]:
  - @portabletext/editor@7.3.4
  - @portabletext/plugin-character-pair-decorator@8.0.14
  - @portabletext/plugin-input-rule@5.0.14

## 8.0.13

### Patch Changes

- Updated dependencies [[`1e0d25d`](https://github.com/portabletext/editor/commit/1e0d25d2e909272298c80193f71b604dfde9d7ea)]:
  - @portabletext/editor@7.3.3
  - @portabletext/plugin-character-pair-decorator@8.0.13
  - @portabletext/plugin-input-rule@5.0.13

## 8.0.12

### Patch Changes

- Updated dependencies [[`c92beef`](https://github.com/portabletext/editor/commit/c92beefeb17631046ea1b5e04c3aa9c4274f520e)]:
  - @portabletext/editor@7.3.2
  - @portabletext/plugin-character-pair-decorator@8.0.12
  - @portabletext/plugin-input-rule@5.0.12

## 8.0.11

### Patch Changes

- Updated dependencies [[`cfcb9ec`](https://github.com/portabletext/editor/commit/cfcb9ecf2b683bf7c71fb32daa63bbd1935a4d05)]:
  - @portabletext/editor@7.3.1
  - @portabletext/plugin-character-pair-decorator@8.0.11
  - @portabletext/plugin-input-rule@5.0.11

## 8.0.10

### Patch Changes

- Updated dependencies [[`2b4d9a2`](https://github.com/portabletext/editor/commit/2b4d9a215dfaf2417afec3d9b097776e4637f331)]:
  - @portabletext/editor@7.3.0
  - @portabletext/plugin-character-pair-decorator@8.0.10
  - @portabletext/plugin-input-rule@5.0.10

## 8.0.9

### Patch Changes

- Updated dependencies [[`e0ee0f6`](https://github.com/portabletext/editor/commit/e0ee0f68ae8936bca7a158c2828c9b17ba468ec2), [`5c183b3`](https://github.com/portabletext/editor/commit/5c183b39b1482d0a83b0b9f98ebe99186560d511), [`f4f2a73`](https://github.com/portabletext/editor/commit/f4f2a73666923dba62f0f8e88f87df956fe655b5), [`3229002`](https://github.com/portabletext/editor/commit/32290029c7e5eed4b8c96833b21181937efcf2a4), [`0fb1f28`](https://github.com/portabletext/editor/commit/0fb1f285fdd54ad9e67a9411829dfa2da283390c), [`ceb179f`](https://github.com/portabletext/editor/commit/ceb179f16e3a218e4e86b05331ab4593d9133602), [`ae60599`](https://github.com/portabletext/editor/commit/ae60599a6eb8514af2c80240f029688dc08bcfc0), [`6540641`](https://github.com/portabletext/editor/commit/65406416e151044913784a11f7a0567e82be48fe), [`492fb7d`](https://github.com/portabletext/editor/commit/492fb7dd390409d4267833ce5f86356a59e38c90)]:
  - @portabletext/editor@7.2.0
  - @portabletext/plugin-character-pair-decorator@8.0.9
  - @portabletext/plugin-input-rule@5.0.9

## 8.0.8

### Patch Changes

- Updated dependencies [[`4121c36`](https://github.com/portabletext/editor/commit/4121c365871569f7ca0afe54e8400534be54b8e7)]:
  - @portabletext/editor@7.1.1
  - @portabletext/plugin-character-pair-decorator@8.0.8
  - @portabletext/plugin-input-rule@5.0.8

## 8.0.7

### Patch Changes

- Updated dependencies [[`8ef89bd`](https://github.com/portabletext/editor/commit/8ef89bd074ebcc0484183d69458e5c16bee1398f)]:
  - @portabletext/editor@7.1.0
  - @portabletext/plugin-character-pair-decorator@8.0.7
  - @portabletext/plugin-input-rule@5.0.7

## 8.0.6

### Patch Changes

- Updated dependencies [[`f0a46d1`](https://github.com/portabletext/editor/commit/f0a46d1362395ff2d10b07c12577212ce5946086)]:
  - @portabletext/editor@7.0.6
  - @portabletext/plugin-character-pair-decorator@8.0.6
  - @portabletext/plugin-input-rule@5.0.6

## 8.0.5

### Patch Changes

- Updated dependencies [[`1fd4baf`](https://github.com/portabletext/editor/commit/1fd4baf992386f3f17af5765f4d6022fc58010ec), [`e0e974e`](https://github.com/portabletext/editor/commit/e0e974e2ece2590dfd7c7fa908d25290300899fc)]:
  - @portabletext/plugin-character-pair-decorator@8.0.5
  - @portabletext/editor@7.0.5
  - @portabletext/plugin-input-rule@5.0.5

## 8.0.4

### Patch Changes

- Updated dependencies [[`eb0b234`](https://github.com/portabletext/editor/commit/eb0b234ac1c16ebf89ae0253d02d0845f3d9224d)]:
  - @portabletext/editor@7.0.4
  - @portabletext/plugin-character-pair-decorator@8.0.4
  - @portabletext/plugin-input-rule@5.0.4

## 8.0.3

### Patch Changes

- Updated dependencies [[`44d5d47`](https://github.com/portabletext/editor/commit/44d5d471ecb95373a7c06d476dd72b5756ad1ba0), [`6ed97e9`](https://github.com/portabletext/editor/commit/6ed97e98b1e6900ad8c48daf7e4c4f265d86bf1d)]:
  - @portabletext/editor@7.0.3
  - @portabletext/plugin-character-pair-decorator@8.0.3
  - @portabletext/plugin-input-rule@5.0.3

## 8.0.2

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@7.0.2
  - @portabletext/plugin-character-pair-decorator@8.0.2
  - @portabletext/plugin-input-rule@5.0.2

## 8.0.1

### Patch Changes

- Updated dependencies [[`fdedf2d`](https://github.com/portabletext/editor/commit/fdedf2da4820dc403868fb3027d5945c92ca8a88)]:
  - @portabletext/editor@7.0.1
  - @portabletext/plugin-character-pair-decorator@8.0.1
  - @portabletext/plugin-input-rule@5.0.1

## 8.0.0

### Patch Changes

- [#2484](https://github.com/portabletext/editor/pull/2484) [`18876ca`](https://github.com/portabletext/editor/commit/18876caecca1f3e7c12d289e53d5665236888caf) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react monorepo

- [#2617](https://github.com/portabletext/editor/pull/2617) [`2cf0bc2`](https://github.com/portabletext/editor/commit/2cf0bc2207efcd16f915febf5f4fe03c315fa377) Thanks [@christianhg](https://github.com/christianhg)! - fix: do not consume the keystroke when a markdown link rule has no `linkObject` to apply

  When the consumer's `linkObject` callback returns `undefined` (for example because the focus block's sub-schema does not declare a link annotation), the rule no longer consumes the keystroke or moves the caret. Previously the rule unconditionally raised a `select` action at the end of typing, which moved the caret to the end of the matched text even though no annotation could be applied.

- [#2617](https://github.com/portabletext/editor/pull/2617) [`f21278c`](https://github.com/portabletext/editor/commit/f21278cad6d88b0bf8536079c524e249208c02f0) Thanks [@christianhg](https://github.com/christianhg)! - fix: respect the sub-schema at the focus when computing markdown shortcuts

  The schema passed to consumer config callbacks (`headingStyle`, `unorderedList`, `orderedList`, `blockquoteStyle`, `horizontalRuleObject`, `linkObject`, `defaultStyle`) is now scoped to the focus block's sub-schema rather than the root schema. This means that typing markdown shortcuts inside a registered editable container (such as a code-block) only triggers the rule when the resulting style or list is allowed by the container's sub-schema, instead of consuming the keystroke and silently failing the resulting block change.

- Updated dependencies [[`ba16137`](https://github.com/portabletext/editor/commit/ba1613704642dbdcc0b596d9195e45c6e9814a11), [`8a91cd2`](https://github.com/portabletext/editor/commit/8a91cd261c27ee2ee5d1be66de55cb32e7cacb6b), [`750f5f4`](https://github.com/portabletext/editor/commit/750f5f49f3c985d55a186ade1ca41e2fa6a1d31e), [`712cf59`](https://github.com/portabletext/editor/commit/712cf59028b04bc3d557c8d014178f96974c4817), [`3a3bb24`](https://github.com/portabletext/editor/commit/3a3bb2467fb459fa506744c56f3a62bca78388c5), [`9ee7aed`](https://github.com/portabletext/editor/commit/9ee7aed618a22e34bf28638e9a50ba523b4db8ba), [`63c123d`](https://github.com/portabletext/editor/commit/63c123d533fe97e1f6ad6ceceef44fea60ca7991), [`2053ff7`](https://github.com/portabletext/editor/commit/2053ff75a056f4ff69ae501acc6191c09337c9bc), [`7d1ab61`](https://github.com/portabletext/editor/commit/7d1ab617fbdbd9b6c86d8976af0cf9163f4f6d5f), [`cfdc5c3`](https://github.com/portabletext/editor/commit/cfdc5c397a9091b05678527ac9520bcd262267a0), [`be355f4`](https://github.com/portabletext/editor/commit/be355f49600bb7dd5e01a0b3a88ae6ac21693212), [`7ac3cdc`](https://github.com/portabletext/editor/commit/7ac3cdc1bef5c86c09bbc3320b23e085f71ec0b0), [`3201611`](https://github.com/portabletext/editor/commit/3201611d1af144cdf51f7df72f6783dcf7e034a4), [`4c80f1b`](https://github.com/portabletext/editor/commit/4c80f1b9d0c0e92d93971f64e00a8cca61edc0ea), [`27aff19`](https://github.com/portabletext/editor/commit/27aff19b6d14f49eee24f5d8419e786a972375c4), [`54f47c4`](https://github.com/portabletext/editor/commit/54f47c4661848595119414176787703d097fb23f), [`313428b`](https://github.com/portabletext/editor/commit/313428b35be15cb63681d29ec005593f69508c59), [`7a1fc73`](https://github.com/portabletext/editor/commit/7a1fc738ca907ad479fadc97dca4fcffee766793), [`fe9f223`](https://github.com/portabletext/editor/commit/fe9f2232e3ea549dd1e95e0b481246a54d1fc7be), [`9a36b1e`](https://github.com/portabletext/editor/commit/9a36b1e61a55bb4018d6d2d612cc903a17e109d7), [`18876ca`](https://github.com/portabletext/editor/commit/18876caecca1f3e7c12d289e53d5665236888caf), [`d128d51`](https://github.com/portabletext/editor/commit/d128d51e378e62c204ca8d2ed7b24ade6ccdf02a), [`56edded`](https://github.com/portabletext/editor/commit/56edded088ab9174e1002fc9701929ac6e2900a0), [`84e000f`](https://github.com/portabletext/editor/commit/84e000f7cb272b0b2a35ed85a753e148acff5e7c), [`0715971`](https://github.com/portabletext/editor/commit/07159710b3c7af7b59040a470f5b55ec0c8a8f34), [`1b64415`](https://github.com/portabletext/editor/commit/1b64415cd2a13e3d96aed9f86b8101b2f1907d15), [`345b52b`](https://github.com/portabletext/editor/commit/345b52b73135499575cc8ac3915ed5434989ee76), [`cced43b`](https://github.com/portabletext/editor/commit/cced43bc73c7de85dc7b3a289f5b07d6cf3222be), [`2c6d3a7`](https://github.com/portabletext/editor/commit/2c6d3a7b09bdb04012f6165246a00f71acec1d4a), [`39b0534`](https://github.com/portabletext/editor/commit/39b05340c668e9a1681354bbfdcb60189422851c), [`7ef0f16`](https://github.com/portabletext/editor/commit/7ef0f16f3dd73b327e5b3c75dbc3ae3ffdd4ddac), [`80a648a`](https://github.com/portabletext/editor/commit/80a648a2326a33bc03b0ada49403d0f6419ecd03), [`1206b17`](https://github.com/portabletext/editor/commit/1206b17a66a4611c55ba8b6750db8bdd4efd5c34), [`fc0d815`](https://github.com/portabletext/editor/commit/fc0d8151e909606a499b6c29dd1e46aa48c483cb), [`19fdca2`](https://github.com/portabletext/editor/commit/19fdca2e16c359b6f199196c2fe51abdbd6a24b2), [`c4eb27e`](https://github.com/portabletext/editor/commit/c4eb27e09173b8fa6618107cea5fb7ffd1c2b28f), [`47d6574`](https://github.com/portabletext/editor/commit/47d6574fa215975df6637bf14bead333cf769fa8), [`3d78d55`](https://github.com/portabletext/editor/commit/3d78d55acd9f1771200a4f771f711b235cd287f8), [`703e4a9`](https://github.com/portabletext/editor/commit/703e4a991f540b15ccdfbb0cab3d2d03d9298a0f), [`3a7f607`](https://github.com/portabletext/editor/commit/3a7f60728f8c97d9b31290c86114ed4a8d4b1f48), [`c4bcc8a`](https://github.com/portabletext/editor/commit/c4bcc8a72b4276b74447928936ea83e8d93424aa), [`1e93256`](https://github.com/portabletext/editor/commit/1e93256ca41f2d72cecb992ed2d871b8845c7b2c), [`ff3bc6f`](https://github.com/portabletext/editor/commit/ff3bc6ffef691922eb5656b2f672832789868b7c), [`47d6574`](https://github.com/portabletext/editor/commit/47d6574fa215975df6637bf14bead333cf769fa8), [`d97187d`](https://github.com/portabletext/editor/commit/d97187d4a99524298c1aefacf1330e5b6a2311ed), [`395d017`](https://github.com/portabletext/editor/commit/395d0176f8c82453824699e67770693cf744b6bd), [`8ec6b97`](https://github.com/portabletext/editor/commit/8ec6b973bcb762474aa399c47a2a9f023477331e), [`47d6574`](https://github.com/portabletext/editor/commit/47d6574fa215975df6637bf14bead333cf769fa8), [`f06e37d`](https://github.com/portabletext/editor/commit/f06e37d605aab6e4a5b2f81195528ed21273b487), [`add7f51`](https://github.com/portabletext/editor/commit/add7f5125489fe666aaabe6f79aad90e0f1d598d), [`87ff2dd`](https://github.com/portabletext/editor/commit/87ff2dd2045b33945e5d8a82bbb9b5ae0a345dfb), [`57cd552`](https://github.com/portabletext/editor/commit/57cd552813b3c4a14b47406fc4d8d341eca3ef18), [`87fe2a4`](https://github.com/portabletext/editor/commit/87fe2a4fe6306ebe39ac34d482149baa33f38bd0), [`a48c026`](https://github.com/portabletext/editor/commit/a48c02612b75a05767a504a5c8588fb86a83daca), [`b6816f3`](https://github.com/portabletext/editor/commit/b6816f3a595f9ae03c47196e566861c11c5e71ac), [`4daf9bf`](https://github.com/portabletext/editor/commit/4daf9bfe845b15dc9a65dbde0e69937465e9f399), [`a5833da`](https://github.com/portabletext/editor/commit/a5833dac088b9bea6f1de67114c4424bc2634c71), [`aaf491d`](https://github.com/portabletext/editor/commit/aaf491d6b4ffd518f320cad81cb3beaa9f92222c), [`47d6574`](https://github.com/portabletext/editor/commit/47d6574fa215975df6637bf14bead333cf769fa8), [`7d499a0`](https://github.com/portabletext/editor/commit/7d499a035758fbe730457908eab3e4089bc71d37), [`97f9710`](https://github.com/portabletext/editor/commit/97f97102c0249e2ff4c106fedd2a82183768f4f6), [`e365150`](https://github.com/portabletext/editor/commit/e36515014c70337c35ec167a03bed78710632304), [`47d6574`](https://github.com/portabletext/editor/commit/47d6574fa215975df6637bf14bead333cf769fa8), [`57ae20f`](https://github.com/portabletext/editor/commit/57ae20fbc67b4a41cb131b8a0cc22cbb657fd859), [`18c4dcb`](https://github.com/portabletext/editor/commit/18c4dcbed4427aed1f9af4c1545d63e5b6ec6eac), [`3f5f45e`](https://github.com/portabletext/editor/commit/3f5f45e3cc822e87a40edcb56402cb91a9dbe4d9), [`28c2eef`](https://github.com/portabletext/editor/commit/28c2eef89c94af6912194f684899b25717489e7a), [`b7554e0`](https://github.com/portabletext/editor/commit/b7554e00225a4007d81aa9ff070b8f793339de5b), [`47d6574`](https://github.com/portabletext/editor/commit/47d6574fa215975df6637bf14bead333cf769fa8), [`1e7dbd3`](https://github.com/portabletext/editor/commit/1e7dbd3646e9d926b469121c2561e470ab7b31d4), [`1b305c2`](https://github.com/portabletext/editor/commit/1b305c26961eaf40ae8dbe8219188668bbd9d8ea), [`bebcf8b`](https://github.com/portabletext/editor/commit/bebcf8b599e0f8ff73c95b0268c32d768504045f), [`fd73b6e`](https://github.com/portabletext/editor/commit/fd73b6e654fa101273caec75967ddf99cef1f089), [`5b16936`](https://github.com/portabletext/editor/commit/5b16936601b397bd35c645dca1beacf36d4720f6), [`d6e55e3`](https://github.com/portabletext/editor/commit/d6e55e3e71742e20202c5ae68eadb70437857991), [`3a75130`](https://github.com/portabletext/editor/commit/3a751303abb39a12f4f83b9d8fdbd738405a2ee3), [`54138bd`](https://github.com/portabletext/editor/commit/54138bd4295e6a8700cfa5becbb149aa97509452), [`cfd6d48`](https://github.com/portabletext/editor/commit/cfd6d48e9c787844583395966ad27b8c062db1d3), [`6d7f965`](https://github.com/portabletext/editor/commit/6d7f9655019a4b7e225363a012310feec1c33c34)]:
  - @portabletext/editor@7.0.0
  - @portabletext/plugin-character-pair-decorator@8.0.0
  - @portabletext/plugin-input-rule@5.0.0

## 7.0.25

### Patch Changes

- Updated dependencies [[`2a3e039`](https://github.com/portabletext/editor/commit/2a3e03934d4715b8cb296c3ad81c0a2d104ab449)]:
  - @portabletext/editor@6.6.2
  - @portabletext/plugin-character-pair-decorator@7.0.25
  - @portabletext/plugin-input-rule@4.0.25

## 7.0.24

### Patch Changes

- Updated dependencies [[`1f14d95`](https://github.com/portabletext/editor/commit/1f14d9503d129d96554b04efce3bf11c6175fd4e), [`1883b7c`](https://github.com/portabletext/editor/commit/1883b7ccfc197d8f40ca965d4a5c8d5875001846), [`550ab67`](https://github.com/portabletext/editor/commit/550ab67d7030a6a2860221877a5c71f8553a58ae), [`ef6daba`](https://github.com/portabletext/editor/commit/ef6dabae69e60abe6c3a35f9716f63fc53b1f73c), [`388ccd3`](https://github.com/portabletext/editor/commit/388ccd39a4d63df1dda2cc99aea741d0a98510ed), [`b849bc7`](https://github.com/portabletext/editor/commit/b849bc7120815fd8e3c9b8874371a6f34d21e374), [`69d82a3`](https://github.com/portabletext/editor/commit/69d82a3e34653b4b12f72a954f3d2e580838ccb2), [`0250fe0`](https://github.com/portabletext/editor/commit/0250fe0e6ff6f29e52fc15ceaa3e295c33430003), [`6334c3a`](https://github.com/portabletext/editor/commit/6334c3a8b616cccc21f2be899b3d887af9442bd4), [`9ac3212`](https://github.com/portabletext/editor/commit/9ac3212c6d7e3c14461c3c5adef9254f69afa4c2), [`995adc6`](https://github.com/portabletext/editor/commit/995adc68d3351332c6c1f2bb82432a5e85bc6d38), [`0464f65`](https://github.com/portabletext/editor/commit/0464f65bb76403b1bce7cfaeaa4ceb09b6596e50)]:
  - @portabletext/editor@6.6.1
  - @portabletext/plugin-character-pair-decorator@7.0.24
  - @portabletext/plugin-input-rule@4.0.24

## 7.0.23

### Patch Changes

- Updated dependencies [[`ff8220d`](https://github.com/portabletext/editor/commit/ff8220db49b8407664b06d840f3d20b393b0effd), [`f1a6fb4`](https://github.com/portabletext/editor/commit/f1a6fb46291d862f385ebb0ecdacc712feed8d52), [`a8bdabb`](https://github.com/portabletext/editor/commit/a8bdabbb644bec953a29a52b4241a5d279399246), [`b97146c`](https://github.com/portabletext/editor/commit/b97146ccf45cc6d51dbd6b4d0d86015fa2af8039), [`4247d17`](https://github.com/portabletext/editor/commit/4247d174801ffac782906a4569de3536dd7e2079), [`055bdb1`](https://github.com/portabletext/editor/commit/055bdb160eb0b4e83e291ac3bf508ed6865747b8), [`041fef0`](https://github.com/portabletext/editor/commit/041fef01c7663317e7e13fc9197536c23822709f), [`56c20c3`](https://github.com/portabletext/editor/commit/56c20c34a7378e141126d5e63aded6e3b4d810da), [`d1928a2`](https://github.com/portabletext/editor/commit/d1928a2661ef5319f3bf7602b03bf650f726f3f2)]:
  - @portabletext/editor@6.6.0
  - @portabletext/plugin-character-pair-decorator@7.0.23
  - @portabletext/plugin-input-rule@4.0.23

## 7.0.22

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@6.5.2
  - @portabletext/plugin-character-pair-decorator@7.0.22
  - @portabletext/plugin-input-rule@4.0.22

## 7.0.21

### Patch Changes

- Updated dependencies [[`746bad3`](https://github.com/portabletext/editor/commit/746bad3e3199fa15cdd87c08396f120c01f4a3e8), [`182af30`](https://github.com/portabletext/editor/commit/182af3025562c832d553c11badea49cd18665ad2)]:
  - @portabletext/editor@6.5.1
  - @portabletext/plugin-character-pair-decorator@7.0.21
  - @portabletext/plugin-input-rule@4.0.21

## 7.0.20

### Patch Changes

- Updated dependencies [[`cbccc01`](https://github.com/portabletext/editor/commit/cbccc0178f0eab4732424a579411a7e711786266), [`3d026ee`](https://github.com/portabletext/editor/commit/3d026ee624e62970429199b9082b7a3bab7e26db), [`a1992ab`](https://github.com/portabletext/editor/commit/a1992abed6f2a38486c9c9734949f0cc2ae97396), [`d93fd9b`](https://github.com/portabletext/editor/commit/d93fd9b17fc1bbae0c70fe323537563e81944238), [`4e86fc3`](https://github.com/portabletext/editor/commit/4e86fc34824fe5e2c6eb78e6277475702f434c99)]:
  - @portabletext/editor@6.5.0
  - @portabletext/plugin-character-pair-decorator@7.0.20
  - @portabletext/plugin-input-rule@4.0.20

## 7.0.19

### Patch Changes

- Updated dependencies [[`e6815f7`](https://github.com/portabletext/editor/commit/e6815f794bbf282ad434b42992181db8c27eaa0c), [`71f1d38`](https://github.com/portabletext/editor/commit/71f1d38465a8c5b4e4c79116dbb9c105855e48b6), [`a698b0a`](https://github.com/portabletext/editor/commit/a698b0ae35f690ce31d4410d47e16698b1998cf4), [`c512b8b`](https://github.com/portabletext/editor/commit/c512b8bf4bd091afccedd535d93ebad9f383bacf), [`61abd09`](https://github.com/portabletext/editor/commit/61abd09b56e76de97bc0617bc824087f4e5457a9), [`014c3b4`](https://github.com/portabletext/editor/commit/014c3b4656efcc75f81c3a27fc9a637cab91f12c), [`19eb009`](https://github.com/portabletext/editor/commit/19eb009158853dae411e9f2bcd700381a1b62f9a), [`9299613`](https://github.com/portabletext/editor/commit/9299613d8876cdd60c31fb0b71c3c84cb2548c6c), [`1d7b52e`](https://github.com/portabletext/editor/commit/1d7b52e7c86486545514b33bb9dee54efeeb266c)]:
  - @portabletext/editor@6.4.0
  - @portabletext/plugin-character-pair-decorator@7.0.19
  - @portabletext/plugin-input-rule@4.0.19

## 7.0.18

### Patch Changes

- Updated dependencies [[`b245c6e`](https://github.com/portabletext/editor/commit/b245c6e3b9dea50e3eab1f475df85d68bd4d0f94), [`dba286d`](https://github.com/portabletext/editor/commit/dba286de99fe63debc543fc354713dcf0b1fd0bf), [`6e7ef87`](https://github.com/portabletext/editor/commit/6e7ef8735a7e4ce66866cc54ef8d21f8350ef1d6), [`75dcbad`](https://github.com/portabletext/editor/commit/75dcbad57e7a220a9d8c0cb4d1581037a7134bab), [`d5d8fc9`](https://github.com/portabletext/editor/commit/d5d8fc98ad4b8482e6724644bdfe4dcac2f71d5c), [`a02e017`](https://github.com/portabletext/editor/commit/a02e017bf09a071caceea4648deee9becb311408), [`d4068ce`](https://github.com/portabletext/editor/commit/d4068ceb273aec29a789c76d8706ce8e00ad9138), [`b89f7f2`](https://github.com/portabletext/editor/commit/b89f7f2b35893004afd77ceb27de4def9a8279ef), [`a657b0d`](https://github.com/portabletext/editor/commit/a657b0d6c1061f13ec9c8c6229ff10201dc525a5), [`e6b2825`](https://github.com/portabletext/editor/commit/e6b28255d13404ace2ea12193d432f9a7da96748)]:
  - @portabletext/editor@6.3.2
  - @portabletext/plugin-character-pair-decorator@7.0.18
  - @portabletext/plugin-input-rule@4.0.18

## 7.0.17

### Patch Changes

- Updated dependencies [[`262b0bc`](https://github.com/portabletext/editor/commit/262b0bc01b35491b82700e63c5a98d6ddc4d9513), [`d992e30`](https://github.com/portabletext/editor/commit/d992e30c5d91876ae43b0d5d82caee3c48259595), [`f06602e`](https://github.com/portabletext/editor/commit/f06602ea0e2d288c306230358e37e9fa8e7a9f5d), [`6a6ef2b`](https://github.com/portabletext/editor/commit/6a6ef2be1aa039de899a845f3a79f3e9958f51bc)]:
  - @portabletext/editor@6.3.1
  - @portabletext/plugin-character-pair-decorator@7.0.17
  - @portabletext/plugin-input-rule@4.0.17

## 7.0.16

### Patch Changes

- Updated dependencies [[`58d4eb1`](https://github.com/portabletext/editor/commit/58d4eb11bf2f069acd10c4ef8ae2c1e87b57f75c), [`eb3c4ce`](https://github.com/portabletext/editor/commit/eb3c4cef6f14d5ec7fa0325e5f19c6191524d44c)]:
  - @portabletext/editor@6.3.0
  - @portabletext/plugin-character-pair-decorator@7.0.16
  - @portabletext/plugin-input-rule@4.0.16

## 7.0.15

### Patch Changes

- Updated dependencies [[`d312abd`](https://github.com/portabletext/editor/commit/d312abd5b07affa20b5defb2fe587a66394e0831)]:
  - @portabletext/editor@6.2.0
  - @portabletext/plugin-character-pair-decorator@7.0.15
  - @portabletext/plugin-input-rule@4.0.15

## 7.0.14

### Patch Changes

- Updated dependencies [[`761233d`](https://github.com/portabletext/editor/commit/761233d7dc3493eebfb7fe8e0f841a382105b543)]:
  - @portabletext/editor@6.1.2
  - @portabletext/plugin-character-pair-decorator@7.0.14
  - @portabletext/plugin-input-rule@4.0.14

## 7.0.13

### Patch Changes

- Updated dependencies [[`626a8c4`](https://github.com/portabletext/editor/commit/626a8c4bfb0f739c3bdf1b4df3db42a38fd4ac90)]:
  - @portabletext/editor@6.1.1
  - @portabletext/plugin-character-pair-decorator@7.0.13
  - @portabletext/plugin-input-rule@4.0.13

## 7.0.12

### Patch Changes

- Updated dependencies [[`a7cc971`](https://github.com/portabletext/editor/commit/a7cc9717e2438fcb461c7119136234f691fb9bbb), [`da1e5ff`](https://github.com/portabletext/editor/commit/da1e5ffd3a82f350aa4b6d30b21972d18cc16abd), [`67089e4`](https://github.com/portabletext/editor/commit/67089e4a9b38cb5711f050c47d0fb029a9d1a828), [`1eb5078`](https://github.com/portabletext/editor/commit/1eb50782640e274fa085f8032d8643b0791198e0), [`94ed1ea`](https://github.com/portabletext/editor/commit/94ed1ea6c4bd8d19fba2ac79abc95b5f5e756750), [`919c976`](https://github.com/portabletext/editor/commit/919c97670fd1446dea189792639ea90d6a43cee0), [`d1692de`](https://github.com/portabletext/editor/commit/d1692de11f086fd7e95f0799de295922b2244cf7), [`e939322`](https://github.com/portabletext/editor/commit/e939322b1e087a6f927b4d6f82b9b02154c181b4), [`82b41bf`](https://github.com/portabletext/editor/commit/82b41bf170355f24c4db501567b51bd89c8a71fc), [`92aafc5`](https://github.com/portabletext/editor/commit/92aafc59990627a56aff431214fecaffc60b9d96)]:
  - @portabletext/editor@6.1.0
  - @portabletext/plugin-character-pair-decorator@7.0.12
  - @portabletext/plugin-input-rule@4.0.12

## 7.0.11

### Patch Changes

- Updated dependencies [[`4f31f06`](https://github.com/portabletext/editor/commit/4f31f06917b216f25cff8a04a204e15a6750ab91)]:
  - @portabletext/editor@6.0.11
  - @portabletext/plugin-character-pair-decorator@7.0.11
  - @portabletext/plugin-input-rule@4.0.11

## 7.0.10

### Patch Changes

- Updated dependencies [[`eec5bfa`](https://github.com/portabletext/editor/commit/eec5bfab7d50cc25a9de27bf6f21a586701a8650)]:
  - @portabletext/editor@6.0.10
  - @portabletext/plugin-character-pair-decorator@7.0.10
  - @portabletext/plugin-input-rule@4.0.10

## 7.0.9

### Patch Changes

- Updated dependencies [[`3149548`](https://github.com/portabletext/editor/commit/314954827b7c1df1d10b581dfe33c7ad175030ca), [`55ceaf2`](https://github.com/portabletext/editor/commit/55ceaf258948ad1dc9a2e41086821095f730ca25)]:
  - @portabletext/editor@6.0.9
  - @portabletext/plugin-character-pair-decorator@7.0.9
  - @portabletext/plugin-input-rule@4.0.9

## 7.0.8

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@6.0.8
  - @portabletext/plugin-character-pair-decorator@7.0.8
  - @portabletext/plugin-input-rule@4.0.8

## 7.0.7

### Patch Changes

- Updated dependencies [[`ef4fe18`](https://github.com/portabletext/editor/commit/ef4fe182bec3696d3b4588c7c44e4ed9c3f680fd)]:
  - @portabletext/editor@6.0.7
  - @portabletext/plugin-character-pair-decorator@7.0.7
  - @portabletext/plugin-input-rule@4.0.7

## 7.0.6

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@6.0.6
  - @portabletext/plugin-character-pair-decorator@7.0.6
  - @portabletext/plugin-input-rule@4.0.6

## 7.0.5

### Patch Changes

- Updated dependencies [[`c90dd12`](https://github.com/portabletext/editor/commit/c90dd12039ddb2502f740a5e84ece54b32ea2008)]:
  - @portabletext/editor@6.0.5
  - @portabletext/plugin-character-pair-decorator@7.0.5
  - @portabletext/plugin-input-rule@4.0.5

## 7.0.4

### Patch Changes

- Updated dependencies [[`e71f420`](https://github.com/portabletext/editor/commit/e71f420de68de7d99eaacee405c8eeaa7f983c35)]:
  - @portabletext/editor@6.0.4
  - @portabletext/plugin-character-pair-decorator@7.0.4
  - @portabletext/plugin-input-rule@4.0.4

## 7.0.3

### Patch Changes

- Updated dependencies [[`08d7e56`](https://github.com/portabletext/editor/commit/08d7e56e0623ddfde4af4f827af09f19deabe44d), [`bfa7feb`](https://github.com/portabletext/editor/commit/bfa7feb46aca3e9ef5fcd8f35a87177a2f75816d)]:
  - @portabletext/editor@6.0.3
  - @portabletext/plugin-character-pair-decorator@7.0.3
  - @portabletext/plugin-input-rule@4.0.3

## 7.0.2

### Patch Changes

- Updated dependencies [[`68d4f82`](https://github.com/portabletext/editor/commit/68d4f82bf596724d8bed31721786f21f5dea3377)]:
  - @portabletext/editor@6.0.2
  - @portabletext/plugin-character-pair-decorator@7.0.2
  - @portabletext/plugin-input-rule@4.0.2

## 7.0.1

### Patch Changes

- Updated dependencies [[`da6e04f`](https://github.com/portabletext/editor/commit/da6e04f3685de0ecab1bee38c941d5cdd3cd1aac), [`a4b0b48`](https://github.com/portabletext/editor/commit/a4b0b484e865a83174d27196112c619ffd9b1605), [`9e768b1`](https://github.com/portabletext/editor/commit/9e768b1d88446d89bbfc9dd7d0e54ba3d7d09765), [`d28c017`](https://github.com/portabletext/editor/commit/d28c017bec5a064cd3402b9a99a3358f693c4238), [`c3b7905`](https://github.com/portabletext/editor/commit/c3b79057c4992409dde5646d86d3b7c5d3db26a3), [`e9bcda3`](https://github.com/portabletext/editor/commit/e9bcda385fb8217fddffe039325a9d338a51adec), [`80c7378`](https://github.com/portabletext/editor/commit/80c73781a0d45fce376083a810f16b1438c9d94f), [`77a10ce`](https://github.com/portabletext/editor/commit/77a10ced03fe211bd912b520e7fb469985fec1af), [`018857f`](https://github.com/portabletext/editor/commit/018857fc34d9d600d4a45c06b1b62926759e4164), [`398adef`](https://github.com/portabletext/editor/commit/398adefc035c177dafd0b16d7dbdcd8de6f86fde), [`7d5b051`](https://github.com/portabletext/editor/commit/7d5b051a4a310b798b62ba78b6fea0a11351ed48)]:
  - @portabletext/editor@6.0.1
  - @portabletext/plugin-character-pair-decorator@7.0.1
  - @portabletext/plugin-input-rule@4.0.1

## 7.0.0

### Patch Changes

- Updated dependencies [[`79b69a5`](https://github.com/portabletext/editor/commit/79b69a5cd7f5a19d4393453b993611916ab86a95), [`5a3e8bf`](https://github.com/portabletext/editor/commit/5a3e8bf33d9591b9cfbf310e37ae95f736862942), [`2f8d366`](https://github.com/portabletext/editor/commit/2f8d36694ddad97a5b1ca910ffc7f7e60937c642), [`3ce0561`](https://github.com/portabletext/editor/commit/3ce056153812bf75c3d95a452417f1f7e45f352e)]:
  - @portabletext/editor@6.0.0
  - @portabletext/plugin-character-pair-decorator@7.0.0
  - @portabletext/plugin-input-rule@4.0.0

## 6.0.6

### Patch Changes

- Updated dependencies [[`837aab4`](https://github.com/portabletext/editor/commit/837aab4fa86dd32b4cf59b81a0a1ee53aab525aa)]:
  - @portabletext/editor@5.1.1
  - @portabletext/plugin-character-pair-decorator@6.0.6
  - @portabletext/plugin-input-rule@3.0.6

## 6.0.5

### Patch Changes

- Updated dependencies [[`9840585`](https://github.com/portabletext/editor/commit/9840585b286929ff095cd2ebf3b1ead8b47a0edf)]:
  - @portabletext/editor@5.1.0
  - @portabletext/plugin-character-pair-decorator@6.0.5
  - @portabletext/plugin-input-rule@3.0.5

## 6.0.4

### Patch Changes

- Updated dependencies [[`a3eb985`](https://github.com/portabletext/editor/commit/a3eb985d2fe074ac5a62b53acc50d9f4f1cbddcb), [`8945679`](https://github.com/portabletext/editor/commit/8945679eeb6c325458fdc1eebe9dba98a8a8f480)]:
  - @portabletext/editor@5.0.4
  - @portabletext/plugin-input-rule@3.0.4
  - @portabletext/plugin-character-pair-decorator@6.0.4

## 6.0.3

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@5.0.3
  - @portabletext/plugin-character-pair-decorator@6.0.3
  - @portabletext/plugin-input-rule@3.0.3

## 6.0.2

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@5.0.2
  - @portabletext/plugin-character-pair-decorator@6.0.2
  - @portabletext/plugin-input-rule@3.0.2

## 6.0.1

### Patch Changes

- Updated dependencies [[`0155283`](https://github.com/portabletext/editor/commit/0155283c5b398f5678222acfdf7da7229a6fe0a6), [`921d03c`](https://github.com/portabletext/editor/commit/921d03c3d42b80949b25940d85cbc913dcc91f18)]:
  - @portabletext/editor@5.0.1
  - @portabletext/plugin-input-rule@3.0.1
  - @portabletext/plugin-character-pair-decorator@6.0.1

## 6.0.0

### Patch Changes

- Updated dependencies [[`aadc179`](https://github.com/portabletext/editor/commit/aadc179d1a1181fb52af5905d9be9360b804ab81)]:
  - @portabletext/editor@5.0.0
  - @portabletext/plugin-character-pair-decorator@6.0.0
  - @portabletext/plugin-input-rule@3.0.0

## 5.0.25

### Patch Changes

- Updated dependencies [[`3900875`](https://github.com/portabletext/editor/commit/3900875d6cefc6b66e0b0282eda1216ae8ede67c)]:
  - @portabletext/editor@4.3.10
  - @portabletext/plugin-character-pair-decorator@5.0.25
  - @portabletext/plugin-input-rule@2.0.25

## 5.0.24

### Patch Changes

- Updated dependencies [[`b700377`](https://github.com/portabletext/editor/commit/b7003778bfff174842f264c392d4bb7641e02001)]:
  - @portabletext/editor@4.3.9
  - @portabletext/plugin-character-pair-decorator@5.0.24
  - @portabletext/plugin-input-rule@2.0.24

## 5.0.23

### Patch Changes

- Updated dependencies [[`9e5cab1`](https://github.com/portabletext/editor/commit/9e5cab1d73b1bdfa011bc69654d1476a42a2fd94)]:
  - @portabletext/editor@4.3.8
  - @portabletext/plugin-character-pair-decorator@5.0.23
  - @portabletext/plugin-input-rule@2.0.23

## 5.0.22

### Patch Changes

- Updated dependencies [[`ed5e0a0`](https://github.com/portabletext/editor/commit/ed5e0a06523ff4a46579156e0093c778f0478f94)]:
  - @portabletext/editor@4.3.7
  - @portabletext/plugin-character-pair-decorator@5.0.22
  - @portabletext/plugin-input-rule@2.0.22

## 5.0.21

### Patch Changes

- Updated dependencies [[`30f57d3`](https://github.com/portabletext/editor/commit/30f57d39b902eb2022d96f42bf8a935bdc6b9c6d)]:
  - @portabletext/editor@4.3.6
  - @portabletext/plugin-character-pair-decorator@5.0.21
  - @portabletext/plugin-input-rule@2.0.21

## 5.0.20

### Patch Changes

- Updated dependencies [[`ddb324f`](https://github.com/portabletext/editor/commit/ddb324f3294ed961092ad580d69c6c629f6a47d1), [`39b8b21`](https://github.com/portabletext/editor/commit/39b8b21dea18651d8c7e306ea6953b95d9648bb8)]:
  - @portabletext/editor@4.3.5
  - @portabletext/plugin-character-pair-decorator@5.0.20
  - @portabletext/plugin-input-rule@2.0.20

## 5.0.19

### Patch Changes

- Updated dependencies [[`644f895`](https://github.com/portabletext/editor/commit/644f8957344bb62c017d86505795281a9f5f54f4), [`78dfe5e`](https://github.com/portabletext/editor/commit/78dfe5ee8a485b75bd9bc38dc3c023cf9bda7da8)]:
  - @portabletext/editor@4.3.4
  - @portabletext/plugin-character-pair-decorator@5.0.19
  - @portabletext/plugin-input-rule@2.0.19

## 5.0.18

### Patch Changes

- Updated dependencies [[`c98cbb8`](https://github.com/portabletext/editor/commit/c98cbb806f0887e98a38b5bdfeb2d6f44d9ccc60)]:
  - @portabletext/editor@4.3.3
  - @portabletext/plugin-character-pair-decorator@5.0.18
  - @portabletext/plugin-input-rule@2.0.18

## 5.0.17

### Patch Changes

- Updated dependencies [[`cdd34ea`](https://github.com/portabletext/editor/commit/cdd34eae96da4fdcc3b6c3272e0e89b88c410252)]:
  - @portabletext/editor@4.3.2
  - @portabletext/plugin-character-pair-decorator@5.0.17
  - @portabletext/plugin-input-rule@2.0.17

## 5.0.16

### Patch Changes

- Updated dependencies [[`427ccce`](https://github.com/portabletext/editor/commit/427cccef816c9b6af520123bfeb56b91738a7012), [`dfca3ae`](https://github.com/portabletext/editor/commit/dfca3ae8d060f610ee009617b3d92d41962024bf)]:
  - @portabletext/editor@4.3.1
  - @portabletext/plugin-input-rule@2.0.16
  - @portabletext/plugin-character-pair-decorator@5.0.16

## 5.0.15

### Patch Changes

- Updated dependencies [[`dd5e621`](https://github.com/portabletext/editor/commit/dd5e621856680b6eacb36903200413e2e27b57e3), [`ff20d55`](https://github.com/portabletext/editor/commit/ff20d55c80a913769f620a0ae0537e934a0b3219), [`cbfca02`](https://github.com/portabletext/editor/commit/cbfca02465e2936aad57ebb8c331c58ea44c33f7)]:
  - @portabletext/editor@4.3.0
  - @portabletext/plugin-input-rule@2.0.15
  - @portabletext/plugin-character-pair-decorator@5.0.15

## 5.0.14

### Patch Changes

- Updated dependencies [[`72e96e8`](https://github.com/portabletext/editor/commit/72e96e88579a88ccf7fdab141653a529c8f6e44b)]:
  - @portabletext/editor@4.2.4
  - @portabletext/plugin-character-pair-decorator@5.0.14
  - @portabletext/plugin-input-rule@2.0.14

## 5.0.13

### Patch Changes

- Updated dependencies [[`d6a04e8`](https://github.com/portabletext/editor/commit/d6a04e8328e8410220391c9bf56b8f2a969a20ab), [`6d7adef`](https://github.com/portabletext/editor/commit/6d7adef5c716b279fa1f35454c537cf9c79502e2)]:
  - @portabletext/editor@4.2.3
  - @portabletext/plugin-character-pair-decorator@5.0.13
  - @portabletext/plugin-input-rule@2.0.13

## 5.0.12

### Patch Changes

- Updated dependencies [[`bdf8fa8`](https://github.com/portabletext/editor/commit/bdf8fa833c50e54c2e422752d4c852eaae486b49), [`dc06360`](https://github.com/portabletext/editor/commit/dc063604ed3ab7e769da61e9c784cef92bf5b4bc), [`89c0f59`](https://github.com/portabletext/editor/commit/89c0f59603c05514fe64f5972caf92ae163c2b75), [`f65f991`](https://github.com/portabletext/editor/commit/f65f99124cac3b7cdbfd7ec594218b5f6bbaa940), [`cdaab46`](https://github.com/portabletext/editor/commit/cdaab461425787405946ad1be608972471802fe0)]:
  - @portabletext/editor@4.2.2
  - @portabletext/plugin-character-pair-decorator@5.0.12
  - @portabletext/plugin-input-rule@2.0.12

## 5.0.11

### Patch Changes

- Updated dependencies [[`fbffddf`](https://github.com/portabletext/editor/commit/fbffddfea67f3a8ab79d5619b54f58a54898d8ac), [`2e9feaf`](https://github.com/portabletext/editor/commit/2e9feafc563905cad14b108b70446d11ef297909), [`6695425`](https://github.com/portabletext/editor/commit/6695425d4bc11f41c355fc0b01d82917e4c57051)]:
  - @portabletext/editor@4.2.1
  - @portabletext/plugin-character-pair-decorator@5.0.11
  - @portabletext/plugin-input-rule@2.0.11

## 5.0.10

### Patch Changes

- Updated dependencies [[`eb23bfe`](https://github.com/portabletext/editor/commit/eb23bfed827103450317516f46b022b741207f3e), [`d4d7c11`](https://github.com/portabletext/editor/commit/d4d7c11bd4c765438ce3e92e0e9d91efc61adce0), [`2aaf043`](https://github.com/portabletext/editor/commit/2aaf0438c04266b4f1c565c04eae175adf4d30b0), [`2209a45`](https://github.com/portabletext/editor/commit/2209a45ed7dce684f7460537d3663ef3a7201c09), [`7787d93`](https://github.com/portabletext/editor/commit/7787d9334792c100e234320209b0fa654c356958), [`f677a35`](https://github.com/portabletext/editor/commit/f677a35debb33491ae32f07456fa859bd6233871)]:
  - @portabletext/editor@4.2.0
  - @portabletext/plugin-character-pair-decorator@5.0.10
  - @portabletext/plugin-input-rule@2.0.10

## 5.0.9

### Patch Changes

- Updated dependencies [[`6e5f39e`](https://github.com/portabletext/editor/commit/6e5f39e7a4104298feaadf0a05fc41424adf8b24), [`ee2f480`](https://github.com/portabletext/editor/commit/ee2f480c4f0d162dc5c590c6f5a2665864a40d6e)]:
  - @portabletext/editor@4.1.5
  - @portabletext/plugin-character-pair-decorator@5.0.9
  - @portabletext/plugin-input-rule@2.0.9

## 5.0.8

### Patch Changes

- Updated dependencies [[`cbad0f7`](https://github.com/portabletext/editor/commit/cbad0f7b9500fc2eddedd122d1be3256b2cbeb89)]:
  - @portabletext/editor@4.1.4
  - @portabletext/plugin-character-pair-decorator@5.0.8
  - @portabletext/plugin-input-rule@2.0.8

## 5.0.7

### Patch Changes

- Updated dependencies [[`793c8a0`](https://github.com/portabletext/editor/commit/793c8a0a0ca99eb79e2e99ec3da44bd4a5e219c5), [`56587f5`](https://github.com/portabletext/editor/commit/56587f5a2645bd1238de743946f2661ba199b744)]:
  - @portabletext/editor@4.1.3
  - @portabletext/plugin-character-pair-decorator@5.0.7
  - @portabletext/plugin-input-rule@2.0.7

## 5.0.6

### Patch Changes

- Updated dependencies [[`25806bb`](https://github.com/portabletext/editor/commit/25806bbb09d7327aca59efad85d5fa9a2a965ce4), [`f082dd1`](https://github.com/portabletext/editor/commit/f082dd1945758a5099901acf5ed91dd9906864dc), [`c486169`](https://github.com/portabletext/editor/commit/c4861691bf018a4e87ebdf059a50baaeb5a9a484), [`a880f48`](https://github.com/portabletext/editor/commit/a880f48ab2aa340c88b9eadc5bc1b3a3d86745c8)]:
  - @portabletext/editor@4.1.2
  - @portabletext/plugin-character-pair-decorator@5.0.6
  - @portabletext/plugin-input-rule@2.0.6

## 5.0.5

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@4.1.1
  - @portabletext/plugin-character-pair-decorator@5.0.5
  - @portabletext/plugin-input-rule@2.0.5

## 5.0.4

### Patch Changes

- Updated dependencies [[`df0f265`](https://github.com/portabletext/editor/commit/df0f26503be65074377603bcb5e2ee079fddab42), [`9e49556`](https://github.com/portabletext/editor/commit/9e495566240c73534bfc80ed93926314292eb5d4)]:
  - @portabletext/editor@4.1.0
  - @portabletext/plugin-character-pair-decorator@5.0.4
  - @portabletext/plugin-input-rule@2.0.4

## 5.0.3

### Patch Changes

- Updated dependencies [[`563bd6a`](https://github.com/portabletext/editor/commit/563bd6a109055428060498dc5bd7f8b39141f482)]:
  - @portabletext/editor@4.0.3
  - @portabletext/plugin-character-pair-decorator@5.0.3
  - @portabletext/plugin-input-rule@2.0.3

## 5.0.2

### Patch Changes

- Updated dependencies [[`82732ce`](https://github.com/portabletext/editor/commit/82732ce54dfff42e13458e13697caeb21f36fcbd), [`58ea2a8`](https://github.com/portabletext/editor/commit/58ea2a84b481dd473ca2762d2c19efb2008e3bba), [`8db1e94`](https://github.com/portabletext/editor/commit/8db1e947bb331c056f8501ae666c9b6edb9f8f9c), [`a399271`](https://github.com/portabletext/editor/commit/a399271da57164c5c160720c071544af71c7061a), [`4e5d9df`](https://github.com/portabletext/editor/commit/4e5d9df31b7ad7043178069b9f1d3a02e526d4bd), [`d3ee31d`](https://github.com/portabletext/editor/commit/d3ee31d38ac86be91cef8156ad9e7eaaac33aa72), [`b575621`](https://github.com/portabletext/editor/commit/b575621ae5f4c528816e25f00c192b2b24b1e8a6)]:
  - @portabletext/editor@4.0.2
  - @portabletext/plugin-character-pair-decorator@5.0.2
  - @portabletext/plugin-input-rule@2.0.2

## 5.0.1

### Patch Changes

- Updated dependencies [[`2f801bd`](https://github.com/portabletext/editor/commit/2f801bd608ef9d69f93c5e0906d28d8c8c59f10b)]:
  - @portabletext/editor@4.0.1
  - @portabletext/plugin-character-pair-decorator@5.0.1
  - @portabletext/plugin-input-rule@2.0.1

## 5.0.0

### Major Changes

- [#2043](https://github.com/portabletext/editor/pull/2043) [`6af9559`](https://github.com/portabletext/editor/commit/6af9559d273b85113d9eba92ca85d6322a581764) Thanks [@stipsan](https://github.com/stipsan)! - Require React 19.2 or later

### Patch Changes

- Updated dependencies [[`bfd5fad`](https://github.com/portabletext/editor/commit/bfd5fad25679bfc553c7c45779940d227a177813), [`6af9559`](https://github.com/portabletext/editor/commit/6af9559d273b85113d9eba92ca85d6322a581764), [`6af9559`](https://github.com/portabletext/editor/commit/6af9559d273b85113d9eba92ca85d6322a581764)]:
  - @portabletext/editor@4.0.0
  - @portabletext/plugin-character-pair-decorator@5.0.0
  - @portabletext/plugin-input-rule@2.0.0

## 4.0.36

### Patch Changes

- Updated dependencies [[`c70001b`](https://github.com/portabletext/editor/commit/c70001ba2db6183e2ed43afcc6632a78d6f009b4)]:
  - @portabletext/editor@3.3.16
  - @portabletext/plugin-character-pair-decorator@4.0.36
  - @portabletext/plugin-input-rule@1.0.36

## 4.0.35

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@3.3.15
  - @portabletext/plugin-character-pair-decorator@4.0.35
  - @portabletext/plugin-input-rule@1.0.35

## 4.0.34

### Patch Changes

- Updated dependencies [[`1dde866`](https://github.com/portabletext/editor/commit/1dde8666e528f934c7f1a1c6fe3ed94e1927b306), [`2f411d3`](https://github.com/portabletext/editor/commit/2f411d309dadc379e0cc08c6a7f9eaae2ceba950), [`80d9a45`](https://github.com/portabletext/editor/commit/80d9a45e0c7ee5549dae92162113c888df57e01c), [`6c358bd`](https://github.com/portabletext/editor/commit/6c358bde844b2cd47cf4eac44de53eb984a787a4), [`61620f4`](https://github.com/portabletext/editor/commit/61620f483098c035167b54cdef6bcddbc1eacf4d)]:
  - @portabletext/editor@3.3.14
  - @portabletext/plugin-character-pair-decorator@4.0.34
  - @portabletext/plugin-input-rule@1.0.34

## 4.0.33

### Patch Changes

- [#2027](https://github.com/portabletext/editor/pull/2027) [`f61c9d2`](https://github.com/portabletext/editor/commit/f61c9d2f24bf8cb4cf313dfe762b192bd68bf11b) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react monorepo to ^19.2.3

- Updated dependencies [[`f61c9d2`](https://github.com/portabletext/editor/commit/f61c9d2f24bf8cb4cf313dfe762b192bd68bf11b), [`23ed760`](https://github.com/portabletext/editor/commit/23ed76034c5b7ceada84f6dd5ad7193e5f611136)]:
  - @portabletext/editor@3.3.13
  - @portabletext/plugin-character-pair-decorator@4.0.33
  - @portabletext/plugin-input-rule@1.0.33

## 4.0.32

### Patch Changes

- Updated dependencies [[`f2ea700`](https://github.com/portabletext/editor/commit/f2ea700de5e4a3d2129a3c81d0add089d0248ef3), [`944eb12`](https://github.com/portabletext/editor/commit/944eb12c5994e0ecefcf17d546067beee8a586db), [`61b1135`](https://github.com/portabletext/editor/commit/61b1135e43c960fcc892c9523d62b2eb73b6bd00)]:
  - @portabletext/editor@3.3.12
  - @portabletext/plugin-input-rule@1.0.32
  - @portabletext/plugin-character-pair-decorator@4.0.32

## 4.0.31

### Patch Changes

- Updated dependencies []:
  - @portabletext/editor@3.3.11
  - @portabletext/plugin-character-pair-decorator@4.0.31
  - @portabletext/plugin-input-rule@1.0.31

## 4.0.30

### Patch Changes

- Updated dependencies [[`8774227`](https://github.com/portabletext/editor/commit/8774227099edf58ac73894a159961528ff68ec95)]:
  - @portabletext/editor@3.3.10
  - @portabletext/plugin-character-pair-decorator@4.0.30
  - @portabletext/plugin-input-rule@1.0.30

## 4.0.29

### Patch Changes

- Updated dependencies [[`0e45606`](https://github.com/portabletext/editor/commit/0e4560697a88b9d39fbfb5ad3340df62d97f1042), [`5a7ae86`](https://github.com/portabletext/editor/commit/5a7ae8626920ba36bb731d6605a1f068a3c2f325)]:
  - @portabletext/editor@3.3.9
  - @portabletext/plugin-character-pair-decorator@4.0.29
  - @portabletext/plugin-input-rule@1.0.29

## 4.0.28

### Patch Changes

- Updated dependencies [[`38b9bba`](https://github.com/portabletext/editor/commit/38b9bba925598e5444abb47a8bf20f1a2e625cc7)]:
  - @portabletext/editor@3.3.8
  - @portabletext/plugin-character-pair-decorator@4.0.28
  - @portabletext/plugin-input-rule@1.0.28

## 4.0.27

### Patch Changes

- Updated dependencies [[`4931b87`](https://github.com/portabletext/editor/commit/4931b87a595b0876db72e5e58650af5047d58754)]:
  - @portabletext/editor@3.3.7
  - @portabletext/plugin-character-pair-decorator@4.0.27
  - @portabletext/plugin-input-rule@1.0.27

## 4.0.26

### Patch Changes

- Updated dependencies [[`77aa97a`](https://github.com/portabletext/editor/commit/77aa97a7c5901557c162be52ea3d48c3ff9105ce), [`cf0572b`](https://github.com/portabletext/editor/commit/cf0572b93b5179b74239418a6df671530a4cf865)]:
  - @portabletext/editor@3.3.6
  - @portabletext/plugin-character-pair-decorator@4.0.26
  - @portabletext/plugin-input-rule@1.0.26

## 4.0.25

### Patch Changes

- Updated dependencies [[`7ddb2c8`](https://github.com/portabletext/editor/commit/7ddb2c83b8421cc62bf6e8398ff965621db2e541)]:
  - @portabletext/editor@3.3.5
  - @portabletext/plugin-character-pair-decorator@4.0.25
  - @portabletext/plugin-input-rule@1.0.25

## 4.0.24

### Patch Changes

- [#1984](https://github.com/portabletext/editor/pull/1984) [`56168e5`](https://github.com/portabletext/editor/commit/56168e5a84f38bbb1ab9f2d85c8d5745b15e22da) Thanks [@stipsan](https://github.com/stipsan)! - Stop publishing src folder to npm

- Updated dependencies [[`56168e5`](https://github.com/portabletext/editor/commit/56168e5a84f38bbb1ab9f2d85c8d5745b15e22da)]:
  - @portabletext/plugin-character-pair-decorator@4.0.24
  - @portabletext/plugin-input-rule@1.0.24
  - @portabletext/editor@3.3.4

## 4.0.23

### Patch Changes

- [#1981](https://github.com/portabletext/editor/pull/1981) [`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6) Thanks [@stipsan](https://github.com/stipsan)! - Use relative `^` semver for react compiler deps

- Updated dependencies [[`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6), [`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6), [`c3c41b1`](https://github.com/portabletext/editor/commit/c3c41b1f6f468b87a1040fdc3f2eac2e7a618dde), [`23e9930`](https://github.com/portabletext/editor/commit/23e993070ead298cde133970746cb41f3fa571d6)]:
  - @portabletext/editor@3.3.3
  - @portabletext/plugin-character-pair-decorator@4.0.23
  - @portabletext/plugin-input-rule@1.0.23

## 4.0.22

### Patch Changes

- Updated dependencies [[`41320f7`](https://github.com/portabletext/editor/commit/41320f74b08c0be78a1de7ddb59e1c84cc09e0b9), [`83c6c09`](https://github.com/portabletext/editor/commit/83c6c098d0dfc06d37b7dae0a4164e1487316586)]:
  - @portabletext/editor@3.3.2
  - @portabletext/plugin-character-pair-decorator@4.0.22
  - @portabletext/plugin-input-rule@1.0.22

## 4.0.21

### Patch Changes

- Updated dependencies [[`8facc13`](https://github.com/portabletext/editor/commit/8facc139f0ae1411e7383b4eddf168a5fae1fca9)]:
  - @portabletext/editor@3.3.1
  - @portabletext/plugin-character-pair-decorator@4.0.21
  - @portabletext/plugin-input-rule@1.0.21

## 4.0.20

### Patch Changes

- Updated dependencies [[`4d5f86f`](https://github.com/portabletext/editor/commit/4d5f86feb57512bbdf3ec85af92864297b5b6965)]:
  - @portabletext/editor@3.3.0
  - @portabletext/plugin-character-pair-decorator@4.0.20
  - @portabletext/plugin-input-rule@1.0.20

## 4.0.19

### Patch Changes

- Updated dependencies [[`9d7229a`](https://github.com/portabletext/editor/commit/9d7229acd78fb5a115a2b1c6fe34f208d2a013c0)]:
  - @portabletext/editor@3.2.6
  - @portabletext/plugin-character-pair-decorator@4.0.19
  - @portabletext/plugin-input-rule@1.0.19

## 4.0.18

### Patch Changes

- Updated dependencies [[`b99833c`](https://github.com/portabletext/editor/commit/b99833c77502e8f1bfa59c80522b2ee22585a8b6), [`fef5b3c`](https://github.com/portabletext/editor/commit/fef5b3c75beb2063704257428e5a817bce6e66db)]:
  - @portabletext/editor@3.2.5
  - @portabletext/plugin-character-pair-decorator@4.0.18
  - @portabletext/plugin-input-rule@1.0.18

## 4.0.17

### Patch Changes

- Updated dependencies [[`5aff467`](https://github.com/portabletext/editor/commit/5aff467d3a0a607514224edcc2ed6ea3a8b17b4b), [`4be12e4`](https://github.com/portabletext/editor/commit/4be12e44447d8dc749c8efe4e76de26f4c0300f6), [`ba41b1d`](https://github.com/portabletext/editor/commit/ba41b1dba6b3cc33eb48bfcd052c15d84e6cf46d)]:
  - @portabletext/editor@3.2.4
  - @portabletext/plugin-character-pair-decorator@4.0.17
  - @portabletext/plugin-input-rule@1.0.17

## 4.0.16

### Patch Changes

- Updated dependencies [[`ba5c3f6`](https://github.com/portabletext/editor/commit/ba5c3f6943f4d23ba102b97fedf4fa7e787ca6e6), [`5f98a44`](https://github.com/portabletext/editor/commit/5f98a4473ca11d524975a7b65f0b9ebc9c0aa97d), [`9f510fa`](https://github.com/portabletext/editor/commit/9f510fabcba5b98b56c26701738243118e9d1e27)]:
  - @portabletext/editor@3.2.3
  - @portabletext/plugin-character-pair-decorator@4.0.16
  - @portabletext/plugin-input-rule@1.0.16

## 4.0.15

### Patch Changes

- [#1944](https://github.com/portabletext/editor/pull/1944) [`93edd06`](https://github.com/portabletext/editor/commit/93edd06478ec0748242a652668af5b90b87d9d45) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react monorepo to ^19.2.1

- Updated dependencies [[`93edd06`](https://github.com/portabletext/editor/commit/93edd06478ec0748242a652668af5b90b87d9d45)]:
  - @portabletext/editor@3.2.2
  - @portabletext/plugin-character-pair-decorator@4.0.15
  - @portabletext/plugin-input-rule@1.0.15

## 4.0.14

### Patch Changes

- Updated dependencies [[`2ad036f`](https://github.com/portabletext/editor/commit/2ad036f27f00ac156351620fdfb537097b02e9ef)]:
  - @portabletext/editor@3.2.1
  - @portabletext/plugin-character-pair-decorator@4.0.14
  - @portabletext/plugin-input-rule@1.0.14

## 4.0.13

### Patch Changes

- Updated dependencies [[`9513ef4`](https://github.com/portabletext/editor/commit/9513ef4f5596b13e4d7c8c794ec5c303c46ddb0e)]:
  - @portabletext/editor@3.2.0
  - @portabletext/plugin-character-pair-decorator@4.0.13
  - @portabletext/plugin-input-rule@1.0.13

## 4.0.12

### Patch Changes

- Updated dependencies [[`87a9d7a`](https://github.com/portabletext/editor/commit/87a9d7abac3895e35ebb9d68a75185f65fec0dcd), [`93509e8`](https://github.com/portabletext/editor/commit/93509e84652df14a488070dc2c3a7cca0e252e5f), [`d7a7c89`](https://github.com/portabletext/editor/commit/d7a7c892b929194dcc335a7e291e0a9c20c5160e)]:
  - @portabletext/editor@3.1.2
  - @portabletext/plugin-character-pair-decorator@4.0.12
  - @portabletext/plugin-input-rule@1.0.12

## 4.0.11

### Patch Changes

- Updated dependencies [[`77443af`](https://github.com/portabletext/editor/commit/77443afe9941200f7eea5b22882c32d3426a883a)]:
  - @portabletext/editor@3.1.1
  - @portabletext/plugin-character-pair-decorator@4.0.11
  - @portabletext/plugin-input-rule@1.0.11

## 4.0.10

### Patch Changes

- Updated dependencies [[`c03200f`](https://github.com/portabletext/editor/commit/c03200f174b42f7b36ecb9c21c133b9848b46d90), [`6d038fd`](https://github.com/portabletext/editor/commit/6d038fdce591eedde45f73790678fbf6337ab675), [`817a538`](https://github.com/portabletext/editor/commit/817a538f860870b6d8275a22a3a6ca64300cf335)]:
  - @portabletext/editor@3.1.0
  - @portabletext/plugin-character-pair-decorator@4.0.10
  - @portabletext/plugin-input-rule@1.0.10

## 4.0.9

### Patch Changes

- Updated dependencies [[`b0b7383`](https://github.com/portabletext/editor/commit/b0b7383acc93132b829abaffd0edb1280a223636), [`ccea206`](https://github.com/portabletext/editor/commit/ccea206accfbd7e9774daa03e9cb3bc444161cc4), [`4d94aa6`](https://github.com/portabletext/editor/commit/4d94aa684d2eaa95762652300660ecb86c333178)]:
  - @portabletext/editor@3.0.9
  - @portabletext/plugin-character-pair-decorator@4.0.9
  - @portabletext/plugin-input-rule@1.0.9

## 4.0.8

### Patch Changes

- Updated dependencies [[`cb190ec`](https://github.com/portabletext/editor/commit/cb190ec4d90e7ba2b4805e993b138436f7c1c83b), [`99e1cd5`](https://github.com/portabletext/editor/commit/99e1cd59ff740c3089124debd805fde0f78aaaee), [`b9248d1`](https://github.com/portabletext/editor/commit/b9248d16869ec77299c7bc19ec34ac1bcbab03d5)]:
  - @portabletext/editor@3.0.8
  - @portabletext/plugin-character-pair-decorator@4.0.8
  - @portabletext/plugin-input-rule@1.0.8

## 4.0.7

### Patch Changes

- Updated dependencies [[`5fec0bd`](https://github.com/portabletext/editor/commit/5fec0bdefe69bef404037c57e7668e049434fc06), [`9b228fd`](https://github.com/portabletext/editor/commit/9b228fdd4433461c802feb86b2b35361a95a4577)]:
  - @portabletext/editor@3.0.7
  - @portabletext/plugin-character-pair-decorator@4.0.7
  - @portabletext/plugin-input-rule@1.0.7

## 4.0.6

### Patch Changes

- Updated dependencies [[`72f4cfb`](https://github.com/portabletext/editor/commit/72f4cfb74101aa176a094f440b81a51b748333c8), [`6298c34`](https://github.com/portabletext/editor/commit/6298c34c0eac5e4a87b97fe8fed22bce81155d88)]:
  - @portabletext/editor@3.0.6
  - @portabletext/plugin-character-pair-decorator@4.0.6
  - @portabletext/plugin-input-rule@1.0.6

## 4.0.5

### Patch Changes

- Updated dependencies [[`9ac5955`](https://github.com/portabletext/editor/commit/9ac5955011432373fb1eddf1e9501ea9d49cb667)]:
  - @portabletext/editor@3.0.5
  - @portabletext/plugin-character-pair-decorator@4.0.5
  - @portabletext/plugin-input-rule@1.0.5

## 4.0.4

### Patch Changes

- Updated dependencies [[`8553515`](https://github.com/portabletext/editor/commit/85535157db06a3535961f8d3bc41a3f3e53220ec), [`d723c0a`](https://github.com/portabletext/editor/commit/d723c0a1e0e224167dfe98bb9de786cc7d5e1774)]:
  - @portabletext/editor@3.0.4
  - @portabletext/plugin-character-pair-decorator@4.0.4
  - @portabletext/plugin-input-rule@1.0.4

## 4.0.3

### Patch Changes

- Updated dependencies [[`348de8e`](https://github.com/portabletext/editor/commit/348de8e0b8e8557ffb998575c6f533ecba87774d)]:
  - @portabletext/editor@3.0.3
  - @portabletext/plugin-character-pair-decorator@4.0.3
  - @portabletext/plugin-input-rule@1.0.3

## 4.0.2

### Patch Changes

- Updated dependencies [[`adf1465`](https://github.com/portabletext/editor/commit/adf1465b4e99e3c2215442ab76e45fafbf08afa1)]:
  - @portabletext/editor@3.0.2
  - @portabletext/plugin-character-pair-decorator@4.0.2
  - @portabletext/plugin-input-rule@1.0.2

## 4.0.1

### Patch Changes

- Updated dependencies [[`4cf086e`](https://github.com/portabletext/editor/commit/4cf086e9ed97d8b2fc2010ad9af6c7db7d75aa7a), [`4a6dabd`](https://github.com/portabletext/editor/commit/4a6dabd527d286d3f7e6cc04dc93f3391f11a6c3), [`1c257be`](https://github.com/portabletext/editor/commit/1c257be04dacf0b3d2ff25c3b995d901ce17bf7e), [`9668d22`](https://github.com/portabletext/editor/commit/9668d220072b9969f71818179a668e11d8479975), [`57aa71e`](https://github.com/portabletext/editor/commit/57aa71ecdf0d376d8afbec5d7f53e542257cdc55), [`41dbb85`](https://github.com/portabletext/editor/commit/41dbb85fe6d686e7fa25d20e84e72e8b7171efc8)]:
  - @portabletext/editor@3.0.1
  - @portabletext/plugin-character-pair-decorator@4.0.1
  - @portabletext/plugin-input-rule@1.0.1

## 4.0.0

### Patch Changes

- [#1886](https://github.com/portabletext/editor/pull/1886) [`92d858e`](https://github.com/portabletext/editor/commit/92d858e8e4ed16800b5667ee8e6e5f29a49a9241) Thanks [@christianhg](https://github.com/christianhg)! - fix: adjust `plugin-input-rule` semver range

- Updated dependencies [[`0454f2f`](https://github.com/portabletext/editor/commit/0454f2f7f014b327c53832b3e3d16d87b614eebb), [`c8cb899`](https://github.com/portabletext/editor/commit/c8cb899ca71a0462ea74d631916c6af71dc81993), [`434421d`](https://github.com/portabletext/editor/commit/434421dfb216b6b8dc7102edbe2bec09a58cc9cf), [`b5046ce`](https://github.com/portabletext/editor/commit/b5046ce61982b35b3f4851aed708e495e7b9724f), [`12f50bd`](https://github.com/portabletext/editor/commit/12f50bd1a9db16da161beab737030ea204d34d5c), [`849a881`](https://github.com/portabletext/editor/commit/849a881bccc6aa619d6a98e9d39e3256db210a6a), [`7c209bd`](https://github.com/portabletext/editor/commit/7c209bd975f08406c6ef2afad134440932ad3b6b), [`ea8ad76`](https://github.com/portabletext/editor/commit/ea8ad76c379c7cf9cd451b3a3191ef2c23d5541f)]:
  - @portabletext/editor@3.0.0
  - @portabletext/plugin-input-rule@1.0.0
  - @portabletext/plugin-character-pair-decorator@4.0.0

## 3.0.10

### Patch Changes

- Updated dependencies [[`aaac0b5`](https://github.com/portabletext/editor/commit/aaac0b58dd2f0959317787e751f64e9f3772403b)]:
  - @portabletext/editor@2.21.3
  - @portabletext/plugin-character-pair-decorator@3.0.9
  - @portabletext/plugin-input-rule@0.6.3

## 3.0.9

### Patch Changes

- Updated dependencies [[`585f6e1`](https://github.com/portabletext/editor/commit/585f6e1c473ce025bd478341208ae86416d2ec7c)]:
  - @portabletext/editor@2.21.2
  - @portabletext/plugin-character-pair-decorator@3.0.8
  - @portabletext/plugin-input-rule@0.6.2

## 3.0.8

### Patch Changes

- Updated dependencies [[`3e12791`](https://github.com/portabletext/editor/commit/3e12791fb73989811b411ace6a3d4161b984959f), [`46b5503`](https://github.com/portabletext/editor/commit/46b5503806ce8435fb55ead3a901b41581ac5631)]:
  - @portabletext/editor@2.21.1
  - @portabletext/plugin-character-pair-decorator@3.0.7
  - @portabletext/plugin-input-rule@0.6.1

## 3.0.7

### Patch Changes

- Updated dependencies [[`b32abfc`](https://github.com/portabletext/editor/commit/b32abfc202bdc1c27d40a99258fa13bd32cde7a4)]:
  - @portabletext/plugin-input-rule@0.6.0

## 3.0.6

### Patch Changes

- Updated dependencies [[`746acd3`](https://github.com/portabletext/editor/commit/746acd3a64cd8d05ee171e069f2a20c35a4e1ccf), [`9a98716`](https://github.com/portabletext/editor/commit/9a987169735f6ec97d916cf4ed0ea4f1da48dd72)]:
  - @portabletext/editor@2.21.0
  - @portabletext/plugin-character-pair-decorator@3.0.6
  - @portabletext/plugin-input-rule@0.5.7

## 3.0.5

### Patch Changes

- Updated dependencies [[`d1abdbc`](https://github.com/portabletext/editor/commit/d1abdbc4cb7aef5922086e3bd446ec7b24663343), [`2b87d38`](https://github.com/portabletext/editor/commit/2b87d387ee39f12202bcae3a1d7e82a7fc3729b9), [`f4021e5`](https://github.com/portabletext/editor/commit/f4021e53f862686bcaac087c2ff1a7033a797d04)]:
  - @portabletext/editor@2.20.0
  - @portabletext/plugin-character-pair-decorator@3.0.5
  - @portabletext/plugin-input-rule@0.5.6

## 3.0.4

### Patch Changes

- Updated dependencies [[`c0075a3`](https://github.com/portabletext/editor/commit/c0075a34e2d17a2616461ac6789daf52740926c1), [`e868069`](https://github.com/portabletext/editor/commit/e868069c8eab8e803e0da6d7a9376001f4a7363f)]:
  - @portabletext/editor@2.19.3
  - @portabletext/plugin-character-pair-decorator@3.0.4
  - @portabletext/plugin-input-rule@0.5.5

## 3.0.3

### Patch Changes

- [#1844](https://github.com/portabletext/editor/pull/1844) [`dd80369`](https://github.com/portabletext/editor/commit/dd80369dcb68b1d6910828a90a8ce5bf3e5fb5d6) Thanks [@stipsan](https://github.com/stipsan)! - fix: add support for react 18

- Updated dependencies [[`dd80369`](https://github.com/portabletext/editor/commit/dd80369dcb68b1d6910828a90a8ce5bf3e5fb5d6)]:
  - @portabletext/plugin-character-pair-decorator@3.0.3
  - @portabletext/plugin-input-rule@0.5.4
  - @portabletext/editor@2.19.2

## 3.0.2

### Patch Changes

- Updated dependencies [[`b669b14`](https://github.com/portabletext/editor/commit/b669b14cc70a12c22a0726bc8e1cb31e336acdbc)]:
  - @portabletext/editor@2.19.1
  - @portabletext/plugin-character-pair-decorator@3.0.2
  - @portabletext/plugin-input-rule@0.5.3

## 3.0.1

### Patch Changes

- [#1836](https://github.com/portabletext/editor/pull/1836) [`4af5f6b`](https://github.com/portabletext/editor/commit/4af5f6bd1c845840c44c6d449ad67c36a050f7e6) Thanks [@christianhg](https://github.com/christianhg)! - fix: make APIs backwards compatible with previous major version

- Updated dependencies [[`550b51a`](https://github.com/portabletext/editor/commit/550b51a35d5c257ef9e15d48c1c36d1492dd6a2c)]:
  - @portabletext/plugin-character-pair-decorator@3.0.1

## 3.0.0

### Major Changes

- [#1830](https://github.com/portabletext/editor/pull/1830) [`a90da35`](https://github.com/portabletext/editor/commit/a90da350e37cca38429346bad2d78c11d00b6079) Thanks [@christianhg](https://github.com/christianhg)! - feat: allow specifying actual object types for link and horizontal rule

- [#1832](https://github.com/portabletext/editor/pull/1832) [`10e282b`](https://github.com/portabletext/editor/commit/10e282bac9f196a64f469feb6eeeae3e6c021722) Thanks [@christianhg](https://github.com/christianhg)! - feat: align schema matcher callbacks

  Schema matcher callbacks now consistently receive an object with a distinct `context` property and an optional `props` property:

  **Before:**

  ```ts
  <MarkdownShortcutsPlugin
    linkObject={(context, props) => {
      const schemaType = context.schema.annotations.find(
        (annotation) => annotation.name === 'link',
      )
      const hrefField = schemaType?.fields.find(
        (field) =>
          field.name === 'href' && field.type === 'string',
      )

      if (!schemaType || !hrefField) {
        return undefined
      }

      return {
        _type: schemaType.name,
        [hrefField.name]: props.href,
      }
    }}
  />
  ```

  **After:**

  ```ts
  <MarkdownShortcutsPlugin
    linkObject={({context, props}) => {
      const schemaType = context.schema.annotations.find(
        (annotation) => annotation.name === 'link',
      )
      const hrefField = schemaType?.fields.find(
        (field) =>
          field.name === 'href' && field.type === 'string',
      )

      if (!schemaType || !hrefField) {
        return undefined
      }

      return {
        _type: schemaType.name,
        [hrefField.name]: props.href,
      }
    }}
  />
  ```

### Minor Changes

- [#1830](https://github.com/portabletext/editor/pull/1830) [`808eaa6`](https://github.com/portabletext/editor/commit/808eaa6d14f48d201cb3f07a0721818d643992fd) Thanks [@christianhg](https://github.com/christianhg)! - feat: mark APIs as public

### Patch Changes

- [#1832](https://github.com/portabletext/editor/pull/1832) [`f41b3bd`](https://github.com/portabletext/editor/commit/f41b3bd22a5e3a7e9cb68607d4076e8662dce7a8) Thanks [@christianhg](https://github.com/christianhg)! - fix: allow composing with other Behaviors

- Updated dependencies [[`10e282b`](https://github.com/portabletext/editor/commit/10e282bac9f196a64f469feb6eeeae3e6c021722), [`d860a49`](https://github.com/portabletext/editor/commit/d860a49d4eab6817da5eed56c7b27bbe9f2fb070), [`90a924f`](https://github.com/portabletext/editor/commit/90a924fddd7ba6298ce053fac638a3dae11ea638), [`ae4fd2c`](https://github.com/portabletext/editor/commit/ae4fd2cc37b87d26f2db7a09c20c41486c88ace8)]:
  - @portabletext/plugin-character-pair-decorator@3.0.0
  - @portabletext/editor@2.19.0
  - @portabletext/plugin-input-rule@0.5.2

## 2.0.1

### Patch Changes

- Updated dependencies [[`b4c729c`](https://github.com/portabletext/editor/commit/b4c729cfaa4429c6de8e50ece79e6da2175a5e35), [`5e5d349`](https://github.com/portabletext/editor/commit/5e5d349f9d45dd472fa69820d20067b3020a03bb)]:
  - @portabletext/editor@2.18.1
  - @portabletext/plugin-character-pair-decorator@2.0.1
  - @portabletext/plugin-input-rule@0.5.1

## 2.0.0

### Major Changes

- [#1814](https://github.com/portabletext/editor/pull/1814) [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89) Thanks [@stipsan](https://github.com/stipsan)! - Require node v20.19 or later, or v22.12 or later

### Minor Changes

- [#1814](https://github.com/portabletext/editor/pull/1814) [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89) Thanks [@stipsan](https://github.com/stipsan)! - Remove CJS exports, this package is now ESM-only

### Patch Changes

- [#1814](https://github.com/portabletext/editor/pull/1814) [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89) Thanks [@stipsan](https://github.com/stipsan)! - Upgrade @sanity/pkg-utils to v9

- Updated dependencies [[`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89), [`e7f0d69`](https://github.com/portabletext/editor/commit/e7f0d6993abbdf2a6aeecad22bab970c0810eca1), [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89), [`e3c26cb`](https://github.com/portabletext/editor/commit/e3c26cb4a68fdc3e563f9b025c4af04678202b89)]:
  - @portabletext/plugin-character-pair-decorator@2.0.0
  - @portabletext/plugin-input-rule@0.5.0
  - @portabletext/editor@2.18.0

## 1.4.15

### Patch Changes

- Updated dependencies [[`ab4ac2d`](https://github.com/portabletext/editor/commit/ab4ac2d5dd29c65cdab7c328bdae70665d36bb9e)]:
  - @portabletext/editor@2.17.2
  - @portabletext/plugin-character-pair-decorator@1.1.18
  - @portabletext/plugin-input-rule@0.4.4

## 1.4.14

### Patch Changes

- [#1798](https://github.com/portabletext/editor/pull/1798) [`78c8470`](https://github.com/portabletext/editor/commit/78c847010e262c7e1755d6c143a614dcd8a4d9ab) Thanks [@christianhg](https://github.com/christianhg)! - fix: make markdown link shortcut RegExp less greedy

- Updated dependencies [[`5beedd2`](https://github.com/portabletext/editor/commit/5beedd2778149a70e5e6464c28da8e31d9bef3ac), [`fdac1f0`](https://github.com/portabletext/editor/commit/fdac1f0f5fc264dff703b0b6e814e407964004ad)]:
  - @portabletext/editor@2.17.1
  - @portabletext/plugin-character-pair-decorator@1.1.17
  - @portabletext/plugin-input-rule@0.4.3

## 1.4.13

### Patch Changes

- Updated dependencies [[`5442326`](https://github.com/portabletext/editor/commit/5442326569c145a0c146d2523f99ca245bf92623)]:
  - @portabletext/editor@2.17.0
  - @portabletext/plugin-character-pair-decorator@1.1.16
  - @portabletext/plugin-input-rule@0.4.2

## 1.4.12

### Patch Changes

- Updated dependencies [[`9aee71a`](https://github.com/portabletext/editor/commit/9aee71a463dbcaadc0037170addb23f28ba40250), [`5f4cac4`](https://github.com/portabletext/editor/commit/5f4cac440d766cf8415e7392dc9f72e6327fdb8c), [`31f61c4`](https://github.com/portabletext/editor/commit/31f61c49607b141a1500e5ec3b9703e7cdf1786c), [`db80acc`](https://github.com/portabletext/editor/commit/db80acc5a189d45069d30b4bfc98c42d8ff88f67), [`dc886f5`](https://github.com/portabletext/editor/commit/dc886f586c9f0d70a5650e438a0407366a5e60a6)]:
  - @portabletext/editor@2.16.0
  - @portabletext/plugin-character-pair-decorator@1.1.15
  - @portabletext/plugin-input-rule@0.4.1

## 1.4.11

### Patch Changes

- Updated dependencies [[`e7c0e93`](https://github.com/portabletext/editor/commit/e7c0e932937f2f4c1c0e1fb01ff06099bc805aa6), [`6ceff3f`](https://github.com/portabletext/editor/commit/6ceff3fb5b2fb8eac06a6ed2f7ac873beb0d5064)]:
  - @portabletext/plugin-input-rule@0.4.0

## 1.4.10

### Patch Changes

- Updated dependencies [[`75b4c38`](https://github.com/portabletext/editor/commit/75b4c38be8b82aaa9d6f86ba97ba551ee2a83255)]:
  - @portabletext/editor@2.15.5
  - @portabletext/plugin-character-pair-decorator@1.1.14
  - @portabletext/plugin-input-rule@0.3.11

## 1.4.9

### Patch Changes

- Updated dependencies [[`851cad1`](https://github.com/portabletext/editor/commit/851cad1a5e77ff4f069f1882e5a147b461e9e04a)]:
  - @portabletext/editor@2.15.4
  - @portabletext/plugin-character-pair-decorator@1.1.13
  - @portabletext/plugin-input-rule@0.3.10

## 1.4.8

### Patch Changes

- Updated dependencies [[`777b61b`](https://github.com/portabletext/editor/commit/777b61ba6c25f6a543e1a3111ad8978072999b3e)]:
  - @portabletext/editor@2.15.3
  - @portabletext/plugin-character-pair-decorator@1.1.12
  - @portabletext/plugin-input-rule@0.3.9

## 1.4.7

### Patch Changes

- Updated dependencies [[`e84f3e5`](https://github.com/portabletext/editor/commit/e84f3e5c3070044692a7bfaa40481c79e40a4893), [`84247b1`](https://github.com/portabletext/editor/commit/84247b1efcbaf61aa16e0d76b1079a8405dde82b), [`86b46a4`](https://github.com/portabletext/editor/commit/86b46a469c2afc1b1795aab28f5f85420a87fb59), [`fac8c2e`](https://github.com/portabletext/editor/commit/fac8c2eedea8c3fdd1f3fa496663d172b4de18f4)]:
  - @portabletext/editor@2.15.2
  - @portabletext/plugin-character-pair-decorator@1.1.11
  - @portabletext/plugin-input-rule@0.3.8

## 1.4.6

### Patch Changes

- Updated dependencies [[`657f0e1`](https://github.com/portabletext/editor/commit/657f0e13138f51f1c8aa5a249b9c2ffa0fe0fb65), [`73c1f43`](https://github.com/portabletext/editor/commit/73c1f43d13f1adf8aad8db03597e4e858a3a41e2)]:
  - @portabletext/editor@2.15.1
  - @portabletext/plugin-character-pair-decorator@1.1.10
  - @portabletext/plugin-input-rule@0.3.7

## 1.4.5

### Patch Changes

- Updated dependencies [[`f9b0849`](https://github.com/portabletext/editor/commit/f9b0849c4cf5de298fb8133230d9d14ff780e25d), [`79e3e98`](https://github.com/portabletext/editor/commit/79e3e983fae9eb3106d7741d877ff99a76d7fde5), [`36615f3`](https://github.com/portabletext/editor/commit/36615f3c42805434e5e597587a4c1e2fac73c75e)]:
  - @portabletext/editor@2.15.0
  - @portabletext/plugin-input-rule@0.3.6
  - @portabletext/plugin-character-pair-decorator@1.1.9

## 1.4.4

### Patch Changes

- Updated dependencies [[`258768f`](https://github.com/portabletext/editor/commit/258768f5b7c2791c5c05e7c29649774809324dac)]:
  - @portabletext/plugin-character-pair-decorator@1.1.8

## 1.4.3

### Patch Changes

- [#1745](https://github.com/portabletext/editor/pull/1745) [`82bb94d`](https://github.com/portabletext/editor/commit/82bb94d998445f0b79c215d6ab1f3eed56c020fc) Thanks [@stipsan](https://github.com/stipsan)! - Upgrade React Compiler to v1

- Updated dependencies [[`9d6cfdb`](https://github.com/portabletext/editor/commit/9d6cfdbe3fc67d88113da7f73b408f3185ddabef), [`82bb94d`](https://github.com/portabletext/editor/commit/82bb94d998445f0b79c215d6ab1f3eed56c020fc), [`a8a3fad`](https://github.com/portabletext/editor/commit/a8a3faddb5217fde30df34bd175e99e709983ff6)]:
  - @portabletext/editor@2.14.4
  - @portabletext/plugin-character-pair-decorator@1.1.7
  - @portabletext/plugin-input-rule@0.3.5

## 1.4.2

### Patch Changes

- Updated dependencies [[`54f57e3`](https://github.com/portabletext/editor/commit/54f57e3e85cc5544c5d18881c393957218ffb34a)]:
  - @portabletext/editor@2.14.3
  - @portabletext/plugin-character-pair-decorator@1.1.6
  - @portabletext/plugin-input-rule@0.3.4

## 1.4.1

### Patch Changes

- [#1737](https://github.com/portabletext/editor/pull/1737) [`dac0d17`](https://github.com/portabletext/editor/commit/dac0d1728c2bcbe2913f1f769a6133427bd7c2b8) Thanks [@christianhg](https://github.com/christianhg)! - fix(perf): optimise `MarkdownShortcutsPlugin`

- Updated dependencies [[`7eab00e`](https://github.com/portabletext/editor/commit/7eab00ee9b1f1186fdac76210daa1953edc2847c)]:
  - @portabletext/editor@2.14.2
  - @portabletext/plugin-character-pair-decorator@1.1.5
  - @portabletext/plugin-input-rule@0.3.3

## 1.4.0

### Minor Changes

- [#1735](https://github.com/portabletext/editor/pull/1735) [`f8ae10e`](https://github.com/portabletext/editor/commit/f8ae10e6f2b2b998f59975600f1a715652379d38) Thanks [@christianhg](https://github.com/christianhg)! - feat: add link shortcut

### Patch Changes

- [#1735](https://github.com/portabletext/editor/pull/1735) [`f1adeda`](https://github.com/portabletext/editor/commit/f1adeda3d6d6c6486c66d2413d2db7451d342e89) Thanks [@christianhg](https://github.com/christianhg)! - fix: adjust @portabletext/plugin-input-rule semver range

## 1.3.1

### Patch Changes

- Updated dependencies [[`3099c65`](https://github.com/portabletext/editor/commit/3099c65dc00bb6b2b117185134ce5477f94009d3)]:
  - @portabletext/plugin-input-rule@0.3.2

## 1.3.0

### Minor Changes

- [#1731](https://github.com/portabletext/editor/pull/1731) [`dc3e528`](https://github.com/portabletext/editor/commit/dc3e5287f6850fd6746b6416ffeb7fcbfcdbcd9f) Thanks [@christianhg](https://github.com/christianhg)! - feat: rewrite Behaviors as Input Rules

  This greatly simplifies the code and makes the markdown shortcuts more robust,
  especially on mobile.

### Patch Changes

- [#1731](https://github.com/portabletext/editor/pull/1731) [`30c90f4`](https://github.com/portabletext/editor/commit/30c90f455917ced77883e01b3731cb27013c7637) Thanks [@christianhg](https://github.com/christianhg)! - fix: preserve list level if present

  When toggling an ordered or unordered list, the existing `level` of the text
  block is now preserved if present.

- Updated dependencies [[`13a2c63`](https://github.com/portabletext/editor/commit/13a2c6337cc48773fe84baaa5f6ddbbc9502b683), [`0e90027`](https://github.com/portabletext/editor/commit/0e90027a750c49f0dfa1273b26b367fbbc20f59c), [`4041334`](https://github.com/portabletext/editor/commit/4041334f4474b00b275f94532e4baddcc1b906ab), [`3af9410`](https://github.com/portabletext/editor/commit/3af9410dfdedf51fccc66ba6e060713f09fa9d31)]:
  - @portabletext/editor@2.14.1
  - @portabletext/plugin-input-rule@0.3.1
  - @portabletext/plugin-character-pair-decorator@1.1.4

## 1.2.0

### Minor Changes

- [#1727](https://github.com/portabletext/editor/pull/1727) [`957746a`](https://github.com/portabletext/editor/commit/957746ab4f5ac76c54cae27567ad127e41f60c87) Thanks [@christianhg](https://github.com/christianhg)! - feat: allow `"—-"` to match a horizontal rule

### Patch Changes

- Updated dependencies [[`bb10e48`](https://github.com/portabletext/editor/commit/bb10e48d0f3bc6373ce3280cdebdbf00f130d32b), [`ede0ba7`](https://github.com/portabletext/editor/commit/ede0ba71f49210096d133048501726d2348ac90f)]:
  - @portabletext/plugin-input-rule@0.3.0

## 1.1.4

### Patch Changes

- [`8d44f0a`](https://github.com/portabletext/editor/commit/8d44f0af8a19784f7f8f41414b64e999c919dd2f) Thanks [@christianhg](https://github.com/christianhg)! - fix: @portabletext/editor dependency

## 1.1.3

### Patch Changes

- [#1722](https://github.com/portabletext/editor/pull/1722) [`b7c1e14`](https://github.com/portabletext/editor/commit/b7c1e14ca63990adf2cec0fb858fd9170ae86518) Thanks [@christianhg](https://github.com/christianhg)! - fix: move plugin to editor repository

- Updated dependencies [[`b7c1e14`](https://github.com/portabletext/editor/commit/b7c1e14ca63990adf2cec0fb858fd9170ae86518)]:
  - @portabletext/plugin-character-pair-decorator@1.1.3

## 1.1.2

### Patch Changes

- [#100](https://github.com/portabletext/plugins/pull/100) [`afc2ce0`](https://github.com/portabletext/plugins/commit/afc2ce0047bc66fe84adb6324efddc5fea182a71) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update react monorepo

- Updated dependencies [[`afc2ce0`](https://github.com/portabletext/plugins/commit/afc2ce0047bc66fe84adb6324efddc5fea182a71)]:
  - @portabletext/plugin-character-pair-decorator@1.1.2

## 1.1.1

### Patch Changes

- [#102](https://github.com/portabletext/plugins/pull/102) [`a0371f1`](https://github.com/portabletext/plugins/commit/a0371f122f95a3bb38907230c53ee5f2c559dd18) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @portabletext/editor to ^2.6.9

- [`b3018a8`](https://github.com/portabletext/plugins/commit/b3018a83ed088942cd42317074732b4e7bd580c0) Thanks [@stipsan](https://github.com/stipsan)! - Improve memoization in markdown plugin

- Updated dependencies [[`a0371f1`](https://github.com/portabletext/plugins/commit/a0371f122f95a3bb38907230c53ee5f2c559dd18), [`44ef52c`](https://github.com/portabletext/plugins/commit/44ef52cc2102c81b075c887ac2686dabaf2f8ac7)]:
  - @portabletext/plugin-character-pair-decorator@1.1.1

## 1.1.0

### Minor Changes

- [`909b379`](https://github.com/portabletext/plugins/commit/909b379df26d9c0dfc59dc9ede21e80a163f0a03) Thanks [@stipsan](https://github.com/stipsan)! - add react compiler

### Patch Changes

- Updated dependencies [[`909b379`](https://github.com/portabletext/plugins/commit/909b379df26d9c0dfc59dc9ede21e80a163f0a03)]:
  - @portabletext/plugin-character-pair-decorator@1.1.0

## 1.0.16

### Patch Changes

- [#92](https://github.com/portabletext/plugins/pull/92) [`2a4179a`](https://github.com/portabletext/plugins/commit/2a4179a5d76028180f722fd126aa4c41503d10f5) Thanks [@renovate](https://github.com/apps/renovate)! - fix(deps): update dependency @portabletext/editor to ^2.4.1

- Updated dependencies [[`2a4179a`](https://github.com/portabletext/plugins/commit/2a4179a5d76028180f722fd126aa4c41503d10f5)]:
  - @portabletext/plugin-character-pair-decorator@1.0.17

## [1.0.15](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.14...plugin-markdown-shortcuts-v1.0.15) (2025-08-20)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.58.0 ([a5f36da](https://github.com/portabletext/plugins/commit/a5f36dac0dc2cd6fcfa5c1d5a257226a5ee4ffbd))
- **deps:** update dependency @portabletext/editor to ^2.1.11 ([cf70d4f](https://github.com/portabletext/plugins/commit/cf70d4f7348339b89fd20f64798a0cb6966847d8))
- **deps:** update dependency @portabletext/editor to v2 ([52841e5](https://github.com/portabletext/plugins/commit/52841e5beea4a906bd0659c816c3269660110e9b))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.16

## [1.0.14](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.13...plugin-markdown-shortcuts-v1.0.14) (2025-07-02)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.55.12 ([2eecd58](https://github.com/portabletext/plugins/commit/2eecd58d618e21ffcf73762439a7fc03d57b0ed5))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.15

## [1.0.13](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.12...plugin-markdown-shortcuts-v1.0.13) (2025-07-01)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.55.11 ([aa47a1e](https://github.com/portabletext/plugins/commit/aa47a1eb87956780825b2be36d2d26dd3db68f17))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.14

## [1.0.12](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.11...plugin-markdown-shortcuts-v1.0.12) (2025-06-23)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.55.0 ([da3e8dd](https://github.com/portabletext/plugins/commit/da3e8ddbe4c620d53e52c91b4903d9709a8f04e3))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.13

## [1.0.11](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.10...plugin-markdown-shortcuts-v1.0.11) (2025-06-19)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.52.8 ([760d9c4](https://github.com/portabletext/plugins/commit/760d9c471a69c4465b0e6e3b7fe3c69987f39ab1))
- **deps:** update dependency @portabletext/editor to ^1.54.0 ([315def2](https://github.com/portabletext/plugins/commit/315def2633aa6171012f5faf26ab3f6df96f598d))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.12

## [1.0.10](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.9...plugin-markdown-shortcuts-v1.0.10) (2025-06-13)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.52.7 ([e3d31d9](https://github.com/portabletext/plugins/commit/e3d31d93a5e801c6cd0f1d12d00c789e419d5043))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.11

## [1.0.9](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.8...plugin-markdown-shortcuts-v1.0.9) (2025-06-04)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.50.8 ([e5b925c](https://github.com/portabletext/plugins/commit/e5b925cae8b0ba4eb4f51146f0bfacea5c07d063))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.10

## [1.0.8](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.7...plugin-markdown-shortcuts-v1.0.8) (2025-05-27)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.50.7 ([83d7330](https://github.com/portabletext/plugins/commit/83d7330cb5ce6e69713ce7255412f70f0e2ca321))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.9

## [1.0.7](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.6...plugin-markdown-shortcuts-v1.0.7) (2025-05-17)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.50.2 ([f99057e](https://github.com/portabletext/plugins/commit/f99057e55f6b3f2c4ba54beb268a6d8270a52e48))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.8

## [1.0.6](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.5...plugin-markdown-shortcuts-v1.0.6) (2025-05-05)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.48.15 ([011ed21](https://github.com/portabletext/plugins/commit/011ed21c5e16141543544f612c8c1df797d51014))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.7

## [1.0.5](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.4...plugin-markdown-shortcuts-v1.0.5) (2025-05-03)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.48.13 ([c982189](https://github.com/portabletext/plugins/commit/c982189d0d06e15a4b23b511f7da7b9c854e6d64))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.6

## [1.0.4](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.3...plugin-markdown-shortcuts-v1.0.4) (2025-05-02)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.48.11 ([8e448ce](https://github.com/portabletext/plugins/commit/8e448ce8d898cab85f114c8bbbeea371d8820c0b))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.5

## [1.0.3](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.2...plugin-markdown-shortcuts-v1.0.3) (2025-05-01)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.48.9 ([2a5d8b3](https://github.com/portabletext/plugins/commit/2a5d8b304bcc84a619864f003bb952fc807af327))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.4

## [1.0.2](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.1...plugin-markdown-shortcuts-v1.0.2) (2025-05-01)

### Bug Fixes

- **deps:** update dependency @portabletext/editor to ^1.48.8 ([e58c7d0](https://github.com/portabletext/plugins/commit/e58c7d0d7672bd71b3228d25017353099a5cc527))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.3

## [1.0.1](https://github.com/portabletext/plugins/compare/plugin-markdown-shortcuts-v1.0.0...plugin-markdown-shortcuts-v1.0.1) (2025-05-01)

### Bug Fixes

- **deps:** upgrade @portabletext/editor ([03fd19d](https://github.com/portabletext/plugins/commit/03fd19dca833e83ed3c747f217fd54df8cf1af39))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.2

## 1.0.0 (2025-05-01)

### Features

- introduce @portabletext/plugin-markdown-shortcuts ([3b1e3b0](https://github.com/portabletext/plugins/commit/3b1e3b05160033431e9b1429c45f935780c2b518))

### Bug Fixes

- **deps:** upgrade @portabletext/editor ([5b1c854](https://github.com/portabletext/plugins/commit/5b1c8547ef2c18e004682d1dacfd8bfd25483274))

### Dependencies

- The following workspace dependencies were updated
  - dependencies
    - @portabletext/plugin-character-pair-decorator bumped to 1.0.1

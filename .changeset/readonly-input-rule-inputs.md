---
'@portabletext/plugin-input-rule': patch
---

fix: accept readonly arrays in the input rule plugin

`InputRulePlugin`'s `rules` prop and `defineInputRuleBehavior`'s `rules` option now take a `ReadonlyArray`, so a rules array built with `as const`, or one typed readonly anywhere upstream, passes without a cast or a copy.

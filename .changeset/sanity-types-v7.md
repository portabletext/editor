---
'@portabletext/block-tools': patch
'@portabletext/sanity-bridge': patch
---

fix: widen the `@sanity/types` range to `^6.9.1 || ^7.0.0`

`@portabletext/sanity-bridge` and `@portabletext/block-tools` now accept `@sanity/types` v7 as well as v6. An app on `sanity` v7 no longer installs a second, v6 copy of `@sanity/types` for them, and an app on `sanity` v6 keeps sharing the copy it already has.

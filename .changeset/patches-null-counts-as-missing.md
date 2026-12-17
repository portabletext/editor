---
'@portabletext/patches': patch
---

fix: treat a field holding `null` as missing

`setIfMissing` now replaces a `null` value, and a `set` or `setIfMissing` whose path goes on through a `null` field by field names creates that field as an object holding the value.

- `setIfMissing` of `'A cat'` at `['alt']` on `{alt: null}`: was `{alt: null}`, now `{alt: 'A cat'}`
- `set` of `'done'` at `['target', 'status']` on `{target: null}`: was `{target: null}`, now `{target: {status: 'done'}}`

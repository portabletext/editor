---
'@portabletext/steps': minor
---

feat: address the first sibling with a duplicate `_key` by key

An array segment in returned steps now uses `{_key}` when an item has a non-empty string `_key` that no earlier sibling has, and falls back to the numeric index only for later duplicates and keyless items. For siblings `[{_key: 'a'}, {_key: 'a'}]`:

- Before: `0` and `1`
- After: `{_key: 'a'}` and `1`

---
'@portabletext/editor': patch
---

fix: render the placeholder after the empty span so Android keyboards capitalise the first word

Gboard on Android now capitalises the first word typed into an empty editor that uses `renderPlaceholder`. In the rendered DOM, the placeholder element now comes after the empty span instead of before it.

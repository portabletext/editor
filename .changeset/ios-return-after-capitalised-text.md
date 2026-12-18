---
'@portabletext/editor': patch
---

fix: start a new block on iOS when Return follows an auto-capitalised sentence

On iOS, pressing Return after the start of a sentence, such as after "Hello. " or "- ", now starts a new block instead of inserting a line break. Shift followed directly by Return still inserts a line break. On an iPad hardware keyboard, Shift held while typing another key and then Return starts a new block.

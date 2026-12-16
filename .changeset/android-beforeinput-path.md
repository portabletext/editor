---
'@portabletext/editor': patch
---

fix: handle Android input through `beforeinput`

On Android, typing now goes through the same input pipeline as on desktop: Behaviors see each edit before the text changes, in the same order and grouping, and the value matches what's on screen when a word is done composing.

Undo after composing a word removes the whole word, as on desktop. Text no longer doubles when a range decoration or a collaborator's mark lands on the word being composed. An edit from a collaborator or from code to the word being composed ends the composition, and the editor emits `blurred` then `focused`.

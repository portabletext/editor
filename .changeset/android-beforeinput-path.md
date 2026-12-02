---
'@portabletext/editor': patch
---

fix: handle Android input through `beforeinput`

On Android the editor now handles input the same way as on desktop, and when a word is done composing the text on screen matches the value.

Four things change on Android. Pressing Enter while a word is still composing keeps the word, where before it was lost. A delete the keyboard sends behind the caret changes the value at once. An edit from a collaborator or from code to the word being composed ends the composition, and the editor emits `blurred` then `focused`. Undo after composing a word removes the whole word, as on desktop.

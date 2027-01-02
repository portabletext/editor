---
'@portabletext/editor': patch
---

fix: typing after a custom event that raises an edit undoes the same way as after one that executes it

After a custom event whose Behavior raises or forwards an edit, text typed right after that edit once the event has finished now undoes together with it, as it already did when the Behavior executes the edit. For example, `foo`, then a custom event that inserts `bar`, then typing `baz`: one undo now gives `foo`, where before it gave `foobar`.
Input sent in the same synchronous call stack as the event now gets its own undo step instead of joining the event's.

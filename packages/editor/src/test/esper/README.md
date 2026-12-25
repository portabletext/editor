# Compare editor test runs after Vitest exits

The same test can pass twice with the same document but different patches. Esper is an opt-in Vitest reporter and a CLI for comparing those runs. The `createTestEditor` and `createTestEditors` helpers observe the editors they create. You don't need to edit the tests.

Use Node 24 and synthetic test data. **Recordings and CLI output can contain secrets** from test content and errors. Keep them private. Record on a POSIX system with a root-owned sticky `/tmp`. If you see `esper: recording stopped` or no recording reference, don't assume you have a recording, even if the tests pass.

## Record before and after an edit

From the repository root, run the first command twice, once on each version, or use the second command and save the edit while Vitest watches. Keep `default` for normal Vitest output.

```sh
pnpm --dir packages/editor run test:browser:chromium tests/event.history.redo.test.tsx --reporter=default --reporter=./src/test/esper/reporter.ts
pnpm --dir packages/editor run test:browser:chromium:watch tests/event.history.redo.test.tsx --watch --reporter=default --reporter=./src/test/esper/reporter.ts
```

Copy the `session/cycle` reference for each run. The reporter prints `recording` when it starts a cycle and `saved` after it writes the result:

```text
esper: recording 961aaf886ebe869b4c911db0/1
esper: saved 961aaf886ebe869b4c911db0/1
```

Each invocation starts a new session at cycle 1. Each watch rerun increments the cycle. You can compare across sessions or within one session. Replace the examples with your references, earlier run first:

```sh
node packages/editor/src/test/esper/cli.ts compare 961aaf886ebe869b4c911db0/1 32f56810896e8e259c4e518b/1
node packages/editor/src/test/esper/cli.ts show 961aaf886ebe869b4c911db0/1 'Redo after remote patches'
```

`compare` matches tests by project, module and full name. It flags missing or duplicate matches rather than guessing. It compares attempts and editors by position and reports differences in verdicts, retries, repeats, errors, editor counts, snapshots and the first differing `change` per editor. Observations are saved and compared as JSON, so an `undefined` field looks absent, and `NaN` and `undefined` array entries look like `null`. `show` lists tests. Give a name substring to expand every match. Neither command runs tests.

## Read the evidence

`show` prints one window per observed attempt. For example:

```text
passed ["browser (chromium)","tests/event.history.redo.test.tsx","event.history.redo > Scenario: Redo after remote patches"] window 1 editor: 4 changes
```

The helper observed four `change` events in the first attempt. Each event groups the operations applied together. Only local changes include outgoing patches. This doesn't tell you what a plugin received, why a change happened or whether a host applied it.

- Each window runs from `beforeEach` through `onTestFinished`. The reported verdict belongs to the test, not to each window. A passing test can retain an error from an earlier attempt.
- `seed` is the value and selection after the helper mounts the editor. Events during mounting aren't recorded. `final` is the snapshot as the window closes. `seed: null` means no snapshot. A snapshot with `value: null` means the observed field was `undefined`, unlike `value: []`. An omitted value key is malformed.
- `!` marks a gap, not a match. `skipped` is a Vitest result. `unobserved` means no window was recorded. `no editor` means a window recorded no helper-created editor. Without a gap, `0 changes` means the editor emitted no changes during observation.
- `partial` means a snapshot is missing, a change was dropped or the recorder reported a problem. Each editor keeps up to 1,000 changes per window. Dropped changes are counted. Partial tests don't count as unchanged. When a cycle has a gap, cases without differences are counted separately and not as unchanged. Concurrent tests and overlapping windows in the same recorder are unsupported. Don't rely on attribution for work that crosses test or attempt boundaries, such as a timer that fires during the next test. After a timeout, Vitest can't stop the attempt's work, so the timed-out window and the test's later windows are `unsupported attribution`.
- `compare` shows differences between checkouts at the start of each run. `show` flags differences between the start and end of a run. These are clues about edits, not proof of loaded code. Esper records Git `HEAD` and hashes (or `missing` for deleted files) for changed and nonignored new `.ts`, `.tsx` and `.feature` files under `src`, `tests`, `gherkin-tests`, `gherkin-spec` and the package's `vitest.config.ts` and `react-compiler-sources.ts`. It flags gaps beyond 256 files or 1 MiB per file. Other packages, builds and edits reverted between checks aren't covered.

## Find and delete recordings

To recover a reference, look for files at `/tmp/pte-esper-<uid>/<session>/<cycle>.jsonl` (directories `0700`, files `0600`). They include test IDs, names, results and errors. A test is saved when Vitest reports it, not mid-attempt. After an interruption, try the `esper: recording` reference. The reader flags and skips an unfinished last line. If the file is gone, the CLI reports an error, not zero changes. If malformed records prevent reading, inspect the JSON lines directly.

Payload size and disk use are uncapped. Esper doesn't delete recordings. The OS may clear `/tmp`. Other reporters, including Vitest's JSON reporter, can save `task.meta.esper`. Protect and delete their output separately.

After stopping Vitest, replace the example session ID with yours, without the cycle number, to delete all its cycles:

```sh
rm -r -- "/tmp/pte-esper-$(id -u)/961aaf886ebe869b4c911db0"
```

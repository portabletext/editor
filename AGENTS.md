# AGENTS.md

Guidance for coding agents working on the Portable Text Editor monorepo.

## Working in the monorepo

Packages live in `packages/*`, apps in `apps/*`. After `pnpm install`, build a package's dependencies before running its tests, then run each command from the repo root. For another package, swap in its directory or npm name:

| Task                                  | Command                                                                                        | Time                        |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------- |
| Build the editor and its dependencies | `pnpm build:editor`                                                                            | 5 s from turbo's cache      |
| Build a plugin and its dependencies   | `pnpm turbo build --filter='@portabletext/plugin-markdown-shortcuts...'`                       | 5 s from turbo's cache      |
| Run one unit test file                | `pnpm --dir packages/editor run test:unit src/priority/priority.sort.test.ts`                  | 6 s                         |
| Run one test by name                  | `pnpm --dir packages/editor run test:unit src/priority/priority.sort.test.ts -t 'empty array'` | 6 s                         |
| Run one browser test file             | `pnpm --dir packages/editor run test:browser:chromium tests/event.ready.test.tsx`              | 23 s, 46 s on the first run |
| Run one package's unit tests          | `pnpm --dir packages/traversal run test:unit`                                                  | 15 s                        |
| Type check one package                | `pnpm --dir packages/editor run check:types`                                                   | 14 s                        |

To see failure messages before Vitest's final report without listing passing tests:

```sh
pnpm --dir packages/editor run test:unit src/priority/priority.sort.test.ts --includeTaskLocation --reporter=minimal --reporter=../../vitest-failures.mjs
```

The reporter prints the location of the test declaration, not the failing assertion. Wait for Vitest's final report for the stack trace and any diff. Setup errors may appear only there.

To narrow by name, add `-t '^sortByPriority > empty array$'`. The regular expression matches `describe` and `test` names joined by `" > "`. If nothing matches, Vitest can skip every test and exit 0. The reporter warns when no test passed or failed, not when the wrong test ran.

Check the summary and exit status. To verify exactly which tests ran, set `out` to a fresh absolute file path and add `--reporter=json --outputFile.json="$out"` to the command with `--reporter=minimal`. Open the file and check each test's `fullName` and `status`. Don't copy `fullName` into `-t`: JSON joins names with spaces.

JSON omits the project name. In `packages/traversal`, `test:unit` selects all Vitest projects matching `unit*`, so the same test can appear more than once. Appending `--project unit` won't narrow it. To run one file in `unit` only:

```sh
pnpm --dir packages/traversal exec vitest run --project unit src/traversal/get-children.test.ts
```

Use `pnpm --dir packages/<name> run <script>`, not `pnpm --filter`: a package without the script fails with `ERR_PNPM_NO_SCRIPT`, where `--filter` exits 0 having run nothing. If a browser test file fails with "Failed to fetch dynamically imported module" after you built its dependencies, Vite cached the failed import from an earlier run: delete the package's `node_modules/.vite` and run it again.

Before pushing, run the root checks: `pnpm check:format` (14 s), `pnpm check:lint` (4 s), `pnpm check:types` (133 s, after `pnpm build:editor`) and `pnpm check:knip` (30 s). `pnpm format` and `pnpm lint:fix` fix what their checks flag. Then run the test files you added or changed, and the files that test the code you changed, with the commands above. Leave the full suites to CI, which shards them: a full local Chromium run of the editor takes about an hour.

For repeated edits inside `packages/editor`, keep the Chromium project running in a separate terminal. Pass `--watch` explicitly: under an agent, the `:watch` script alone can run once and exit.

```sh
pnpm --dir packages/editor run test:browser:chromium:watch tests/event.ready.test.tsx --watch --reporter=verbose
```

Wait for a completed rerun after the edit. Check the named tests and any unhandled errors. If you edited a dependency such as `@portabletext/traversal`, a manual rerun without rebuilding can test the old build. Run `pnpm build:editor` and start the browser test in a fresh process.

## Tests

- Each package's `vitest.config.ts` decides which project runs a file. In most packages `.test.tsx` runs in the browser and `.test.ts` in the unit project. The editor runs `tests/`, `gherkin-tests/`, `src/editor/*.test.ts` and `src/plugins/*.test.tsx` in the browser, whatever the extension. Never encode the runner in a suffix like `.browser.test.tsx`.
- Unit tests sit next to the source file they cover in `src/`; browser
  tests live in the package's `tests/` directory.
- Before creating a test file, look for the existing home: most contracts
  already have a canonical suite (for example `tests/behavior-api.test.tsx`
  for Behavior API contracts in `packages/editor`).
- Use the package's existing harnesses and deterministic fixtures: keys come
  from `createTestKeyGenerator`, never hardcoded strings; example content is
  `foo`/`bar`/`baz`.
- Never wait with sleeps or fixed timeouts. Anchor every wait on something
  observable: `vi.waitFor` around a real assertion.
- Assert full values with `toEqual`, not fragments or partial matchers, and
  assert inline: no helper indirection that hides the expected value.
- A test that pins a fix must fail on the pre-fix code; run it against the
  old behavior to prove it.

## Comments

- The default is no comment. A comment earns its place only by telling the
  reader something the code and tests cannot: a browser quirk, a spec
  constraint, an invariant the code relies on but does not check.
- Comments explain why, never what, and never argue with code that is no
  longer there: a comment contrasting the current code with a deleted
  version belongs in the commit message.
- Comments for an `if` statement go inside it, not above it.

## Code style

- Use backticks around code identifiers in comments, commit messages, and
  docs.
- Use full, easily understood variable names; never one-character names.
- Type casting is a last resort.
- Use `ReadonlyArray<T>` (or `readonly T[]`), `ReadonlyMap` and `ReadonlySet` for collections that nothing mutates. A parameter or option that the function and its callees only read takes readonly collections, including collections nested in input objects; callers can still pass mutable values. Don't add the `readonly` modifier to scalar or plain object properties: it changes nothing for callers and breaks consumers who assign. Making a collection consumers receive readonly is a breaking change (`feat!`): return values, callback arguments, and any type shared between input and output. No lint rule checks this; review does.
- Place helper functions below the main functions they serve.
- Before writing a walk, a node guard, a path or key helper or a plain
  util, look for the existing one: `src/selectors`, `src/utils` and
  `src/paths` in `packages/editor`, the exports of
  `@portabletext/traversal`, and the exports of `@portabletext/schema`
  (`getSubSchema`, `isTypedObject`, `isSpan`, `isTextBlock`). A deliberate copy in another package carries a
  keep-in-sync pointer to its source.
- Conditional rendering in JSX uses a ternary with an explicit `: null`,
  never `&&`.

## Commits and PRs

- Conventional commit subjects, lowercase, imperative, naming the
  actual mechanism, never the vague intent ("fix: selection bug"):
  `fix: only rewrite the DOM selection when it disagrees with the model`.
- User-facing changes ship a changeset (`.changeset/*.md`); tests, tooling,
  and internal refactors do not. Write the file by hand in the format the
  `changesets` skill gives: `changeset add` prompts for input and fails
  without a terminal.

## Cursor Cloud specific instructions

- Use Node 24 (the nvm default). The VM's baseline `node` on `PATH`
  (`/exec-daemon/node`) is v22.14, whose V8 predates duplicate named capture
  groups; under it `@portabletext/plugin-character-pair-decorator`'s
  `regex.character-pair` unit suite throws `Duplicate capture group name` and
  `pnpm test:unit` fails. Interactive shells source `~/.bashrc` → nvm and pick
  up the Node 24 default automatically; if a command lands on v22.14, run
  `nvm use 24` first. CI runs the suite on `lts/*` (Node 24).
- Browser tests (`.test.tsx`, e.g. `pnpm test:browser:chromium`) need the
  Playwright Chromium browser; it is provisioned by the startup update script.
  Only Chromium is installed, so `test:browser:firefox` / `:webkit` need their
  browsers added first (`pnpm exec playwright install firefox webkit`).
- The runnable demo app is `playground`: `pnpm dev:playground` serves it at
  `http://localhost:5173/` (Vite). `apps/docs` (`pnpm dev:docs`) and
  `examples/basic` (`pnpm dev:example-basic`) are the other runnable targets;
  there is no backend, database, or env/secret to configure.
- `pnpm install` prints an "Ignored build scripts: esbuild" warning. It is
  benign here — builds, Vite, and tests all work without approving it.

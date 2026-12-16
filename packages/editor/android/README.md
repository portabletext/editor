# Android device tests

Types on real Gboard in an Android emulator into a test page built from the workspace editor, and checks what the editor ended up with. The typing, its retries and its time bounds come from `thumbjar`, see [its README](https://github.com/portabletext/thumbjar#readme).

`vitest.config.ts` excludes `android/` from the editor's normal Vitest projects, and the tests run through their own config, `vitest.android.config.ts`. `test:unit` separately runs `test:android:unit`, the suite that checks `tests/ja.test.ts` against fake typing results, and never any device work.

## What runs in CI

The workflow `.github/workflows/android-ime.yml` runs one job per device test file in its matrix, each on its own freshly booted API 36 emulator with the Play Store image, prepared for the keyboard in the file's row:

1. `tests/ja.test.ts`: Gboard's Japanese QWERTY (romaji) layout, where `kyou` composes きょう and the test commits it by tapping the 今日 candidate. This is where composition bugs show.
2. `tests/en.test.ts`: plain English typing, where Gboard commits each letter as it goes.
3. `tests/ja.enter.test.ts` and `tests/en.enter.test.ts`: Enter in the editor on each keyboard, see below.
4. `tests/en.insert.break.test.ts` and `tests/en.insert.text.test.ts`: the existing `insert.break.feature` and `insert.text.feature` scenarios, one device test file per feature file, run through the page's actions with the editor's state read as textspec after each step. Known differences between the device and the feature are listed by scenario, boundary and the exact state the device produces in `en.insert.break.test.ts`, and any other state at those boundaries fails the file.

`tests/ja.test.ts` and `tests/en.test.ts` have three tests each:

1. A plain `contenteditable` with no editor, mounted with `.page('mount', 'plain')`, as the control.
2. The editor with one empty block, mounted with `.page('mount', 'editor')`.
3. The editor with one block that already holds `x`, mounted and then given its text with `.page('load', 'x')`.

The two Enter files have two tests each. One starts with `- ` in the block and taps Enter. The other starts empty, types `- ` on the symbol layout with `.thumb.type('- ')`, and then taps Enter. Each asserts the field's text, and each step's status, text, selection, focus and count of `insertParagraph` `beforeinput` events.

`tests/en-textarea.test.ts` types `kyou` twice on English Gboard into a plain `textarea`, mounted with `.page('mount', 'textarea')`, and expects `Kyou kyou `. It is a control for `textarea` support in thumbjar, and CI never runs it, since the workflow's matrix has no row for it. Run it against a prepared device, see [Running it](#running-it).

`.github/workflows/thumbjar-ios.yml` runs `tests/en.test.ts` and `tests/ja.test.ts` on an iOS Simulator the same way, one job per file. It is not a required check. On iOS the editor leaves the first word of an empty block lowercase, so the empty-block test in `tests/en.test.ts` is `test.fails` there. `vitest.ios.config.ts` provides `editorDevice: 'ios'` to pick that, and `vitest.android.config.ts` provides `'android'`.

Every pull request starts the Android workflow. The emulator jobs run only when the pull request touches the editor's input handling, this directory or the editor's `package.json`, where the `thumbjar` version is set, and otherwise the `Android IME` check passes without them. It also runs every night against `main`, and on demand. Version Packages pull requests from this repository, whose head branch is `changeset-release/main` or `changeset-release/next`, skip the emulator and pass.

The empty-block test in `tests/ja.test.ts` covers a bug the editor has had: Gboard restarted the composition after the first character typed in an empty block, left that character behind as a full-width `ｋ` and converted the first word without it, as `ｋ用今日`.

## The test page

`page/index.html` is the one page every test opens, built with Vite from the workspace editor by `pnpm build:android`. It shows one field at a time, an empty editor to begin with, and a test picks another with the `mount` action:

1. `editor`: the editor with one block, `PortableTextEditable`.
2. `plain`: a plain `contenteditable`.
3. `textarea`: a plain `textarea`.
4. `gherkin`: the editor with the schema of the feature files, and the actions `state`, `focus`, `before`, `after`, `selection`, `select`, `all`, `insert`, `undo` and `redo` that `scripts/gherkin.ts` drives.

`mount` disconnects the current field from the jar, mounts the new one, focuses it and resolves once it has connected. The `editor` field also has a `load` action that mounts the editor with a block holding the given text and the caret after it.

A test starts its chain with `.page('mount', ...)`, so the mount is the first step of its run. The steps a test asserts on come after it, and its assertions skip `page` steps.

## Reading a run

Each job sets up the host with `thumbjar setup android --with-kvm`, runs its file with `thumbjar run`, which boots the emulator, prepares Gboard for the row's keyboard, serves the page and retries once on a fresh emulator after an infrastructure failure, and uploads the diagnostics. See [CI on GitHub Actions](https://github.com/portabletext/thumbjar/blob/main/docs/ci.md) for the retry and the step caps.

A job goes red when a device prep step failed, or a test failed, including a test whose editor assertion did not hold, or when the emulator never booted, adb lost the device or Gboard's setup or Japanese dictionary failed on the retry too. A red job turns the `Android IME` check red, and the `main` ruleset requires that check, so the pull request cannot merge until a rerun passes.

1. A `PREP FAILED: <step>` line means the device was never ready and no test ran. `phases.log` and, for Japanese, `ja-setup.log` and `ja-dictionary.log` show where it stopped.
2. A failed run that `thumbjar run` retried, or a failed retry, names its reason in the run's log. Say nothing about the editor from either.
3. Otherwise Vitest's output lists each test. A failed assertion shows the expected and actual values, and the `github-actions` reporter annotates the test file. `thumbjar run` writes the outcome of every test to the job summary. A driver fault that the driver retried prints a `Driver fault in <test>` line.

Each job uploads an `android-ime-<file>-api36-<attempt>` artifact, `android-ime-ja-api36-1` for `tests/ja.test.ts`, from `out/`. Start with `verdict.json`, which lists every test with its outcome, reason and artifacts. `timing.txt`, `phases.log`, `vitest.log`, `logcat.txt` and `diagnose.txt` show the run around it, and each test's folder under `out/<keyboard>/` holds the page's state after each step as JSON, screenshots and Gboard accessibility dumps. The iOS job uploads `thumbjar-ios-<lang>`, which also holds `sim.txt` and `appium.log`.

English prep first types `hello` and Space into the test page, opened with `thumbjar=english-warmup` added to its address, so Chrome and Gboard are past their first use before tests start. The page's empty editor takes that input. Prep accepts "Hello", ignoring case, with a space, a non-breaking space or nothing after it, then closes Chrome. Wrong text is retried. Prep fails after three attempts. Each outcome goes to `en-warmup.jsonl` and `en-warmup.log`. Count warm-up retries alongside first-test failures when re-measuring cold drops.

### Time budget

`thumbjar run` bounds the device prep, every `jar(context)` run and the whole command: it stops itself after 195 minutes, retry included, and logs `RUN TIMED OUT`. The workflow's `timeout-minutes` are backstops above those bounds.

| Step               | Android | iOS |
| ------------------ | ------- | --- |
| `thumbjar setup`   | 128     | 117 |
| `thumbjar run`     | 200     | 200 |
| Upload             | 5       | 5   |
| Steps before setup | 27      | 29  |
| Job                | 360     | 351 |

Every step has a cap, and a job's cap is the sum of its steps' caps, so a hang in every step still leaves time for the upload. `scripts/budget.test.ts` keeps that so for both workflows.

## Running it

From the Actions tab, run the Android IME workflow on a branch with "Run workflow".

Locally, with an Android SDK, Node 24 and `/dev/kvm` or a host that runs the emulator:

```
pnpm install
pnpm exec turbo build --filter='@portabletext/editor...'
pnpm --filter @portabletext/editor build:android
cd packages/editor
pnpm exec thumbjar setup android
pnpm exec thumbjar run --device android --keyboard ja-JP --page android/dist/index.html -- pnpm exec vitest run --config vitest.android.config.ts --project ja-JP tests/ja.test.ts
```

`thumbjar setup` installs the emulator and the API 36 Play Store image once per host. `thumbjar run` boots the emulator, prepares Gboard for `--keyboard`, serves `android/dist/` on port 8765, runs the command it is given and writes everything to `out/`. The Vitest project names the keyboard, `en-US` or `ja-JP`, and has to match `--keyboard`, or the run fails before any test and says which `thumbjar run` line to use. Run one keyboard per `thumbjar run`: `ja-JP` leaves Gboard on Japanese.

The same command runs the `textarea` control with `--keyboard en-US --project en-US tests/en-textarea.test.ts`.

Without an emulator, `pnpm test:android:unit` runs `tests/ja.test.ts` against fake typing results and checks the workflow files, and `pnpm check:types` checks the tests and the page.

## Adding a test

Add the test to the file for its language. It calls `jar(context)` from `thumbjar/vitest` with the test's `context`, mounts its field, and asserts on what `.run()` returns. thumbjar's README describes each step and result. For example, to check that Japanese composition after a full-width prefix commits without a restarted composition, typing `sakura` and committing 桜:

```ts
test('Scenario: Typing sakura after full-width text', async (context) => {
  const run = await jar(context)
    .page('mount', 'editor')
    .page('load', 'あ')
    .thumb.keys('sakura')
    .pick('桜')
    .run()

  expect(run.text).toEqual('あ桜')
  expect(
    run.steps
      .filter((step) => step.type === 'compose')
      .map(
        (step) =>
          step.events.filter((event) => event.type === 'compositionstart')
            .length,
      ),
  ).toEqual([1])
})
```

A required candidate Gboard does not offer fails the step and rejects the run. Assert the exact converted text. Use `run.steps` for each step's events and `run.events` for the full event sequence, and count nested compositions by tracking `compositionstart` and `compositionend` in order. For data-driven cases, pass a list of steps to `.steps([...])`.

Then:

1. Run `pnpm --filter @portabletext/editor check:types`.
2. Run the workflow on your branch, or the local command above against an emulator, and check the new test's result.
3. If it fails on `main` because of a known bug, make it `test.fails` and describe the bug by its behavior in a comment inside the test.

A new test file needs its own row in the workflow's matrix, with the keyboard it types on, and an `include` pattern in `vitest.android.config.ts` that matches it. A new kind of field needs a component in `page/`, an entry in `main.tsx` and a call to `connectJar` from `thumbjar/page` through `useJar`.

## Files

1. `tests/ja.test.ts`, `tests/en.test.ts`, `tests/ja.enter.test.ts`, `tests/en.enter.test.ts`, `tests/en.insert.break.test.ts`, `tests/en.insert.text.test.ts`: the device tests CI runs. `tests/en-textarea.test.ts`: the `textarea` control, run by hand.
2. `page/`: the test page and its fields.
3. `scripts/gherkin.ts`: turns the feature files' steps into thumbjar steps and checks the editor state after each one.
4. `scripts/device-suites.test.ts` and `scripts/fixtures/`: run `tests/ja.test.ts` against fake typing results.
5. `scripts/budget.test.ts`: checks the workflow's matrix against the test files, and that every step has a cap that adds up to its job's.
6. `../vitest.android.config.ts`, `../vitest.ios.config.ts`: one project per keyboard from thumbjar's `jarProject`, and for Android the `android-unit` project.

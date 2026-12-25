import {randomBytes} from 'node:crypto'
import {isAbsolute, relative, sep} from 'node:path'
import {stripVTControlCharacters} from 'node:util'
import type {TestError} from 'vitest'
import type {
  Reporter,
  SerializedError,
  TestCase,
  TestModule,
  TestProject,
  TestRunEndReason,
  TestSpecification,
  Vitest,
} from 'vitest/node'
import {checkout} from './checkout.ts'
import {SessionWriter, storeDirectory} from './store.ts'

export default class EsperReporter implements Reporter {
  #writer?: SessionWriter
  #session = ''
  #root = ''
  #cycle = 0
  #recorded = new Set<string>()

  onInit(vitest: Vitest) {
    this.#guard(() => {
      this.#root = vitest.config.root
      this.#session = randomBytes(12).toString('hex')
      this.#cycle = 0
      this.#writer = new SessionWriter(
        storeDirectory(this.#root),
        this.#session,
      )
      vitest.provide('esper', {session: this.#session})
    })
  }

  onTestRunStart(specs: ReadonlyArray<TestSpecification>) {
    this.#guard(() => {
      this.#cycle++
      this.#recorded.clear()
      this.#writer?.write(this.#cycle, {
        type: 'start',
        ref: this.#reference(),
        modules: specs.map((spec) => [
          spec.project.name,
          relative(this.#root, spec.moduleId),
        ]),
        checkout: checkout(this.#root),
      })
      if (this.#writer) {
        process.stdout.write(`\nesper: recording ${this.#reference()}\n`)
      }
    })
  }

  onTestCaseResult(test: TestCase) {
    this.#guard(() => {
      const result = test.result()
      const diagnostic = test.diagnostic()
      const meta = test.meta().esper
      this.#writer?.write(this.#cycle, {
        type: 'case',
        id: test.id,
        project: test.project.name,
        module: test.module.relativeModuleId,
        name: test.fullName,
        state: result.state,
        errors: this.#errors(result.errors ?? [], test.project),
        retry: diagnostic?.retryCount ?? null,
        repeat: diagnostic?.repeatCount ?? null,
        windows: meta?.session === this.#session ? meta.windows : null,
        foreign: meta !== undefined && meta.session !== this.#session,
      })
      this.#recorded.add(test.id)
    })
  }

  onTestRunEnd(
    modules: ReadonlyArray<TestModule>,
    unhandled: ReadonlyArray<SerializedError>,
    reason: TestRunEndReason,
  ) {
    this.#guard(() => {
      if (!this.#writer) {
        return
      }
      const results = []
      for (const module of modules) {
        for (const test of module.children.allTests()) {
          if (!this.#recorded.has(test.id)) {
            this.onTestCaseResult(test)
          }
          results.push([test.id, test.result().state])
        }
      }
      if (!this.#writer) {
        return
      }
      this.#writer.write(this.#cycle, {
        type: 'end',
        reason,
        results,
        modules: modules.map((module) => ({
          project: module.project.name,
          module: module.relativeModuleId,
          state: module.state(),
          errors: this.#errors(
            [
              ...module.errors(),
              ...Array.from(module.children.allSuites(), (suite) =>
                suite.errors(),
              ).flat(),
            ],
            module.project,
          ),
        })),
        errors: this.#errors(unhandled),
        checkout: checkout(this.#root),
      })
      process.stdout.write(`\nesper: saved ${this.#reference()}\n`)
    })
  }

  #reference() {
    return `${this.#session}/${this.#cycle}`
  }

  #guard(record: () => void) {
    try {
      record()
    } catch (error) {
      this.#writer = undefined
      process.stderr.write(
        `esper: recording stopped (${this.#reference()}): ${String(error)}\n`,
      )
    }
  }

  #errors(
    errors: ReadonlyArray<TestError | SerializedError>,
    project?: TestProject,
  ) {
    return errors.map((error) => {
      let stacks = error.stacks ?? []
      try {
        if (project?.browser) {
          stacks = project.browser.parseErrorStacktrace(error)
        }
      } catch {}
      const diff = error['diff']
      return {
        name: typeof error.name === 'string' ? error.name : null,
        message: stripVTControlCharacters(String(error.message)),
        diff: typeof diff === 'string' ? stripVTControlCharacters(diff) : null,
        frames: stacks
          .filter(
            (frame) =>
              isAbsolute(frame.file) &&
              frame.file.startsWith(this.#root + sep) &&
              !frame.file.includes(`${sep}node_modules${sep}`),
          )
          .map(
            (frame) =>
              `${relative(this.#root, frame.file)}:${frame.line}:${frame.column}`,
          ),
      }
    })
  }
}

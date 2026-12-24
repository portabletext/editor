export default class FailureReporter {
  onTestCaseResult(test) {
    const result = test.result()
    if (result.state !== 'failed') {
      return
    }

    const project = test.project.name ? `|${test.project.name}| ` : ''
    const location = test.location
      ? `:${test.location.line}:${test.location.column}`
      : ''
    const title = `× ${project}${test.module.relativeModuleId}${location} > ${test.fullName}`
    const messages = result.errors.map((error) => error.message || error.name)
    console.error([title, ...messages.filter(Boolean)].join('\n  '))
  }

  onTestRunEnd(modules) {
    for (const module of modules) {
      for (const test of module.children.allTests()) {
        const {state} = test.result()
        if (state === 'passed' || state === 'failed') {
          return
        }
      }
    }

    console.warn(
      'No test cases passed or failed. The intended test was not verified.',
    )
  }
}

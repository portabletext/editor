import {beforeEach, inject, TestRunner, type TestContext} from 'vitest'
import type {Editor} from '../../editor'
import type {EditorContext} from '../../editor/editor-snapshot'
import type {ChangeEvent} from '../../editor/relay'

type Snapshot = {
  value: NonNullable<EditorContext['value']> | null
  selection: EditorContext['selection']
}
type ObservableEditor = {
  getSnapshot: () => {
    context: {
      value: EditorContext['value'] | undefined
      selection: EditorContext['selection']
    }
  }
  on: Editor['on']
}

type EditorRecord = {
  helper: 'createTestEditor' | 'createTestEditors'
  name: string
  seed: Snapshot | null
  final: Snapshot | null
  changes: Array<
    | Omit<Extract<ChangeEvent, {origin: 'local'}>, 'type'>
    | Omit<Extract<ChangeEvent, {origin: 'remote'}>, 'type'>
  >
  dropped: number
  problems: string[]
}

type Attempt = {
  retry: number | null
  repeat: number | null
  closed: boolean
  unsupported: boolean
  editors: EditorRecord[]
}

declare module 'vitest' {
  interface ProvidedContext {
    esper?: {session: string}
  }
  interface TaskMeta {
    esper?: {session: string; windows: Attempt[]}
  }
}

type Task = TestContext['task']
type Window = {task: Task; attempt: Attempt; dispose: Array<() => void>}

export function recordTestEditors() {
  const session = inject('esper')
  if (!session) {
    return
  }
  const recorder = createRecorder(session.session)
  beforeEach(({task, signal, onTestFinished}) => {
    const close = recorder.open(task, signal)
    onTestFinished(close)
  })
  return recorder.enter
}

export function createRecorder(session: string) {
  const active = new Set<Window>()
  return {
    open(task: Task, signal: AbortSignal) {
      const meta = (task.meta.esper ??= {session, windows: []})
      const attempt: Attempt = {
        retry: task.result?.retryCount ?? null,
        repeat: task.result?.repeatCount ?? null,
        closed: false,
        unsupported: Boolean(task.concurrent || active.size || signal.aborted),
        editors: [],
      }
      for (const window of active) {
        window.attempt.unsupported = true
      }
      meta.windows.push(attempt)
      const window: Window = {task, attempt, dispose: []}
      active.add(window)
      return () => {
        active.delete(window)
        attempt.closed = true
        if (signal.aborted) {
          // A timeout aborts the signal but cannot stop the attempt's work,
          // which can still create editors during the retry.
          attempt.unsupported = true
        }
        for (const dispose of window.dispose) {
          dispose()
        }
      }
    },
    enter(helper: EditorRecord['helper'], name: string) {
      const [window] = active
      if (!window || window.attempt.unsupported) {
        return
      }
      if (window.task !== TestRunner.getCurrentTest()) {
        window.attempt.unsupported = true
        return
      }
      const record: EditorRecord = {
        helper,
        name,
        seed: null,
        final: null,
        changes: [],
        dropped: 0,
        problems: [],
      }
      window.attempt.editors.push(record)
      return (editor: ObservableEditor) => observe(window, record, editor)
    },
  }
}

function observe(
  window: Window,
  record: EditorRecord,
  editor: ObservableEditor,
) {
  if (window.attempt.closed || window.attempt.unsupported) {
    return
  }
  function snapshot() {
    const {value, selection} = editor.getSnapshot().context
    return structuredClone({value: value ?? null, selection})
  }
  try {
    record.seed = snapshot()
    const subscription = editor.on('change', (event) => {
      if (window.attempt.closed || window.attempt.unsupported) {
        return
      }
      if (record.changes.length >= 1_000) {
        record.dropped++
        return
      }
      try {
        record.changes.push(
          structuredClone(
            event.origin === 'local'
              ? {
                  origin: event.origin,
                  operations: event.operations,
                  patches: event.patches,
                }
              : {origin: event.origin, operations: event.operations},
          ),
        )
      } catch {
        record.dropped++
      }
    })
    window.dispose.push(() => {
      try {
        record.final = snapshot()
      } catch {
        record.problems.push('final snapshot unavailable')
      }
      try {
        subscription.unsubscribe()
      } catch {
        record.problems.push('unsubscribe failed')
      }
    })
  } catch {
    record.problems.push('seed or subscription unavailable')
  }
}

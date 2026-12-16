import type {Editor} from '@portabletext/editor'
import {
  getBlockEndPoint,
  isEqualSelectionPoints,
} from '@portabletext/editor/utils'
import {createContext, useContext, useEffect} from 'react'
import {connectJar} from 'thumbjar/page'
import type {ConnectJarOptions, Json} from 'thumbjar/page'

export type PageHost = {
  /** Called once a field is connected, with the promise that it holds focus and its caret, so the action that mounted it can resolve. */
  connected: (focused: Promise<void>) => void
  /** Swaps the field for `kind`, starting from `text`, and resolves once the new field is connected. */
  mount: (kind: Json, text?: string) => Promise<void>
}

export const PageHostContext = createContext<PageHost | null>(null)

/** Resolves once `condition` holds, checking every frame, and rejects if it never does. */
function waitFor(
  condition: () => boolean,
  description: string,
  timeoutMs = 5000,
) {
  return new Promise<void>((resolve, reject) => {
    const deadline = performance.now() + timeoutMs
    const check = () => {
      if (condition()) {
        resolve()
      } else if (performance.now() > deadline) {
        reject(new Error(`Timed out waiting for ${description}`))
      } else {
        requestAnimationFrame(check)
      }
    }
    check()
  })
}

/** Focuses a plain field with the caret after its text, where the keyboard types. */
function focusAtEnd(field: HTMLElement) {
  field.focus()
  if (field instanceof HTMLTextAreaElement) {
    field.setSelectionRange(field.value.length, field.value.length)
  } else {
    getSelection()?.selectAllChildren(field)
    getSelection()?.collapseToEnd()
  }
  return waitFor(
    () => document.activeElement === field,
    'the field to take focus',
  )
}

/**
 * Focuses an editor with the caret at the end of its last block. Setting the DOM selection behind the
 * editor's back leaves it with no selection and the focus on `<body>`, so focus and the caret go
 * through the editor, and this waits for its snapshot to agree.
 */
export function focusEditorAtEnd(editor: Editor, focusable: HTMLElement) {
  return waitFor(() => {
    const {context} = editor.getSnapshot()
    const lastBlock = context.value.at(-1)
    if (!lastBlock) {
      return false
    }
    // Read from the live snapshot: the value the editor starts with is replaced once it has synced.
    const end = getBlockEndPoint({
      context,
      block: {node: lastBlock, path: [{_key: lastBlock._key}]},
    })
    const {selection} = context
    if (
      document.activeElement === focusable &&
      selection !== null &&
      isEqualSelectionPoints(selection.anchor, end) &&
      isEqualSelectionPoints(selection.focus, end)
    ) {
      return true
    }
    // Events sent before the editable has rendered are dropped, so send again until they take.
    if (document.activeElement === focusable) {
      editor.send({type: 'select', at: {anchor: end, focus: end}})
    } else {
      editor.send({type: 'focus'})
    }
    return false
  }, 'the editor to focus with the caret at the end')
}

/** Connects `field` to the jar with the page's `mount` action, and disconnects it when the field goes away. */
export function useJar(
  field: HTMLElement | null,
  options: Omit<ConnectJarOptions, 'field'>,
  takeFocus: (field: HTMLElement) => Promise<void> = focusAtEnd,
) {
  const host = useContext(PageHostContext)
  useEffect(() => {
    if (!host || !field) {
      return undefined
    }
    const disconnect = connectJar({
      ...options,
      field,
      actions: {
        ...options.actions,
        mount: (kind) => host.mount(kind),
      },
    })
    host.connected(takeFocus(field))
    return disconnect
    // The jar reads `options` through the field and the editor, so one connection per field is enough.
  }, [host, field])
}

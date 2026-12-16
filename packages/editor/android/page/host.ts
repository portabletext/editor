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
export function waitFor(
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

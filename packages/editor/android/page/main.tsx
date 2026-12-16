import {useCallback, useMemo, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {EditorField} from './editor-field'
import {GherkinField} from './gherkin-field'
import {PageHostContext} from './host'
import type {PageHost} from './host'
import {ContentEditableField, TextareaField} from './plain-field'

const kinds = ['editor', 'plain', 'textarea', 'gherkin'] as const
type Kind = (typeof kinds)[number]

/**
 * One field at a time, an empty editor to start with. The `mount` action swaps it: the old field
 * disconnects from the jar, the new one connects and takes focus with the caret at the end, and only then does the action resolve, so
 * the next step finds a connected field with the keyboard up.
 */
function App() {
  const [mounted, setMounted] = useState<{
    kind: Kind
    text: string
    generation: number
  }>({kind: 'editor', text: '', generation: 0})
  const waiting = useRef<{
    resolve: () => void
    reject: (error: unknown) => void
  } | null>(null)

  const mount = useCallback<PageHost['mount']>((kind, text = '') => {
    const next = kinds.find((candidate) => candidate === kind)
    if (next === undefined) {
      throw new Error(`mount requires one of ${kinds.join(', ')}`)
    }
    return new Promise<void>((resolve, reject) => {
      waiting.current = {resolve, reject}
      setMounted((current) => ({
        kind: next,
        text,
        generation: current.generation + 1,
      }))
    })
  }, [])

  const host = useMemo<PageHost>(
    () => ({
      mount,
      connected: (focused) => {
        const pending = waiting.current
        waiting.current = null
        // The default page connects with no action waiting, and nobody is listening for its focus.
        focused.then(pending?.resolve, pending?.reject)
      },
    }),
    [mount],
  )

  return (
    <PageHostContext value={host}>
      {mounted.kind === 'editor' ? (
        <EditorField key={mounted.generation} text={mounted.text} />
      ) : mounted.kind === 'gherkin' ? (
        <GherkinField key={mounted.generation} />
      ) : mounted.kind === 'plain' ? (
        <ContentEditableField key={mounted.generation} />
      ) : (
        <TextareaField key={mounted.generation} />
      )}
    </PageHostContext>
  )
}

createRoot(document.getElementById('root')!).render(<App />)

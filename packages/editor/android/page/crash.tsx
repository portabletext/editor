import {
  defineSchema,
  EditorProvider,
  PortableTextEditable,
  useEditor,
  useEditorSelector,
  type EditorSnapshot,
  type RangeDecoration,
} from '@portabletext/editor'
import {defineBehavior, raise} from '@portabletext/editor/behaviors'
import {BehaviorPlugin} from '@portabletext/editor/plugins'
import {getFocusTextBlock} from '@portabletext/editor/selectors'
import {
  blockOffsetsToSelection,
  getTextBlockText,
  isTextBlock,
} from '@portabletext/editor/utils'
import {createTestKeyGenerator} from '@portabletext/test'
import {useEffect, useMemo, type PropsWithChildren} from 'react'
import {createRoot} from 'react-dom/client'
import {recordInput} from 'thumbjar/page'

// A page for input that used to crash the editor on Android. `decorate` puts a range decoration over
// every occurrence of a word, so decorations appear and disappear while typing. `behavior=dissolve-on-break`
// deletes a block's `- ` on Enter instead of splitting it. Every error the page sees is in the state.

const schemaDefinition = defineSchema({styles: [{name: 'normal'}]})

const params = new URLSearchParams(location.search)
const prefix = params.get('prefix') ?? ''
const decorate = params.get('decorate') ?? ''
const behavior = params.get('behavior')

const keyGenerator = createTestKeyGenerator()

const initialValue = [
  {
    _type: 'block',
    _key: keyGenerator(),
    style: 'normal',
    markDefs: [],
    children: [{_type: 'span', _key: keyGenerator(), text: prefix, marks: []}],
  },
]

const errors: Array<string> = []

function recordError(error: unknown) {
  errors.push(
    error instanceof Error ? `${error.name}: ${error.message}` : String(error),
  )
}

window.addEventListener('error', (event) =>
  recordError(event.error ?? event.message),
)
window.addEventListener('unhandledrejection', (event) =>
  recordError(event.reason),
)

const dissolveOnBreak = defineBehavior({
  on: 'insert.break',
  guard: ({snapshot}) => {
    const focusTextBlock = getFocusTextBlock(snapshot)
    if (!focusTextBlock || getTextBlockText(focusTextBlock.node) !== '- ') {
      return false
    }
    const at = blockOffsetsToSelection({
      snapshot,
      offsets: {
        anchor: {path: focusTextBlock.path, offset: 0},
        focus: {path: focusTextBlock.path, offset: 2},
      },
    })
    return at ? {at} : false
  },
  actions: [(_, {at}) => [raise({type: 'delete.text', at})]],
})

function Probe() {
  const editor = useEditor()
  useEffect(() => {
    // A crash can leave the editor broken, so the state falls back to the last value read.
    let last: {value: unknown; selection: unknown; text: string} = {
      value: [],
      selection: null,
      text: '',
    }
    const read = () => {
      try {
        const {context} = editor.getSnapshot()
        last = {
          value: context.value,
          selection: context.selection,
          text: (context.value ?? [])
            .map((block) =>
              isTextBlock(context, block) ? getTextBlockText(block) : '',
            )
            .join('\n'),
        }
      } catch (error) {
        recordError(error)
      }
      return last
    }
    recordInput({
      getState: () => {
        const {value, selection} = read()
        return {value, selection, errors: [...errors]}
      },
      getText: () => read().text,
    })
  }, [editor])
  return null
}

function Editable() {
  const editor = useEditor()
  const value = useEditorSelector(editor, (snapshot) => snapshot.context.value)
  const decorations = useMemo(
    () => (decorate ? wordDecorations(editor.getSnapshot(), decorate) : []),
    // `value` changes with every edit, which is what recomputes the decorations.
    [editor, value],
  )
  return (
    <PortableTextEditable
      rangeDecorations={decorations}
      style={{border: '1px solid #888', minHeight: '3em', fontSize: 20}}
    />
  )
}

function App() {
  return (
    <EditorProvider
      initialConfig={{schemaDefinition, initialValue, keyGenerator}}
    >
      <Probe />
      <BehaviorPlugin
        behaviors={behavior === 'dissolve-on-break' ? [dissolveOnBreak] : []}
      />
      <Editable />
    </EditorProvider>
  )
}

/** A decoration over every occurrence of `word` in each text block. */
function wordDecorations(
  snapshot: EditorSnapshot,
  word: string,
): Array<RangeDecoration> {
  const decorations: Array<RangeDecoration> = []
  for (const block of snapshot.context.value) {
    if (!isTextBlock(snapshot.context, block)) {
      continue
    }
    const text = getTextBlockText(block)
    for (
      let offset = text.indexOf(word);
      offset !== -1;
      offset = text.indexOf(word, offset + word.length)
    ) {
      const selection = blockOffsetsToSelection({
        snapshot,
        offsets: {
          anchor: {path: [{_key: block._key}], offset},
          focus: {path: [{_key: block._key}], offset: offset + word.length},
        },
      })
      if (selection) {
        decorations.push({component: Highlight, selection})
      }
    }
  }
  return decorations
}

function Highlight(props: PropsWithChildren) {
  return <span style={{background: 'yellow'}}>{props.children}</span>
}

createRoot(document.getElementById('root')!, {
  onUncaughtError: recordError,
  onCaughtError: recordError,
}).render(<App />)

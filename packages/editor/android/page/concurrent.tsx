import {
  defineSchema,
  EditorProvider,
  PortableTextEditable,
  useEditor,
} from '@portabletext/editor'
import {getTextBlockText, isTextBlock} from '@portabletext/editor/utils'
import {diffMatchPatch} from '@portabletext/patches'
import {createTestKeyGenerator} from '@portabletext/test'
import {useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {recordInput} from 'thumbjar/page'

// A collaborator's text patch arrives while the user composes. The page's
// actions apply it as a remote patch to the first span.

const schemaDefinition = defineSchema({styles: [{name: 'normal'}]})

const params = new URLSearchParams(location.search)
const prefix = params.get('prefix') ?? ''

const keyGenerator = createTestKeyGenerator()
const blockKey = keyGenerator()
const spanKey = keyGenerator()
const spanPath = [{_key: blockKey}, 'children', {_key: spanKey}]

const initialValue = [
  {
    _type: 'block',
    _key: blockKey,
    style: 'normal',
    markDefs: [],
    children: [{_type: 'span', _key: spanKey, text: prefix, marks: []}],
  },
]

function Probe() {
  const editor = useEditor()
  useEffect(() => {
    const spanText = () => {
      const block = editor.getSnapshot().context.value?.[0] as any
      return (block?.children?.[0]?.text as string) ?? ''
    }
    const remote = async (next: (text: string) => string) => {
      const before = spanText()
      editor.send({
        type: 'apply',
        patches: [
          {
            ...diffMatchPatch(before, next(before), [...spanPath, 'text']),
            origin: 'remote',
          },
        ],
      })
      await rendered()
    }
    recordInput({
      getState: () => {
        const {context} = editor.getSnapshot()
        return {value: context.value, selection: context.selection}
      },
      getText: () => {
        const {context} = editor.getSnapshot()
        return (context.value ?? [])
          .map((block) =>
            isTextBlock(context, block) ? getTextBlockText(block) : '',
          )
          .join('\n')
      },
      actions: {
        async caret(args) {
          if (typeof args !== 'number') {
            throw new Error('caret requires an offset')
          }
          const at = {path: spanPath, offset: args}
          editor.send({type: 'select', at: {anchor: at, focus: at}})
          await rendered()
        },
        remoteInsertBefore: () => remote((text) => `X${text}`),
        remoteDeleteBefore: () => remote((text) => text.slice(1)),
        remoteAppend: () => remote((text) => `${text}!`),
      },
    })
  }, [editor])
  return null
}

function App() {
  return (
    <EditorProvider
      initialConfig={{schemaDefinition, initialValue, keyGenerator}}
    >
      <Probe />
      <PortableTextEditable
        style={{border: '1px solid #888', minHeight: '3em', fontSize: 20}}
      />
    </EditorProvider>
  )
}

function rendered(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

createRoot(document.getElementById('root')!).render(<App />)

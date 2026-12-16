import {
  defineSchema,
  EditorProvider,
  PortableTextEditable,
  useEditor,
} from '@portabletext/editor'
import {
  getBlockEndPoint,
  getTextBlockText,
  isEqualSelectionPoints,
  isTextBlock,
} from '@portabletext/editor/utils'
import {createTestKeyGenerator} from '@portabletext/test'
import {useContext, useState} from 'react'
import {PageHostContext, useJar, waitFor} from './host'
import {toJson} from './to-json'

const schemaDefinition = defineSchema({styles: [{name: 'normal'}]})

const keyGenerator = createTestKeyGenerator()

export function EditorField({text}: {text: string}) {
  const [initialValue] = useState(() => [
    {
      _type: 'block',
      _key: keyGenerator(),
      style: 'normal',
      markDefs: [],
      children: [{_type: 'span', _key: keyGenerator(), text, marks: []}],
    },
  ])
  return (
    <EditorProvider
      initialConfig={{schemaDefinition, initialValue, keyGenerator}}
    >
      <Editable />
    </EditorProvider>
  )
}

function Editable() {
  const host = useContext(PageHostContext)
  const editor = useEditor()
  const [field, setField] = useState<HTMLDivElement | null>(null)
  useJar(
    field,
    {
      getState: () => {
        const {context} = editor.getSnapshot()
        return toJson({value: context.value, selection: context.selection})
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
        // The editor starts from its initial value, so loading text mounts a fresh editor that holds it.
        load(text) {
          if (typeof text !== 'string') {
            throw new Error('load requires text')
          }
          return host!.mount('editor', text)
        },
      },
    },
    // Setting the DOM selection behind the editor's back leaves it with no selection and the focus on
    // `<body>`, so focus and the caret go through the editor and the mount waits for its snapshot to agree.
    async (focusable) => {
      await waitFor(() => {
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
    },
  )
  return (
    <PortableTextEditable
      ref={setField}
      style={{border: '1px solid #888', minHeight: '3em', fontSize: 20}}
    />
  )
}

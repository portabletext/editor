import {
  defineSchema,
  EditorProvider,
  PortableTextEditable,
  useEditor,
} from '@portabletext/editor'
import {getTextBlockText, isTextBlock} from '@portabletext/editor/utils'
import {createTestKeyGenerator} from '@portabletext/test'
import {useContext, useState} from 'react'
import {focusEditorAtEnd, PageHostContext, useJar} from './host'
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
    (focusable) => focusEditorAtEnd(editor, focusable),
  )
  return (
    <PortableTextEditable
      ref={setField}
      style={{border: '1px solid #888', minHeight: '3em', fontSize: 20}}
    />
  )
}

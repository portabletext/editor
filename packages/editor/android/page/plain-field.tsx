import {useState} from 'react'
import {useJar} from './host'

const style = {border: '1px solid #888', minHeight: '3em', fontSize: 20}

export function ContentEditableField() {
  const [field, setField] = useState<HTMLDivElement | null>(null)
  useJar(field, {getText: () => field?.textContent ?? null})
  return <div ref={setField} contentEditable style={style} />
}

export function TextareaField() {
  const [field, setField] = useState<HTMLTextAreaElement | null>(null)
  useJar(field, {getText: () => field?.value ?? null})
  // Uncontrolled: a `value` prop written back on each input restarts Gboard's composition.
  return <textarea ref={setField} style={style} />
}

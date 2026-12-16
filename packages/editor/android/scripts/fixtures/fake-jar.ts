import type {Jar, Keys, Run, Step, Thumb} from 'thumbjar'

/**
 * A `jar(context)` that answers without a device: each `.keys` word appends the next of `words` to the
 * text the last `load` put in the field, and records a composition when `composes` is set.
 */
export function fakeJar({
  words,
  composes,
}: {
  words: string[]
  composes: boolean
}): Jar {
  const steps: Step[] = []
  const chain: Jar & Keys & Thumb = {
    page: (name, args) => {
      steps.push(
        args === undefined ? {type: 'page', name} : {type: 'page', name, args},
      )
      return chain
    },
    get thumb() {
      return chain
    },
    steps: (list) => {
      steps.push(...list)
      return chain
    },
    keys: (letters) => {
      steps.push({type: 'compose', letters, commit: 'none'})
      return chain
    },
    pick: () => chain,
    space: () => chain,
    type: (text) => {
      steps.push({type: 'type', text})
      return chain
    },
    enter: () => {
      steps.push({type: 'enter'})
      return chain
    },
    backspace: () => chain,
    run: () => Promise.resolve(answer(steps, words, composes)),
  }
  return chain
}

function answer(steps: Step[], words: string[], composes: boolean): Run {
  let text = ''
  let composed = 0
  const records: Run['steps'] = steps.map((step) => {
    const isWord = step.type === 'compose'
    if (step.type === 'page' && step.name === 'load') {
      text = String(step.args)
    }
    if (isWord) {
      text += words[composed++] ?? ''
    }
    return {
      type: step.type,
      status: 'done',
      textAfter: text,
      selectionAfter: null,
      focusedAfter: true,
      events:
        isWord && composes
          ? [{type: 'compositionstart'}, {type: 'compositionend'}]
          : [],
      keys: [],
    }
  })
  return {
    text,
    selection: null,
    steps: records,
    events: records.flatMap((record) => record.events),
  }
}

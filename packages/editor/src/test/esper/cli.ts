import {resolve} from 'node:path'
import {stripVTControlCharacters} from 'node:util'
import {compare, read, show} from './read.ts'
import {readCycle, storeDirectory} from './store.ts'

try {
  const [command, first, second, extra] = process.argv.slice(2)
  if (
    !first ||
    extra !== undefined ||
    !(command === 'show' || (command === 'compare' && second))
  ) {
    throw new Error(
      'usage: compare <session/cycle> <session/cycle> | show <session/cycle> [name]',
    )
  }
  const store = storeDirectory(resolve(import.meta.dirname, '../../..'))
  const load = (ref: string) => read(ref, readCycle(store, ref))
  const output =
    command === 'compare' && second
      ? compare(load(first), load(second))
      : show(load(first), second)
  process.stdout.write(`${stripVTControlCharacters(output)}\n`)
} catch (error) {
  console.error(`esper: ${stripVTControlCharacters(String(error))}`)
  process.exitCode = 1
}

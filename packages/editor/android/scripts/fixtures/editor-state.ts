import {compileSchema} from '@portabletext/schema'
import {
  createTestKeyGenerator,
  fromTextspec,
  selectionFromTextspec,
} from '@portabletext/test'
import {gherkinSchemaDefinition} from '../../../src/test/gherkin-schema.ts'
import {toJson} from '../../page/to-json.ts'

export function editorState(textspec: string) {
  const {blocks, selection} = parse(textspec)
  // The page sends its state as JSON, so the fixture holds the same plain data.
  return toJson({value: blocks, selection})
}

/** The blocks a textspec describes, as the editor holds them. */
export function editorBlocks(textspec: string) {
  return parse(textspec).blocks
}

function parse(textspec: string) {
  const context = {
    schema: compileSchema(gherkinSchemaDefinition),
    keyGenerator: createTestKeyGenerator(),
  }
  const {blocks} = fromTextspec(context, textspec)
  return {blocks, selection: selectionFromTextspec(context, textspec, blocks)}
}

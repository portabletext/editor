import type {Schema} from '@portabletext/schema'
import {
  compileContainers,
  type ContainerDeclaration,
} from '../src/schema/compile-containers'
import type {Containers} from '../src/schema/container-types'

/**
 * Stands in for the editor's `resolveContainers` test helper in suites
 * copied from the editor.
 */
export function resolveContainers(
  schema: Schema,
  containers: Iterable<ContainerDeclaration>,
): Containers {
  return compileContainers(schema, containers)
}

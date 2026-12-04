import {
  compileContainers,
  type ContainerDeclaration,
  type Containers,
  type Schema,
} from '@portabletext/schema'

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

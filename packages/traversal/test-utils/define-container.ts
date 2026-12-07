import type {ContainerDeclaration} from '../src/schema/compile-containers'

/**
 * Stands in for the editor's `defineContainer` in suites copied from the
 * editor. A container declaration accepts everything an editor container
 * registration holds, so the stand-in returns the declaration as it is.
 */
export function defineContainer(
  config: Omit<ContainerDeclaration, 'kind'>,
): ContainerDeclaration {
  return {kind: 'container', ...config}
}

export type Container = ContainerDeclaration

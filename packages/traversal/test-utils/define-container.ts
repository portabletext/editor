import type {
  BlockObjectDeclaration,
  ContainerDeclaration,
} from '../src/schema/compile-containers'

/**
 * Stands in for the editor's `defineContainer` in suites copied from the
 * editor, minus `render`.
 */
export function defineContainer(config: {
  type: string
  arrayField: string
  render?: unknown
  of?: ReadonlyArray<ContainerDeclaration | BlockObjectDeclaration>
}): ContainerDeclaration {
  const {render: _render, ...declaration} = config
  return {kind: 'container', ...declaration}
}

export type Container = ContainerDeclaration & {
  render?: (props: {children: unknown}) => unknown
}

import type {OfDefinition, Schema} from '@portabletext/schema'
import type {
  ChildArrayField,
  Containers,
  RegisteredBlockObject,
  RegisteredContainer,
} from './container-types'
import {isTextBlockType} from './is-text-block-type'
import {
  resolveContainerFieldResolution,
  type ContainerFieldFailure,
} from './resolve-container-field'

/**
 * Declares that objects of `type` hold child nodes in their `arrayField`.
 * Entries in `of` apply only to the children of this container, and take
 * precedence over a top-level declaration of the same type there.
 *
 * An editor container registration is a valid declaration as it is:
 * `render` and text block entries in `of` are accepted and ignored.
 *
 * @public
 */
export type ContainerDeclaration = {
  readonly kind: 'container'
  readonly type: string
  readonly arrayField: string
  readonly render?: unknown
  readonly of?: ReadonlyArray<
    ContainerDeclaration | TextBlockDeclaration | BlockObjectDeclaration
  >
}

/**
 * Declares, inside a container's `of`, that objects of `type` are block
 * objects among that container's children, even where a top-level
 * declaration makes `type` a container. An entry with type `'*'` is
 * accepted and ignored.
 *
 * @public
 */
export type BlockObjectDeclaration = {
  readonly kind: 'blockObject'
  readonly type: string
  readonly render?: unknown
}

/**
 * A text block entry in a container's `of`. Accepted so an editor
 * registration can be passed as it is, and ignored, since a text block
 * holds spans, not child nodes.
 *
 * @public
 */
export type TextBlockDeclaration = {
  readonly kind: 'textBlock'
  readonly type: string
  readonly render?: unknown
  readonly of?: ReadonlyArray<
    | SpanDeclaration
    | InlineObjectDeclaration
    | DecoratorDeclaration
    | AnnotationDeclaration
  >
}

/**
 * A span entry in a text block declaration's `of`. Ignored.
 *
 * @public
 */
export type SpanDeclaration = {
  readonly kind: 'span'
  readonly type: string
  readonly render?: unknown
}

/**
 * An inline object entry in a text block declaration's `of`. Ignored.
 *
 * @public
 */
export type InlineObjectDeclaration = {
  readonly kind: 'inlineObject'
  readonly type: string
  readonly render?: unknown
}

/**
 * A decorator entry in a text block declaration's `of`. Ignored.
 *
 * @public
 */
export type DecoratorDeclaration = {
  readonly kind: 'decorator'
  readonly type: string
  readonly render?: unknown
}

/**
 * An annotation entry in a text block declaration's `of`. Ignored.
 *
 * @public
 */
export type AnnotationDeclaration = {
  readonly kind: 'annotation'
  readonly type: string
  readonly render?: unknown
}

/**
 * Resolves container declarations against a schema into the `Containers`
 * a `TraversalSnapshot` carries.
 *
 * A declaration names an object type and the array field that holds its
 * child nodes. Nested declarations in `of` apply to the container's
 * children only, so the same type can hold its children in different
 * fields at different positions, and a `blockObject` entry makes a type
 * a block object at that position.
 *
 * A declaration whose type isn't in the schema, or whose field is missing,
 * isn't an array or holds only primitive values, is skipped with a
 * `console.warn`, along with the declarations nested inside it. A
 * `blockObject` entry whose type isn't in the schema is skipped with a
 * `console.warn`. When a top-level type is declared more than once, the
 * first declaration is kept and the later ones are skipped with a
 * `console.warn`.
 *
 * `render`, text block entries and `'*'` block object entries are accepted
 * and ignored, so an editor registration can be passed in as it is.
 *
 * @public
 */
export function compileContainers(
  schema: Schema,
  containers: Iterable<ContainerDeclaration>,
): Containers {
  const resolved = new Map<string, RegisteredContainer>()
  for (const container of containers) {
    if (resolved.has(container.type)) {
      console.warn(
        `compileContainers: type "${container.type}" is already declared. Declaration skipped.`,
      )
      continue
    }
    const config = resolveNestedContainer(schema, container, [])
    if (config) {
      resolved.set(container.type, config)
    }
  }
  return resolved
}

/**
 * Resolve a container declaration into a {@link RegisteredContainer},
 * resolving nested `of` entries to their own registrations (with resolved
 * `field`).
 *
 * `chain` is the list of ancestor type names (root-first) used to
 * produce a useful warning when a deeply-nested declaration is
 * unresolvable.
 */
function resolveNestedContainer(
  schema: Schema,
  container: ContainerDeclaration,
  chain: ReadonlyArray<string> = [],
  parentOf?: ReadonlyArray<OfDefinition>,
): RegisteredContainer | undefined {
  const resolution = resolveContainerFieldResolution(
    schema,
    container.type,
    container.arrayField,
    parentOf,
  )
  if ('failure' in resolution) {
    skipDeclaration(
      describeContainerFailure(resolution.failure, container),
      chain,
    )
    return undefined
  }
  const field = resolution.field
  const nextChain = [...chain, container.type]
  const resolvedOf = container.of
    ? container.of.flatMap<RegisteredContainer | RegisteredBlockObject>(
        (entry) => {
          if (entry.kind === 'container') {
            const resolved = resolveNestedContainer(
              schema,
              entry,
              nextChain,
              field.of,
            )
            return resolved ? [resolved] : []
          }
          if (entry.kind !== 'blockObject' || entry.type === '*') {
            return []
          }
          if (!isKnownLeafType(schema, field, entry.type)) {
            skipDeclaration(
              `type "${entry.type}" not found in the schema`,
              nextChain,
            )
            return []
          }
          return [{kind: 'blockObject', type: entry.type}]
        },
      )
    : undefined
  return {
    kind: 'container',
    type: container.type,
    field,
    ...(resolvedOf ? {of: resolvedOf} : {}),
  }
}

function skipDeclaration(problem: string, chain: ReadonlyArray<string>): void {
  const location =
    chain.length > 0
      ? ` (nested inside ${chain.map((type) => `"${type}"`).join(' inside ')})`
      : ''
  console.warn(`compileContainers: ${problem}${location}. Declaration skipped.`)
}

function isKnownLeafType(
  schema: Schema,
  field: ChildArrayField,
  type: string,
): boolean {
  return (
    isTextBlockType(schema, field.of, type) ||
    schema.blockObjects.some((blockObject) => blockObject.name === type) ||
    field.of.some((member) => (member.name ?? member.type) === type)
  )
}

function describeContainerFailure(
  failure: ContainerFieldFailure,
  container: ContainerDeclaration,
): string {
  switch (failure) {
    case 'text-block':
      return `type "${container.type}" is the text block type, which holds spans, not blocks`
    case 'unknown-type':
      return `type "${container.type}" not found in the schema`
    case 'field-missing':
      return `field "${container.arrayField}" not found on type "${container.type}"`
    case 'field-not-array':
      return `field "${container.arrayField}" on type "${container.type}" is not an array`
    case 'field-primitive-only':
      return `field "${container.arrayField}" on type "${container.type}" contains only primitive types and cannot hold block content`
  }
}

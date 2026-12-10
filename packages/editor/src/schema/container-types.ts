import type {
  RegisteredContainer,
  RegisteredPositional,
} from '@portabletext/traversal'
import type {ContainerConfig} from '../renderers/renderer.types'

export type ChildArrayField = RegisteredContainer['field']

/**
 * Public view of a registered span, surfaced inside a containing
 * `RegisteredContainer`'s `of` array as a positional
 * registration. The render function is engine-internal.
 *
 * @public
 */
export type RegisteredSpan = Extract<RegisteredPositional, {kind: 'span'}>

/**
 * Public view of a registered block object, surfaced inside a
 * containing `RegisteredContainer`'s `of` array as a positional
 * registration. The render function is engine-internal.
 *
 * @public
 */
export type RegisteredBlockObject = Extract<
  RegisteredPositional,
  {kind: 'blockObject'}
>

/**
 * Public view of a registered inline object, surfaced inside a
 * containing `RegisteredContainer`'s `of` array as a positional
 * registration. The render function is engine-internal.
 *
 * @public
 */
export type RegisteredInlineObject = Extract<
  RegisteredPositional,
  {kind: 'inlineObject'}
>

/**
 * Engine-internal map carrying the fully-resolved container
 * configurations - including render functions and positional `of`
 * overrides. Lives on `editor.containers` and is consulted by render
 * dispatch and engine-internal helpers.
 *
 * Not exposed on {@link EditorContext}.
 */
export type ResolvedContainers = Map<string, ContainerConfig>

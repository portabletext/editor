/**
 * Barrel re-export of the resolve-containers module. Split into
 * sibling files so bundlers tree-shake registration-time helpers
 * (`resolveContainerField`, `resolveContainers`,
 * `resolveNestedContainer`) out of subpath chunks that only consume
 * the runtime dispatch helpers (`resolveContainerAt`,
 * `resolveContainerByPath`).
 */

export type {
  Containers,
  RegisteredContainer,
  RegisteredPositional,
} from '@portabletext/traversal'
export type {
  ChildArrayField,
  RegisteredBlockObject,
  RegisteredInlineObject,
  RegisteredSpan,
  ResolvedContainers,
} from './container-types'
export {resolveContainerByPath} from './resolve-container-by-path'
export {
  resolveContainers,
  resolveContainersRich,
  resolveNestedContainer,
  resolveTextBlockConfig,
} from './resolve-containers-batch'

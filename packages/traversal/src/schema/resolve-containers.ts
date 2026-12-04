// Keep in sync with `packages/editor/src/schema/resolve-containers.ts`.
import type {RegisteredContainer} from '@portabletext/schema'

export type {
  Containers,
  RegisteredContainer,
  RegisteredPositional,
} from '@portabletext/schema'

export type ChildArrayField = RegisteredContainer['field']

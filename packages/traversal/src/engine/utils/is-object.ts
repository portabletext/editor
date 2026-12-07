// Keep in sync with `packages/editor/src/engine/utils/is-object.ts`.
export const isObject = (value: any) =>
  typeof value === 'object' && value !== null

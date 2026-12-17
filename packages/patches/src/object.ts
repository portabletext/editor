import type {JSONValue, Patch} from './types'

export function applyPatchToObject(
  value: {[key: string]: JSONValue},
  patch: Patch,
  applyPatch: (value: unknown, patch: Patch) => unknown,
): {[key: string]: JSONValue} | undefined {
  const nextValue = {...value}

  if (patch.path.length === 0) {
    // its directed to me
    if (patch.type === 'set') {
      if (
        typeof patch.value === 'object' &&
        patch.value !== null &&
        !Array.isArray(patch.value)
      ) {
        return patch.value
      }

      throw new Error('Cannot set value of an object to a non-object')
    }

    if (patch.type === 'setIfMissing') {
      if (
        typeof patch.value === 'object' &&
        patch.value !== null &&
        !Array.isArray(patch.value)
      ) {
        return value
      }

      throw new Error('Cannot setIfMissing value of an object to a non-object')
    }

    if (patch.type === 'unset') {
      return undefined
    }

    throw new Error(`Invalid object operation: ${patch.type}`)
  }

  // The patch is not directed to me
  const [head, ...tail] = patch.path

  if (typeof head !== 'string') {
    // Sanity leaves the document unchanged when a path names an array item
    // where an object field name belongs, as in `[0, 0]`.
    return nextValue
  }

  if (tail.length === 0 && patch.type === 'unset') {
    const {[head]: _, ...rest} = nextValue
    return rest
  }

  if ((!(head in nextValue) || nextValue[head] === null) && tail.length > 0) {
    // Sanity treats a field holding `null` as missing here. It creates the
    // missing field as an object when `set` or
    // `setIfMissing` goes through it and the rest of the path is field names.
    // A path that goes on into an array, or any other patch, leaves the object
    // unchanged.
    if (
      (patch.type === 'set' || patch.type === 'setIfMissing') &&
      tail.every((segment) => typeof segment === 'string')
    ) {
      nextValue[head] = applyPatch({}, {...patch, path: tail}) as JSONValue
    }

    return nextValue
  }

  nextValue[head] = applyPatch(nextValue[head], {
    ...patch,
    path: tail,
  }) as JSONValue

  return nextValue
}

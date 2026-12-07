// Keep in sync with `packages/editor/test-utils/build-index-map.ts`.
import {buildIndexMaps} from './build-index-maps'
import {IndexMap} from './index-map'
import {buildTestIndexMap} from './with-index-map'

export function buildIndexMap(
  schema: any,
  containers: any,
  value: any,
): Map<string, number> | undefined {
  return buildTestIndexMap(() => {
    const indexMap = new IndexMap()
    buildIndexMaps({schema, value, containers}, {indexMap})
    return indexMap
  })
}

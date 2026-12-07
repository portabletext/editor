import {buildIndexMaps} from '../src/internal-utils/build-index-maps'
import {IndexMap} from '../src/internal-utils/index-map'

export function buildIndexMap(
  schema: any,
  containers: any,
  value: any,
): Map<string, number> {
  const indexMap = new IndexMap()
  buildIndexMaps({schema, value, containers}, {indexMap})
  return indexMap
}

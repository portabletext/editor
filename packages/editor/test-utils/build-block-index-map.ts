import {BlockIndexMap} from '../src/internal-utils/block-index-map'
import {buildIndexMaps} from '../src/internal-utils/build-index-maps'

export function buildBlockIndexMap(
  schema: any,
  containers: any,
  value: any,
): Map<string, number> {
  const blockIndexMap = new BlockIndexMap()
  buildIndexMaps({schema, value, containers}, {blockIndexMap})
  return blockIndexMap
}

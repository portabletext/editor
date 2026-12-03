// Keep in sync with `packages/editor/test-utils/build-block-index-map.ts`.
import {BlockIndexMap} from './block-index-map'
import {buildIndexMaps} from './build-index-maps'
import {buildTestIndexMap} from './with-index-map'

export function buildBlockIndexMap(
  schema: any,
  containers: any,
  value: any,
): Map<string, number> | undefined {
  return buildTestIndexMap(() => {
    const blockIndexMap = new BlockIndexMap()
    buildIndexMaps({schema, value, containers}, {blockIndexMap})
    return blockIndexMap
  })
}

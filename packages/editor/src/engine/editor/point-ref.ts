import {toKeyedPoint} from '../../internal-utils/to-keyed-range'
import type {Editor} from '../interfaces/editor'
import type {Point} from '../interfaces/point'
import type {PointRef} from '../interfaces/point-ref'
import type {TextDirection} from '../types/types'

export function pointRef(
  editor: Editor,
  point: Point,
  options: {affinity?: TextDirection | null} = {},
): PointRef {
  const {affinity = 'forward'} = options
  const ref: PointRef = {
    current: toKeyedPoint(editor.snapshot, point),
    affinity,
    unref() {
      const {current} = ref
      const pointRefs = editor.pointRefs
      pointRefs.delete(ref)
      ref.current = null
      return current
    },
  }

  const refs = editor.pointRefs
  refs.add(ref)
  return ref
}

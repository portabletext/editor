import {pathEquals} from '@portabletext/traversal'
import type {Point} from '../interfaces/point'

export function pointEquals(point: Point, another: Point): boolean {
  return point.offset === another.offset && pathEquals(point.path, another.path)
}

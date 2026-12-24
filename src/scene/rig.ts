import { Quaternion, Vector3, type PerspectiveCamera } from 'three'
import { reducedMotion } from '@/lib/device'
import { clamp, damp } from '@/lib/math'
import { direct, view } from './director'
import type { Project } from './anchors'
import type { Spec } from './field'
import { stage } from './stage'

const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)
const q = new Quaternion()
const part = new Quaternion()
const ray = new Vector3()
const spot = new Vector3()
const rad = Math.PI / 180
let px = 0
let py = 0

/** Finds the place on the bars behind a point of the screen. Returns false, and leaves `at` alone, where there is none. */
export function aim(camera: PerspectiveCamera, x: number, y: number, at: { x: number; y: number }) {
  ray.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize()
  const plane = 0.6
  const d = (plane - camera.position.z) / ray.z
  if (d <= 0 || d >= 140 || view.curl >= 0.2) return false
  at.x = camera.position.x + ray.x * d
  at.y = camera.position.y + ray.y * d
  return true
}

/** Moves the camera to the current shot, with a little life from the pointer. */
export function moveCamera(camera: PerspectiveCamera, w: number, h: number, dt: number, f: Spec) {
  direct(dt, f)
  px = damp(px, reducedMotion ? 0 : stage.pointer.x * stage.pointer.active, 2.6, dt)
  py = damp(py, reducedMotion ? 0 : stage.pointer.y * stage.pointer.active, 2.6, dt)

  // From the front the pointer looks around the shape. On the table it turns it.
  const table = clamp(view.pitch / 60)
  const sway = view.sway * (1 - view.curl * 0.4)
  q.setFromAxisAngle(Z, (view.turn + px * 3.2 * sway * table * (1 - view.curl)) * rad)
  q.multiply(part.setFromAxisAngle(X, (view.pitch - py * 1.7 * sway * (1 + table)) * rad))
  q.multiply(part.setFromAxisAngle(Y, (view.yaw + px * 2.5 * sway * (1 - table * (1 - view.curl))) * rad))
  q.multiply(part.setFromAxisAngle(Z, clamp(stage.velocity * -0.02, -0.06, 0.06)))
  camera.quaternion.copy(q)
  camera.position.copy(view.at).add(ray.set(0, 0, view.dist).applyQuaternion(q))

  camera.fov = view.fov
  camera.aspect = w / Math.max(h, 1)
  camera.near = 0.2
  camera.far = 220
  // Shifts the picture so the shape sits beside the text, without bending perspective.
  camera.setViewOffset(w, h, (-view.frame[0] * w) / 2, (view.frame[1] * h) / 2, w, h)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()

  const { pointer, at } = stage
  const hit = aim(camera, pointer.x, pointer.y, at)
  at.on = damp(at.on, hit && pointer.active ? 1 : 0, 10, dt)
}

/** Tells the page where a place on the field appears on the screen. */
export const through = (camera: PerspectiveCamera): Project => (p) => {
  spot.set(p.x, p.y, p.z)
  const depth = spot.distanceTo(camera.position)
  spot.project(camera)
  p.set(spot.x, spot.y, spot.z)
  return depth
}

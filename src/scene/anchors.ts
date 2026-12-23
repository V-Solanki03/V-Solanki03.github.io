/**
 * Pins HTML to places on the field. Labels stay real text: selectable by
 * assistive tech, focusable, and sharp at any zoom.
 */
type Place = { x: number; y: number; z: number; set: (x: number, y: number, z: number) => void }
/**
 * Turns a place on the field into a place on the screen: x and y run from -1
 * to 1, and z is above 1 when it is out of view. Returns how far away it is.
 */
export type Project = (p: Place) => number

type Anchor = {
  el: HTMLElement
  /** Writes the place on the field. Return false to hide the element. */
  at: (out: Place) => boolean | void
  /** Moves the element. x and y are pixels, depth is distance from the camera. */
  place: (el: HTMLElement, x: number, y: number, depth: number) => void
}

const anchors = new Set<Anchor>()

export function pin(a: Anchor) {
  anchors.add(a)
  return () => {
    anchors.delete(a)
  }
}

const p: Place = {
  x: 0,
  y: 0,
  z: 0,
  set(x, y, z) {
    this.x = x
    this.y = y
    this.z = z
  },
}

export function updateAnchors(project: Project, w: number, h: number) {
  anchors.forEach((a) => {
    const show = a.at(p) !== false
    const depth = show ? project(p) : 0
    if (!show || p.z > 1) {
      if (a.el.style.visibility !== 'hidden') a.el.style.visibility = 'hidden'
      return
    }
    a.el.style.visibility = 'visible'
    a.place(a.el, (p.x * 0.5 + 0.5) * w, (-p.y * 0.5 + 0.5) * h, depth)
  })
}

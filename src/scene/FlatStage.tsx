import { useEffect, useRef } from 'react'
import { reducedMotion } from '@/lib/device'
import { clamp, damp, lerp, smooth } from '@/lib/math'
import { setState } from '@/lib/store'
import { updateAnchors } from './anchors'
import { direct, LIFT, view, watchLayout } from './director'
import { drive } from './drive'
import type { Spec } from './field'
import { PALETTE_W, paletteData, RAMP_W, rooms, TOP_SCALE } from './rooms'
import { prepareShapes } from './shapes'
import { bridge, stage } from './stage'

/**
 * The same field, springs and shapes on a plain 2D canvas, for computers
 * without WebGL or a graphics chip. Bars are seen from the front and pulled
 * upwards by their height, the way a pin-art toy looks from slightly above.
 */
/** Bars lower than this are drawn as part of the floor. */
const FLOOR = 0.2

const palette = paletteData()
const hex: string[] = []
/** Colour strings are reused: making thousands a frame is what would cost time. */
const css = (r: number, g: number, b: number) => {
  const k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
  return (hex[k] ??= `rgb(${(r >> 3) * 8.23},${(g >> 3) * 8.23},${(b >> 3) * 8.23})`)
}

export default function FlatStage() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const g = canvas.getContext('2d', { alpha: false })!
    /** The floor: one pixel for each bar, stretched over the screen. */
    const floor = document.createElement('canvas')
    const fg = floor.getContext('2d')!
    let image = fg.createImageData(1, 1)
    /** Plain colour laid over the bars where there is text to read. */
    const veil = document.createElement('canvas')
    const vg = veil.getContext('2d')!
    let cover = vg.createImageData(1, 1)
    let w = 1
    let h = 1
    let dpr = 1
    let raf = 0
    let last = performance.now()
    let time = 0
    let live = true
    let sun = 0.6
    /** How a step on the field appears on the screen, as of the last picture. */
    let perX = 1
    let perY = 1

    /** Finds the place on the bars behind a point of the screen. */
    const aim = (x: number, y: number, at: { x: number; y: number }) => {
      at.x = x / perX + view.at.x
      at.y = y / perY + view.at.y - 0.4 * LIFT * view.sway
    }

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      drive.fit(w / Math.max(1, h))
    }

    const c = [0, 0, 0]
    /** A room's colour at a height, 0 to 1. Rooms blend into each other. */
    const ramp = (room: number, u: number) => {
      const r0 = Math.floor(room)
      const f = room - r0
      const x = Math.round(clamp(u) * (RAMP_W - 1))
      const a = (r0 * PALETTE_W + x) * 4
      const b = f > 0.01 ? a + PALETTE_W * 4 : a
      for (let k = 0; k < 3; k++) c[k] = palette[a + k] + (palette[b + k] - palette[a + k]) * f
      return c
    }
    const top = (room: number) => (palette[(Math.round(room) * PALETTE_W + RAMP_W + 1) * 4 + 3] / 255) * TOP_SCALE
    const deepAt = (room: number) => (Math.round(room) * PALETTE_W + RAMP_W + 1) * 4
    const heatRow = rooms.length - 1

    /** Draws a picture of the field. Its edges stretch outwards where the screen shows more than the field. */
    const lay = (img: HTMLCanvasElement, f: Spec) => {
      const { width: a, height: b } = img
      const [x, y] = [-f.w / 2, -f.h / 2]
      if (view.dist < 1) {
        const far = f.w + f.h
        for (const [sx, dx] of [[0, x - far], [a - 1, x + f.w]]) {
          g.drawImage(img, sx, 0, 1, b, dx, y, far, f.h)
          g.drawImage(img, sx, 0, 1, 1, dx, y - far, far, far)
          g.drawImage(img, sx, b - 1, 1, 1, dx, y + f.h, far, far)
        }
        g.drawImage(img, 0, 0, a, 1, x, y - far, f.w, far)
        g.drawImage(img, 0, b - 1, a, 1, x, y + f.h, f.w, far)
      }
      g.drawImage(img, x, y, f.w, f.h)
    }

    const paint = () => {
      const { field } = drive
      const { spec: f, z, room, shade, around, n } = field
      const { cols, rows, pitch } = f
      if (floor.width !== cols || floor.height !== rows) {
        floor.width = cols
        floor.height = rows
        image = fg.createImageData(cols, rows)
        veil.width = cols
        veil.height = rows
        cover = vg.createImageData(cols, rows)
      }
      const px = image.data
      const vx = cover.data
      const [cx, cy, cw, ch, clear] = view.clear
      /** Colour of a bar at a height, in this light. */
      const shadeAt = (i: number, height: number, light: number) => {
        const r = room[i]
        // Heat vision reads low shapes on the full scale, as the 3D version does.
        const u = height / lerp(top(r), Math.max(top(r), 3.4), stage.heat)
        ramp(r, u)
        if (stage.heat > 0.01) {
          const [a, b, d] = c
          ramp(heatRow, u)
          c[0] = lerp(a, c[0], stage.heat)
          c[1] = lerp(b, c[1], stage.heat)
          c[2] = lerp(d, c[2], stage.heat)
        }
        const k = deepAt(stage.heat > 0.5 ? heatRow : r)
        for (let j = 0; j < 3; j++) c[j] = palette[k + j] + (c[j] - palette[k + j]) * light
      }
      const quietAt = (x: number, y: number) => {
        if (clear <= 0.01) return 0
        const dx = Math.max(Math.abs(x - cx) - cw, 0)
        const dy = Math.max(Math.abs(y - cy) - ch, 0)
        return clear * smooth(0.36, 0, Math.hypot(dx, dy))
      }
      const kx = (2 * view.dist) / f.vw
      const ky = (2 * view.dist) / f.vh
      const lift = LIFT * view.sway
      /** On the first screen the name stays whole and only the floor gives way. */
      const spare = clamp(1 - stage.t * 2)
      /** The tallest bar drawn over this place: its own, or one lower down whose top reaches up here. */
      const tallestAt = (i: number) => {
        let tall = z[i]
        for (let k = 1, j = i - cols; k < 5 && j >= 0; k++, j -= cols) if (z[j] * lift > (k - 0.5) * pitch) tall = Math.max(tall, z[j])
        return tall
      }
      for (let i = 0; i < n; i++) {
        const row = Math.floor(i / cols)
        const hollow = clamp(((around[i] - z[i]) * 0.42) / pitch)
        const lit = smooth(shade[i] - 0.05, shade[i] + 0.2, z[i])
        const light = clamp(lerp(0.62, 0.3, hollow) + sun * lit * 0.62)
        shadeAt(i, z[i], light)
        const k = ((rows - 1 - row) * cols + (i % cols)) * 4
        px[k] = c[0]
        px[k + 1] = c[1]
        px[k + 2] = c[2]
        px[k + 3] = 255
        ramp(stage.heat > 0.5 ? heatRow : room[i], 0)
        vx[k] = c[0]
        vx[k + 1] = c[1]
        vx[k + 2] = c[2]
        const quiet = quietAt(((i % cols) * pitch - f.w / 2 - view.at.x) * kx, (row * pitch - f.h / 2 - view.at.y) * ky)
        vx[k + 3] = 255 * quiet * (spare && quiet ? lerp(1, smooth(1.3, 0.3, tallestAt(i)), spare) : 1)
      }
      fg.putImageData(image, 0, 0)
      vg.putImageData(cover, 0, 0)

      // World units from here on, with y pointing down.
      const zoom = view.dist
      const unit = (h * dpr * zoom) / f.vh
      g.setTransform(unit, 0, 0, unit, canvas.width / 2 - view.at.x * unit, canvas.height / 2 + view.at.y * unit)
      g.imageSmoothingEnabled = false
      lay(floor, f)

      // The gaps between bars.
      const gap = pitch * 0.12
      const k = deepAt(stage.heat > 0.5 ? heatRow : room[(rows >> 1) * cols + (cols >> 1)])
      g.fillStyle = `rgba(${palette[k]},${palette[k + 1]},${palette[k + 2]},0.42)`
      const halfW = canvas.width / 2 / unit + pitch
      const halfH = canvas.height / 2 / unit + pitch
      const [midX, midY] = [view.at.x, -view.at.y]
      for (let x = Math.floor((midX - halfW + f.w / 2) / pitch); x * pitch - f.w / 2 < midX + halfW; x++) g.fillRect(x * pitch - f.w / 2 - gap / 2, midY - halfH, gap, halfH * 2)
      for (let y = Math.floor((midY - halfH + f.h / 2) / pitch); y * pitch - f.h / 2 < midY + halfH; y++) g.fillRect(midX - halfW, y * pitch - f.h / 2 - gap / 2, halfW * 2, gap)

      // Everything that stands up, back to front.
      const face = pitch - gap
      for (let r = rows - 1; r >= 0; r--) {
        const base = -((r + 1) * pitch - f.h / 2)
        for (let col = 0, i = r * cols; col < cols; col++, i++) {
          const height = z[i]
          if (height < FLOOR) continue
          const x = col * pitch - f.w / 2
          if (Math.abs(x - view.at.x) > halfW) continue
          const y = base - height * lift
          const front = r > 0 ? Math.max(z[i - cols], 0) : 0
          const drop = Math.max(0, height - front) * lift
          const d = deepAt(stage.heat > 0.5 ? heatRow : room[i])
          g.fillStyle = css(palette[d], palette[d + 1], palette[d + 2])
          g.fillRect(x, y, pitch, pitch + drop)
          if (drop > gap) {
            // The front of the bar, warmer towards the top.
            const split = Math.min(drop, height * lift * 0.5)
            shadeAt(i, height * 0.78, 0.62)
            g.fillStyle = css(c[0], c[1], c[2])
            g.fillRect(x + gap / 2, y + pitch - gap / 2, face, split)
            if (drop > split) {
              shadeAt(i, height * 0.36, 0.5)
              g.fillStyle = css(c[0], c[1], c[2])
              g.fillRect(x + gap / 2, y + pitch - gap / 2 + split, face, drop - split)
            }
          }
          const lit = smooth(shade[i] - 0.05, shade[i] + 0.2, height)
          shadeAt(i, height, clamp(0.6 + sun * lit * 0.62))
          g.fillStyle = css(c[0], c[1], c[2])
          g.fillRect(x + gap / 2, y + gap / 2, face, face)
        }
      }
      if (clear > 0.01) {
        g.imageSmoothingEnabled = true
        lay(veil, f)
      }
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      // The first frame can be stamped before this effect ran.
      const dt = clamp((now - last) / 1000, 0, 0.05)
      last = now
      if (!reducedMotion) time += dt
      const f = drive.field.spec
      direct(dt, f)
      if (stage.covered) return

      // Straight on, except for the opening, which starts close to the first bar.
      const g0 = stage.t < 0.5 ? smooth(0, 1, stage.gate) : 1
      // Where a shape stands above its text, it also steps back to clear it.
      const back = lerp(1 / view.fit, 1, view.front)
      view.dist = lerp(f.tall ? 3.2 : 2.7, back, Math.pow(g0, 1.3))
      const lifted = view.seatY - (view.frame[1] * f.vh) / 2 / view.dist
      view.at.x = 0
      view.at.y = lerp(0.75, lerp(lifted, 0, view.front), g0)
      view.curl = 0
      view.sway = lerp(1.1, 1, g0)
      sun = damp(sun, view.sun.z, 4, dt)
      perX = (2 * view.dist) / ((f.vh * w) / h)
      perY = (2 * view.dist) / f.vh
      const lift = LIFT * view.sway
      const { at, pointer } = stage
      aim(pointer.x, pointer.y, at)
      at.on = damp(at.on, pointer.active, 10, dt)

      drive.update(dt, time)
      paint()
      updateAnchors((p) => {
        p.set((p.x - view.at.x) * perX, (p.y + p.z * lift - view.at.y) * perY, 0)
        return 1
      }, w, h)
    }

    resize()
    void prepareShapes().then(() => {
      if (!live) return
      drive.refresh()
      raf = requestAnimationFrame(frame)
      setState({ sceneReady: true })
    })
    window.addEventListener('resize', resize)
    const unwatch = watchLayout()
    bridge.capture = () => canvas.toDataURL('image/jpeg', 0.92)
    const spot = { x: 0, y: 0 }
    bridge.play = (x, y, struck) => {
      aim(x, y, spot)
      drive.play(spot.x, spot.y, struck)
    }
    return () => {
      live = false
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      unwatch()
      bridge.capture = bridge.play = null
    }
  }, [])
  return <canvas ref={ref} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
}

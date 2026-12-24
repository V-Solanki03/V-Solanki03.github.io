import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Color, NoToneMapping, SRGBColorSpace, type PerspectiveCamera } from 'three'
import { maxDpr, pinnedQuality, tier } from '@/lib/device'
import { damp } from '@/lib/math'
import { getState, setState } from '@/lib/store'
import { updateAnchors } from './anchors'
import { Bars } from './Bars'
import { watchLayout } from './director'
import { drive } from './drive'
import { levelsFor, Pace } from './pace'
import { aim, moveCamera, through } from './rig'
import { rgb, rooms } from './rooms'
import { prepareShapes } from './shapes'
import { bridge, stage } from './stage'

const LEVELS = levelsFor(Math.max(1, Math.min(window.devicePixelRatio, maxDpr)), tier === 'high' ? 2 : tier === 'medium' ? 1 : 0)
const sky = [11, 15, 76]
const clear = new Color()
const spot = { x: 0, y: 0 }

/** Owns the frame: camera, bars, picture, then the page elements pinned to it. */
function Loop() {
  const { gl, scene, camera, size, setDpr } = useThree()
  const [grid, setGrid] = useState(() => ({ cols: drive.field.spec.cols, rows: drive.field.spec.rows }))
  const [ready, setReady] = useState(false)
  const [detail, setDetail] = useState(LEVELS[0].detail)
  const project = useMemo(() => through(camera as PerspectiveCamera), [camera])

  useEffect(() => {
    gl.toneMapping = NoToneMapping
    let live = true
    void prepareShapes().then(() => {
      if (!live) return
      drive.refresh()
      setReady(true)
    })
    bridge.capture = () => {
      gl.render(scene, camera)
      try {
        return gl.domElement.toDataURL('image/jpeg', 0.94)
      } catch {
        return null
      }
    }
    bridge.play = (x, y, struck) => {
      if (aim(camera as PerspectiveCamera, x, y, spot)) drive.play(spot.x, spot.y, struck)
    }
    return () => {
      live = false
      bridge.capture = bridge.play = null
    }
  }, [gl, scene, camera])

  useEffect(() => {
    if (drive.fit(size.width / Math.max(1, size.height))) setGrid({ cols: drive.field.spec.cols, rows: drive.field.spec.rows })
  }, [size.width, size.height])

  useFrame(({ clock }, dt) => {
    const step = Math.min(dt, 0.05)
    moveCamera(camera as PerspectiveCamera, size.width, size.height, step, drive.field.spec)
    if (stage.covered) return
    drive.update(step, clock.elapsedTime)
    const want = rgb(rooms[getState().room].sky)
    for (let c = 0; c < 3; c++) sky[c] = damp(sky[c], want[c], 7, step)
    gl.setClearColor(clear.setRGB(sky[0] / 255, sky[1] / 255, sky[2] / 255, SRGBColorSpace), 1)
  }, -1)

  const pace = useRef(new Pace(LEVELS))
  const warm = useRef(0)
  useFrame((_, dt) => {
    if (stage.covered) return
    gl.render(scene, camera)
    updateAnchors(project, size.width, size.height)
    if (!ready) return
    if (warm.current < 3) {
      warm.current++
      if (warm.current === 3) setState({ sceneReady: true })
      return
    }
    if (pinnedQuality || document.hidden) return
    const p = pace.current
    const what = p.frame(dt)
    if (what === 'changed') {
      setDpr(p.levels[p.at].dpr)
      setDetail(p.levels[p.at].detail)
    }
    // Even at its lightest, 3D is too much here. The 2D scene is not.
    if (what === 'too slow') setState({ flat: true })
  }, 1)

  return <Bars key={`${grid.cols}x${grid.rows}`} cols={grid.cols} rows={grid.rows} detail={detail} />
}

/** The single canvas behind every section. */
export default function Stage() {
  useEffect(watchLayout, [])
  return (
    <Canvas
      dpr={[1, maxDpr]}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false }}
      camera={{ fov: 30, near: 0.2, far: 220, position: [0, 0, 30] }}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      aria-hidden="true"
    >
      <Loop />
    </Canvas>
  )
}

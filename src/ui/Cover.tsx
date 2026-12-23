import { useEffect, useRef } from 'react'
import { projects, type Project } from '@/content'
import { drawTile } from './Tile'

/** A project's real screenshot, or its drawing when none is published. With neither, its shape from the field. */
export function Cover({ project, index = 0 }: { project: Project; index?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!ref.current) return
    if (!project.drawing) return drawTile(ref.current, project.id, projects.indexOf(project), 48)
    let live = true
    void Promise.all([import('@/scene/covers'), document.fonts?.ready]).then(([m]) => {
      if (live && ref.current) m.drawCover(project.drawing!, ref.current)
    })
    return () => {
      live = false
    }
  }, [project])
  const img = project.images?.[index]
  if (img) return <img src={img.src} alt={img.alt} loading="lazy" decoding="async" />
  return <canvas ref={ref} width={1280} height={720} role="img" aria-label={project.drawing ? `Drawing of how ${project.name} works` : `Symbol for ${project.name}`} />
}

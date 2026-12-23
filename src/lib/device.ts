export type Tier = 'high' | 'medium' | 'low' | 'off'

const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search)

const query = (q: string) => typeof matchMedia !== 'undefined' && matchMedia(q).matches

export const reducedMotion = params.has('calm') || query('(prefers-reduced-motion: reduce)')
export const finePointer = query('(hover: hover) and (pointer: fine)')
/** Downloads and new windows are blocked in sandboxed previews. */
export const framed = typeof window !== 'undefined' && window.self !== window.top

/** False without WebGL 2, and also where it would run on the processor instead of a graphics chip. */
function canRender3D() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
    const about = gl?.getExtension('WEBGL_debug_renderer_info')
    const chip = String((gl && about && gl.getParameter(about.UNMASKED_RENDERER_WEBGL)) ?? '')
    const ok = !!gl && !/swiftshader|llvmpipe|softpipe|basic render|software/i.test(chip)
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return ok
  } catch {
    return false
  }
}

function detect(): Tier {
  const forced = params.get('tier') as Tier | null
  if (forced && ['high', 'medium', 'low', 'off'].includes(forced)) return forced
  if (!canRender3D()) return 'off'
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  const memory = nav.deviceMemory ?? 8
  const cores = nav.hardwareConcurrency ?? 8
  if (nav.connection?.saveData || memory <= 2 || cores <= 2) return 'low'
  if (!finePointer || memory <= 4 || cores <= 4) return 'medium'
  return 'high'
}

export const tier: Tier = detect()

/** Automated tests pin the quality so slow machines do not change the picture. */
export const pinnedQuality = params.has('tier')

export const maxDpr = tier === 'high' ? 1.75 : tier === 'medium' ? 1.5 : 1

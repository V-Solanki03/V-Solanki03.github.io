import { audio } from '@/audio/engine'
import { textTop } from '@/scene/director'
import { bridge, ripple, stage } from '@/scene/stage'
import { load, save } from './storage'
import { getState, setState } from './store'
import { toast } from './toast'

/** Things several parts of the site can trigger. */

export const OUTLIERS = ['about', 'journey', 'skills', 'results', 'contact'] as const

export function restoreFinds() {
  const saved = load<string[]>('outliers', []).filter((o) => (OUTLIERS as readonly string[]).includes(o))
  setState({ outliers: saved })
}

export function findOutlier(id: string) {
  const { outliers } = getState()
  if (outliers.includes(id)) return
  const next = [...outliers, id]
  setState({ outliers: next })
  save('outliers', next)
  audio.discover()
  if (stage.at.on > 0.2) ripple(stage.at.x, stage.at.y, 1.6)
  if (next.length < OUTLIERS.length) toast(`Outlier ${next.length} of ${OUTLIERS.length}. Good eye.`)
  else {
    setHeat(true)
    toast('All five outliers. You unlocked heat vision: turn it off and on at the top.')
  }
}

/** Shows every section in the full heat scale. */
export function setHeat(on: boolean) {
  stage.heatTarget = on ? 1 : 0
  setState({ heat: on })
}

/** Writes on the bars. `page` fades the page text out of the way. */
export function writeOnField(text: string, page = true, ms = 2800) {
  stage.word = text
  stage.wordUntil = text ? performance.now() + ms : 0
  if (text) document.documentElement.dataset.word = page ? 'page' : 'field'
  else delete document.documentElement.dataset.word
}

/** Takes a picture of the visitor's own shape: the map alone, with a line under it. */
export async function keepShape() {
  const url = bridge.capture?.()
  if (!url) {
    toast('The scene is still loading. Try again in a moment.')
    return
  }
  audio.pop()
  const shot = new Image()
  shot.src = url
  await shot.decode()
  // The map stands above the text, in the middle.
  const y = 0.04
  const h = (textTop.end ?? 0.6) - y
  const w = Math.min(1, (h * shot.height * 1.95) / shot.width)
  const x = (1 - w) / 2
  const c = document.createElement('canvas')
  const foot = 110
  c.width = 1600
  c.height = Math.round((1600 * h * shot.height) / (w * shot.width)) + foot
  const g = c.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(shot, x * shot.width, y * shot.height, w * shot.width, h * shot.height, 0, 0, c.width, c.height - foot)
  g.fillStyle = '#ffffff'
  g.fillRect(0, c.height - foot, c.width, foot)
  g.fillStyle = '#0b0d3a'
  g.textBaseline = 'middle'
  g.font = '600 38px "Instrument Sans Variable", sans-serif'
  g.fillText('My visit, as a heat map', 48, c.height - foot / 2)
  g.textAlign = 'right'
  g.font = '800 38px "Anybody Variable", sans-serif'
  g.fillText('Varun Solanki', c.width - 48, c.height - foot / 2)
  setState({ keepsake: c.toDataURL('image/jpeg', 0.92) })
}

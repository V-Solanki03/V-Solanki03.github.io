import { audio } from '@/audio/engine'
import { framed } from '@/lib/device'
import { setState, useApp } from '@/lib/store'
import { Action } from './Action'
import { Modal } from './Modal'

/** The visitor's own heat map, as a picture they can save. Made in lib/actions.ts. */
export function Keepsake() {
  const url = useApp((s) => s.keepsake)
  if (!url) return null
  const close = () => {
    audio.click()
    setState({ keepsake: null })
  }
  return (
    <Modal label="Your shape" onClose={close} className="keepsake">
      <button type="button" className="keepsake-back" aria-hidden="true" tabIndex={-1} onClick={close} />
      <figure>
        <img src={url} alt="Heat map of where you pointed during this visit" />
      </figure>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {framed ? <p className="body">Right-click or long-press to save it.</p> : <Action href={url} download="my-shape.jpg">Save picture</Action>}
        <Action quiet onClick={close}>Back to the page</Action>
      </div>
    </Modal>
  )
}

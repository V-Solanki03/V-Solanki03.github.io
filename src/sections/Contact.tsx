import { useEffect, useRef, useState, type FormEvent } from 'react'
import { audio } from '@/audio/engine'
import { site } from '@/config/site'
import { profile } from '@/content'
import { useRise } from '@/lib/motion'
import { ripple } from '@/scene/stage'
import { Action } from '@/ui/Action'
import { Headline } from '@/ui/Headline'
import { Outlier } from '@/ui/Outlier'

type Draft = { name: string; email: string; message: string }
const empty: Draft = { name: '', email: '', message: '' }
const KEY = 'vs.draft'

const readDraft = (): Draft => {
  try {
    return { ...empty, ...JSON.parse(sessionStorage.getItem(KEY) ?? '{}') }
  } catch {
    return empty
  }
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export function Contact() {
  const ref = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState<Draft>(readDraft)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  useRise(ref)
  const direct = Boolean(site.contact.formEndpoint)

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(draft))
    } catch {
      /* fine without it */
    }
  }, [draft])

  const field = (k: keyof Draft) => ({
    id: `contact-${k}`, name: k, value: draft[k],
    onChange: (e: { target: { value: string } }) => setDraft({ ...draft, [k]: e.target.value }),
  })
  const body = `${draft.message.trim()}\n\n${draft.name.trim()}\n${draft.email.trim()}`

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    audio.open()
    ripple(6, 0, 2.2, 40, 22)
    if (!direct) {
      const subject = `Hello from ${draft.name.trim()}`
      window.location.href = `mailto:${profile.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
      setStatus('Your email app should now be open with this message in it. Nothing is sent until you press send there. If it did not open, copy the message instead.')
      return
    }
    setBusy(true)
    setStatus('Sending…')
    try {
      const r = await fetch(site.contact.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(draft) })
      if (!r.ok) throw new Error(String(r.status))
      setStatus('Sent. I will reply by email.')
      setDraft(empty)
    } catch {
      setStatus(`That did not go through. Your message is still here. You can also write to ${profile.email}.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section id="contact" data-station="contact" className="contact" aria-labelledby="contact-title">
      <div ref={ref} className="wrap contact-grid">
        <div>
          <Headline id="contact-title" text="Got data that needs a shape?" className="h-xl" />
          <p data-rise className="body mt-5 max-w-[42ch]">Tell me what is messy. A CRM, a report nobody trusts, a job someone repeats every Monday. I would like to hear about it.</p>
          <div data-rise className="address">
            <a href={`mailto:${profile.email}`} data-cursor="link">{profile.email}</a>
            <button
              type="button" className="chip" data-cursor="link"
              onClick={async () => {
                audio.click()
                const ok = await copy(profile.email)
                setCopied(ok)
                if (ok) window.setTimeout(() => setCopied(false), 2200)
                else setStatus('Copying is blocked here. Select the address to copy it.')
              }}
            >
              {copied ? 'Copied' : 'Copy address'}
            </button>
          </div>
          <div data-rise className="mt-5 flex flex-wrap gap-3">
            <Action quiet href={profile.links.linkedin}>LinkedIn</Action>
            <Action quiet href={profile.links.github}>GitHub</Action>
            <Action quiet href={profile.links.kaggle}>Kaggle</Action>
          </div>
        </div>
        <form data-rise onSubmit={submit} className="letter">
          <label htmlFor="contact-name">Your name</label>
          <input {...field('name')} required autoComplete="name" />
          <label htmlFor="contact-email">Your email</label>
          <input {...field('email')} type="email" required autoComplete="email" />
          <label htmlFor="contact-message">What needs sorting out?</label>
          <textarea {...field('message')} required rows={4} />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Action type="submit" disabled={busy}>{direct ? 'Send message' : 'Open in email app'}</Action>
            {!direct && draft.message.trim() && (
              <Action quiet onClick={async () => setStatus((await copy(`To: ${profile.email}\n\n${body}`)) ? 'Message copied. Paste it into any email.' : 'Copying is blocked here. Select the text to copy it.')}>
                Copy message
              </Action>
            )}
          </div>
          <p className="status" role="status">{status}</p>
        </form>
      </div>
      <Outlier id="contact" at={['49.5%', '15%']} tall={['90%', '116px']} />
    </section>
  )
}

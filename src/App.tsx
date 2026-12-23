import { lazy, Suspense, useEffect } from 'react'
import { audio } from '@/audio/engine'
import { nav } from '@/config/site'
import { restoreFinds } from '@/lib/actions'
import { finePointer, reducedMotion, tier } from '@/lib/device'
import { lockScroll, scrollTo, ScrollTrigger, startScroll } from '@/lib/motion'
import { setState, useApp } from '@/lib/store'
import { paintPage } from '@/scene/rooms'
import { stage } from '@/scene/stage'
import { About } from '@/sections/About'
import { Contact } from '@/sections/Contact'
import { Ending } from '@/sections/Ending'
import { Gate } from '@/sections/Gate'
import { Hero } from '@/sections/Hero'
import { Journey } from '@/sections/Journey'
import { Play } from '@/sections/Play'
import { Projects } from '@/sections/Projects'
import { Results } from '@/sections/Results'
import { Skills } from '@/sections/Skills'
import { Cursor } from '@/ui/Cursor'
import { Keepsake } from '@/ui/Keepsake'
import { ProjectSheet } from '@/ui/ProjectSheet'
import { QueryPrompt } from '@/ui/QueryPrompt'
import { ScaleNav } from '@/ui/ScaleNav'
import { SceneBoundary } from '@/ui/SceneBoundary'
import { Toast } from '@/ui/Toast'
import { TopBar } from '@/ui/TopBar'
import { usePointer } from '@/ui/usePointer'
import { useTyping } from '@/ui/useTyping'

const FlatStage = lazy(() => import('@/scene/FlatStage'))
const Stage = lazy(() => import('@/scene/Stage'))

export function App() {
  const gate = useApp((s) => s.gate)
  const tone = useApp((s) => s.tone)
  const room = useApp((s) => s.room)
  const section = useApp((s) => s.section)
  const flat = useApp((s) => s.flat)
  useTyping()
  usePointer()

  useEffect(() => {
    restoreFinds()
    const root = document.documentElement
    root.dataset.tier = tier
    root.classList.toggle('has-cursor', finePointer && !reducedMotion)
    const stop = startScroll()
    // Late fonts change text height, so measure again once they are in.
    void document.fonts?.ready.then(() => ScrollTrigger.refresh())

    // A shared link such as #projects goes straight there.
    const id = location.hash.slice(1)
    if (nav.some((n) => n.id === id && n.id !== 'home')) {
      stage.gate = stage.reveal = 1
      setState({ gate: 'open' })
      requestAnimationFrame(() => {
        scrollTo(id, { immediate: true })
        stage.jump = true
      })
    } else {
      window.scrollTo(0, 0)
    }
    return stop
  }, [])

  useEffect(() => {
    if (flat) document.documentElement.dataset.tier = 'off'
  }, [flat])

  useEffect(() => lockScroll(gate !== 'open'), [gate])

  useEffect(() => paintPage(room), [room])
  useEffect(() => {
    document.documentElement.dataset.tone = tone
  }, [tone])

  useEffect(() => {
    if (gate !== 'open') return
    const i = nav.findIndex((n) => n.id === section)
    audio.travel(i / (nav.length - 1))
    try {
      history.replaceState(null, '', `#${section}`)
    } catch {
      /* sandboxed frames may refuse */
    }
  }, [section, gate])

  return (
    <>
      <div className="scene" aria-hidden="true">
        <SceneBoundary fallback={<Suspense fallback={null}><FlatStage /></Suspense>}>
          <Suspense fallback={null}>
            {flat ? <FlatStage /> : <Stage />}
          </Suspense>
        </SceneBoundary>
      </div>
      <div id="site" inert={gate === 'closed'}>
        <a className="skip" href="#projects" onClick={(e) => { e.preventDefault(); scrollTo('projects') }}>
          Skip to projects
        </a>
        <TopBar />
        <main>
          <Hero />
          <About />
          <Journey />
          <Skills />
          <Projects />
          <Results />
          <Play />
          <Contact />
          <Ending />
        </main>
        <ScaleNav />
      </div>
      <Gate />
      <ProjectSheet />
      <QueryPrompt />
      <Keepsake />
      <Toast />
      <Cursor />
    </>
  )
}

/**
 * End-to-end checks in a real browser. Build first, then:
 *   npm run build && npm run test:e2e
 * Pass part names to run some of them: npm run test:e2e -- nav game
 * Needs Playwright on the machine (npm i -D playwright && npx playwright install chromium).
 */
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { preview } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright')
const server = await preview({ preview: { port: 4199, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] })

let failed = 0
const ok = (what, pass, extra = '') => {
  if (!pass) failed++
  console.log(`${pass ? 'pass' : 'FAIL'}  ${what}${extra ? `  (${extra})` : ''}`)
}

async function open({ query = 'tier=low', hash = '', viewport = { width: 1280, height: 760 }, gate = true, before = [], ...ctx } = {}) {
  const context = await browser.newContext({ viewport, ...ctx })
  const page = await context.newPage()
  for (const script of before) await page.addInitScript(script)
  page.problems = []
  page.on('console', (m) => m.type() === 'error' && page.problems.push(m.text()))
  page.on('pageerror', (e) => page.problems.push(e.message))
  await page.goto(`${base}?${query}${hash}`)
  await page.waitForFunction(() => document.querySelector('main') && (!document.querySelector('.gate') || document.querySelector('.gate[data-ready]')), null, { timeout: 60_000 })
  if (gate && !hash) {
    await page.getByRole('button', { name: 'Press without sound' }).click()
    await page.waitForFunction(() => !document.querySelector('.gate'), null, { timeout: 40_000 })
  }
  return page
}
const settle = async (page) => {
  let last = -1
  for (let i = 0; i < 80; i++) {
    const y = await page.evaluate(() => Math.round(window.scrollY))
    if (y === last) return
    last = y
    await page.waitForTimeout(140)
  }
}
/** Scrolls to a share of the way through one section. */
const goTo = (page, id, share = 0.5) => page.evaluate(([s, k]) => {
  const r = document.querySelector(`[data-station="${s}"]`).getBoundingClientRect()
  window.scrollTo(0, r.top + scrollY + Math.max(0, r.height - innerHeight) * k)
}, [id, share])
/** Text that runs off the sides, under the top bar, or below the fold of a pinned screen. */
const cutOff = (page, id) => page.evaluate((id) => {
  const section = document.querySelector(`[data-station="${id}"]`)
  const stick = section.querySelector('.stick') ?? section
  const pinned = stick.classList.contains('stick') && getComputedStyle(stick).position === 'sticky'
  const bar = document.querySelector('.scale-bars').getBoundingClientRect()
  return [...stick.querySelectorAll('h1, h2:not(.sr-only), h3, p:not(.sr-only), li, .action')]
    .filter((e) => e.offsetParent && !e.closest('.fold') && getComputedStyle(e).position !== 'fixed')
    .map((e) => ({ t: e.textContent.slice(0, 24), r: e.getBoundingClientRect() }))
    .filter(({ r }) => r.width > 2 && r.height > 2 && (r.left < -1 || r.right > innerWidth + 1 || (pinned && (r.top < 44 || r.bottom > bar.top))))
    .map(({ t, r }) => `${t} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}]`)
}, id)
const stations = (page) => page.locator('[data-station]').evaluateAll((e) => e.map((x) => x.dataset.station))
/** Reads the name off the 2D version: where it starts, and how many separate letters its last line has. */
const lettering = (page) => page.evaluate(() => {
  const canvas = document.querySelector('.scene canvas')
  const { width, height } = canvas
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height)
  const pale = (x, y) => data[(y * width + x) * 4] > 190 && data[(y * width + x) * 4 + 1] > 170
  /** Groups neighbours, ignoring the hairlines between bars. */
  const runs = (length, gap, on) => {
    const out = []
    for (let i = 0; i < length; i++) if (on(i)) {
      const last = out.at(-1)
      if (last && i - last[1] <= gap) last[1] = i
      else out.push([i, i])
    }
    return out
  }
  const across = [...Array(width).keys()]
  const lines = runs(height, 9, (y) => across.some((x) => pale(x, y)))
  const [from, to] = lines.at(-1) ?? [0, 0]
  const down = [...Array(to - from + 1).keys()]
  const px = innerHeight / height
  return {
    top: Math.round((lines[0]?.[0] ?? 0) * px),
    bar: Math.round(document.querySelector('.sound .chip').getBoundingClientRect().bottom),
    letters: runs(width, 4, (x) => down.some((y) => pale(x, from + y))).length,
  }
})
/** Notes every sound that answers the visitor. The background is planned well ahead, so it is easy to leave out. */
const listen = () => {
  window.heard = []
  window.touched = 0
  const saw = (e) => { window.touched ||= e.timeStamp }
  for (const kind of ['pointerdown', 'pointermove', 'pointerrawupdate']) addEventListener(kind, saw, true)
  for (const source of [OscillatorNode, AudioBufferSourceNode]) {
    const { start } = source.prototype
    source.prototype.start = function (at = 0, ...rest) {
      const wait = Math.max(0, at - this.context.currentTime) * 1000
      if (wait < 60) window.heard.push({ at: performance.now() + wait, pitch: this.frequency?.value ?? 0 })
      return start.call(this, at, ...rest)
    }
  }
  window.echo = true
  const { disconnect } = AudioNode.prototype
  AudioNode.prototype.disconnect = function (...a) {
    if (this instanceof ConvolverNode) window.echo = false
    return disconnect.apply(this, a)
  }
}
/** A weak graphics chip: four pictures a second, while the page itself is free. */
const slowPictures = () => {
  const next = window.requestAnimationFrame
  window.requestAnimationFrame = (draw) => next(() => setTimeout(() => draw(performance.now()), 250))
}
/** A device that never gets round to playing. */
const noDevice = () => { AudioContext.prototype.resume = () => new Promise(() => {}) }
/** A device that needs two seconds for each second of sound. */
const weakDevice = () => {
  const { get } = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime')
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { get() { return get.call(this) / 2 } })
}
/** Does something to the page, and says how many milliseconds later it was heard. */
const heardAfter = async (page, act) => {
  await page.evaluate(() => { heard.length = touched = 0 })
  await act()
  return page.evaluate(() => Math.round((heard.find((h) => h.at >= touched - 1)?.at ?? NaN) - touched))
}
const clean = (page, where) => ok(`${where}: no console errors`, page.problems.length === 0, page.problems.slice(0, 3).join(' | '))

const parts = {
  async gate() {
    const page = await open({ gate: false })
    ok('gate: site is out of reach until it opens', await page.evaluate(() => document.getElementById('site').inert))
    ok('gate: nothing plays before a click', await page.locator('.sound .chip[aria-pressed="true"]').count() === 0)
    await page.getByRole('button', { name: 'Press with sound' }).click()
    await page.waitForFunction(() => !document.querySelector('.gate'), null, { timeout: 40_000 })
    const sound = page.locator('.sound .chip')
    ok('sound: on after opening with sound', (await sound.getAttribute('aria-pressed')) === 'true')
    await page.locator('#volume').fill('0.2')
    ok('sound: volume moves', (await page.locator('#volume').inputValue()) === '0.2')
    await sound.click()
    ok('sound: mutes', (await sound.getAttribute('aria-pressed')) === 'false')
    clean(page, 'gate')
    // The bar itself is the button people will try first.
    const bar = await open({ gate: false })
    await bar.locator('.gate-key').click()
    await bar.waitForFunction(() => !document.querySelector('.gate'), null, { timeout: 40_000 })
    ok('gate: pressing the bar opens it', true)
    ok('gate: and stays silent', (await bar.locator('.sound .chip').getAttribute('aria-pressed')) === 'false')
  },

  async sound() {
    const withSound = async ({ before = [], ...options } = {}) => {
      const page = await open({ query: 'tier=off', before: [listen, ...before], gate: false, ...options })
      const button = page.getByRole('button', { name: 'Press with sound' })
      await (options.hasTouch ? button.tap() : button.click())
      await page.waitForFunction(() => !document.querySelector('.gate'), null, { timeout: 40_000 })
      await page.waitForTimeout(1200)
      return page
    }
    const page = await withSound()
    /** The tap of a key is the only sound here without a pitch. */
    const taps = () => page.evaluate(() => heard.filter((h) => !h.pitch).length)
    const press = async (target, name) => {
      const box = await target.boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.waitForTimeout(500)
      const ms = await heardAfter(page, async () => {
        await page.mouse.down()
        await page.waitForTimeout(150)
        await page.mouse.up()
        await page.waitForTimeout(500)
      })
      ok(`sound: ${name} is heard once, as it goes down`, ms <= 50 && (await taps()) === 1, `${ms} ms, ${await taps()} taps`)
    }
    await press(page.locator('.hero .action').first(), 'a button')
    await press(page.locator('.scale a[href="#projects"]'), 'a link in the bar')
    await settle(page)
    await press(page.locator('#projects .tile').nth(3), 'a project')
    await page.evaluate(() => { heard.length = 0 })
    await page.locator('#projects .tile').nth(1).press('Enter')
    await page.waitForTimeout(200)
    ok('sound: and so is a key pressed from the keyboard', (await taps()) === 1, `${await taps()} taps`)
    ok('sound: keeps its echo', await page.evaluate(() => echo))
    clean(page, 'sound')

    const slow = await withSound({ before: [slowPictures] })
    const waits = []
    for (let i = 0; i < 7; i++) {
      waits.push(await heardAfter(slow, async () => {
        await slow.mouse.move(120 + ((i * 4) % 7) * 170, 300)
        await slow.waitForTimeout(300)
      }))
    }
    ok('sound: a bar is heard when the pointer gets there, not at the next picture', waits.every((w) => w <= 50), `${waits.join(' ')} ms`)

    const phone = await withSound({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const finger = await phone.context().newCDPSession(phone)
    const tap = await heardAfter(phone, async () => {
      await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 130, y: 330 }] })
      await phone.waitForTimeout(200)
      await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await phone.waitForTimeout(200)
    })
    ok('sound: a tap on the bars is heard at once', tap <= 50, `${tap} ms`)

    await Promise.all([
      (async () => {
        const deep = await withSound({ query: 'tier=low' })
        await deep.evaluate(() => { heard.length = 0 })
        for (let i = 0; i < 6; i++) {
          await deep.mouse.move(120 + i * 200, 300)
          await deep.waitForTimeout(350)
        }
        // Each note is followed by its overtones, which start with it.
        const notes = await deep.evaluate(() => heard.filter((h, i) => !i || h.at - heard[i - 1].at > 20).map((h) => Math.round(h.pitch)))
        ok('sound: the bars go from low to high in 3D too', notes.length >= 5 && notes.every((n, i) => !i || n > notes[i - 1]), `${notes.join(' ')} Hz`)
      })(),
      (async () => {
        const mute = await open({ query: 'tier=off', gate: false, before: [noDevice] })
        await mute.getByRole('button', { name: 'Press with sound' }).click()
        ok('sound: the opening does not wait for it', await mute.waitForFunction(() => !document.querySelector('.gate'), null, { timeout: 15_000 }).then(() => true, () => false))
      })(),
      (async () => {
        const weak = await withSound({ before: [weakDevice] })
        ok('sound: a device that cannot keep up gets less to play', await weak.waitForFunction(() => !echo, null, { timeout: 15_000 }).then(() => true, () => false))
      })(),
    ])
  },

  async nav() {
    const page = await open()
    for (const id of ['about', 'journey', 'skills', 'projects', 'results', 'play', 'contact', 'home']) {
      await page.evaluate((i) => document.querySelector(`.scale a[href="#${i}"]`).click(), id)
      await page.waitForTimeout(500)
      await settle(page)
      await page.waitForFunction((i) => document.querySelector('.scale a[aria-current]')?.getAttribute('href') === `#${i}`, id, { timeout: 8000 }).catch(() => {})
      const at = await page.evaluate(() => document.querySelector('.scale a[aria-current]')?.getAttribute('href'))
      ok(`nav: ${id}`, at === `#${id}`, at)
    }
    const deep = await open({ hash: '#projects' })
    await deep.waitForTimeout(1500)
    ok('nav: a #projects link skips the gate', await deep.evaluate(() => Math.abs(document.getElementById('projects').getBoundingClientRect().top) < 40))
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ok('layout: no sideways scroll', wide <= 0, `${wide}px`)
    clean(page, 'nav')
  },

  async projects() {
    const page = await open({ hash: '#projects' })
    await page.waitForTimeout(1800)
    const count = () => page.locator('#projects [aria-live]').textContent()
    const reach = (n) => page.waitForFunction((k) => document.querySelector('#projects [aria-live]').textContent === `Project ${k} of 8`, n, { timeout: 8000 }).catch(() => {})
    await page.keyboard.press('ArrowRight')
    await reach(2)
    ok('projects: arrow keys move on', (await count()) === 'Project 2 of 8', await count())
    await page.locator('.tile').nth(2).click()
    await reach(3)
    ok('projects: a tile jumps to its project', (await count()) === 'Project 3 of 8', await count())
    await settle(page)
    await page.waitForTimeout(1500)
    await page.locator('#shape-hit').click()
    const dialog = page.getByRole('dialog')
    await dialog.waitFor()
    await page.waitForTimeout(1500)
    ok('sheet: pressing the shape opens its project', (await dialog.getAttribute('aria-label')) === 'FPC-MS', await dialog.getAttribute('aria-label'))
    ok('sheet: links to its repository', (await dialog.getByRole('link', { name: 'View on GitHub' }).getAttribute('href')) === 'https://github.com/V-Solanki03/fpc-ms')
    for (let i = 0; i < 7; i++) {
      await dialog.getByRole('button', { name: /^Next:/ }).click()
      await page.waitForTimeout(250)
    }
    ok('sheet: next goes round all eight', (await dialog.getAttribute('aria-label')) === 'GitHub Scorer', await dialog.getAttribute('aria-label'))
    const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src))
    ok('sheet: every image loads', broken.length === 0, broken.join())
    for (let i = 0; i < 12; i++) await page.keyboard.press('Tab')
    ok('sheet: focus stays inside', await page.evaluate(() => !!document.activeElement.closest('.modal')))
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'detached' })
    ok('sheet: Escape closes it', true)
    await page.getByRole('button', { name: 'Open project' }).click()
    await dialog.waitFor()
    await dialog.getByRole('button', { name: 'Close project' }).click()
    await dialog.waitFor({ state: 'detached' })
    ok('sheet: opens from the button and closes from the corner', true)
    await page.evaluate(() => document.getElementById('play').scrollIntoView())
    await page.waitForTimeout(1500)
    ok('projects: leaves nothing clickable behind', await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight * 0.3)?.id !== 'shape-hit'))
    clean(page, 'projects')
  },

  async skills() {
    const page = await open({ hash: '#skills' })
    await page.waitForTimeout(1500)
    await page.getByRole('button', { name: 'Data engineering', exact: true }).click()
    ok('skills: a group opens', await page.getByRole('button', { name: /^Python/ }).isVisible())
    await page.waitForTimeout(700)
    await page.getByRole('button', { name: /^Streamlit/ }).click()
    ok('skills: a skill names its projects', (await page.locator('.used').textContent()).includes('ATS Resume Screener'))
    await page.locator('.used .inline-link').first().click()
    ok('skills: and links to them', (await page.getByRole('dialog').getAttribute('aria-label')) === 'ATS Resume Screener')
    clean(page, 'skills')
  },

  async console() {
    const page = await open()
    await page.keyboard.press('/')
    const input = page.locator('#query-input')
    await input.waitFor()
    await input.fill('select name from projects where tech like "%Gemini%"')
    await page.keyboard.press('Enter')
    ok('sql: runs a query', (await page.locator('.query-entry').first().locator('tbody tr').count()) === 2)
    await input.fill('drop table projects')
    await page.keyboard.press('Enter')
    ok('sql: explains an error', (await page.locator('.query-error').count()) === 1, await page.locator('.query-error').textContent())
    await page.keyboard.press('Escape')
    ok('sql: closes', (await input.count()) === 0)
    clean(page, 'console')
  },

  async typing() {
    const page = await open()
    const word = () => page.evaluate(() => document.documentElement.dataset.word)
    await page.keyboard.type('h')
    ok('typing: one stray letter does nothing', (await word()) === undefined)
    await page.keyboard.type('ello')
    ok('typing: a word goes up in the bars', (await word()) === 'page')
    await page.waitForFunction(() => document.documentElement.dataset.word === undefined, null, { timeout: 9000 })
    ok('typing: and the page comes back by itself', true)
    await page.locator('#slot').fill('Priya')
    ok('typing: the box on the first screen writes too', (await word()) === 'field')
    await page.locator('#slot').press('Escape')
    ok('typing: Escape puts the name back', (await word()) === undefined)
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    await settle(page)
    await page.waitForTimeout(1200)
    await page.getByRole('button', { name: 'Save it as a picture' }).click()
    const pic = page.locator('.keepsake img')
    await pic.waitFor({ timeout: 8000 })
    ok('ending: saves the visit as a picture', (await pic.getAttribute('src')).length > 20_000)
    await page.keyboard.press('Escape')
    await pic.waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Back to the start' }).click()
    await page.waitForTimeout(600)
    await settle(page)
    ok('ending: goes back to the start', (await page.evaluate(() => scrollY)) < 4)
    clean(page, 'typing')
  },

  async secrets() {
    const page = await open()
    for (const [id, station, share] of [['about', 'mess', 0.5], ['journey', 'faceprep', 0.5], ['skills', 'skills', 0.5], ['results', 'results', 0.3], ['contact', 'contact', 0]]) {
      await goTo(page, station, share)
      await settle(page)
      await page.waitForTimeout(500)
      const dot = page.locator(`[data-station="${station}"] .outlier`)
      await dot.click({ timeout: 6000 }).catch((e) => ok(`outlier ${id}`, false, e.message.split('\n').slice(0, 12).join(' ')))
    }
    ok('outliers: all five can be found', (await page.locator('.outlier[data-found]').count()) === 5)
    const heat = page.getByRole('button', { name: 'Heat vision' })
    ok('heat vision: turns on once they are found', (await heat.getAttribute('aria-pressed')) === 'true')
    await heat.click()
    ok('heat vision: and off again', (await heat.getAttribute('aria-pressed')) === 'false')
    await page.reload()
    await page.waitForFunction(() => document.querySelector('.outlier'))
    await page.waitForTimeout(400)
    ok('outliers: remembered on the next visit', (await page.locator('.outlier[data-found]').count()) === 5)
    clean(page, 'secrets')
  },

  async game() {
    const page = await open({ hash: '#play' })
    await page.waitForTimeout(1200)
    await page.getByRole('button', { name: /Play for/ }).click()
    await page.locator('.card').first().waitFor()
    const pairs = [...(await readFile('src/game/records.ts', 'utf8')).matchAll(/a: '([^']+)', b: '([^']+)'/g)].map((m) => [m[1], m[2]])
    const merged = () => page.locator('.hud p b').first().textContent().then(Number)
    const seconds = () => page.locator('.clock > span > span').first().textContent().then(Number)
    const left = () => page.locator('.card:not([data-gone])').allTextContents()
    const click = async (name) => page.locator('.card:not([data-gone])').filter({ hasText: new RegExp(`^${name.replace(/[.&()]/g, '\\$&')}$`) }).first().click({ timeout: 4000, force: true }) // cards drift, so they never count as still
    /** Two names that do not belong together. */
    const stranger = (names) => {
      const twin = pairs.find((p) => p.includes(names[0]))?.find((n) => n !== names[0])
      return [names[0], names.find((n) => n !== names[0] && n !== twin)]
    }
    await page.waitForTimeout(900)
    const before = await seconds()
    for (const n of stranger(await left())) await click(n)
    await page.waitForTimeout(100)
    const after = await seconds()
    ok('game: a wrong pair costs time', before - after >= 3, `${before} to ${after}`)
    ok('game: and merges nothing', (await merged()) === 0)
    for (let rounds = 0; rounds < 12; rounds++) {
      const names = await left()
      const pair = pairs.find((p) => names.includes(p[0]) && names.includes(p[1]))
      if (!pair) { await page.waitForTimeout(500); continue }
      const was = await merged()
      await click(pair[0])
      await click(pair[1])
      await page.waitForFunction((n) => Number(document.querySelector('.hud p b')?.textContent) > n, was, { timeout: 3000 }).catch(() => {})
      if ((await merged()) >= 5) break
      await page.waitForTimeout(150)
    }
    ok('game: pairs merge into the next wave', (await merged()) >= 5, `${await merged()} merged`)
    await page.keyboard.press('Escape')
    const t1 = await seconds()
    await page.waitForTimeout(1600)
    ok('game: pause stops the clock', t1 === (await seconds()))
    await page.locator('.play-panel').getByRole('button', { name: 'Resume' }).click()
    // Wrong pairs burn the rest of the clock, so this does not have to wait a full minute.
    const again = page.getByRole('button', { name: 'Play again' })
    for (let i = 0; i < 24 && !(await again.isVisible()); i++) {
      for (const n of stranger(await left())) if (n) await click(n).catch(() => {})
      await page.waitForTimeout(120)
    }
    await again.waitFor({ timeout: 70_000 })
    ok('game: ends when time runs out', /merged/.test(await page.locator('#play-title').textContent()), await page.locator('.play-panel .body').first().textContent())
    ok('game: best score is saved', (await page.evaluate(() => Number(localStorage.getItem('vs.best')))) > 0)
    await again.click()
    ok('game: restarts from zero', (await merged()) === 0)
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'End game' }).click()
    ok('game: can be ended early', await page.getByRole('button', { name: /Play for/ }).isVisible())
    clean(page, 'game')
  },

  async contact() {
    const page = await open({ hash: '#contact' })
    await page.waitForTimeout(1200)
    await page.locator('#contact-name').fill('Test Visitor')
    await page.locator('#contact-email').fill('visitor@example.com')
    await page.locator('#contact-message').fill('Hello there & thanks')
    const [mail] = await Promise.all([
      page.evaluate(() => new Promise((done) => {
        // Catch the mailto navigation instead of following it.
        navigation.addEventListener('navigate', (e) => { if (e.destination.url.startsWith('mailto:')) { e.preventDefault(); done(e.destination.url) } })
        setTimeout(() => done(null), 4000)
        document.querySelector('.letter button[type=submit]').click()
      })),
    ])
    ok('contact: the form fills an email', !!mail && decodeURIComponent(mail).includes('Hello there & thanks') && mail.startsWith('mailto:varun'), mail?.slice(0, 60) ?? 'no navigation seen')
    ok('contact: and does not claim it was sent', /Nothing is sent until/.test(await page.locator('.status').textContent()))
    await page.reload()
    await page.waitForTimeout(1200)
    ok('contact: the draft survives a reload', (await page.locator('#contact-message').inputValue()) === 'Hello there & thanks')
    const links = await page.locator('#contact a[target=_blank]').evaluateAll((a) => a.map((x) => x.href))
    ok('contact: LinkedIn, GitHub and Kaggle links', links.length === 3, links.join(' '))
    clean(page, 'contact')
  },

  async fallback() {
    const page = await open({ query: 'tier=off' })
    ok('no WebGL: the site opens on the 2D version', (await page.locator('.scene canvas').count()) === 1)
    await goTo(page, 'projects', 0)
    await page.waitForTimeout(1200)
    await page.locator('#shape-hit').click()
    ok('no WebGL: shapes still open their project', await page.getByRole('dialog').isVisible())
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    await goTo(page, 'end', 0.6)
    await page.waitForTimeout(1200)
    await page.getByRole('button', { name: 'Save it as a picture' }).click()
    await page.locator('.keepsake img').waitFor({ timeout: 8000 }).catch(() => {})
    ok('no WebGL: the visit can still be saved', (await page.locator('.keepsake img').count()) === 1)
    clean(page, 'no WebGL')
    // This browser draws WebGL on the processor, like a computer without a graphics chip.
    const slow = await open({ query: 'auto' })
    ok('no graphics chip: picks the 2D version by itself', await slow.evaluate(() => document.documentElement.dataset.tier === 'off'))
    clean(slow, 'no graphics chip')
    const calm = await open({ query: 'tier=low', reducedMotion: 'reduce', gate: false })
    const copy = () => calm.evaluate(() => getComputedStyle(document.querySelector('.hero-copy')).opacity)
    ok('reduced motion: no page text behind the opening screen', (await copy()) === '0')
    await calm.getByRole('button', { name: 'Press without sound' }).click()
    await calm.waitForFunction(() => !document.querySelector('.gate'), null, { timeout: 2000 })
    ok('reduced motion: opens at once', (await copy()) === '1')
    ok('reduced motion: text is readable without scrolling effects', await calm.evaluate(() => {
      const s = getComputedStyle(document.querySelector('#contact .ch'))
      return s.opacity === '1' && ['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(s.transform)
    }))
    clean(calm, 'reduced motion')
  },

  async phone() {
    const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    ok('phone: no custom cursor', (await page.locator('.cursor').count()) === 0)
    for (const s of await stations(page)) {
      await goTo(page, s)
      await page.waitForTimeout(350)
      const cut = await cutOff(page, s)
      ok(`phone: ${s} fits`, cut.length === 0, cut.slice(0, 3).join(' '))
    }
    clean(page, 'phone')
  },

  async sizes() {
    // The 2D version has the same layout and is quicker to draw here.
    const all = [[360, 640, true], [820, 1180, true], [1366, 650], [1440, 900], [1920, 1080]]
    await Promise.all(all.map(async ([width, height, touch]) => {
      const page = await open({ query: 'tier=off', viewport: { width, height }, ...(touch && { hasTouch: true, isMobile: true }) })
      const cut = []
      for (const s of await stations(page)) {
        await goTo(page, s)
        await page.waitForTimeout(450)
        for (const c of await cutOff(page, s)) cut.push(`${s}: ${c}`)
        if (s === 'hero') {
          await page.waitForTimeout(900)
          const name = await lettering(page)
          ok(`${width} by ${height}: the name is clear of the top bar`, name.top > name.bar, `${name.top}px, bar ends at ${name.bar}px`)
          ok(`${width} by ${height}: its letters stand apart`, name.letters === 7, `${name.letters} of 7`)
        }
      }
      ok(`${width} by ${height}: every section fits`, cut.length === 0, cut.slice(0, 5).join(' | '))
      clean(page, `${width} by ${height}`)
    }))
  },
}

const wanted = process.argv.slice(2)
for (const [name, run] of Object.entries(parts)) {
  if (wanted.length && !wanted.includes(name)) continue
  try {
    await run()
  } catch (e) {
    ok(name, false, e.message.split('\n').slice(0, 12).join(' '))
  }
}
await browser.close()
await server.close?.()
console.log(failed ? `\n${failed} failed` : '\nAll passed')
process.exit(failed ? 1 : 0)

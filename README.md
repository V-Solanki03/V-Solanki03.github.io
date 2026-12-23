# Varun Solanki, portfolio

**[v-solanki03.github.io](https://v-solanki03.github.io)**

An interactive 3D portfolio built from one field of small bars, 24,000 of them on a fast computer. From the front it is a heat map, from the side it is a bar chart, and every section pushes it into a new shape. You can press it, turn it, play it and type on it.

## Run it

Needs Node 22.12 or newer (20.19 also works).

```bash
npm install
npm run dev
```

## Change the content

Every fact on the site lives in a few plain files. Nothing is repeated elsewhere, and the "Query me" console reads the same files. Several shapes do too: add a skill and its tower appears, change a result and the blocks follow.

| To change | Edit |
| --- | --- |
| Name, intro, email, links, the four questions | `src/content/profile.ts` |
| Roles, dates, bullet points | `src/content/journey.ts` |
| Skills and their groups | `src/content/skills.ts` |
| Projects | `src/content/projects.ts`, screenshots in `public/projects` |
| Results and certificates | `src/content/results.ts` |
| Contact form, volume, game length | `src/config/site.ts` |
| Colours of each section | `src/scene/rooms.ts` |
| Page title, search description, share picture | `index.html`, `public/og.jpg` |

`index.html` also holds a short text version for search engines and visitors without JavaScript. Update it when the job title or email changes.

New entries work straight away. A new project shows its first letter in bars until you draw it a picture in `src/scene/shapes.ts`. A new role shares the shape of the role before it until you give it its own.

## How it goes online

The site lives at <https://v-solanki03.github.io>. Every push to `main` is tested, built and published there, usually within a few minutes. That includes edits made on GitHub itself: open a file, press the pencil, change it and commit.

`.github/workflows/deploy.yml` does the work, and needs the source under Settings, Pages to be "GitHub Actions". If a test or the build fails, the last good version stays up and the Actions tab shows what went wrong.

**Your own domain.** Add it under Settings, Pages, Custom domain. Then replace `https://v-solanki03.github.io` in `index.html`, so shared links and search results use the new address.

**Another host.** `npm run build` makes a `dist` folder of plain files with relative paths, which any static host can serve.

### Contact form

By default the form opens the visitor's email app with the message filled in. To receive messages directly, create a form at a service such as Formspree and paste its address into `contact.formEndpoint` in `src/config/site.ts`.

## Shortcuts and hidden things

| Do this | To |
| --- | --- |
| Type any word, anywhere | See the bars write it |
| Press and hold | Push the bars in |
| Press `/` | Query the portfolio with SQL |
| Turn the sound on and move | Play the field like a marimba, low notes on the left |
| Drag the skills | Turn the field |
| Find the five green outliers | Unlock heat vision |
| Reach the end | See your own visit as a heat map, and save it as a picture |

## Quality and accessibility

- The site picks a quality level for the device and lowers it if frames drop. Force one with `?tier=high`, `medium`, `low` or `off`.
- Computers without a graphics chip or WebGL get a 2D version of the same shapes. The site also switches to it if 3D stays too slow. See it with `?tier=off`.
- The reduced-motion system setting is respected. Preview it with `?calm`.
- Everything works from the keyboard, and touch screens get their own layout and controls.
- Sound is off until the visitor asks for it. It is all synthesised in the browser, so there are no audio files to license.

## Checks

```bash
npm run typecheck
npm test
```

The browser tests start their own server. They need Playwright once:

```bash
npm install --no-save playwright && npx playwright install chromium
```

Then:

```bash
npm run build && npm run test:e2e
```

Add part names to run only those: `npm run test:e2e -- game contact`.

## Where things live

| Folder | Holds |
| --- | --- |
| `src/content`, `src/config` | Facts and settings |
| `src/sections` | One file per section |
| `src/scene` | The bars: springs (`field.ts`), shapes (`shapes.ts`), colours (`rooms.ts`), views (`director.ts`), the 3D and 2D renderers |
| `src/ui` | Cursor, navigation, dialogs, buttons |
| `src/audio` | Sound engine |
| `src/game` | Merge the duplicates |
| `src/query` | The small SQL engine behind "Query me" |
| `src/styles` | Type and layout |
| `docs/CREATIVE-DIRECTION.md` | The idea and the rules behind the design |

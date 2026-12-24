# Creative direction

## The idea: taking shape

Varun's work is to take records that say little on their own and arrange them until they say something. The site does that in front of you.

It is one field of small bars. Seen from the front it is a heat map. Tilt it and it is a bar chart. It is also a toy: it gives when you press it, ripples when you let go, and writes what you type, like a pin-art board.

Every section pushes the same bars into a new shape. None are added and none are taken away, because that is what analysis is: the same data, arranged so it means something.

## The journey

| Section | The bars become | The visitor can |
| --- | --- | --- |
| Opening | A flat field with one bar standing | Press it, with or without sound |
| Home | The name, standing up out of the field | Type a word and watch the bars write it |
| About | A tunnel where nothing lines up, then a shape for each question: an hourglass, a target, an arrow, a greeting in Hindi | Open a question |
| Journey | Four terraces for four years at VIT, eight moving bars for the metrics tracked at Sabudh, nine steps for the FACE Prep pipeline | Travel forward in time by scrolling |
| Skills | A skyline. Every tower is a skill, and its height counts the projects that use it | Turn it, open a group, pick a skill |
| Projects | A picture for each project, in its own colour | Browse with the tiles, arrow keys or a swipe, and open one |
| Results | A hundred blocks | Pick a number and see its true share rise |
| Play | Pads under company names, some entered twice | Merge the duplicates in 60 seconds |
| Contact | Calm water in daylight | Write a message |
| Ending | A heat map of where the visitor has been | Save it as a picture |

## Rules

**Colour.** One heat scale runs through the whole site. It starts cold in cobalt, warms through raspberry, crimson and vermilion along the career, and reaches marigold at the skills. Projects hang in a dark gallery so their own colours carry. Results turn white, the game is pink, and contact is daylight. The ending uses the full scale at once. Each stretch is a "room" in `src/scene/rooms.ts`, and the bars, text and buttons all read from it. Green appears only on the outliers, because an outlier should not fit.

**Type.** Anybody for headlines, set wide and heavy like the bars. Instrument Sans for reading.

**Motion.** Everything rises from a base or is pushed back into it. Shapes arrive as a wave that rolls up the field. Headline letters grow from their baseline. Buttons are bars seen from the front, so they stand up and press in. If a movement is none of these, it does not belong.

**Shape.** Blocks with softly rounded corners. The navigation is a bar chart of where you are.

**Sound.** Wooden mallets on a five-note scale over four slow chords. Moving across the field plays it, low notes on the left. It is generated live and starts only when asked.

**Words.** First person, plain, specific. No slogans.

## Honesty

- Every number comes from the resume, and Results raises the real proportion.
- Shapes count real things: years, metrics, pipeline stages, projects per skill.
- Skills show the projects that use them. There are no percentages.
- Projects without a screenshot get a drawing, labelled as a drawing.
- A project's page says what its public repository holds.
- The heat map of the visit is drawn in the browser and sent nowhere.

## Performance

- All the bars are one draw call, whatever the shape.
- Springs, shadows and colours for 24,000 bars take about 1.2 ms of processor time a frame.
- The 3D code loads separately, after the first text is on screen. The 2D version never downloads it.
- Quality steps down when a machine cannot keep up: fewer pixels and simpler bars first, the 2D version last.
- The scene stops drawing behind a full-screen page, and a hidden tab stops everything.

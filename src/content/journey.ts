export type Milestone = {
  id: string
  place: string
  role: string
  /** Free text, shown as written. */
  when: string
  /** Leave out when there is no confirmed location. */
  where?: string
  /** What the shape beside the text counts, when it counts something. */
  caption?: string
  points: string[]
}

/**
 * Oldest first: the page travels forward in time.
 *
 * `when` is free text. The current role shows 'Now'; to show dates,
 * write something like 'July 2026 to now'.
 *
 * A new entry shares the shape before it until it gets its own: add its id
 * to scene/rooms.ts, scene/shapes.ts and the list of shots in scene/director.ts.
 */
export const journey: Milestone[] = [
  {
    id: 'vit',
    place: 'Vellore Institute of Technology',
    role: 'B.Tech, Computer Science and Engineering',
    when: '2022 to 2026',
    caption: 'Four terraces, one for each year',
    points: [
      'Four years of computer science and engineering.',
      'Two certificates on the side in 2025: Deloitte’s data analytics job simulation and Oracle’s Databases for Developers.',
    ],
  },
  {
    id: 'sabudh',
    place: 'Sabudh Foundation',
    role: 'Data Analyst Intern',
    when: 'January to July 2025',
    where: 'Punjab, India (remote)',
    caption: 'Eight bars, one for each metric tracked',
    points: [
      'Built a Power BI monitor with 8+ DAX-driven operational metrics. Report build time fell by 40%.',
      'Resolved 1,200+ inconsistencies across multi-table SQL datasets, improving reporting accuracy by 35%.',
      'Automated 5+ recurring Excel and CRM reports with pandas and n8n, cutting manual effort by 60%.',
    ],
  },
  {
    id: 'faceprep',
    place: 'FacePrep Campus',
    role: 'Data Analyst, Enterprise Team',
    when: 'Now',
    where: 'Surat, India',
    caption: 'Nine steps, one for each pipeline stage',
    points: [
      'Architected the enterprise Zoho CRM from scratch: a nine-stage placement pipeline, Deluge workflows and fuzzy duplicate prevention.',
      'Scrubbed 7,000+ accounts and 6,000+ contacts along the way.',
      'Built Python scrapers for live prospect data, and a Streamlit app that parses, ranks and shortlists applicants.',
      'Designed an SDR command center with a conversational AI assistant, so leadership steers by live funnel metrics instead of weekly check-ins.',
    ],
  },
]

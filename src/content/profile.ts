/**
 * Who Varun is. Every line is traceable: "resume" is the supplied PDF,
 * "LinkedIn" and "GitHub" are the public profiles.
 */
export const profile = {
  firstName: 'Varun',
  lastName: 'Solanki',
  role: 'Data analyst', // resume
  location: 'Bengaluru, Karnataka', // resume
  languages: ['English', 'Hindi'], // LinkedIn

  line: 'I give messy data a shape.',
  intro:
    'Data analyst in Bengaluru. I build the scrapers, CRM tools, scoring engines and dashboards that turn scattered records into something you can read at a glance.',

  email: 'varun.s.solanki03@gmail.com', // resume
  links: {
    linkedin: 'https://www.linkedin.com/in/varun-solanki-/',
    github: 'https://github.com/V-Solanki03',
    kaggle: 'https://www.kaggle.com/varunsolanki27', // GitHub profile
  },
} as const

export const about = {
  mess: {
    title: 'It usually starts as a mess.',
    body: 'Scraped job listings, CRM exports, spreadsheets, scanned resumes. On its own, each row says very little.',
  },
  ask: {
    title: 'Ask a better question, get a clearer shape.',
    // LinkedIn "About", condensed
    body: 'Tools come second. I start with the why behind the numbers.',
    /** Each question pushes up its own shape: see `questions` in scene/shapes.ts. */
    questions: [
      {
        q: 'Where is time being lost?',
        // resume
        a: 'At Sabudh Foundation it was going into recurring Excel and CRM reports. Automating 5+ of them with pandas and n8n cut the manual effort by 60%.',
      },
      {
        q: 'How is performance really measured?',
        // resume
        a: 'With the numbers in one place. My Power BI monitor there tracked 8+ operational metrics, and building a report took 40% less time.',
      },
      {
        q: 'What should someone do next?',
        // GitHub: Customer Churn Analysis
        a: 'A chart is only halfway. My churn analysis ends with a page of retention recommendations, because someone still has to act on it.',
      },
      {
        q: 'Who is asking?',
        // resume + LinkedIn
        a: 'Varun. Based in Bengaluru, with a B.Tech in Computer Science and Engineering from VIT. I speak English and Hindi.',
      },
    ],
  },
} as const

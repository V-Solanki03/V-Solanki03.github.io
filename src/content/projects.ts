export type Project = {
  id: string
  name: string
  /** One line, used in the gallery. */
  summary: string
  problem: string
  how: string[]
  tech: string[]
  /** Skill names from skills.ts that this project demonstrates. */
  skills: string[]
  github?: string
  live?: string
  /** Shown beside the links when there is something a visitor should know. */
  note?: string
  /** Real screenshots, taken from the repository. */
  images?: { src: string; alt: string }[]
  /** Which drawing in scene/covers.ts to use when there are no screenshots. Leave out to show the project's shape. */
  drawing?: 'merge' | 'weights' | 'system' | 'match' | 'bands'
}

export const projects: Project[] = [
  {
    id: 'hiring-alerts',
    name: 'Hiring-Alert Engine',
    summary: 'Many job boards in, one clean list out, and an alert to whoever owns the account.',
    problem:
      'Job data came from several separate scrapers, and account owners had no simple way to see which of their companies were hiring.',
    how: [
      'Merges the scrapers into one Python engine and removes listings repeated across boards.',
      'Enriches every hiring company through Apollo without spending lead credits.',
      'Matches employers to CRM accounts and emails each owner the role, location and job link.',
      'Sends an admin digest that tracks deliveries.',
    ],
    tech: ['Python', 'JobSpy', 'Apollo API', 'Zoho CRM', 'Google Sheets'],
    skills: ['Python', 'Web scraping', 'REST APIs', 'Zoho CRM', 'Apollo.io', 'Lead enrichment', 'Deduplication', 'Google Sheets automation'],
    note: 'There is no public repository for this one.',
    drawing: 'merge',
  },
  {
    id: 'github-scorer',
    name: 'GitHub Scorer',
    summary: 'Scores candidates on the code they actually wrote, straight from a Google Sheet.',
    problem:
      'Stars and repo counts say little about a candidate. Reading everyone’s code by hand does not scale.',
    how: [
      'Picks the three repositories with the most of the candidate’s own commits and reads real source files from each.',
      'Weighs ownership 35, depth 30, code quality 20 and role fit 15. Ownership is calculated from commit history; Gemini reads the code for the rest.',
      'Links every score to the exact files and commits behind it.',
      'Says “not enough code to assess” instead of handing out a low score.',
    ],
    tech: ['Python', 'Gemini', 'GitHub Actions', 'Google Sheets API', 'Apps Script', 'pytest'],
    skills: ['Python', 'LLM integration', 'Prompt engineering', 'REST APIs', 'Google Sheets automation', 'GitHub', 'Git'],
    github: 'https://github.com/V-Solanki03/fpc-github-scorer',
    drawing: 'weights',
  },
  {
    id: 'fpc-ms',
    name: 'FPC-MS',
    summary: 'A campus management system: SDR scoreboard, pipeline, drives and CRM health in one place.',
    problem:
      'SDR activity, CRM records and campus drives are separate streams. This puts them on one set of screens.',
    how: [
      'Syncs Zoho CRM into its own database every 15 minutes, so pages stay fast and numbers trace back to a record.',
      'Runs six data-quality checks and writes a fix back only after someone approves it.',
      'Covers accounts, pipeline, drives, candidates, profile packs and scheduled reports.',
      'Ships with 17 tests, including a mock Zoho server.',
    ],
    tech: ['TypeScript', 'Next.js', 'Postgres', 'Zoho CRM', 'GitHub Actions', 'Gemini'],
    skills: ['Zoho CRM', 'SDR enablement', 'KPI tracking', 'REST APIs', 'Deduplication', 'LLM integration', 'Funnel analysis', 'GitHub', 'Git'],
    github: 'https://github.com/V-Solanki03/fpc-ms',
    drawing: 'system',
  },
  {
    id: 'ats-screener',
    name: 'ATS Resume Screener',
    summary: 'Reads a spreadsheet of resumes and ranks each one against the job description.',
    problem: 'Campus drives bring in stacks of resumes, and someone has to work out which to read first.',
    how: [
      'Pulls resumes from Drive links in a spreadsheet, with OCR for most scanned PDFs.',
      'Compares each resume with the job description using TF-IDF and cosine similarity, on a fixed 0 to 100 scale.',
      'Flags likely keyword stuffing, and marks already-placed and top-profile candidates.',
      'Runs locally with no API keys. It is a first-pass filter, and the README says so.',
    ],
    tech: ['Python', 'Streamlit', 'TF-IDF', 'OCR'],
    skills: ['Python', 'Streamlit', 'TF-IDF', 'OCR', 'pandas'],
    github: 'https://github.com/V-Solanki03/faceprep-ats-screener',
    drawing: 'match',
  },
  {
    id: 'live-sales',
    name: 'Live Sales Dashboard',
    summary: 'A new order every minute, from Python to Google Sheets to Power BI.',
    problem: 'Sales reports go stale the moment they are exported. This one keeps up with the orders.',
    how: [
      'A Python script simulates a live store and adds a new order to Google Sheets every 60 seconds.',
      'Power BI reads the sheet and refreshes revenue, order value, product, city and payment views.',
      'Slicers for city and product drill into any part of it.',
    ],
    tech: ['Power BI', 'Python', 'Google Sheets API', 'DAX'],
    skills: ['Power BI', 'DAX', 'Python', 'KPI tracking', 'Google Sheets automation'],
    github: 'https://github.com/V-Solanki03/Live-Sales-Monitoring-Dashboard',
    note: 'The orders are simulated.',
    images: [
      { src: 'projects/live-sales.webp', alt: 'Power BI dashboard with total revenue, average order value, total orders, top products, revenue by city and payment split' },
      { src: 'projects/live-sales-feed.webp', alt: 'Google Sheet filling with one simulated order per minute' },
    ],
  },
  {
    id: 'ecom-intelligence',
    name: 'E-Commerce Intelligence',
    summary: 'Live product data pulled from APIs, cleaned, and sorted into price tiers.',
    problem: 'Pricing outliers are easy to miss when product data is collected by hand.',
    how: [
      'Ingests product data from live APIs with Python and converts prices to rupees at the current rate.',
      'Cleans categories and ratings, then assigns each product to a budget, mid or premium band.',
      'Feeds BigQuery and a Looker Studio dashboard that refreshes daily.',
    ],
    tech: ['Python', 'SQL', 'BigQuery', 'Looker Studio'],
    skills: ['Python', 'pandas', 'Advanced SQL', 'BigQuery', 'Looker Studio', 'ETL', 'REST APIs', 'Jupyter Notebook'],
    github: 'https://github.com/V-Solanki03/ecom-intelligence',
    note: 'The public repository holds the ingestion and cleaning notebooks.',
    drawing: 'bands',
  },
  {
    id: 'churn',
    name: 'Customer Churn Analysis',
    summary: 'Who leaves, when, and what to do about it, from about 7,000 telecom customers.',
    problem: 'Churn hits revenue directly. The point was to find what drives it and where to step in.',
    how: [
      'Cleans the public Telco churn dataset and groups customers by tenure, contract, spend and support use.',
      'Finds the highest risk among new customers, month-to-month contracts and frequent support users.',
      'Turns that into an executive page of retention recommendations.',
    ],
    tech: ['Power BI', 'DAX', 'Excel'],
    skills: ['Power BI', 'DAX', 'Advanced Excel', 'Retention analysis', 'KPI tracking'],
    github: 'https://github.com/V-Solanki03/Customer-Churn-End-to-End-Analysis',
    images: [
      { src: 'projects/churn-exec.webp', alt: 'Power BI executive churn dashboard: 26.5% churn rate across 7K customers, by tenure, contract and spend' },
      { src: 'projects/churn-analysis.webp', alt: 'Power BI churn analysis page with churn rate by tenure group, contract and monthly spend' },
    ],
  },
  {
    id: 'customer-behaviour',
    name: 'Customer Behaviour',
    summary: 'Which buying habits make a profit, and which discounts quietly lose it.',
    problem: 'More sales do not always mean more profit. This looks for the difference.',
    how: [
      'Segments Superstore transactions by order value and discount sensitivity.',
      'Compares sales with profit to separate high-return habits from loss-making ones.',
      'Recommends where marketing spend and discounts should go.',
    ],
    tech: ['Power BI', 'Excel'],
    skills: ['Power BI', 'Advanced Excel', 'KPI tracking'],
    github: 'https://github.com/V-Solanki03/Customer-Behaviour-Insights-to-Increase-Repeat-Purchase',
    images: [
      { src: 'projects/behaviour.webp', alt: 'Power BI page comparing profit by order value segment and discount sensitivity' },
      { src: 'projects/behaviour-exec.webp', alt: 'Power BI executive recommendations page with profit against sales by order value' },
    ],
  },
]

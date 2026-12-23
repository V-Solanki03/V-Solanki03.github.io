export type SkillGroup = { id: string; name: string; skills: string[] }

/** Straight from the resume. No levels or percentages: those would be guesses. */
export const skillGroups: SkillGroup[] = [
  {
    id: 'bi',
    name: 'Analytics and BI',
    skills: ['Advanced SQL', 'Power BI', 'DAX', 'Zoho Analytics', 'Looker Studio', 'Tableau', 'Advanced Excel'],
  },
  {
    id: 'product',
    name: 'Product analytics',
    skills: ['Funnel analysis', 'RFM segmentation', 'Cohort analysis', 'KPI tracking', 'A/B testing', 'Retention analysis'],
  },
  {
    id: 'engineering',
    name: 'Data engineering',
    skills: ['Python', 'pandas', 'Streamlit', 'BigQuery', 'ETL', 'Web scraping', 'REST APIs', 'Deluge'],
  },
  {
    id: 'ai',
    name: 'AI and automation',
    skills: ['LLM integration', 'Prompt engineering', 'MCP', 'n8n', 'OCR', 'TF-IDF', 'Google Sheets automation'],
  },
  {
    id: 'crm',
    name: 'CRM and sales ops',
    skills: ['Zoho CRM', 'COQL', 'Apollo.io', 'Lead enrichment', 'Deduplication', 'SDR enablement'],
  },
  {
    id: 'platforms',
    name: 'Platforms and tools',
    skills: ['Shopify Admin', 'Shopify REST API', 'Git', 'GitHub', 'Jupyter Notebook'],
  },
]

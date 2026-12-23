export type Result = {
  id: string
  value: number
  suffix: '+' | '%'
  label: string
  source: string
}

/**
 * All six numbers are on the resume. The scene draws them to scale on a
 * hundred blocks: a percentage raises that many, a count raises one per 100.
 */
export const results: Result[] = [
  { id: 'accounts', value: 7000, suffix: '+', label: 'CRM accounts scrubbed', source: 'FacePrep Campus' },
  { id: 'contacts', value: 6000, suffix: '+', label: 'CRM contacts scrubbed', source: 'FacePrep Campus' },
  { id: 'errors', value: 1200, suffix: '+', label: 'data inconsistencies resolved', source: 'Sabudh Foundation' },
  { id: 'effort', value: 60, suffix: '%', label: 'less manual reporting effort', source: 'Sabudh Foundation' },
  { id: 'time', value: 40, suffix: '%', label: 'less time building reports', source: 'Sabudh Foundation' },
  { id: 'accuracy', value: 35, suffix: '%', label: 'better reporting accuracy', source: 'Sabudh Foundation' },
]

export const certifications = [
  { name: 'Data Analytics Job Simulation', issuer: 'Deloitte, on Forage', year: 2025 },
  { name: 'Databases for Developers', issuer: 'Oracle', year: 2025 },
] as const

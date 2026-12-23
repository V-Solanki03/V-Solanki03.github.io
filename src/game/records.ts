/**
 * Pairs that mean the same company, written the way people really type them.
 * All names are made up. `level` is how hard the match is to spot.
 */
export type Pair = { a: string; b: string; level: 1 | 2 | 3 }

export const pairs: Pair[] = [
  { a: 'Northwind Foods', b: 'NORTHWIND FOODS', level: 1 },
  { a: 'Bluekite Labs', b: 'Blue Kite Labs', level: 1 },
  { a: 'Marigold Textiles', b: 'Marigold Textile', level: 1 },
  { a: 'Tamarind Travels', b: 'tamarind travels', level: 1 },
  { a: 'Copperleaf Bank', b: 'Copper Leaf Bank', level: 1 },
  { a: 'Orbital Paints', b: 'Orbital Paints Ltd', level: 1 },
  { a: 'Saffron Studios', b: 'Safron Studios', level: 1 },
  { a: 'Monsoon Motors', b: 'Monsoon Motors Pvt', level: 1 },

  { a: 'Peacock & Pine', b: 'Peacock and Pine', level: 2 },
  { a: 'Quartz Mobility', b: 'Mobility, Quartz', level: 2 },
  { a: 'Lantern Health', b: 'Lantren Health', level: 2 },
  { a: 'Kestrel Robotics', b: 'Kestral Robotics', level: 2 },
  { a: 'Banyan Logistics', b: 'Banyan Logstics', level: 2 },
  { a: 'Seventh Street', b: '7th Street', level: 2 },
  { a: 'Riverstone Group', b: 'Riverstone Grp.', level: 2 },
  { a: 'Papercrane Media', b: 'Paper-Crane Media', level: 2 },

  { a: 'Halcyon Retail', b: 'Halcion Retail', level: 3 },
  { a: 'Juniper Sky Air', b: 'Junipr Sky Air', level: 3 },
  { a: 'Mirador Capital', b: 'Miradorcapital', level: 3 },
  { a: 'Ivory Lane Homes', b: 'Ivory Ln Homes', level: 3 },
  { a: 'Vetiver Organics', b: 'Vetivar Organic', level: 3 },
  { a: 'Tidewater Energy', b: 'Tide Water Enrgy', level: 3 },
]

/** Records with no twin. They look tempting next to the real pairs. */
export const singles: string[] = [
  'Northway Goods', 'Bluebell Labs', 'Marble Textiles', 'Copperfield Bank',
  'Orchid Paints', 'Safari Studios', 'Lantana Health', 'Kestrel Aviation',
  'Riverside Group', 'Paperboat Media', 'Halogen Retail', 'Mirage Capital',
]

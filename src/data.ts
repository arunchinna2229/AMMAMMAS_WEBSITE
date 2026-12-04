export type Scene = {
  id: number
  title: string
  copy: string
  image: string
  alt: string
  video: string
  tone: 'cream' | 'green' | 'brown'
  width: number
}

export const scenes: Scene[] = [
  { id: 1, title: 'Every great flavour begins with nature.', copy: 'Fresh green mangoes, inspired by the summers we remember.', image: '01-fresh-mangoes', alt: 'Fresh green mangoes beneath sunlit orchard leaves', video: '01-fresh-mangoes', tone: 'green', width: 1672 },
  { id: 2, title: 'Made with patience. Prepared with love.', copy: "Inspired by the timeless traditions of Ammamma's kitchen.", image: '02-mango-preparation', alt: 'A grandmother carefully preparing fresh mangoes in a warm kitchen', video: '02-mango-preparation', tone: 'cream', width: 1672 },
  { id: 3, title: 'The secret is in the spices.', copy: 'A beautiful harmony of traditional Andhra flavours.', image: '03-secret-spices', alt: 'Bowls of chilli, mustard, fenugreek and salt', video: '03-secret-spices', tone: 'brown', width: 1672 },
  { id: 4, title: 'Where tradition meets taste.', copy: 'Golden oil brings every ingredient together.', image: '04-golden-oil', alt: 'Golden oil poured over mango and spice', video: '04-golden-oil', tone: 'cream', width: 1671 },
  { id: 5, title: 'Good things take time.', copy: 'The unforgettable taste of traditional homemade Avakaya.', image: '05-ammamma-recipe', alt: 'Avakaya resting in a traditional ceramic jar', video: '05-ammamma-recipe', tone: 'green', width: 1671 },
  { id: 6, title: 'A jar full of memories.', copy: "Discover AMMAMMA'S Classic Andhra Avakaya.", image: '06-product-reveal', alt: "AMMAMMA'S Avakaya pickle jar with mangoes and spices", video: '06-product-reveal', tone: 'brown', width: 1670 },
]

export const sizes = [
  { label: '250 g', grams: 250, price: 199 },
  { label: '500 g', grams: 500, price: 349 },
  { label: '1 kg', grams: 1000, price: 599 },
] as const

export const ingredients = ['Green mango', 'Red chilli', 'Mustard', 'Fenugreek', 'Sesame oil', 'Salt']

export const formatRupees = (value: number) => `₹${value.toLocaleString('en-IN')}`

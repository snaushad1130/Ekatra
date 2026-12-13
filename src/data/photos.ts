import amenities from '../assets/buildings/amenities.jpg'
import apartmentDayA from '../assets/buildings/apartment-day-a.jpg'
import apartmentDayB from '../assets/buildings/apartment-day-b.jpg'
import apartmentDusk from '../assets/buildings/apartment-dusk.jpg'
import farmhouse from '../assets/buildings/farmhouse.jpg'
import house from '../assets/buildings/house.jpg'
import interior from '../assets/buildings/interior.jpg'
import land from '../assets/buildings/land.jpg'
import officeDusk from '../assets/buildings/office-dusk.jpg'
import retail from '../assets/buildings/retail.jpg'
import villa from '../assets/buildings/villa.jpg'
import warehouse from '../assets/buildings/warehouse.jpg'

const BY_KIND: Record<string, string[]> = {
  apartment: [apartmentDayA, apartmentDayB],
  flat: [apartmentDayA, apartmentDayB],
  villa: [villa],
  house: [house],
  farmhouse: [farmhouse],
  farm: [land],
  agri: [land],
  plot: [land],
  'commercial-plot': [land],
  office: [officeDusk],
  building: [officeDusk],
  retail: [retail],
  warehouse: [warehouse],
}

export const heroSlides = [
  apartmentDusk,
  villa,
  apartmentDayA,
  house,
  officeDusk,
  apartmentDayB,
  retail,
  warehouse,
  farmhouse,
]

export function buildingPhoto(kind = 'apartment', view = 'ext', sky?: string, seed = 1) {
  if (view === 'plan') return null
  if (view === 'interior') return interior
  if (view === 'pool') return amenities
  const key = kind || 'apartment'
  if ((key === 'apartment' || key === 'flat') && (sky === 'dusk' || sky === 'night')) return apartmentDusk
  const list = BY_KIND[key] || BY_KIND.apartment
  const index = Math.abs(Number(seed) || 0) % list.length
  return list[index]
}

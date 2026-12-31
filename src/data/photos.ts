import apartmentDayA from '../assets/buildings/apartment-day-a.jpg'
import apartmentDayB from '../assets/buildings/apartment-day-b.jpg'
import apartmentDusk from '../assets/buildings/apartment-dusk.jpg'
import farmhouse from '../assets/buildings/farmhouse.jpg'
import house from '../assets/buildings/house.jpg'
import land from '../assets/buildings/land.jpg'
import officeDusk from '../assets/buildings/office-dusk.jpg'
import retail from '../assets/buildings/retail.jpg'
import villa from '../assets/buildings/villa.jpg'
import warehouse from '../assets/buildings/warehouse.jpg'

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

export const defaultPropertyPhoto = (label) => {
  let value = String(label || '').toLowerCase()
  if (value.includes('farmhouse')) return farmhouse
  if (value.includes('villa')) return villa
  if (value.includes('house')) return house
  if (
    value.includes('plot') ||
    value.includes('land') ||
    value.includes('agri') ||
    value.includes('farm')
  )
    return land
  if (value.includes('office')) return officeDusk
  if (value.includes('retail') || value.includes('shop')) return retail
  if (
    value.includes('warehouse') ||
    value.includes('industrial') ||
    value.includes('commercial building')
  )
    return warehouse
  return apartmentDayA
}

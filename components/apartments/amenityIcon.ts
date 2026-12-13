// components/apartments/amenityIcon.ts
// Picks an icon for an amenity typed in the admin, by keyword. Unknown ones get a check mark.
import {
  Bath,
  BedDouble,
  Building2,
  Check,
  Coffee,
  CookingPot,
  DoorOpen,
  Flame,
  Laptop,
  type LucideIcon,
  Mountain,
  Plane,
  ShieldCheck,
  ShoppingBasket,
  Snowflake,
  Sofa,
  Sparkles,
  SquareParking,
  Trees,
  Tv,
  UtensilsCrossed,
  WashingMachine,
  Wifi,
} from 'lucide-react'

const RULES: [RegExp, LucideIcon][] = [
  [/wi-?fi|internet/i, Wifi],
  [/parking/i, SquareParking],
  [/air ?condition|a\/c/i, Snowflake],
  [/heating/i, Flame],
  [/\btv\b|streaming|netflix/i, Tv],
  [/washing machine|laundry/i, WashingMachine],
  [/dishwasher/i, UtensilsCrossed],
  [/coffee|espresso|nespresso/i, Coffee],
  [/kitchen|oven|stove|microwave/i, CookingPot],
  [/sofa bed|sofa/i, Sofa],
  [/\bbeds?\b/i, BedDouble],
  [/desk|workspace/i, Laptop],
  [/bathrobe|hairdryer|toiletr/i, Sparkles],
  [/\bspa\b|bath|shower|toilet/i, Bath],
  [/entrance|self check/i, DoorOpen],
  [/grocery|minimarket|market|store/i, ShoppingBasket],
  [/airport|transfer|shuttle/i, Plane],
  [/garden|patio|terrace|balcony/i, Trees],
  [/city view|skyline/i, Building2],
  [/view|mountain/i, Mountain],
  [/security|safe/i, ShieldCheck],
]

export function amenityIcon(name: string): LucideIcon {
  return RULES.find(([pattern]) => pattern.test(name))?.[1] ?? Check
}

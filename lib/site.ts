// lib/site.ts
// One place for the site's public address, contact details and profile links.
// Set NEXT_PUBLIC_SITE_URL on Vercel when the domain changes.

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://www.cataleyresidence-sarajevo.com'
).replace(/\/$/, '')

export const SITE_NAME = 'Cataleya Residence'

export const DEFAULT_TITLE = 'Cataleya Residence – Apartments near Sarajevo Airport, Ilidža'

export const DEFAULT_DESCRIPTION =
  'Spacious, fully equipped apartments in Ilidža, 5 minutes from Sarajevo International Airport. Free private parking, fast Wi-Fi and a grocery store in the building. Book directly with the hosts.'

export const CONTACT = {
  email: 'sarajevotrips@gmail.com',
  phoneDisplay: '+387 60 308 8762',
  phoneHref: 'tel:+387603088762',
  viberHref: 'viber://chat?number=%2B387603088762',
}

export const ADDRESS = {
  street: 'Barska 2C',
  postalCode: '71210',
  locality: 'Ilidža',
  city: 'Sarajevo',
  country: 'Bosnia and Herzegovina',
  countryCode: 'BA',
  latitude: 43.836241,
  longitude: 18.2988019,
}

export const LINKS = {
  instagram: 'https://www.instagram.com/cataleyaresidence.sarajevo/',
  // Opens the Google Business Profile (not just the street address).
  googleMaps:
    'https://www.google.com/maps/search/?api=1&query=Cataleya%20Residence%20Sarajevo&query_place_id=ChIJ_ZMP8mTLWEcRa2_fFOKAZt4',
}

// Social preview image (WhatsApp, Viber, Facebook): served through Next.js image
// optimisation so the file stays small.
export const OG_IMAGE = {
  url: '/_next/image?url=%2Fimages%2Fapartments%2Fpresident-suite%2Fhero.jpg&w=1200&q=75',
  width: 1200,
  height: 1600,
  alt: 'Living room at Cataleya Residence, Ilidža',
}

// lib/countries.ts
// Country of a guest: name in Bosnian and a guess from the phone number.

// Written out here because browsers do not know the Bosnian names (Chrome answers in English).
const NAMES: Record<string, string> = {
  AE: 'Emirati', AL: 'Albanija', AR: 'Argentina', AT: 'Austrija', AU: 'Australija', AZ: 'Azerbejdžan', BA: 'BiH', BD: 'Bangladeš',
  BE: 'Belgija', BG: 'Bugarska', BH: 'Bahrein', BR: 'Brazil', BY: 'Bjelorusija', CA: 'Kanada', CH: 'Švicarska', CN: 'Kina',
  CY: 'Kipar', CZ: 'Češka', DE: 'Njemačka', DK: 'Danska', DZ: 'Alžir', EE: 'Estonija', EG: 'Egipat', ES: 'Španija', FI: 'Finska',
  FR: 'Francuska', GB: 'Velika Britanija', GE: 'Gruzija', GR: 'Grčka', HK: 'Hong Kong', HR: 'Hrvatska', HU: 'Mađarska', ID: 'Indonezija',
  IE: 'Irska', IL: 'Izrael', IN: 'Indija', IQ: 'Irak', IR: 'Iran', IS: 'Island', IT: 'Italija', JO: 'Jordan', JP: 'Japan',
  KR: 'Južna Koreja', KW: 'Kuvajt', KZ: 'Kazahstan', LB: 'Liban', LT: 'Litvanija', LU: 'Luksemburg', LV: 'Latvija', LY: 'Libija',
  MA: 'Maroko', MD: 'Moldavija', ME: 'Crna Gora', MK: 'Sjeverna Makedonija', MT: 'Malta', MX: 'Meksiko', MY: 'Malezija', NL: 'Nizozemska',
  NO: 'Norveška', NZ: 'Novi Zeland', OM: 'Oman', PH: 'Filipini', PK: 'Pakistan', PL: 'Poljska', PS: 'Palestina', PT: 'Portugal',
  QA: 'Katar', RO: 'Rumunija', RS: 'Srbija', RU: 'Rusija', SA: 'Saudijska Arabija', SE: 'Švedska', SG: 'Singapur', SI: 'Slovenija',
  SK: 'Slovačka', SY: 'Sirija', TH: 'Tajland', TN: 'Tunis', TR: 'Turska', TW: 'Tajvan', UA: 'Ukrajina', US: 'SAD', UZ: 'Uzbekistan',
  VN: 'Vijetnam', XK: 'Kosovo', ZA: 'Južna Afrika',
}

export function isCountryCode(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Z]{2}$/.test(value)
}

export function countryName(code: string | null): string {
  if (!isCountryCode(code)) return 'Nije upisano'
  return NAMES[code] ?? new Intl.DisplayNames(['bs', 'en'], { type: 'region' }).of(code) ?? code
}

/** Every country with a Bosnian name, sorted for a list to choose from. */
export function countryList(): { code: string; name: string }[] {
  return Object.entries(NAMES)
    .map(([code, name]) => ({ code, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'hr'))
}

/** Offered first when a host adds a booking: the countries most guests come from. */
export const FREQUENT_COUNTRIES = ['BA', 'HR', 'RS', 'SI', 'DE', 'AT', 'TR', 'SA']

const PREFIXES: Record<string, string> = {
  '1': 'US', '7': 'RU', '20': 'EG', '30': 'GR', '31': 'NL', '32': 'BE', '33': 'FR', '34': 'ES', '36': 'HU', '39': 'IT',
  '40': 'RO', '41': 'CH', '43': 'AT', '44': 'GB', '45': 'DK', '46': 'SE', '47': 'NO', '48': 'PL', '49': 'DE', '60': 'MY',
  '61': 'AU', '62': 'ID', '65': 'SG', '81': 'JP', '82': 'KR', '86': 'CN', '90': 'TR', '91': 'IN', '92': 'PK', '98': 'IR',
  '212': 'MA', '353': 'IE', '355': 'AL', '358': 'FI', '359': 'BG', '380': 'UA', '381': 'RS', '382': 'ME', '383': 'XK',
  '385': 'HR', '386': 'SI', '387': 'BA', '389': 'MK', '420': 'CZ', '421': 'SK', '961': 'LB', '962': 'JO', '964': 'IQ',
  '965': 'KW', '966': 'SA', '968': 'OM', '971': 'AE', '972': 'IL', '973': 'BH', '974': 'QA',
}

/** "+49 170..." is Germany, "061 123 456" is Bosnia and Herzegovina; null when it cannot be told. */
export function countryOfPhone(phone: string | null): string | null {
  const text = (phone ?? '').replace(/[^\d+]/g, '')
  if (/^0[1-9]\d{6,8}$/.test(text)) return 'BA'
  const digits = text.startsWith('+') ? text.slice(1) : text.startsWith('00') ? text.slice(2) : ''
  if (digits.length < 8) return null
  return PREFIXES[digits.slice(0, 3)] ?? PREFIXES[digits.slice(0, 2)] ?? PREFIXES[digits.slice(0, 1)] ?? null
}

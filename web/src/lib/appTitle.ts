import { SCHOOL_NAME } from './school'
import { homePath, type Context } from '../auth/roles'

const AREA: Record<Context, string> = {
  admin: 'Administracija',
  teacher: 'Nastavnik',
  student: 'Učenik',
  parent: 'Roditelj',
}

/** The name of a page of each context, by the path after the context's own (`/administracija/nastavnici` is `nastavnici`). */
const PAGES: Record<Context, [path: string, name: string][]> = {
  admin: [
    ['', 'Pregled'],
    ['nastavnici', 'Nastavnici'],
    ['ucenici', 'Učenici'],
    ['roditelji', 'Roditelji'],
    ['predmeti', 'Predmeti'],
    ['lokacije', 'Lokacije'],
    ['prijave', 'Prijave za časove'],
    ['cv', 'CV nastavnika'],
    ['podesavanja', 'Podešavanja'],
  ],
  teacher: [
    ['', 'Raspored'],
    ['ucenici', 'Učenici'],
    ['neraspodeljeni', 'Neraspoređeni učenici'],
    ['casovi', 'Časovi'],
    ['moj-cv', 'Moj CV'],
    ['cv-nastavnika', 'CV nastavnika'],
    ['podesavanja', 'Podešavanja'],
  ],
  student: [
    ['', 'Moji časovi'],
    ['termini', 'Slobodni termini'],
    ['prijava', 'Moje prijave'],
    ['podesavanja', 'Podešavanja'],
    ['nastavnici', 'CV nastavnika'],
  ],
  parent: [
    ['', 'Časovi dece'],
    ['termini', 'Slobodni termini'],
    ['prijava', 'Moje prijave'],
    ['podesavanja', 'Podešavanja'],
    ['nastavnici', 'CV nastavnika'],
  ],
}

/**
 * The title of the browser tab for a page inside the app: the page, the part of the app it is in (the names of some pages
 * are the same in several: students, settings) and the school. `gate` is the profile that a student and a parent confirm
 * before anything else, whatever the address says.
 */
export function appTitle(context: Context, pathname: string, gate = false): string {
  const own = homePath(context)
  const rest = pathname.startsWith(own) ? pathname.slice(own.length).replace(/^\/+|\/+$/g, '') : ''
  const first = rest.split('/')[0] ?? ''
  const page = gate
    ? 'Profil'
    : (PAGES[context].find(([path]) => path === first)?.[1] ?? 'Stranica nije pronađena')
  return `${page} – ${AREA[context]} | ${SCHOOL_NAME}`
}

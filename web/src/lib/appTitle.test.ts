import { describe, expect, it } from 'vitest'
import { ADMIN_NAV } from '../admin/nav'
import { TEACHER_NAV } from '../teacher/nav'
import { appTitle } from './appTitle'

describe('appTitle', () => {
  it.each([
    ['admin', '/administracija', 'Pregled – Administracija | Sigma Tim'],
    ['admin', '/administracija/nastavnici', 'Nastavnici – Administracija | Sigma Tim'],
    ['admin', '/administracija/ucenici', 'Učenici – Administracija | Sigma Tim'],
    ['admin', '/administracija/roditelji', 'Roditelji – Administracija | Sigma Tim'],
    ['admin', '/administracija/predmeti', 'Predmeti – Administracija | Sigma Tim'],
    ['admin', '/administracija/lokacije', 'Lokacije – Administracija | Sigma Tim'],
    ['admin', '/administracija/prijave', 'Prijave za časove – Administracija | Sigma Tim'],
    ['admin', '/administracija/cv', 'CV nastavnika – Administracija | Sigma Tim'],
    ['admin', '/administracija/cv/ana-nikolic', 'CV nastavnika – Administracija | Sigma Tim'],
    ['admin', '/administracija/podesavanja', 'Podešavanja – Administracija | Sigma Tim'],
    ['teacher', '/moj-raspored', 'Raspored – Nastavnik | Sigma Tim'],
    ['teacher', '/moj-raspored/ucenici', 'Učenici – Nastavnik | Sigma Tim'],
    ['teacher', '/moj-raspored/neraspodeljeni', 'Neraspoređeni učenici – Nastavnik | Sigma Tim'],
    ['teacher', '/moj-raspored/casovi', 'Časovi – Nastavnik | Sigma Tim'],
    ['teacher', '/moj-raspored/moj-cv', 'Moj CV – Nastavnik | Sigma Tim'],
    ['teacher', '/moj-raspored/cv-nastavnika/ana-nikolic', 'CV nastavnika – Nastavnik | Sigma Tim'],
    ['teacher', '/moj-raspored/podesavanja', 'Podešavanja – Nastavnik | Sigma Tim'],
    ['student', '/ucenik', 'Moji časovi – Učenik | Sigma Tim'],
    ['student', '/ucenik/termini', 'Slobodni termini – Učenik | Sigma Tim'],
    ['student', '/ucenik/prijava', 'Moje prijave – Učenik | Sigma Tim'],
    ['student', '/ucenik/podesavanja', 'Podešavanja – Učenik | Sigma Tim'],
    ['student', '/ucenik/nastavnici/ana-nikolic', 'CV nastavnika – Učenik | Sigma Tim'],
    ['parent', '/roditelj', 'Časovi dece – Roditelj | Sigma Tim'],
    ['parent', '/roditelj/prijava', 'Moje prijave – Roditelj | Sigma Tim'],
  ] as const)('names %s %s', (context, path, title) => {
    expect(appTitle(context, path)).toBe(title)
  })

  it('ignores a slash at the end', () => {
    expect(appTitle('admin', '/administracija/nastavnici/')).toBe(
      'Nastavnici – Administracija | Sigma Tim',
    )
  })

  it('says so for a page that does not exist', () => {
    expect(appTitle('admin', '/administracija/nema-je')).toBe(
      'Stranica nije pronađena – Administracija | Sigma Tim',
    )
  })

  it('names the profile that comes first, whatever the address is', () => {
    expect(appTitle('student', '/ucenik/termini', true)).toBe('Profil – Učenik | Sigma Tim')
  })

  it('has a name for every page of the menus of the administration and of a teacher', () => {
    for (const [context, items] of [
      ['admin', ADMIN_NAV],
      ['teacher', TEACHER_NAV],
    ] as const) {
      for (const item of items) {
        expect(appTitle(context, item.to), item.to).not.toContain('nije pronađena')
      }
    }
  })
})

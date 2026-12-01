import { useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import type { NavItem } from '../admin/nav'
import { useAuth } from '../auth/AuthProvider'
import {
  CONTEXT_LABEL,
  CONTEXT_SHORT_LABEL,
  homePath,
  type Context,
  type MyRoles,
} from '../auth/roles'
import { HeaderMenu } from './HeaderMenu'
import { GearIcon, HomeIcon, PlusIcon, SignOutIcon } from './icons'
import { ShellFooterSlot } from './shellFooterSlot'
import { NotificationsButton, NotificationsDialog } from '../notifications/NotificationSettings'
import { PushDevice, usePushApi } from '../notifications/PushDevice'
import { PushInvitation } from '../notifications/PushInvitation'

// Students and parents use the app on a phone; teachers and the administration work at a desk.
const LAYOUT: Record<Context, 'mobile' | 'desktop'> = {
  admin: 'desktop',
  teacher: 'desktop',
  student: 'mobile',
  parent: 'mobile',
}

function Avatar({ roles }: { roles: MyRoles }) {
  if (roles.avatarUrl) {
    // Google's picture hosts do not accept a referrer.
    return <img className="avatar" src={roles.avatarUrl} alt="" referrerPolicy="no-referrer" />
  }
  const initials = `${roles.firstName.charAt(0)}${roles.lastName.charAt(0)}`.toUpperCase()
  return (
    <span className="avatar avatar--initials" aria-hidden="true">
      {initials}
    </span>
  )
}

export function AppShell({
  context,
  contexts,
  roles,
  nav,
  requests,
  children,
}: {
  context: Context
  contexts: readonly Context[]
  roles: MyRoles
  /** The sections of this context; a single link to its home when omitted. */
  nav?: NavItem[]
  /**
   * A student's and a parent's way to ask for lessons, in the menu of the header; `offers` is how many of their requests have
   * an offer to accept. Left out, there is no such item.
   */
  requests?: { offers: number }
  children: ReactNode
}) {
  const { signOut } = useAuth()
  const push = usePushApi()
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [footer, setFooter] = useState<HTMLElement | null>(null)
  const layout = LAYOUT[context]
  // Teachers and the administration get a header that fits one line on a phone: no app name, short names.
  const compact = layout === 'desktop'
  const items: NavItem[] = nav ?? [
    { to: homePath(context), label: CONTEXT_LABEL[context], end: true },
  ]

  // The device stops receiving this person's notices before the session ends; a failure must not keep them signed in.
  const leave = async () => {
    await push?.release(roles.profileId).catch(() => undefined)
    await signOut()
  }

  return (
    <PushDevice profileId={roles.profileId}>
      <ShellFooterSlot.Provider value={footer}>
        <div className="shell" data-layout={layout}>
          <header className="shell__header">
            {!compact && (
              <div className="shell__brandrow">
                {/* the front page of the site, where the school's address and phone are */}
                <Link
                  className="shell__home"
                  to="/"
                  aria-label="Početna strana"
                  title="Početna strana"
                >
                  <HomeIcon />
                </Link>
                {/* the name of the screen, not of the school: the front page is the house on the left */}
                <Link className="shell__brand" to={homePath(context)}>
                  {CONTEXT_LABEL[context]}
                </Link>
              </div>
            )}

            {contexts.length > 1 && (
              <nav className="switcher" aria-label="Izbor prikaza">
                {contexts.map((c) => (
                  // the full name stays the accessible name, so a screen reader still hears "Administracija"
                  <NavLink key={c} to={homePath(c)} aria-label={CONTEXT_LABEL[c]}>
                    {compact ? CONTEXT_SHORT_LABEL[c] : CONTEXT_LABEL[c]}
                  </NavLink>
                ))}
              </nav>
            )}

            <div className="shell__user">
              <Avatar roles={roles} />
              <span className="shell__name">
                {roles.firstName} {roles.lastName}
              </span>
              {compact ? (
                <>
                  <NotificationsButton iconOnly onOpen={() => setNotificationsOpen(true)} />
                  <button
                    type="button"
                    className="button button--secondary button--icon"
                    aria-label="Odjavi se"
                    title="Odjavi se"
                    onClick={() => void leave()}
                  >
                    <SignOutIcon />
                  </button>
                </>
              ) : (
                // a student and a parent use a phone: everything but the name goes into one menu, so the header stays one line
                <HeaderMenu dot={(requests?.offers ?? 0) > 0}>
                  {requests && (
                    <Link className="menu__item" to={`${homePath(context)}/prijava`}>
                      <PlusIcon />
                      Nova prijava za čas
                      {requests.offers > 0 && (
                        <span className="menu__count" aria-label={`ponude: ${requests.offers}`}>
                          {requests.offers}
                        </span>
                      )}
                    </Link>
                  )}
                  <Link className="menu__item" to={`${homePath(context)}/podesavanja`}>
                    <GearIcon />
                    Podešavanja
                  </Link>
                  <NotificationsButton menuItem onOpen={() => setNotificationsOpen(true)} />
                  <button type="button" className="menu__item" onClick={() => void leave()}>
                    <SignOutIcon />
                    Odjavi se
                  </button>
                </HeaderMenu>
              )}
            </div>
          </header>

          <PushInvitation profileId={roles.profileId} />

          <div className="shell__body">
            {layout === 'desktop' && (
              <aside className="shell__sidebar">
                <nav aria-label="Glavna navigacija">
                  {items.map((item) => (
                    <NavLink key={item.to} to={item.to} end={item.end}>
                      {item.label}
                    </NavLink>
                  ))}
                </nav>
              </aside>
            )}
            <main className="shell__main">{children}</main>
          </div>
          {/* students and parents: the screen puts the CVs of the teachers here; empty, it is not shown */}
          {layout === 'mobile' && <footer className="shell__footer" ref={setFooter} />}
          {notificationsOpen && <NotificationsDialog onClose={() => setNotificationsOpen(false)} />}
        </div>
      </ShellFooterSlot.Provider>
    </PushDevice>
  )
}

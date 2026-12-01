import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router'
import { AdminRoutes } from '../admin/AdminRoutes'
import { ADMIN_NAV } from '../admin/nav'
import { destinationFor } from '../auth/destination'
import { writeLastContext } from '../auth/lastContext'
import { type Context } from '../auth/roles'
import { AppShell } from '../components/AppShell'
import { useMember } from '../components/guards'
import { appTitle } from '../lib/appTitle'
import { usePageMeta } from '../lib/pageMeta'
import { useMyEnrolmentRequests } from '../enrolment/queries'
import { ProfilePage } from '../student/pages/ProfilePage'
import { StudentRoutes } from '../student/StudentRoutes'
import { useTeacherNav } from '../teacher/nav'
import { TeacherRoutes } from '../teacher/TeacherRoutes'

/** One context of an account (administration, teacher, student, parent) inside the app shell. */
export function ContextPage({ context }: { context: Context }) {
  const { roles, contexts } = useMember()
  const held = contexts.includes(context)
  const teacherNav = useTeacherNav(held && context === 'teacher')
  const { pathname } = useLocation()
  // a student and a parent see only the profile until they confirm it
  const gate = (context === 'student' || context === 'parent') && !roles.profileConfirmed
  // the tab says which page this is; the pages of the app are for the members, not for a search engine
  usePageMeta({ title: appTitle(context, pathname, gate), noindex: true })
  // a student and a parent ask for lessons from the menu of the header, which says how many requests have an offer to accept
  const asks = (context === 'student' || context === 'parent') && roles.profileConfirmed
  const requests = useMyEnrolmentRequests(held && asks)

  useEffect(() => {
    // Remembered so that the next sign-in returns to where the person last worked.
    if (held) writeLastContext(roles.profileId, context)
  }, [held, roles.profileId, context])

  // Not theirs: show them where they belong instead.
  if (!held) return <Navigate to={destinationFor(roles, null)} replace />

  return (
    <AppShell
      context={context}
      contexts={contexts}
      roles={roles}
      nav={context === 'admin' ? ADMIN_NAV : context === 'teacher' ? teacherNav : undefined}
      requests={
        asks
          ? {
              offers: (requests.data ?? []).filter(
                (request) => request.status === 'open' && request.offersCount > 0,
              ).length,
            }
          : undefined
      }
    >
      {context === 'admin' ? (
        <AdminRoutes />
      ) : context === 'teacher' ? (
        <TeacherRoutes />
      ) : roles.profileConfirmed ? (
        <StudentRoutes context={context} />
      ) : (
        // a student or a parent confirms the profile before they see anything else
        <ProfilePage gate />
      )}
    </AppShell>
  )
}

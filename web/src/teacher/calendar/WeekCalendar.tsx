import FullCalendar, { type CalendarRef } from '@fullcalendar/react'
import interactionPlugin from '@fullcalendar/react/interaction'
import classicTheme from '@fullcalendar/react/themes/classic'
import timeGridPlugin from '@fullcalendar/react/timegrid'
import '@fullcalendar/react/skeleton.css'
import '@fullcalendar/react/themes/classic/theme.css'
import '@fullcalendar/react/themes/classic/palette.css'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { schoolDayStart, SCHOOL_TIME_ZONE } from '../schoolDay'
import { dayHeaderLong, dayHeaderParts } from './dayHeader'
import { toEventInput } from './eventInput'
import type { CalendarItem } from './items'
import { srLatn } from './locale'

export interface TimeRange {
  start: string
  end: string
}

export interface WeekCalendarProps {
  items: CalendarItem[]
  /** The visible week changed (also called for the first one). */
  onRangeChange: (range: TimeRange) => void
  onOpen: (id: string) => void
  /** An empty stretch of time was selected. */
  onCreate: (range: TimeRange) => void
  /** A block was dragged or resized. Reject to put it back where it was. */
  onChangeTime: (id: string, range: TimeRange) => Promise<void>
  /** For tests: the moment that counts as "now". */
  now?: Date
}

const QUARTER = '00:15:00'
// The week shows 06:00-23:00. A lesson outside that is scheduled all the same, it is only not drawn here.
export const FIRST_HOUR = '06:00:00'
export const LAST_HOUR = '23:00:00'
// Long enough that scrolling the page does not start a drag, short enough to feel direct.
const LONG_PRESS_MS = 400

// On a phone the week does not fit: four days, from the day being looked at, and "next" moves four days on. A button
// narrows it to one day, and then the arrows move one day at a time.
const WEEK_VIEW = 'timeGridWeek'
const PHONE_VIEWS = { 4: 'timeGridFourDays', 1: 'timeGridOneDay' } as const
const PHONE_QUERY = '(max-width: 639px)'
const DAYS_KEY = 'calendar-phone-days'

type PhoneDays = keyof typeof PHONE_VIEWS

/** What the person chose last on this device; the browser may refuse the storage, then it is four days. */
function readDays(): PhoneDays {
  try {
    return window.localStorage.getItem(DAYS_KEY) === '1' ? 1 : 4
  } catch {
    return 4
  }
}

function writeDays(days: PhoneDays) {
  try {
    window.localStorage.setItem(DAYS_KEY, String(days))
  } catch {
    // the choice is only not remembered
  }
}

function usePhoneWidth(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia?.(PHONE_QUERY)
      query?.addEventListener('change', notify)
      return () => query?.removeEventListener('change', notify)
    },
    () => window.matchMedia?.(PHONE_QUERY).matches === true,
    () => false,
  )
}

/** A weekly time grid in the school's time zone, with drag and resize in steps of 15 minutes. */
export function WeekCalendar({
  items,
  onRangeChange,
  onOpen,
  onCreate,
  onChangeTime,
  now,
}: WeekCalendarProps) {
  const events = useMemo(() => items.map(toEventInput), [items])
  const phone = usePhoneWidth()
  const [days, setDays] = useState<PhoneDays>(readDays)
  const calendar = useRef<CalendarRef>(null)
  const phoneView = PHONE_VIEWS[days]

  // Turning the phone, or resizing the window, or the button for one day, changes the view and keeps the day that is being
  // looked at.
  useEffect(() => {
    calendar.current?.getApi().changeView(phone ? phoneView : WEEK_VIEW)
  }, [phone, phoneView])

  // Nothing may be moved or created onto a day that is over (the database refuses it anyway).
  const startsToday = (startStr: string) =>
    new Date(startStr).getTime() >= schoolDayStart(now ?? new Date()).getTime()

  return (
    <div className="week-calendar">
      <FullCalendar
        plugins={[classicTheme, timeGridPlugin, interactionPlugin]}
        ref={calendar}
        initialView={phone ? phoneView : WEEK_VIEW}
        views={{
          [PHONE_VIEWS[4]]: { type: 'timeGrid', dayCount: 4, dateIncrement: { days: 4 } },
          [PHONE_VIEWS[1]]: { type: 'timeGrid', dayCount: 1, dateIncrement: { days: 1 } },
        }}
        // the day columns of four days are too narrow for the default text: the letter of the day and the date, two lines; a wide
        // screen has room to write the whole day large
        dayHeaderContent={(info) => {
          if (phone && days === 1) return info.text
          if (phone) {
            const { weekday, date } = dayHeaderParts(info.date)
            return (
              <div className="cal-day">
                <strong>{weekday}</strong>
                <span>{date}</span>
              </div>
            )
          }
          const { weekday, date } = dayHeaderLong(info.date)
          return (
            <div className="cal-day cal-day--wide">
              <strong>{weekday}</strong>
              <span>{date}</span>
            </div>
          )
        }}
        // one day has room for the whole date
        dayHeaderFormat={
          phone && days === 1 ? { weekday: 'long', day: 'numeric', month: 'long' } : undefined
        }
        locale={srLatn}
        timeZone={SCHOOL_TIME_ZONE}
        now={now}
        height="100%"
        // no title (the month and the year): the arrows at the two edges and "Danas" between them; on a phone also the button
        // that switches between four days and one
        headerToolbar={{ left: 'prev', center: phone ? 'today days' : 'today', right: 'next' }}
        buttons={{
          days: {
            text: days === 4 ? '1 dan' : '4 dana',
            hint: days === 4 ? 'Prikaži samo jedan dan' : 'Prikaži četiri dana',
            click: () => {
              const next: PhoneDays = days === 4 ? 1 : 4
              writeDays(next)
              setDays(next)
            },
          },
        }}
        allDaySlot={false}
        nowIndicator
        slotDuration="00:30:00"
        snapDuration={QUARTER}
        slotMinTime={FIRST_HOUR}
        slotMaxTime={LAST_HOUR}
        // the lessons are in the afternoon: the week opens scrolled down to them
        scrollTime="13:00:00"
        expandRows
        slotEventOverlap={false}
        editable
        selectable
        selectMirror
        longPressDelay={LONG_PRESS_MS}
        eventLongPressDelay={LONG_PRESS_MS}
        selectLongPressDelay={LONG_PRESS_MS}
        events={events}
        eventContent={(arg) => (
          <div className="cal-item__body">
            <span className="cal-item__time">{arg.timeText}</span>
            <strong className="cal-item__title">{arg.event.title}</strong>
            {arg.event.extendedProps.detail ? (
              <span className="cal-item__detail">{String(arg.event.extendedProps.detail)}</span>
            ) : null}
          </div>
        )}
        datesSet={(info) => onRangeChange({ start: info.startStr, end: info.endStr })}
        eventClick={(info) => onOpen(info.event.id)}
        select={(info) => onCreate({ start: info.startStr, end: info.endStr })}
        selectAllow={(span) => startsToday(span.startStr)}
        eventAllow={(span) => startsToday(span.startStr)}
        eventDrop={(info) => {
          onChangeTime(info.event.id, { start: info.event.startStr, end: info.event.endStr }).catch(
            () => info.revert(),
          )
        }}
        eventResize={(info) => {
          onChangeTime(info.event.id, { start: info.event.startStr, end: info.event.endStr }).catch(
            () => info.revert(),
          )
        }}
      />
    </div>
  )
}

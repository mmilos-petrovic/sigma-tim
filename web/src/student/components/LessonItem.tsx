import { useId } from 'react'
import { formatDay, formatRange } from '../../teacher/format'
import { canCancel, isPast, showsPaid, statusChip } from '../lessonList'
import type { MyLesson } from '../studentApi'
import { cancelLabel } from './labels'

const where = (lesson: MyLesson) =>
  [lesson.location, lesson.room].filter((part): part is string => Boolean(part)).join(', ')

/**
 * One lesson as an accordion row. Closed: date, time, subject and place. Open: the teacher's note and, for a lesson to
 * come, the button to cancel it. A lesson that is over with no note does not open.
 */
export function LessonItem({
  lesson,
  now,
  open,
  unread,
  onToggle,
  onCancel,
}: {
  lesson: MyLesson
  now: Date
  open: boolean
  /** The note has not been opened since it was written or changed (the card shows "Nova napomena" until then). */
  unread: boolean
  onToggle: () => void
  onCancel: () => void
}) {
  const bodyId = useId()
  const chip = statusChip(lesson, now)
  // A lesson that is over has only the teacher's note left to tell; without one there is nothing to open.
  const over = isPast(lesson, now)
  const expandable = !over || lesson.note !== null

  const head = (
    <>
      <span className="lesson__when">
        <strong>{formatDay(lesson.start)}</strong>
        <span>{formatRange(lesson.start, lesson.end)}</span>
      </span>
      <span className="lesson__what">
        {lesson.subject} · {where(lesson)}
      </span>
      <span className="lesson__marks">
        {chip && <span className="badge">{chip}</span>}
        {showsPaid(lesson) && <span className="badge badge--paid">Plaćen</span>}
        {/* the mark stays for good: only its look changes once the note has been read */}
        {lesson.note !== null &&
          (unread ? (
            <span className="badge badge--new">Nova napomena</span>
          ) : (
            <span className="badge badge--note">Napomena</span>
          ))}
      </span>
    </>
  )

  return (
    <li className="lesson">
      {expandable ? (
        <button
          type="button"
          className="lesson__head"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
        >
          {head}
        </button>
      ) : (
        <div className="lesson__head lesson__head--static">{head}</div>
      )}

      {expandable && open && (
        <div className="lesson__body" id={bodyId} role="region" aria-label="Podaci o času">
          {lesson.note && (
            <section className="lesson__note">
              <h3>Napomena nastavnika</h3>
              <p>{lesson.note}</p>
            </section>
          )}

          {canCancel(lesson, now) && (
            <div className="actions">
              <button type="button" className="button button--secondary" onClick={onCancel}>
                {cancelLabel(lesson)}
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  )
}

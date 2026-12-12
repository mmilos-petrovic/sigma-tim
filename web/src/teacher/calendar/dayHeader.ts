import { SCHOOL_TIME_ZONE } from '../schoolDay'

// The day is found in English, whatever the browser's Serbian data says, and named here: the short names are fixed.
const weekdayFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: SCHOOL_TIME_ZONE,
  weekday: 'short',
})
const WEEKDAY: Record<string, string> = {
  Mon: 'PON',
  Tue: 'UTO',
  Wed: 'SRE',
  Thu: 'ČET',
  Fri: 'PET',
  Sat: 'SUB',
  Sun: 'NED',
}
const FULL_WEEKDAY: Record<string, string> = {
  Mon: 'PONEDELJAK',
  Tue: 'UTORAK',
  Wed: 'SREDA',
  Thu: 'ČETVRTAK',
  Fri: 'PETAK',
  Sat: 'SUBOTA',
  Sun: 'NEDELJA',
}
const dayFormat = new Intl.DateTimeFormat('sr-Latn', {
  timeZone: SCHOOL_TIME_ZONE,
  day: 'numeric',
  month: 'numeric',
})

/** What the head of a day column says on a phone: the short name of the weekday ("PON", "ČET") and the date ("5.11."). */
export function dayHeaderParts(date: Date): { weekday: string; date: string } {
  const part = (type: 'day' | 'month') =>
    dayFormat.formatToParts(date).find((p) => p.type === type)?.value ?? ''
  return {
    weekday: WEEKDAY[weekdayFormat.format(date)] ?? '',
    date: `${part('day')}.${part('month')}.`,
  }
}

/** What the head of a day column says on a wide screen: the whole name of the weekday and the date ("PONEDELJAK", "7. 12"). */
export function dayHeaderLong(date: Date): { weekday: string; date: string } {
  const part = (type: 'day' | 'month') =>
    dayFormat.formatToParts(date).find((p) => p.type === type)?.value ?? ''
  return {
    weekday: FULL_WEEKDAY[weekdayFormat.format(date)] ?? '',
    date: `${part('day')}. ${part('month')}`,
  }
}

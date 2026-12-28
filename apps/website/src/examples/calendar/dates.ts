// Fixed dates for the Calendar examples: noon UTC falls on the same calendar day in every time zone
// from UTC-11 to UTC+11, so every page shows the same month and the same today on any machine and
// prerenders (a timeZone prop would make react-day-picker read the current time). Pass your own
// dates (and omit today) in an application.
export const day = (month: number, date: number) => new Date(Date.UTC(2026, month, date, 12))
export const fixed = { today: day(1, 12), defaultMonth: day(1, 1) } as const

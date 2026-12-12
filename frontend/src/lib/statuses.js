// Lead statuses, in the order they're shown, and the colours each one gets.
const FOLLOW_UPS = ['1st Follow-up', '2nd Follow-up', '3rd Follow-up']
export const STATUSES = ['Interested', 'Not Interested', ...FOLLOW_UPS, 'Completed']

const warn = { text: 'text-warn', bg: 'bg-warn-soft', dot: 'bg-warn' }
export const TONES = {
  Interested: { text: 'text-ok', bg: 'bg-ok-soft', dot: 'bg-ok' },
  'Not Interested': { text: 'text-bad', bg: 'bg-bad-soft', dot: 'bg-bad' },
  ...Object.fromEntries(FOLLOW_UPS.map((s) => [s, warn])),
  Completed: { text: 'text-fg', bg: 'bg-surface-2', dot: 'bg-fg' },
}

// Is this status chip on for the current filter? Home's "Follow-up" card filters all three stages.
export const isPicked = (filter, status) => filter === status || (filter === 'Follow-up' && FOLLOW_UPS.includes(status))

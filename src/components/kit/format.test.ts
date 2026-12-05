// cyrix-nav-kit v3 — keep identical across apps.
import { describe, expect, it } from 'vitest'
import { fmtAgo, fmtDate, fmtDateTime, fmtINR, fmtINRShort, fmtNum, fmtTime } from './format'

describe('kit format', () => {
  it('writes dates in India time, whatever the device zone', () => {
    // 20:00 UTC on 3 Dec is 1:30 AM on 4 Dec in India.
    expect(fmtDate('2026-12-03T20:00:00Z')).toBe('4 Dec 2026')
    expect(fmtTime('2026-12-03T20:00:00Z')).toBe('1:30 AM')
    expect(fmtDateTime('2026-12-04T06:23:00Z')).toBe('4 Dec 2026, 11:53 AM')
    expect(fmtDate('2026-12-04T06:23:00Z', false)).toBe('4 Dec')
  })
  it('reads a bare day as that calendar day', () => {
    expect(fmtDate('2026-09-21')).toBe('21 Sep 2026')
  })
  it('gives nothing for nothing', () => {
    expect(fmtDate(null)).toBe('')
    expect(fmtDate('not a date')).toBe('')
    expect(fmtINR(undefined)).toBe('')
  })
  it('groups money the Indian way', () => {
    expect(fmtINR(12345678)).toBe('₹1,23,45,678')
    expect(fmtINR(-500)).toBe('-₹500')
    expect(fmtINR(1234.5, true)).toBe('₹1,234.50')
    expect(fmtNum(123456)).toBe('1,23,456')
  })
  it('shortens money for tiles', () => {
    expect(fmtINRShort(950)).toBe('₹950')
    expect(fmtINRShort(12300)).toBe('₹12.3 K')
    expect(fmtINRShort(1230000)).toBe('₹12.3 L')
    expect(fmtINRShort(45600000)).toBe('₹4.56 Cr')
    expect(fmtINRShort(100000)).toBe('₹1 L')
  })
  it('says how long ago', () => {
    const now = Date.parse('2026-12-04T12:00:00Z')
    expect(fmtAgo('2026-12-04T11:59:30Z', now)).toBe('just now')
    expect(fmtAgo('2026-12-04T11:55:00Z', now)).toBe('5 min ago')
    expect(fmtAgo('2026-12-04T09:00:00Z', now)).toBe('3 h ago')
    expect(fmtAgo('2026-12-03T10:00:00Z', now)).toBe('yesterday')
  })
})

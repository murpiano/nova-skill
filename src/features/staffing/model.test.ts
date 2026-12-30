import { describe, expect, it } from 'vitest'
import { calculateStaffing } from './model'

describe('calculateStaffing', () => {
  it('covers all seven days with ten employees on a five-day schedule', () => {
    expect(calculateStaffing(7)).toMatchObject({
      requiredPerDay: 7,
      baseHeadcount: 10,
      reserveHeadcount: 12,
      capacity: 49,
      margin: 1,
      status: 'balance',
    })
  })
  it('rounds daily seats before the weekly schedule to avoid an uncovered shift', () => {
    expect(calculateStaffing(7, 6)).toMatchObject({
      baseHeadcount: 9,
      reserveHeadcount: 10,
    })
  })
  it('changes workload and status at the coverage threshold', () => {
    expect(calculateStaffing(6)).toMatchObject({
      status: 'deficit',
      hoursPerManager: 8,
      margin: -6,
    })
    expect(calculateStaffing(8)).toMatchObject({
      status: 'reserve',
      hoursPerManager: 6,
      margin: 8,
    })
    expect(calculateStaffing(12).utilization).toBeCloseTo(57.142857)
  })
  it('treats the reserve as additional capacity, not an absence rate', () => {
    expect(calculateStaffing(7, 5, 0).reserveHeadcount).toBe(10)
    expect(calculateStaffing(7, 5, 30).reserveHeadcount).toBe(13)
  })
  it('rejects invalid counts and unsupported reserve assumptions', () => {
    for (const n of [0, -1, 2.5, NaN, Infinity, 31])
      expect(() => calculateStaffing(n)).toThrow(RangeError)
    expect(() => calculateStaffing(7, 5, NaN)).toThrow(RangeError)
    expect(() => calculateStaffing(7, 5, -1)).toThrow(RangeError)
  })
})

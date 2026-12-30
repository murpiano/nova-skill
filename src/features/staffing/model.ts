export const ASSUMPTIONS = {
  dailyHours: 48,
  usefulHours: 7,
  operatingDays: 7,
  extraCapacity: 20,
} as const

export type StaffingStatus = 'deficit' | 'balance' | 'reserve'

export function calculateStaffing(
  managers: number,
  shiftsPerWeek: 5 | 6 = 5,
  extraPercent = 20,
) {
  if (!Number.isInteger(managers) || managers < 1 || managers > 30) {
    throw new RangeError('Managers must be an integer between 1 and 30')
  }
  if (
    ![5, 6].includes(shiftsPerWeek) ||
    !Number.isFinite(extraPercent) ||
    extraPercent < 0 ||
    extraPercent > 100
  ) {
    throw new RangeError('Invalid weekly schedule or extra capacity')
  }
  const { dailyHours, usefulHours, operatingDays } = ASSUMPTIONS
  const requiredPerDay = Math.ceil(dailyHours / usefulHours)
  const weeklyShifts = requiredPerDay * operatingDays
  const status: StaffingStatus =
    managers < requiredPerDay
      ? 'deficit'
      : managers === requiredPerDay
        ? 'balance'
        : 'reserve'
  return {
    requiredPerDay,
    capacity: managers * usefulHours,
    hoursPerManager: dailyHours / managers,
    utilization: (dailyHours / (managers * usefulHours)) * 100,
    margin: managers * usefulHours - dailyHours,
    baseHeadcount: Math.ceil(weeklyShifts / shiftsPerWeek),
    reserveHeadcount: Math.ceil(
      (weeklyShifts / shiftsPerWeek) * (1 + extraPercent / 100),
    ),
    status,
  }
}

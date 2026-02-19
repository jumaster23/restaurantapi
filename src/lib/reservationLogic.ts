/**
 * APPROACH A — Manual Table Assignment with Interval Validation
 *
 * Key rules:
 * 1. Party size rounds UP to next available table capacity (7 → 8, 11 → 12)
 * 2. No time overlap on the same table: [start, end) — end == next start is OK
 * 3. VIP square tables A+B can be combined for capacity 6
 * 4. Default duration: 90 min. VIP/events: 120 or 180 min
 */

// ─── Time Utilities ─────────────────────────────────────────────────────────

/**
 * Convert "HH:MM" to total minutes from midnight
 */
export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Add minutes to "HH:MM" string → returns "HH:MM"
 */
export function addMinutes(time: string, minutes: number): string {
  const totalMinutes = timeToMinutes(time) + minutes;
  const hours = Math.floor(totalMinutes / 60) % 24;
  const mins = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

/**
 * Check if two time intervals overlap.
 * Rule: end == start of another is NOT an overlap (back-to-back allowed)
 */
export function intervalsOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  const aS = timeToMinutes(aStart);
  const aE = timeToMinutes(aEnd);
  const bS = timeToMinutes(bStart);
  const bE = timeToMinutes(bEnd);

  // Overlap if aS < bE AND bS < aE
  return aS < bE && bS < aE;
}

// ─── Capacity Rules ──────────────────────────────────────────────────────────

/**
 * Given a party size, return the minimum required table capacity.
 * Rounds UP: 7 → 8, 9 → 10, 11 → 12, etc.
 * Standard capacities: 2, 4, 6, 8, 10
 */
export function getMinimumCapacity(partySize: number): number {
  const standardCapacities = [2, 4, 6, 8, 10];
  const match = standardCapacities.find((c) => c >= partySize);
  if (match !== undefined) return match;
  // For very large parties, round up to next even number
  return partySize % 2 === 0 ? partySize : partySize + 1;
}

/**
 * Validate duration based on reservation type
 */
export function validateDuration(
  durationMins: number,
  isVip: boolean
): { valid: boolean; message?: string } {
  const allowedDurations = isVip ? [90, 120, 180] : [90];
  if (!allowedDurations.includes(durationMins)) {
    return {
      valid: false,
      message: isVip
        ? "VIP reservations allow durations of 90, 120, or 180 minutes."
        : "Standard reservations must be 90 minutes.",
    };
  }
  return { valid: true };
}

// ─── Overlap Validation ──────────────────────────────────────────────────────

export interface ExistingReservation {
  id: string;
  startTime: string;
  endTime: string;
  status: string;
}

/**
 * Check if a proposed time slot conflicts with existing reservations for a given table.
 * Cancelled/completed reservations are excluded from conflict checks.
 */
export function hasConflict(
  proposed: { startTime: string; endTime: string },
  existing: ExistingReservation[]
): ExistingReservation | null {
  const active = existing.filter(
    (r) => r.status !== "CANCELLED" && r.status !== "COMPLETED"
  );

  for (const res of active) {
    if (intervalsOverlap(proposed.startTime, proposed.endTime, res.startTime, res.endTime)) {
      return res;
    }
  }
  return null;
}

// ─── VIP Combined Table Logic ─────────────────────────────────────────────────

export interface TableOption {
  tableIds: string[];
  combinedCapacity: number;
  isCombined: boolean;
}

/**
 * For VIP area: determine if tables A+B should be combined.
 * Combined A+B capacity = 6.
 * Individual A or B capacity = 2, 3, or 4 (as configured).
 */
export function shouldCombineVipTables(partySize: number): boolean {
  // If party needs 5-6 seats and we're in VIP, combine A+B
  return partySize >= 5 && partySize <= 6;
}

// ─── Response Helpers ────────────────────────────────────────────────────────

export interface ApiError {
  error: string;
  code?: string;
  details?: unknown;
}

export function badRequest(message: string, code?: string): ApiError {
  return { error: message, code: code ?? "BAD_REQUEST" };
}

export function conflict(message: string, details?: unknown): ApiError {
  return { error: message, code: "CONFLICT", details };
}

export function notFound(resource: string): ApiError {
  return { error: `${resource} not found`, code: "NOT_FOUND" };
}

export function unprocessable(message: string, details?: unknown): ApiError {
  return { error: message, code: "UNPROCESSABLE", details };
}

// ─── Date Validation ─────────────────────────────────────────────────────────

export function validateFutureDateTime(
  dateStr: string,
  startTime: string
): { valid: boolean; message?: string } {
  const reservationDateTime = new Date(`${dateStr}T${startTime}:00`);
  const now = new Date();

  if (isNaN(reservationDateTime.getTime())) {
    return { valid: false, message: "Invalid date or time format." };
  }

  if (reservationDateTime <= now) {
    return {
      valid: false,
      message: "Reservations must be made for a future date and time.",
    };
  }

  return { valid: true };
}

export function isValidDateFormat(dateStr: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && !isNaN(new Date(dateStr).getTime());
}

export function isValidTimeFormat(timeStr: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(timeStr)) return false;
  const [h, m] = timeStr.split(":").map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

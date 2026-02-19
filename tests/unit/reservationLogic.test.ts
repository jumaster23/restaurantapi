import {
  timeToMinutes,
  addMinutes,
  intervalsOverlap,
  hasConflict,
  getMinimumCapacity,
  validateDuration,
  validateFutureDateTime,
  isValidDateFormat,
  isValidTimeFormat,
} from "../../src/lib/reservationLogic";

// ─── timeToMinutes ────────────────────────────────────────────
describe("timeToMinutes", () => {
  it("converts 00:00 to 0", () => {
    expect(timeToMinutes("00:00")).toBe(0);
  });
  it("converts 20:00 to 1200", () => {
    expect(timeToMinutes("20:00")).toBe(1200);
  });
  it("converts 23:59 to 1439", () => {
    expect(timeToMinutes("23:59")).toBe(1439);
  });
  it("converts 08:30 to 510", () => {
    expect(timeToMinutes("08:30")).toBe(510);
  });
});

// ─── addMinutes ───────────────────────────────────────────────
describe("addMinutes", () => {
  it("adds 90 minutes to 20:00 → 21:30", () => {
    expect(addMinutes("20:00", 90)).toBe("21:30");
  });
  it("adds 120 minutes to 20:00 → 22:00", () => {
    expect(addMinutes("20:00", 120)).toBe("22:00");
  });
  it("adds 180 minutes to 19:00 → 22:00", () => {
    expect(addMinutes("19:00", 180)).toBe("22:00");
  });
  it("handles midnight wrap around", () => {
    expect(addMinutes("23:00", 90)).toBe("00:30");
  });
});

// ─── intervalsOverlap ─────────────────────────────────────────
describe("intervalsOverlap", () => {
  it("detects overlap when B starts in the middle of A", () => {
    expect(intervalsOverlap("20:00", "21:30", "21:00", "22:30")).toBe(true);
  });

  it("detects overlap when B fully contains A", () => {
    expect(intervalsOverlap("20:30", "21:00", "20:00", "22:00")).toBe(true);
  });

  it("does NOT overlap when A ends exactly when B starts (back-to-back)", () => {
    expect(intervalsOverlap("20:00", "21:30", "21:30", "23:00")).toBe(false);
  });

  it("does NOT overlap when A ends exactly when B starts (reverse)", () => {
    expect(intervalsOverlap("21:30", "23:00", "20:00", "21:30")).toBe(false);
  });

  it("does NOT overlap when A is entirely before B", () => {
    expect(intervalsOverlap("18:00", "19:30", "20:00", "21:30")).toBe(false);
  });

  it("does NOT overlap when A is entirely after B", () => {
    expect(intervalsOverlap("22:00", "23:30", "20:00", "21:30")).toBe(false);
  });

  it("detects overlap when intervals are identical", () => {
    expect(intervalsOverlap("20:00", "21:30", "20:00", "21:30")).toBe(true);
  });

  it("detects overlap when B starts at the same time as A", () => {
    expect(intervalsOverlap("20:00", "21:30", "20:00", "21:00")).toBe(true);
  });
});

// ─── hasConflict ──────────────────────────────────────────────
describe("hasConflict — no overlap by mesa (Approach A core rule)", () => {
  const existingReservations = [
    {
      id: "res-1",
      startTime: "20:00",
      endTime: "21:30",
      status: "CONFIRMED",
    },
    {
      id: "res-2",
      startTime: "22:00",
      endTime: "23:30",
      status: "PENDING",
    },
  ];

  it("returns conflict when proposed overlaps existing", () => {
    const result = hasConflict(
      { startTime: "21:00", endTime: "22:30" },
      existingReservations
    );
    expect(result).not.toBeNull();
    expect(result?.id).toBe("res-1");
  });

  it("returns null for back-to-back reservations (no overlap)", () => {
    const result = hasConflict(
      { startTime: "21:30", endTime: "23:00" },
      existingReservations
    );
    expect(result).toBeNull();
  });

  it("ignores CANCELLED reservations — no conflict", () => {
    const withCancelled = [
      {
        id: "res-cancelled",
        startTime: "20:00",
        endTime: "21:30",
        status: "CANCELLED",
      },
    ];
    const result = hasConflict(
      { startTime: "20:00", endTime: "21:30" },
      withCancelled
    );
    expect(result).toBeNull();
  });

  it("ignores COMPLETED reservations — no conflict", () => {
    const withCompleted = [
      {
        id: "res-completed",
        startTime: "20:00",
        endTime: "21:30",
        status: "COMPLETED",
      },
    ];
    const result = hasConflict(
      { startTime: "20:00", endTime: "21:30" },
      withCompleted
    );
    expect(result).toBeNull();
  });

  it("returns null when no existing reservations", () => {
    const result = hasConflict({ startTime: "20:00", endTime: "21:30" }, []);
    expect(result).toBeNull();
  });
});

// ─── getMinimumCapacity ────────────────────────────────────────
describe("getMinimumCapacity — rounds party size up to next table capacity", () => {
  it("party of 1 → minimum capacity 2", () => {
    expect(getMinimumCapacity(1)).toBe(2);
  });
  it("party of 2 → minimum capacity 2", () => {
    expect(getMinimumCapacity(2)).toBe(2);
  });
  it("party of 3 → minimum capacity 4", () => {
    expect(getMinimumCapacity(3)).toBe(4);
  });
  it("party of 4 → minimum capacity 4", () => {
    expect(getMinimumCapacity(4)).toBe(4);
  });
  it("party of 5 → minimum capacity 6", () => {
    expect(getMinimumCapacity(5)).toBe(6);
  });
  it("party of 7 → minimum capacity 8", () => {
    expect(getMinimumCapacity(7)).toBe(8);
  });
  it("party of 9 → minimum capacity 10", () => {
    expect(getMinimumCapacity(9)).toBe(10);
  });
  it("party of 11 → minimum capacity 12", () => {
    expect(getMinimumCapacity(11)).toBe(12);
  });
});

// ─── validateDuration ─────────────────────────────────────────
describe("validateDuration", () => {
  it("allows 90 min for standard reservations", () => {
    expect(validateDuration(90, false).valid).toBe(true);
  });

  it("rejects 120 min for standard (non-VIP) reservations", () => {
    const result = validateDuration(120, false);
    expect(result.valid).toBe(false);
    expect(result.message).toBeDefined();
  });

  it("allows 90, 120, 180 min for VIP", () => {
    expect(validateDuration(90, true).valid).toBe(true);
    expect(validateDuration(120, true).valid).toBe(true);
    expect(validateDuration(180, true).valid).toBe(true);
  });

  it("rejects 60 min for both standard and VIP", () => {
    expect(validateDuration(60, false).valid).toBe(false);
    expect(validateDuration(60, true).valid).toBe(false);
  });
});

// ─── validateFutureDateTime ────────────────────────────────────
describe("validateFutureDateTime", () => {
  it("rejects a past date", () => {
    const result = validateFutureDateTime("2020-01-01", "20:00");
    expect(result.valid).toBe(false);
  });

  it("rejects today in the past hour", () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const dateStr = yesterday.toISOString().split("T")[0];
    const result = validateFutureDateTime(dateStr, "20:00");
    expect(result.valid).toBe(false);
  });

  it("accepts a clearly future date", () => {
    const result = validateFutureDateTime("2099-12-31", "23:59");
    expect(result.valid).toBe(true);
  });
});

// ─── format validators ────────────────────────────────────────
describe("isValidDateFormat", () => {
  it("accepts YYYY-MM-DD", () => expect(isValidDateFormat("2026-03-15")).toBe(true));
  it("rejects DD/MM/YYYY", () => expect(isValidDateFormat("15/03/2026")).toBe(false));
  it("rejects invalid date", () => expect(isValidDateFormat("2026-13-01")).toBe(false));
});

describe("isValidTimeFormat", () => {
  it("accepts HH:MM", () => expect(isValidTimeFormat("20:30")).toBe(true));
  it("accepts 00:00", () => expect(isValidTimeFormat("00:00")).toBe(true));
  it("rejects 25:00", () => expect(isValidTimeFormat("25:00")).toBe(false));
  it("rejects 20:60", () => expect(isValidTimeFormat("20:60")).toBe(false));
  it("rejects without leading zero", () => expect(isValidTimeFormat("9:00")).toBe(false));
});

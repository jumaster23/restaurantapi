import { NextRequest, NextResponse } from "next/server";
import { getReservations, getActiveReservationsForTable, createReservation } from "@/db/reservations";
import { getTablesByIds } from "@/db/tables";
import {
  badRequest, conflict, unprocessable,
  addMinutes, hasConflict, getMinimumCapacity,
  validateDuration, validateFutureDateTime,
  isValidDateFormat, isValidTimeFormat,
} from "@/lib/reservationLogic";

type ReservationTableWithReservation = {
  reservation: { id: string; startTime: string; endTime: string; status: string; guestName: string };
};

type TableWithArea = {
  id: string;
  areaId: string;
  number: string;
  capacity: number;
  vipPairKey: string | null;
  area: { id: string; name: string; slug: string; isVip: boolean };
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date");
    const areaId = searchParams.get("areaId");
    const status = searchParams.get("status");

    if (date && !isValidDateFormat(date)) {
      return NextResponse.json(badRequest("Invalid date format. Use YYYY-MM-DD"), { status: 400 });
    }

    const reservations = await getReservations({ date: date ?? undefined, areaId, status });
    return NextResponse.json({ data: reservations, total: reservations.length });
  } catch {
    return NextResponse.json({ error: "Failed to retrieve reservations" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      guestName, guestPhone, guestEmail,
      partySize, date, startTime,
      durationMins = 90, tableIds,
      isVip = false, notes,
    } = body;

    if (!guestName || !partySize || !date || !startTime || !tableIds) {
      return NextResponse.json(
        badRequest("Required fields: guestName, partySize, date, startTime, tableIds"),
        { status: 400 }
      );
    }

    if (!Array.isArray(tableIds) || tableIds.length === 0) {
      return NextResponse.json(
        badRequest("tableIds must be a non-empty array of table IDs"),
        { status: 400 }
      );
    }

    if (!isValidDateFormat(date)) {
      return NextResponse.json(badRequest("Invalid date format. Use YYYY-MM-DD"), { status: 400 });
    }

    if (!isValidTimeFormat(startTime)) {
      return NextResponse.json(badRequest("Invalid startTime format. Use HH:MM (24h)"), { status: 400 });
    }

    if (typeof partySize !== "number" || partySize < 1) {
      return NextResponse.json(badRequest("partySize must be a positive integer"), { status: 400 });
    }

    const dateTimeValidation = validateFutureDateTime(date, startTime);
    if (!dateTimeValidation.valid) {
      return NextResponse.json(unprocessable(dateTimeValidation.message!), { status: 422 });
    }

    const durationValidation = validateDuration(durationMins, isVip);
    if (!durationValidation.valid) {
      return NextResponse.json(badRequest(durationValidation.message!), { status: 400 });
    }

    const endTime = addMinutes(startTime, durationMins);
    const tables = await getTablesByIds(tableIds as string[]);

    if (tables.length !== tableIds.length) {
      const foundIds = tables.map((t: TableWithArea) => t.id);
      const missing = (tableIds as string[]).filter((id) => !foundIds.includes(id));
      return NextResponse.json(
        badRequest(`Tables not found or inactive: ${missing.join(", ")}`),
        { status: 400 }
      );
    }

    const areaIds = [...new Set(tables.map((t: TableWithArea) => t.areaId))];
    if (areaIds.length > 1) {
      return NextResponse.json(
        badRequest("All tables must belong to the same area."),
        { status: 400 }
      );
    }

    const area = tables[0].area;
    if (tableIds.length > 1) {
      if (!area.isVip) {
        return NextResponse.json(
          badRequest("Combining tables is only allowed in VIP areas."),
          { status: 400 }
        );
      }
      const vipKeys = tables
        .map((t: TableWithArea) => t.vipPairKey)
        .filter((key: string | null): key is string => key !== null);

      if (!vipKeys.includes("A") || !vipKeys.includes("B")) {
        return NextResponse.json(
          badRequest("Only VIP square tables A and B can be combined."),
          { status: 400 }
        );
      }
    }

    const totalCapacity = tables.reduce((sum: number, t: TableWithArea) => sum + t.capacity, 0);
    const minimumRequired = getMinimumCapacity(partySize);

    if (totalCapacity < minimumRequired) {
      return NextResponse.json(
        unprocessable(
          `Party of ${partySize} requires a table with at least ${minimumRequired} capacity. ` +
          `Selected table(s) only fit ${totalCapacity} guests.`
        ),
        { status: 422 }
      );
    }

    const reservationDate = new Date(date);

    for (const table of tables) {
      const existing = await getActiveReservationsForTable(table.id, reservationDate);
      const existingReservations = existing.map((rt: ReservationTableWithReservation) => ({
        id: rt.reservation.id,
        startTime: rt.reservation.startTime,
        endTime: rt.reservation.endTime,
        status: rt.reservation.status,
      }));

      const conflictingRes = hasConflict({ startTime, endTime }, existingReservations);
      if (conflictingRes) {
        return NextResponse.json(
          conflict(
            `Table '${table.number}' is already reserved from ${conflictingRes.startTime} to ${conflictingRes.endTime} on ${date}.`,
            { conflictingReservationId: conflictingRes.id, table: { id: table.id, number: table.number } }
          ),
          { status: 409 }
        );
      }
    }

    const reservation = await createReservation({
      guestName, guestPhone, guestEmail,
      partySize, date: reservationDate,
      startTime, endTime, durationMins,
      isVip, notes,
      tableIds: tableIds as string[],
      isCombined: tableIds.length > 1,
    });

    return NextResponse.json(
      { message: "Reservation created successfully.", data: reservation },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Failed to create reservation" }, { status: 500 });
  }
}
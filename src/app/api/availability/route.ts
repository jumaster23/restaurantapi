import { NextRequest, NextResponse } from "next/server";
import { getAvailableOptions } from "@/db/availability";
import {
  badRequest, addMinutes, getMinimumCapacity,
  isValidDateFormat, isValidTimeFormat, validateFutureDateTime,
} from "@/lib/reservationLogic";

const AREA_PREFERENCE_MAP: Record<string, string | null> = {
  VIP: "vip",
  TERRACE: "terraza",
  PATIO: "patio",
  LOBBY: "lobby",
  BAR: "bar",
  ANY: null,
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date");
    const partySizeStr = searchParams.get("partySize");
    const startTime = searchParams.get("startTime");
    const areaPreference = searchParams.get("areaPreference") ?? "ANY";
    const durationMinsStr = searchParams.get("durationMins") ?? "90";

    if (!date || !partySizeStr || !startTime) {
      return NextResponse.json(
        badRequest("Required query params: date, partySize, startTime"),
        { status: 400 }
      );
    }

    if (!isValidDateFormat(date)) {
      return NextResponse.json(badRequest("Invalid date format. Use YYYY-MM-DD"), { status: 400 });
    }

    if (!isValidTimeFormat(startTime)) {
      return NextResponse.json(badRequest("Invalid startTime format. Use HH:MM"), { status: 400 });
    }

    const dateTimeValidation = validateFutureDateTime(date, startTime);
    if (!dateTimeValidation.valid) {
      return NextResponse.json(badRequest(dateTimeValidation.message!), { status: 422 });
    }

    const partySize = parseInt(partySizeStr, 10);
    if (isNaN(partySize) || partySize < 1) {
      return NextResponse.json(badRequest("partySize must be a positive integer"), { status: 400 });
    }

    const durationMins = parseInt(durationMinsStr, 10);
    if (isNaN(durationMins) || ![90, 120, 180].includes(durationMins)) {
      return NextResponse.json(badRequest("durationMins must be 90, 120, or 180"), { status: 400 });
    }

    const prefUpper = areaPreference.toUpperCase();
    if (!Object.keys(AREA_PREFERENCE_MAP).includes(prefUpper)) {
      return NextResponse.json(
        badRequest(`areaPreference must be one of: ${Object.keys(AREA_PREFERENCE_MAP).join(", ")}`),
        { status: 400 }
      );
    }

    const endTime = addMinutes(startTime, durationMins);
    const minimumCapacity = getMinimumCapacity(partySize);
    const areaSlug = AREA_PREFERENCE_MAP[prefUpper];

    const options = await getAvailableOptions({
      date: new Date(date),
      startTime,
      endTime,
      minimumCapacity,
      areaSlug,
    });

    return NextResponse.json({
      query: {
        date, partySize, startTime, endTime, durationMins,
        minimumCapacityRequired: minimumCapacity,
        areaPreference: prefUpper,
      },
      available: options.length > 0,
      totalOptions: options.length,
      options,
      message: options.length === 0
        ? `No available tables found for party of ${partySize} on ${date} at ${startTime}.`
        : `Found ${options.length} available option(s).`,
    });
  } catch {
    return NextResponse.json({ error: "Failed to check availability" }, { status: 500 });
  }
}
import { NextRequest, NextResponse } from "next/server";
import { getAreaById } from "@/db/areas";
import { getTableByNumber, createTable } from "@/db/tables";
import { badRequest, conflict, notFound } from "@/lib/reservationLogic";

interface RouteParams {
  params: { areaId: string };
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { areaId } = params;
    const body = await req.json();
    const { number, capacity, tableType, vipPairKey } = body;

    if (!number || !capacity || !tableType) {
      return NextResponse.json(
        badRequest("Fields 'number', 'capacity', and 'tableType' are required."),
        { status: 400 }
      );
    }

    if (!["STANDARD", "CIRCULAR", "VIP_SQUARE"].includes(tableType)) {
      return NextResponse.json(
        badRequest("tableType must be one of: STANDARD, CIRCULAR, VIP_SQUARE"),
        { status: 400 }
      );
    }

    if (typeof capacity !== "number" || capacity < 1) {
      return NextResponse.json(
        badRequest("capacity must be a positive integer"),
        { status: 400 }
      );
    }

    const area = await getAreaById(areaId);
    if (!area) {
      return NextResponse.json(notFound("Area"), { status: 404 });
    }

    if (area.tables.length >= area.maxTables) {
      const message = area.isVip
        ? `VIP area '${area.name}' has reached its maximum of ${area.maxTables} tables. No additional tables are allowed.`
        : `Area '${area.name}' has reached its maximum of ${area.maxTables} tables.`;
      return NextResponse.json(conflict(message), { status: 409 });
    }

    const existing = await getTableByNumber(areaId, number);
    if (existing) {
      return NextResponse.json(
        conflict(`Table number '${number}' already exists in this area.`),
        { status: 409 }
      );
    }

    const table = await createTable({ areaId, number, capacity, tableType, vipPairKey });
    return NextResponse.json(
      { message: "Table added successfully.", data: table },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Failed to create table" }, { status: 500 });
  }
}
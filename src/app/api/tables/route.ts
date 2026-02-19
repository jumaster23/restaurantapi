import { NextRequest, NextResponse } from "next/server";
import { getTables } from "@/db/tables";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const areaId = searchParams.get("areaId");
    const activeOnly = searchParams.get("activeOnly") !== "false";

    const tables = await getTables(areaId, activeOnly);
    return NextResponse.json({ data: tables, total: tables.length });
  } catch {
    return NextResponse.json({ error: "Failed to retrieve tables" }, { status: 500 });
  }
}
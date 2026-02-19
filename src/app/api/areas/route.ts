import { NextResponse } from "next/server";
import { getAllAreas } from "@/db/areas";

export async function GET() {
  try {
    const areas = await getAllAreas();
    return NextResponse.json({ data: areas, total: areas.length });
  } catch {
    return NextResponse.json({ error: "Failed to retrieve areas" }, { status: 500 });
  }
}
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json(
      {
        status: "ok",
        timestamp: new Date().toISOString(),
        service: "restaurant-reservations-api",
        version: "1.0.0",
        database: "connected",
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        status: "error",
        timestamp: new Date().toISOString(),
        service: "restaurant-reservations-api",
        database: "disconnected",
        error: "Database connection failed",
      },
      { status: 503 }
    );
  }
}
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import seedData from "../../../../data/seed.json";

export async function POST() {
  try {
    // Check if seed already ran
    const existingAreas = await prisma.area.count();
    if (existingAreas > 0) {
      return NextResponse.json(
        {
          message: "Database already seeded.",
          areasCount: existingAreas,
          hint: "Use DELETE /seed to reset, then POST /seed again.",
        },
        { status: 200 }
      );
    }

    const results: { area: string; tables: number }[] = [];

    for (const areaData of seedData.areas) {
      const area = await prisma.area.create({
        data: {
          name: areaData.name,
          slug: areaData.slug,
          maxTables: areaData.maxTables,
          isVip: areaData.isVip,
          tables: {
            create: areaData.tables.map((t) => ({
              number: t.number,
              capacity: t.capacity,
              tableType: t.tableType as "STANDARD" | "CIRCULAR" | "VIP_SQUARE",
              isVipSpecial: (t as { isVipSpecial?: boolean }).isVipSpecial ?? false,
              vipPairKey: (t as { vipPairKey?: string }).vipPairKey ?? null,
            })),
          },
        },
        include: { tables: true },
      });

      results.push({ area: area.name, tables: area.tables.length });
    }

    return NextResponse.json(
      {
        message: "Database seeded successfully.",
        seeded: results,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[SEED ERROR]", error);
    return NextResponse.json(
      { error: "Seed failed", details: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    // Delete in order respecting FK constraints
    await prisma.reservationTable.deleteMany();
    await prisma.reservation.deleteMany();
    await prisma.table.deleteMany();
    await prisma.area.deleteMany();

    return NextResponse.json({ message: "Database reset successfully." });
  } catch (error) {
    console.error("[SEED RESET ERROR]", error);
    return NextResponse.json(
      { error: "Reset failed", details: String(error) },
      { status: 500 }
    );
  }
}

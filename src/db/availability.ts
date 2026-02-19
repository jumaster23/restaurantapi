import { prisma } from "@/lib/prisma";
import { intervalsOverlap } from "@/lib/reservationLogic";

interface AvailabilityOption {
  type: "single" | "combined";
  tableIds: string[];
  tableNumbers: string[];
  totalCapacity: number;
  area: { id: string; name: string; slug: string; isVip: boolean };
  isCombined: boolean;
  note?: string;
}

type TableWithReservations = {
  id: string;
  number: string;
  capacity: number;
  isVipSpecial: boolean;
  vipPairKey: string | null;
  area: { id: string; name: string; slug: string; isVip: boolean };
  reservationTables: { reservation: { id: string; startTime: string; endTime: string; status: string } }[];
};

export async function getAvailableOptions(params: {
  date: Date;
  startTime: string;
  endTime: string;
  minimumCapacity: number;
  areaSlug: string | null;
}): Promise<AvailabilityOption[]> {
  const { date, startTime, endTime, minimumCapacity, areaSlug } = params;

  const tables = await prisma.table.findMany({
    where: {
      isActive: true,
      capacity: { gte: minimumCapacity },
      ...(areaSlug ? { area: { slug: areaSlug } } : {}),
    },
    include: {
      area: true,
      reservationTables: {
        where: {
          reservation: {
            date,
            status: { notIn: ["CANCELLED", "COMPLETED"] },
          },
        },
        include: {
          reservation: {
            select: { id: true, startTime: true, endTime: true, status: true },
          },
        },
      },
    },
    orderBy: [{ capacity: "asc" }, { number: "asc" }],
  });

  const availableTables = tables.filter(
    (table: TableWithReservations) =>
      !table.reservationTables.some((rt: TableWithReservations["reservationTables"][number]) =>
        intervalsOverlap(startTime, endTime, rt.reservation.startTime, rt.reservation.endTime)
      )
  );

  const options: AvailabilityOption[] = [];

  for (const table of availableTables) {
    if (table.isVipSpecial) continue;
    options.push({
      type: "single",
      tableIds: [table.id],
      tableNumbers: [table.number],
      totalCapacity: table.capacity,
      area: { id: table.area.id, name: table.area.name, slug: table.area.slug, isVip: table.area.isVip },
      isCombined: false,
    });
  }

  const vipA = availableTables.find((t: TableWithReservations) => t.vipPairKey === "A");
  const vipB = availableTables.find((t: TableWithReservations) => t.vipPairKey === "B");

  if (vipA && vipB) {
    const combinedCapacity = vipA.capacity + vipB.capacity;
    if (combinedCapacity >= minimumCapacity) {
      options.push({
        type: "combined",
        tableIds: [vipA.id, vipB.id],
        tableNumbers: [vipA.number, vipB.number],
        totalCapacity: combinedCapacity,
        area: { id: vipA.area.id, name: vipA.area.name, slug: vipA.area.slug, isVip: vipA.area.isVip },
        isCombined: true,
        note: "VIP tables A+B combined",
      });
    }
  } else {
    if (vipA && vipA.capacity >= minimumCapacity) {
      options.push({
        type: "single",
        tableIds: [vipA.id],
        tableNumbers: [vipA.number],
        totalCapacity: vipA.capacity,
        area: { id: vipA.area.id, name: vipA.area.name, slug: vipA.area.slug, isVip: vipA.area.isVip },
        isCombined: false,
      });
    }
    if (vipB && vipB.capacity >= minimumCapacity) {
      options.push({
        type: "single",
        tableIds: [vipB.id],
        tableNumbers: [vipB.number],
        totalCapacity: vipB.capacity,
        area: { id: vipB.area.id, name: vipB.area.name, slug: vipB.area.slug, isVip: vipB.area.isVip },
        isCombined: false,
      });
    }
  }

  return options;
}
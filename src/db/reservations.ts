import { prisma } from "@/lib/prisma";

type ReservationStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";

const RESERVATION_INCLUDE = {
  reservationTables: {
    include: {
      table: {
        include: {
          area: { select: { id: true, name: true, slug: true } },
        },
      },
    },
  },
} as const;

export async function getReservations(filters: {
  date?: string;
  areaId?: string | null;
  status?: string | null;
}) {
  const where: Record<string, unknown> = {};

  if (filters.date) where.date = new Date(filters.date);
  if (filters.status) where.status = filters.status;

  return prisma.reservation.findMany({
    where: {
      ...where,
      ...(filters.areaId
        ? { reservationTables: { some: { table: { areaId: filters.areaId } } } }
        : {}),
    },
    include: RESERVATION_INCLUDE,
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });
}

export async function getReservationById(id: string) {
  return prisma.reservation.findUnique({
    where: { id },
    include: RESERVATION_INCLUDE,
  });
}

export async function getActiveReservationsForTable(tableId: string, date: Date) {
  return prisma.reservationTable.findMany({
    where: {
      tableId,
      reservation: {
        date,
        status: { notIn: ["CANCELLED", "COMPLETED"] },
      },
    },
    include: {
      reservation: {
        select: {
          id: true,
          startTime: true,
          endTime: true,
          status: true,
          guestName: true,
        },
      },
    },
  });
}

export async function createReservation(data: {
  guestName: string;
  guestPhone?: string | null;
  guestEmail?: string | null;
  partySize: number;
  date: Date;
  startTime: string;
  endTime: string;
  durationMins: number;
  isVip: boolean;
  notes?: string | null;
  tableIds: string[];
  isCombined: boolean;
}) {
  return prisma.reservation.create({
    data: {
      guestName: data.guestName,
      guestPhone: data.guestPhone ?? null,
      guestEmail: data.guestEmail ?? null,
      partySize: data.partySize,
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
      durationMins: data.durationMins,
      isVip: data.isVip,
      notes: data.notes ?? null,
      status: "PENDING",
      reservationTables: {
        create: data.tableIds.map((tableId) => ({
          tableId,
          isCombined: data.isCombined,
        })),
      },
    },
    include: RESERVATION_INCLUDE,
  });
}

export async function updateReservationStatus(id: string, status: ReservationStatus) {
  return prisma.reservation.update({
    where: { id },
    data: { status },
    include: RESERVATION_INCLUDE,
  });
}
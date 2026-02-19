import { prisma } from "@/lib/prisma";

type TableWithArea = {
  id: string;
  number: string;
  capacity: number;
  tableType: string;
  isVipSpecial: boolean;
  vipPairKey: string | null;
  isActive: boolean;
  area: { id: string; name: string; slug: string; isVip: boolean };
};

export async function getTables(areaId?: string | null, activeOnly = true) {
  const tables = await prisma.table.findMany({
    where: {
      ...(areaId ? { areaId } : {}),
      ...(activeOnly ? { isActive: true } : {}),
    },
    include: {
      area: { select: { id: true, name: true, slug: true, isVip: true } },
    },
    orderBy: [{ area: { name: "asc" } }, { number: "asc" }],
  });

  return tables.map((t: TableWithArea) => ({
    id: t.id,
    number: t.number,
    capacity: t.capacity,
    tableType: t.tableType,
    isVipSpecial: t.isVipSpecial,
    vipPairKey: t.vipPairKey,
    isActive: t.isActive,
    area: t.area,
  }));
}

export async function getTablesByIds(tableIds: string[]) {
  return prisma.table.findMany({
    where: { id: { in: tableIds }, isActive: true },
    include: { area: true },
  });
}

export async function getTableByNumber(areaId: string, number: string) {
  return prisma.table.findUnique({
    where: { areaId_number: { areaId, number } },
  });
}

export async function createTable(data: {
  areaId: string;
  number: string;
  capacity: number;
  tableType: "STANDARD" | "CIRCULAR" | "VIP_SQUARE";
  vipPairKey?: string | null;
}) {
  return prisma.table.create({
    data: {
      number: data.number,
      capacity: data.capacity,
      tableType: data.tableType,
      areaId: data.areaId,
      isVipSpecial: data.tableType === "VIP_SQUARE",
      vipPairKey: data.vipPairKey ?? null,
    },
    include: { area: { select: { name: true, slug: true } } },
  });
}
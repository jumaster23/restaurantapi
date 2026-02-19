import { prisma } from "@/lib/prisma";

type AreaWithActiveTables = {
  id: string;
  name: string;
  slug: string;
  maxTables: number;
  isVip: boolean;
  createdAt: Date;
  tables: { id: string }[];
};

export async function getAllAreas() {
  const areas = await prisma.area.findMany({
    include: {
      tables: { where: { isActive: true }, select: { id: true } },
    },
    orderBy: { name: "asc" },
  });

  return areas.map((area: AreaWithActiveTables) => ({
    id: area.id,
    name: area.name,
    slug: area.slug,
    maxTables: area.maxTables,
    isVip: area.isVip,
    currentTableCount: area.tables.length,
    availableSlots: area.maxTables - area.tables.length,
    createdAt: area.createdAt,
  }));
}

export async function getAreaById(areaId: string) {
  return prisma.area.findUnique({
    where: { id: areaId },
    include: {
      tables: { where: { isActive: true }, select: { id: true } },
    },
  });
}
import { PrismaClient } from "@/lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Client Prisma en singleton.
 *
 * Prisma 7 fonctionne avec un *driver adapter* : la connexion runtime est
 * fournie au client via `PrismaPg` (et non plus par `url` dans le schéma).
 *
 * En développement, Next.js recharge les modules à chaque hot-reload : sans
 * singleton, on créerait une nouvelle connexion à chaque rechargement et on
 * épuiserait le pool Postgres. On réutilise donc l'instance via `globalThis`.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

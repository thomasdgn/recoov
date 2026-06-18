import { prisma } from "@/server/db";

/**
 * Contexte d'organisation courant.
 *
 * TODO(auth) : remplacer par l'organisation issue de la session utilisateur
 * une fois l'authentification câblée. En attendant, on retombe sur la première
 * organisation en base (utile en dev avec la seed `Recoov Demo`).
 */
export async function getCurrentOrgId(): Promise<string> {
  const org = await prisma.organization.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!org) {
    throw new Error(
      "Aucune organisation trouvée. Lancez `npm run db:seed` pour créer l'organisation de démonstration.",
    );
  }
  return org.id;
}

/** Utilisateur courant (null tant que l'auth n'est pas câblée). */
export async function getCurrentUserId(): Promise<string | null> {
  return null;
}

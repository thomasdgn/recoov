import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { runDueReminders } from "../services/reminders";

/**
 * Lancement MANUEL du moteur de relance pour le MVP.
 *
 *   npm run reminders:run
 *
 * Parcourt toutes les organisations, exécute les relances dues en mode sandbox
 * (aucun envoi réel) et affiche un récapitulatif.
 */
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const orgs = await prisma.organization.findMany({ select: { id: true, name: true } });
  if (orgs.length === 0) {
    console.log("Aucune organisation. Lancez `npm run db:seed`.");
    return;
  }

  for (const org of orgs) {
    const summary = await runDueReminders(prisma, org.id);
    console.log(`\n🏢 ${org.name}`);
    console.log(
      `   Analysées: ${summary.invoicesScanned} | Envoyées: ${summary.sent} | À valider: ${summary.held} | Ignorées: ${summary.skipped} | Échecs: ${summary.failed}`,
    );
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error("❌ Échec du moteur:", e);
    await prisma.$disconnect();
    process.exit(1);
  });

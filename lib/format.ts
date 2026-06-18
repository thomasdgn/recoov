/** Helpers de formatage (affichage). */

/** Formate un montant en centimes vers une chaîne monétaire FR. */
export function formatCents(cents: number, currency = "EUR"): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

/** Formate une date ISO (yyyy-mm-dd) en jj/mm/aaaa. */
export function formatIsoDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

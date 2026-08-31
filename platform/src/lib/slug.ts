/**
 * Translittération d'un nom lisible en identifiant de dossier.
 *
 * Vit dans son propre module, sans `server-only` : le formulaire de création
 * s'en sert côté client pour montrer l'identifiant obtenu avant validation,
 * et le serveur pour le calculer pour de bon. Les deux doivent donner
 * exactement le même résultat.
 *
 * `Hôpital Nord` → `hopital-nord`
 */
export function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

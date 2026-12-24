/**
 * Filtres de saisie : chaque champ n'accepte que ce qui a du sens pour lui.
 * Mêmes règles que l'application mobile (app/utils/saisie.ts).
 */

/** Chiffres uniquement, avec une longueur maximale facultative. */
export const chiffres = (t: string, max?: number): string => {
  const c = t.replace(/\D/g, '');
  return max ? c.slice(0, max) : c;
};

/** Lettres (accents compris), espace, apostrophe et trait d'union : « Jean-Marie », « N'Dri ». */
export const saisirNom = (t: string): string => t.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ' -]/g, '').replace(/\s{2,}/g, ' ').replace(/^\s+/, '');

/** Nombre décimal avec un seul séparateur (virgule ou point), affiché en virgule. */
export const saisirDecimal = (t: string): string => {
  const propre = t.replace(/[^\d.,]/g, '').replace('.', ',');
  const i = propre.indexOf(',');
  return i < 0 ? propre : propre.slice(0, i + 1) + propre.slice(i + 1).replace(/[.,]/g, '');
};

/** Un nom doit contenir au moins 2 lettres. */
export const nomValide = (t: string | null | undefined): boolean => ((t ?? '').match(/[A-Za-zÀ-ÖØ-öø-ÿ]/g) || []).length >= 2;

export const emailValide = (t: string | null | undefined): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((t ?? '').trim());

export const MESSAGE_EMAIL = 'Adresse e-mail incorrecte. Exemple : nom@gmail.com';
export const MESSAGE_CIN = 'Le numéro de CIN doit contenir 12 chiffres.';

/**
 * Erreurs de validation renvoyées par le serveur, rangées sous les noms de champs du formulaire.
 * `cles` traduit les noms de l'API (« chauff_cin ») vers ceux du formulaire (« cin »).
 */
export function erreursParChamp(serveur: Record<string, string>, cles: Record<string, string>): Record<string, string> {
  const r: Record<string, string> = {};
  for (const [k, v] of Object.entries(serveur)) if (cles[k]) r[cles[k]] = v;
  return r;
}

import type { Tonalite } from '@/components/ui';

/** Compagnie : 1 active, 2 inactive, 3 supprimée. */
export function etatCompagnie(statut: any): { libelle: string; tonalite: Tonalite } {
  const s = Number(statut);
  if (s === 3) return { libelle: 'Supprimée', tonalite: 'danger' };
  if (s === 2) return { libelle: 'Inactive', tonalite: 'neutre' };
  return { libelle: 'Active', tonalite: 'succes' };
}

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
/** « 2026-11 » → « nov. 2026 » */
export function libelleMois(m?: string): string {
  const [a, n] = String(m || '').split('-');
  return MOIS_COURTS[Number(n) - 1] ? `${MOIS_COURTS[Number(n) - 1]} ${a}` : '';
}

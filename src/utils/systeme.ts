import type { Tonalite } from '@/components/ui';

/**
 * Tranche de commission (état calculé par l'API) : versée, versement déclaré à vérifier
 * par FANDRIO, à verser, averti (7 jours sans versement), suspendu (plus de 14 jours).
 */
export function etatCollecte(c: any): { cle: 'payee' | 'verifier' | 'attente' | 'retard'; libelle: string; tonalite: Tonalite } {
  if (Number(c?.statut) === 2 || c?.etat === 'verse') return { cle: 'payee', libelle: 'Versée', tonalite: 'succes' };
  if (Number(c?.statut) === 3 || c?.etat === 'declare') return { cle: 'verifier', libelle: 'Versement à vérifier', tonalite: 'info' };
  if (c?.etat === 'suspendu') return { cle: 'retard', libelle: 'Non versée · suspension', tonalite: 'danger' };
  if (c?.etat === 'averti') return { cle: 'retard', libelle: 'Non versée · averti', tonalite: 'danger' };
  return { cle: 'attente', libelle: 'À verser', tonalite: 'alerte' };
}

/** « depuis 3 jours » pour une tranche non versée. */
export const depuisJours = (c: any): string => {
  const j = Number(c?.jours_ecoules) || 0;
  return j <= 0 ? 'depuis aujourd’hui' : `depuis ${j} jour${j > 1 ? 's' : ''}`;
};

/** Choix proposés pour le nombre de voyages par versement (la valeur actuelle est toujours incluse). */
export const optionsSeuil = (actuel?: number): number[] => Array.from(new Set([1, 3, 5, 10, 15, 20, 30, ...(actuel ? [actuel] : [])])).sort((a, b) => a - b);
export const libelleSeuil = (n: number): string => (n === 1 ? 'Après chaque voyage' : `Tous les ${n} voyages`);

/** Compagnie : 1 active, 2 inactive, 3 supprimée ; suspendue = commission impayée. */
export function etatCompagnie(statut: any, suspendu?: boolean): { libelle: string; tonalite: Tonalite } {
  const s = Number(statut);
  if (s === 3) return { libelle: 'Supprimée', tonalite: 'danger' };
  if (s === 2) return { libelle: 'Inactive', tonalite: 'neutre' };
  if (suspendu) return { libelle: 'Suspendue', tonalite: 'danger' };
  return { libelle: 'Active', tonalite: 'succes' };
}

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
/** « 2026-11 » → « nov. 2026 » */
export function libelleMois(m?: string): string {
  const [a, n] = String(m || '').split('-');
  return MOIS_COURTS[Number(n) - 1] ? `${MOIS_COURTS[Number(n) - 1]} ${a}` : '';
}

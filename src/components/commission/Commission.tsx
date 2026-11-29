import { Bell, Building2, CheckCircle2, CreditCard, History, Landmark, Settings2, ShieldAlert, ShieldCheck, TriangleAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Carte, Vide } from '@/components/ui';
import { ariary } from '@/utils/format';

/**
 * Commission FANDRIO versée par tranche de voyages : barre de progression
 * de la tranche en cours et journal des actions (qui a fait quoi, quand).
 * Partagé par l'admin compagnie (Portefeuille) et l'admin système (fiche compagnie).
 */

export interface TrancheEnCours {
  nb_voyages: number;
  seuil: number;
  commission_cumulee: number;
  premier_voyage: string | null;
  date_limite: string | null;
}

export function ProgressionTranche({ tranche, pourCompagnie }: { tranche?: TrancheEnCours | null; pourCompagnie?: boolean }) {
  if (!tranche) return null;
  const { nb_voyages: n, seuil } = tranche;
  const pct = Math.min(100, Math.round((n / Math.max(1, seuil)) * 100));
  return (
    <Carte className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <span>
          <span className="block text-[12.5px] font-bold text-encre-douce">Tranche en cours</span>
          <b className="text-[20px] tabular-nums">
            {n} / {seuil} voyage{seuil > 1 ? 's' : ''}
          </b>
        </span>
        <span className="text-right">
          <span className="block text-[12.5px] font-bold text-encre-douce">Commission cumulée</span>
          <b className="text-[20px] tabular-nums">{ariary(tranche.commission_cumulee)}</b>
        </span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-ocean-50" role="progressbar" aria-valuemin={0} aria-valuemax={seuil} aria-valuenow={n} aria-label="Voyages comptés dans la tranche">
        <div className="h-full rounded-full bg-ocean-800 transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      <p className="m-0 text-[13px] font-semibold leading-relaxed text-encre-douce">
        {n === 0
          ? `Chaque voyage terminé avec des billets vendus en ligne compte. ${pourCompagnie ? 'Vous verserez' : 'La compagnie versera'} la commission tous les ${seuil} voyages.`
          : `Encore ${Math.max(0, seuil - n)} voyage${seuil - n > 1 ? 's' : ''} avant le versement${tranche.date_limite ? `, ou au plus tard le ${tranche.date_limite} (30 jours après le premier voyage)` : ''}.`}
      </p>
    </Carte>
  );
}

const ACTIONS: Record<string, { icone: LucideIcon; couleur: string }> = {
  tranche_creee: { icone: Landmark, couleur: 'text-alerte bg-alerte-fond' },
  versement_declare: { icone: CreditCard, couleur: 'text-ocean-800 bg-ocean-50' },
  versement_refuse: { icone: TriangleAlert, couleur: 'text-danger bg-danger-fond' },
  versement_recu: { icone: CheckCircle2, couleur: 'text-succes bg-succes-fond' },
  versement_confirme: { icone: CheckCircle2, couleur: 'text-succes bg-succes-fond' },
  rappel: { icone: Bell, couleur: 'text-alerte bg-alerte-fond' },
  relance: { icone: Bell, couleur: 'text-alerte bg-alerte-fond' },
  avertissement: { icone: TriangleAlert, couleur: 'text-danger bg-danger-fond' },
  suspension: { icone: ShieldAlert, couleur: 'text-danger bg-danger-fond' },
  reactivation: { icone: ShieldCheck, couleur: 'text-succes bg-succes-fond' },
  parametres: { icone: Settings2, couleur: 'text-encre-douce bg-neutre-fond' },
};

export function JournalCommission({ journal, limite }: { journal?: any[]; limite?: number }) {
  const lignes = (journal || []).slice(0, limite ?? undefined);
  if (!lignes.length) {
    return <Vide icone={History} titre="Aucune action pour le moment" />;
  }
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {lignes.map((j) => {
        const a = ACTIONS[j.action] || { icone: Building2, couleur: 'text-encre-douce bg-neutre-fond' };
        const Icone = a.icone;
        return (
          <li key={j.id} className="flex gap-3 border-b border-separateur px-4 py-3 last:border-b-0">
            <span className={`mt-0.5 grid h-8 w-8 flex-none place-items-center rounded-full ${a.couleur}`} aria-hidden>
              <Icone className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-bold leading-snug">{j.message}</span>
              <span className="text-[12.5px] font-semibold text-encre-douce">
                {j.date} · {j.par}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

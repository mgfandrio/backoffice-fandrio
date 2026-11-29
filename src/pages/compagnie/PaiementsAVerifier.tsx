import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Clock, MessageSquareText, ShieldCheck, Smartphone, X } from 'lucide-react';
import { api, messageErreur } from '@/api/client';
import { obtenir } from '@/api/requetes';
import { Bouton, Carte, Dialogue, Erreur, Pastille, Squelette, Vide } from '@/components/ui';
import { ariary, pluriel } from '@/utils/format';

/**
 * Paiements à vérifier : le client a envoyé l'argent par mobile money au numéro de la
 * compagnie et saisi la référence reçue par SMS. La compagnie compare cette référence
 * avec le SMS reçu sur son téléphone, puis confirme (billet prêt) ou refuse (places
 * remises en vente, client prévenu).
 */

interface PaiementAVerifier {
  res_id: number;
  billet: string;
  client: string;
  telephone?: string | null;
  voyage: string;
  voyage_id: number;
  nb_places: number;
  sieges: (string | number)[];
  voyageurs: string[];
  operateur?: string | null;
  reference?: string | null;
  part_payee: number;
  montant_attendu: number;
  montant_total: number;
  reste_au_guichet: number;
  envoye_le?: string | null;
  minutes: number;
  en_retard: boolean;
}

interface Donnees {
  paiements: PaiementAVerifier[];
  total: number;
  en_retard: number;
  comptes: { operateur: string; numero: string }[];
  delai_minutes: number;
}

/** « depuis 3 min », « depuis 1 h 20 ». */
function depuisMinutes(m: number): string {
  if (m < 1) return 'à l’instant';
  if (m < 60) return `depuis ${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return `depuis ${h} h${r ? ` ${String(r).padStart(2, '0')}` : ''}`;
}

export default function PaiementsAVerifier() {
  const queryClient = useQueryClient();
  const [action, setAction] = useState<{ type: 'confirmer' | 'refuser'; p: PaiementAVerifier } | null>(null);
  const [motif, setMotif] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ titre: string; texte: string } | null>(null);

  const requete = useQuery({
    queryKey: ['paiements', 'a-verifier'],
    queryFn: async () => (await obtenir('/api/adminCompagnie/paiements/a-verifier')).data as Donnees,
    refetchInterval: 30_000,
  });
  const d = requete.data;
  const liste = d?.paiements || [];
  const seuil = d?.delai_minutes ?? 10;

  const ouvrir = (type: 'confirmer' | 'refuser', p: PaiementAVerifier) => {
    setMotif('');
    setAction({ type, p });
  };

  const executer = async () => {
    if (!action) return;
    setEnvoi(true);
    try {
      const r =
        action.type === 'confirmer'
          ? await api.post(`/api/adminCompagnie/paiements/${action.p.res_id}/confirmer`)
          : await api.post(`/api/adminCompagnie/paiements/${action.p.res_id}/refuser`, motif.trim() ? { motif: motif.trim() } : {});
      setMessage({
        titre: action.type === 'confirmer' ? 'Paiement confirmé' : 'Paiement refusé',
        texte: r.data?.message || (action.type === 'confirmer' ? 'Le client a reçu son billet.' : 'Les places sont de nouveau en vente et le client est prévenu.'),
      });
      setAction(null);
    } catch (e) {
      setAction(null);
      setMessage({ titre: action.type === 'confirmer' ? 'Paiement non confirmé' : 'Paiement non refusé', texte: `${messageErreur(e)} Actualisez la liste puis réessayez.` });
    } finally {
      setEnvoi(false);
      queryClient.invalidateQueries({ queryKey: ['paiements'] });
      queryClient.invalidateQueries({ queryKey: ['restes'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    }
  };

  return (
    <div className="flex flex-col gap-4 p-4 sm:px-7 sm:py-6">
      {/* Rappel : où regarder */}
      <Carte className="flex items-start gap-3 border-l-4 border-l-ocean-800 p-4">
        <MessageSquareText className="mt-0.5 h-6 w-6 flex-none text-ocean-800" aria-hidden />
        <div className="flex min-w-0 flex-col gap-2">
          <p className="m-0 text-[15px] font-extrabold text-encre">Comparez la référence avec le SMS reçu sur votre téléphone</p>
          {d?.comptes?.length ? (
            <div className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold text-encre-douce">
              Numéros :
              {d.comptes.map((c) => (
                <span key={`${c.operateur}-${c.numero}`} className="inline-flex items-center gap-1.5 rounded-full bg-ocean-50 px-3 py-1 text-[13.5px] font-bold text-ocean-950">
                  <Smartphone className="h-3.5 w-3.5" aria-hidden />
                  {c.operateur} {c.numero}
                </span>
              ))}
            </div>
          ) : (
            !requete.isLoading && (
              <p className="m-0 text-[13.5px] font-semibold text-encre-douce">
                Aucun numéro de paiement actif : ajoutez vos numéros dans{' '}
                <Link to="/compagnie/paiements" className="font-extrabold">
                  Modes de paiement
                </Link>
                .
              </p>
            )
          )}
          <p className="m-0 text-[13px] font-semibold text-encre-douce">
            Même référence et même montant : « Confirmer le paiement ». Aucun SMS avec cette référence : « Refuser ». La liste s’actualise toute seule.
          </p>
        </div>
      </Carte>

      {!!d?.en_retard && (
        <div role="alert" className="flex items-center gap-3 rounded-carte border-2 border-danger bg-danger-fond p-4 text-danger">
          <AlertTriangle className="h-6 w-6 flex-none" aria-hidden />
          <b className="text-[15px]">
            {d.en_retard > 1 ? `${d.en_retard} clients attendent` : 'Un client attend'} depuis plus de {seuil} minutes : vérifiez en priorité les paiements en rouge.
          </b>
        </div>
      )}

      {requete.isLoading ? (
        <div className="flex flex-col gap-3">{[0, 1].map((i) => <Squelette key={i} className="h-44" />)}</div>
      ) : requete.isError ? (
        <Erreur message={messageErreur(requete.error)} onReessayer={() => requete.refetch()} />
      ) : liste.length === 0 ? (
        <Carte>
          <Vide icone={CheckCircle2} titre="Aucun paiement à vérifier">
            Quand un client paie par mobile money et saisit sa référence, son paiement apparaît ici. Vous serez aussi prévenu par une notification.
          </Vide>
        </Carte>
      ) : (
        <>
          <p className="m-0 text-[14px] font-bold text-encre-douce">{pluriel(liste.length, 'paiement')} à vérifier, du plus ancien au plus récent.</p>
          {liste.map((p) => (
            <Carte key={p.res_id} className={`flex flex-col gap-4 p-5 lg:flex-row lg:items-center ${p.en_retard ? '!border-2 !border-danger' : ''}`}>
              {/* Référence et montant */}
              <div className="flex min-w-0 flex-col gap-1 lg:w-[38%]">
                <span className="text-[12.5px] font-extrabold uppercase tracking-wide text-encre-douce">Référence {p.operateur || ''}</span>
                <b className="break-all text-[34px] leading-tight tracking-wide tabular-nums text-ocean-950">{p.reference || '—'}</b>
                <span className="text-[16px] font-extrabold tabular-nums text-encre">Montant attendu : {ariary(p.montant_attendu)}</span>
                {Number(p.part_payee) === 50 && (
                  <span className="text-[13px] font-bold text-alerte">
                    Moitié payée, reste {ariary(p.reste_au_guichet)} au guichet le jour du voyage
                  </span>
                )}
              </div>

              {/* Client et voyage */}
              <div className="flex min-w-0 flex-1 flex-col gap-1 text-[14px]">
                <b className="text-[15px]">
                  {p.client}
                  {p.telephone && <span className="ml-2 font-semibold tabular-nums text-encre-douce">{p.telephone}</span>}
                </b>
                <span className="font-semibold text-encre">{p.voyage}</span>
                <span className="font-semibold text-encre-douce">
                  {pluriel(Number(p.nb_places) || p.sieges.length, 'place')} · siège{p.sieges.length > 1 ? 's' : ''} {p.sieges.join(', ')}
                  {p.voyageurs?.filter(Boolean).length ? ` · ${p.voyageurs.filter(Boolean).join(', ')}` : ''}
                </span>
                <span className="flex flex-wrap items-center gap-2 pt-1">
                  <Pastille libelle={`Envoyé ${depuisMinutes(Number(p.minutes) || 0)}`} tonalite={p.en_retard ? 'danger' : 'alerte'} />
                  {p.en_retard && <span className="text-[12.5px] font-extrabold text-danger">En retard : le client attend son billet</span>}
                  <span className="text-[12px] font-semibold text-encre-douce">Billet {p.billet}</span>
                </span>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-2 lg:w-[220px]">
                <Bouton variante="succes" icone={ShieldCheck} className="h-12 text-[15px]" onClick={() => ouvrir('confirmer', p)}>
                  Confirmer le paiement
                </Bouton>
                <Bouton variante="danger" icone={X} onClick={() => ouvrir('refuser', p)}>
                  Refuser
                </Bouton>
              </div>
            </Carte>
          ))}
          <p className="m-0 flex items-center gap-1.5 text-[12.5px] font-semibold text-encre-douce">
            <Clock className="h-4 w-4" aria-hidden /> Un paiement devient « en retard » après {seuil} minutes d’attente.
          </p>
        </>
      )}

      <Dialogue
        ouvert={action?.type === 'confirmer'}
        titre="Confirmer ce paiement ?"
        confirmer="Oui, confirmer le paiement"
        chargement={envoi}
        onConfirmer={executer}
        onFermer={() => setAction(null)}
      >
        {action && `Référence ${action.p.reference || ''}${action.p.operateur ? ` (${action.p.operateur})` : ''}, ${ariary(action.p.montant_attendu)}. Confirmez seulement si vous avez bien reçu ce SMS : le client recevra son billet tout de suite.`}
      </Dialogue>
      <Dialogue
        ouvert={action?.type === 'refuser'}
        titre="Refuser ce paiement ?"
        confirmer="Refuser le paiement"
        danger
        chargement={envoi}
        onConfirmer={executer}
        onFermer={() => setAction(null)}
      >
        {action && (
          <div className="flex flex-col gap-3">
            <span>
              Faites-le seulement si vous n’avez reçu aucun SMS avec la référence <b>{action.p.reference}</b>. Les {pluriel(action.p.sieges.length || Number(action.p.nb_places) || 1, 'place')} seront
              remises en vente et le client sera prévenu.
            </span>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-bold text-encre-douce">Motif pour le client (facultatif)</span>
              <textarea
                value={motif}
                onChange={(e) => setMotif(e.target.value.slice(0, 300))}
                rows={3}
                placeholder="Ex. Aucun paiement reçu avec cette référence."
                className="w-full rounded-champ border-[1.5px] border-champ bg-white px-3 py-2 text-sm font-semibold text-encre outline-none placeholder:text-gris-clair focus:border-ocean-800 focus:ring-4 focus:ring-ocean-50"
              />
            </label>
          </div>
        )}
      </Dialogue>
      <Dialogue ouvert={!!message} titre={message?.titre || ''} onFermer={() => setMessage(null)}>
        {message?.texte}
      </Dialogue>
    </div>
  );
}

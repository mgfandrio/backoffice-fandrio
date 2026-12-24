import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, Clock, RotateCcw } from 'lucide-react';
import { api, messageErreur } from '@/api/client';
import { obtenir } from '@/api/requetes';
import { Bouton, Carte, Champ, Dialogue, Erreur, Pastille, Selecteur, Squelette, Vide } from '@/components/ui';
import type { Tonalite } from '@/components/ui';
import { Kpi, Tableau } from '@/components/tableau';
import { ariary, nombre, pluriel } from '@/utils/format';

/**
 * Remboursements : quand la compagnie annule un voyage, elle DOIT rembourser ce que
 * le client a payé. Elle envoie l'argent, saisit la référence du transfert, puis le
 * client confirme « reçu » ou « rien reçu » (dans ce cas, il faut recommencer).
 */

/** État d'un remboursement : couleur + mot. */
function etat(r: any): { libelle: string; tonalite: Tonalite } {
  const st = Number(r.statut);
  if (st === 1 && Number(r.contestations) > 0) return { libelle: r.statut_label || 'Le client n’a rien reçu', tonalite: 'danger' };
  if (st === 1) return { libelle: r.statut_label || 'À rembourser', tonalite: 'alerte' };
  if (st === 2) return { libelle: r.statut_label || 'En attente de confirmation du client', tonalite: 'info' };
  if (st === 4) return { libelle: r.statut_label || 'Reçu par le client', tonalite: 'succes' };
  return { libelle: r.statut_label || 'Ancien', tonalite: 'neutre' };
}

export default function Remboursements() {
  const queryClient = useQueryClient();
  const [statut, setStatut] = useState('en_attente');
  const [choisi, setChoisi] = useState<any>(null);
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ titre: string; texte: string } | null>(null);

  const stats = useQuery({ queryKey: ['remboursements', 'stats'], queryFn: async () => (await obtenir('/api/adminCompagnie/remboursements/statistiques')).data, refetchInterval: 60_000 });
  const liste = useQuery({
    queryKey: ['remboursements', 'liste', statut],
    queryFn: async () => ((await obtenir('/api/adminCompagnie/remboursements', { statut, per_page: 100 })).data?.items || []) as any[],
    refetchInterval: 60_000,
  });
  const s = stats.data;
  const nonRecus = Number(s?.non_recus) || 0;

  const ouvrir = (r: any) => {
    setReference('');
    setNote('');
    setErreur('');
    setChoisi(r);
  };

  const enregistrer = async () => {
    if (!choisi) return;
    if (!reference.trim()) return setErreur('Indiquez la référence du transfert (numéro de transaction reçu par SMS après l’envoi).');
    setEnvoi(true);
    try {
      const r = await api.post(`/api/adminCompagnie/remboursements/${choisi.res_id}/marquer-traite`, { reference: reference.trim(), ...(note.trim() ? { note: note.trim() } : {}) });
      queryClient.invalidateQueries({ queryKey: ['remboursements'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['compagnie', 'paiements-directs'] });
      setMessage({ titre: 'Remboursement enregistré', texte: r.data?.message || 'Le client va confirmer qu’il l’a bien reçu.' });
      setChoisi(null);
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  const items = liste.data || [];
  return (
    <div className="flex flex-col gap-4 p-4 sm:px-7 sm:py-6">
      <Carte className="flex items-start gap-3 border-l-4 border-l-ocean-800 p-4">
        <RotateCcw className="mt-0.5 h-5 w-5 flex-none text-ocean-800" aria-hidden />
        <p className="m-0 text-[14px] font-semibold leading-relaxed text-encre">
          Quand votre compagnie annule un voyage, <b>le remboursement est obligatoire</b> : renvoyez au client ce qu’il a payé (par mobile money, sur son numéro), puis
          touchez « J’ai remboursé » et saisissez la référence du transfert. Le client confirme ensuite qu’il a bien reçu l’argent. Un client qui annule lui-même n’est pas
          remboursé.
        </p>
      </Carte>

      {nonRecus > 0 && (
        <div role="alert" className="flex items-start gap-3 rounded-carte border-2 border-danger bg-danger-fond p-4 text-danger">
          <AlertTriangle className="mt-0.5 h-6 w-6 flex-none" aria-hidden />
          <span>
            <b className="block text-[16px]">
              {nonRecus > 1 ? `${nonRecus} clients disent n’avoir rien reçu` : 'Un client dit n’avoir rien reçu'}
            </b>
            <span className="text-[13.5px] font-semibold text-encre">Vérifiez le numéro et le montant, renvoyez l’argent, puis saisissez la nouvelle référence. FANDRIO suit ces cas.</span>
          </span>
        </div>
      )}

      <section className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
        <Kpi
          marine
          icone={RotateCcw}
          libelle="À rembourser"
          valeur={ariary(s?.en_attente?.montant, false)}
          unite="Ar"
          detail={`${pluriel(Number(s?.en_attente?.nombre) || 0, 'remboursement')} à faire${nonRecus ? ` · dont ${nonRecus} « rien reçu »` : ''}`}
          chargement={stats.isLoading}
        />
        <Kpi icone={Clock} ton="ocean" libelle="Attente du client" valeur={ariary(s?.traites?.montant, false)} unite="Ar" detail={`${nombre(s?.traites?.nombre)} en attente de confirmation`} chargement={stats.isLoading} />
        <Kpi icone={Check} ton="succes" libelle="Reçus par les clients" valeur={ariary(s?.recus?.montant, false)} unite="Ar" detail={`${nombre(s?.recus?.nombre)} remboursement(s) confirmé(s)`} chargement={stats.isLoading} />
      </section>

      <Carte className="flex flex-wrap items-end gap-3 p-4">
        <Selecteur libelle="Afficher" value={statut} onChange={(e) => setStatut(e.target.value)} className="min-w-[280px]">
          <option value="en_attente">À rembourser ({s?.en_attente?.nombre ?? '…'})</option>
          <option value="traites">Attente du client ({s?.traites?.nombre ?? '…'})</option>
          <option value="recus">Reçus ({s?.recus?.nombre ?? '…'})</option>
          <option value="all">Tous</option>
        </Selecteur>
        <p className="m-0 flex-1 text-[13.5px] font-semibold text-encre-douce">Renvoyez l’argent sur le numéro du client, avec l’opérateur qu’il a utilisé pour payer.</p>
      </Carte>

      <Carte className="overflow-hidden">
        {liste.isLoading ? (
          <div className="flex flex-col gap-2 p-4">{[0, 1, 2].map((i) => <Squelette key={i} className="h-12" />)}</div>
        ) : liste.isError ? (
          <div className="p-4">
            <Erreur message={messageErreur(liste.error)} onReessayer={() => liste.refetch()} />
          </div>
        ) : items.length === 0 ? (
          <Vide icone={RotateCcw} titre={statut === 'en_attente' ? 'Aucun remboursement à faire' : 'Aucun remboursement'}>
            {statut === 'en_attente' ? 'Si vous annulez un voyage, les billets payés apparaîtront ici.' : 'Choisissez une autre liste dans « Afficher ».'}
          </Vide>
        ) : (
          <Tableau colonnes={[{ titre: 'Billet' }, { titre: 'Client' }, { titre: 'Rembourser sur' }, { titre: 'Voyage' }, { titre: 'Montant', droite: true }, { titre: 'État' }, { titre: 'Action', cache: true }]}>
            {items.map((r) => {
              const st = Number(r.statut);
              const e = etat(r);
              const conteste = st === 1 && Number(r.contestations) > 0;
              return (
                <tr key={r.res_id} className={conteste ? '!bg-danger-fond' : undefined}>
                  <td className="whitespace-nowrap">
                    <b className="block tabular-nums">{r.res_numero}</b>
                    <span className="text-[12px] font-semibold text-encre-douce">{r.canal === 'guichet' ? 'Guichet' : 'En ligne'}</span>
                  </td>
                  <td>
                    <span className="block font-bold">{r.client?.nom || (r.canal === 'guichet' ? 'Client du guichet' : '—')}</span>
                    {r.client?.telephone && <span className="text-[12.5px] font-semibold tabular-nums text-encre-douce">{r.client.telephone}</span>}
                  </td>
                  <td>
                    {r.canal === 'guichet' ? (
                      <span className="font-semibold">En espèces, au guichet</span>
                    ) : (
                      <>
                        <span className="block font-bold">{r.paiement?.type || '—'}</span>
                        {r.client?.telephone && <span className="block text-[13px] font-bold tabular-nums">{r.client.telephone}</span>}
                        {r.paiement?.numero && <span className="text-[12px] font-semibold text-encre-douce">Réf. du paiement : {r.paiement.numero}</span>}
                      </>
                    )}
                  </td>
                  <td>
                    <span className="block whitespace-nowrap font-semibold">{r.voyage?.trajet || '—'}</span>
                    <span className="text-[12.5px] font-semibold tabular-nums text-encre-douce">{r.voyage?.date} · voyage annulé</span>
                  </td>
                  <td className="whitespace-nowrap text-right font-extrabold tabular-nums">{ariary(r.montant)}</td>
                  <td>
                    <Pastille libelle={e.libelle} tonalite={e.tonalite} />
                    {conteste && <span className="mt-1 block text-[12px] font-bold text-danger">{pluriel(Number(r.contestations), 'fois', 'fois')} « rien reçu »</span>}
                    {st >= 2 && r.reference && <span className="mt-1 block text-[12px] font-semibold text-encre-douce">Réf. {r.reference}</span>}
                    {st === 4 && r.confirme_le && <span className="block text-[12px] font-semibold text-encre-douce">Confirmé le {r.confirme_le}</span>}
                  </td>
                  <td className="text-right">
                    {st === 1 && (
                      <Bouton compact variante={conteste ? 'danger' : 'succes'} icone={Check} onClick={() => ouvrir(r)}>
                        {conteste ? 'Rembourser à nouveau' : 'J’ai remboursé'}
                      </Bouton>
                    )}
                  </td>
                </tr>
              );
            })}
          </Tableau>
        )}
      </Carte>

      <Dialogue
        ouvert={!!choisi}
        titre={`Remboursement de ${ariary(choisi?.montant)} envoyé ?`}
        confirmer="Enregistrer le remboursement"
        chargement={envoi}
        onConfirmer={enregistrer}
        onFermer={() => setChoisi(null)}
      >
        {choisi && (
          <div className="flex flex-col gap-3">
            <span>
              {choisi.canal === 'guichet'
                ? `Billet vendu au guichet : rendez ${ariary(choisi.montant)} en espèces au client.`
                : `À envoyer à ${choisi.client?.nom || 'le client'}${choisi.paiement?.type ? ` par ${choisi.paiement.type}` : ''}${choisi.client?.telephone ? ` au ${choisi.client.telephone}` : ''}. Le client devra confirmer qu’il l’a bien reçu.`}
            </span>
            {Number(choisi.commission_fandrio_rendue) > 0 && (
              <span className="rounded-champ bg-succes-fond px-3 py-2 text-[13px] font-bold text-succes">
                Payé en direct : dès que vous enregistrez ce remboursement, FANDRIO vous rend sa commission de {ariary(choisi.commission_fandrio_rendue)}.
              </span>
            )}
            <Champ libelle="Référence du transfert" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Ex. MP241118.1234.A56789" autoFocus />
            <Champ libelle="Note (facultatif)" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        )}
        {erreur && <p className="m-0 mt-2 text-[13px] font-bold text-danger">{erreur}</p>}
      </Dialogue>
      <Dialogue ouvert={!!message} titre={message?.titre || ''} onFermer={() => setMessage(null)}>
        {message?.texte}
      </Dialogue>
    </div>
  );
}

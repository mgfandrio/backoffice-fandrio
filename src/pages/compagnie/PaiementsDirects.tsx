import { useMemo, useState } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownLeft, Banknote, BadgeCheck, Coins, Hourglass, Info, ShieldCheck, Smartphone } from 'lucide-react';
import { api, messageErreur } from '@/api/client';
import { obtenir } from '@/api/requetes';
import { Bouton, Carte, Dialogue, Erreur, Pastille, Squelette, Vide } from '@/components/ui';
import type { Tonalite } from '@/components/ui';
import { Kpi, Panneau, Tableau } from '@/components/tableau';
import { ariary, nombre } from '@/utils/format';

/**
 * Paiements directs (admin compagnie) : quand un opérateur passe en paiement direct,
 * le client paie FANDRIO, qui garde sa commission et envoie aussitôt le reste à la
 * compagnie sur son numéro du même opérateur. Ici : l'état de chaque opérateur,
 * la confirmation du numéro qui reçoit l'argent, et le relevé des sommes reçues.
 */

const ENVOI: Record<string, { libelle: string; ton: Tonalite }> = {
  a_envoyer: { libelle: 'En cours d’envoi', ton: 'info' },
  envoye: { libelle: 'Reçu', ton: 'succes' },
  echoue: { libelle: 'Nouvel essai prévu', ton: 'alerte' },
  bloque: { libelle: 'Bloqué, FANDRIO s’en occupe', ton: 'danger' },
};

export default function PaiementsDirects() {
  const queryClient = useQueryClient();
  const [confirmer, setConfirmer] = useState<any | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ titre: string; texte: string } | null>(null);

  const q = useInfiniteQuery({
    queryKey: ['compagnie', 'paiements-directs'],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => (await obtenir('/api/adminCompagnie/reversements', { page: pageParam, per_page: 30 })).data,
    getNextPageParam: (d: any) => (d?.pagination && d.pagination.current_page < d.pagination.last_page ? d.pagination.current_page + 1 : undefined),
    refetchInterval: 60_000,
  });
  const premiere = q.data?.pages?.[0];
  const operateurs: any[] = premiere?.operateurs || [];
  const t = premiere?.totaux;
  const ventes: any[] = useMemo(() => (q.data?.pages || []).flatMap((p: any) => p?.ventes || []), [q.data]);
  const actifs = operateurs.filter((o) => o.passerelle_active);

  const confirmerNumero = async () => {
    setEnvoi(true);
    try {
      const r = await api.post(`/api/adminCompagnie/modes-paiement/${confirmer.type_paie_id}/verifier`);
      setConfirmer(null);
      setMessage({ titre: 'Numéro confirmé', texte: r.data?.message || '' });
      queryClient.invalidateQueries({ queryKey: ['compagnie', 'paiements-directs'] });
    } catch (e) {
      setConfirmer(null);
      setMessage({ titre: 'Numéro non confirmé', texte: messageErreur(e) });
    } finally {
      setEnvoi(false);
    }
  };

  if (q.isError) return <div className="p-4 sm:px-7 sm:py-6"><Erreur message={messageErreur(q.error)} onReessayer={() => q.refetch()} /></div>;

  return (
    <div className="flex flex-col gap-[18px] p-4 sm:px-7 sm:py-6">
      <div className="flex gap-3 rounded-carte border border-ocean-100 bg-ocean-50 p-4 text-ocean-800">
        <Info className="mt-0.5 h-5 w-5 flex-none" aria-hidden />
        <p className="m-0 text-[14px] font-semibold leading-relaxed">
          Avec le paiement direct, le client paie dans l’application sans envoyer de référence. FANDRIO reçoit l’argent, garde sa commission et vous envoie aussitôt le reste sur
          votre numéro du même opérateur. Le billet est confirmé tout seul : vous n’avez rien à vérifier, et plus de commission à verser pour ces billets. Si vous
          annulez un voyage, remboursez vos clients en entier dans « Remboursements » : FANDRIO vous rend alors sa commission.
        </p>
      </div>

      {/* Un bloc par opérateur accepté */}
      <section className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
        {q.isLoading ? (
          [0, 1].map((i) => <Squelette key={i} className="h-36" />)
        ) : operateurs.length === 0 ? (
          <Carte className="p-5 text-[14px] font-semibold text-encre-douce">Aucun numéro mobile money enregistré. Ajoutez-les dans « Modes de paiement ».</Carte>
        ) : (
          operateurs.map((o) => {
            const aConfirmer = o.reel && !o.verifie_le;
            return (
              <Carte key={o.type_paie_id} className={`flex flex-col gap-3 p-4 ${o.automatique ? 'border-ocean-800 ring-2 ring-ocean-50' : ''}`}>
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-ocean-50 text-ocean-800">
                    <Smartphone className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block text-[15.5px]">{o.operateur}</b>
                    <span className="block truncate text-[13px] font-semibold tabular-nums text-encre-douce">
                      {o.numero}
                      {o.titulaire ? ` · ${o.titulaire}` : ''}
                    </span>
                  </span>
                </div>
                <div>
                  {!o.passerelle_active ? (
                    <Pastille libelle="Référence SMS (à vérifier par vous)" tonalite="neutre" />
                  ) : o.automatique ? (
                    <Pastille libelle={o.reel ? 'Paiement direct actif' : 'Paiement direct en essai'} tonalite={o.reel ? 'succes' : 'alerte'} />
                  ) : (
                    <Pastille libelle="Numéro à confirmer" tonalite="danger" />
                  )}
                </div>
                {o.verifie_le ? (
                  <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-succes">
                    <BadgeCheck className="h-4 w-4" aria-hidden /> Numéro confirmé le {o.verifie_le}
                  </span>
                ) : o.passerelle_active ? (
                  <div className="flex flex-col gap-2">
                    {aConfirmer && (
                      <span className="text-[12.5px] font-semibold text-danger">
                        Confirmez ce numéro : tant qu’il ne l’est pas, vos clients {o.operateur} paient avec la référence SMS.
                      </span>
                    )}
                    <Bouton compact icone={ShieldCheck} variante={aConfirmer ? 'principal' : 'secondaire'} onClick={() => setConfirmer(o)}>
                      Confirmer ce numéro
                    </Bouton>
                  </div>
                ) : null}
              </Carte>
            );
          })
        )}
      </section>

      {(actifs.length > 0 || ventes.length > 0) && (
        <section className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
          <Kpi marine icone={Banknote} libelle="Payé par vos clients" valeur={ariary(t?.encaisse, false)} unite="Ar" chargement={q.isLoading} />
          <Kpi icone={Coins} libelle="Commission FANDRIO" valeur={ariary(t?.commission, false)} unite="Ar" detail={t?.commission_rendue > 0 ? `Déjà déduite · ${ariary(t.commission_rendue)} rendus (voyages annulés)` : 'Déjà déduite'} chargement={q.isLoading} />
          <Kpi icone={ArrowDownLeft} ton="succes" libelle="Reçu sur vos numéros" valeur={ariary(t?.recu, false)} unite="Ar" chargement={q.isLoading} />
          <Kpi icone={Hourglass} ton={t?.en_cours > 0 ? 'alerte' : 'neutre'} libelle="En cours d’envoi" valeur={ariary(t?.en_cours, false)} unite="Ar" chargement={q.isLoading} />
        </section>
      )}

      <Panneau titre="Billets payés en direct" sousTitre="Ce que chaque client a payé, la commission gardée par FANDRIO et ce que vous avez reçu." sansMarge>
        {q.isLoading ? (
          <div className="p-5"><Squelette className="h-32" /></div>
        ) : ventes.length === 0 ? (
          <Vide icone={Smartphone} titre="Aucun paiement direct pour l’instant">
            {actifs.length ? 'Les billets payés directement dans l’application apparaîtront ici.' : 'FANDRIO vous préviendra quand le paiement direct sera ouvert pour vos opérateurs.'}
          </Vide>
        ) : (
          <Tableau
            colonnes={[{ titre: 'Date' }, { titre: 'Client' }, { titre: 'Payé', droite: true }, { titre: 'Commission', droite: true }, { titre: 'Pour vous', droite: true }, { titre: 'Envoi' }]}
          >
            {ventes.map((v) => {
              const rv = v.reversement;
              const e = rv ? ENVOI[rv.statut] : null;
              return (
                <tr key={v.reference}>
                  <td className="whitespace-nowrap">
                    <span className="block font-semibold tabular-nums">{v.confirme_le || v.cree_le}</span>
                    {v.pilote === 'simulation' && <span className="text-[12px] font-bold text-alerte">Essai, sans argent</span>}
                  </td>
                  <td>
                    <span className="block font-semibold">{v.operateur}</span>
                    <span className="text-[12px] font-semibold tabular-nums text-encre-douce">{v.numero_client}</span>
                  </td>
                  <td className="whitespace-nowrap text-right tabular-nums">
                    <b className="block">{ariary(v.montant)}</b>
                    {Number(v.part_payee) === 50 && <span className="text-[12px] font-semibold text-encre-douce">moitié, reste au guichet</span>}
                  </td>
                  <td className="whitespace-nowrap text-right font-semibold tabular-nums text-encre-douce">
                    <span className={v.commission_rendue ? 'line-through' : ''}>− {ariary(v.commission)}</span>
                    {v.commission_rendue && (
                      <span className="mt-1 block text-[12px] font-bold text-succes">
                        {v.commission_rendue.statut === 'envoye' ? 'Rendue (voyage annulé)' : 'Sera rendue (voyage annulé)'}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-right font-extrabold tabular-nums">{ariary(v.montant_compagnie)}</td>
                  <td>
                    {e ? <Pastille libelle={e.libelle} tonalite={e.ton} /> : <span className="text-encre-douce">—</span>}
                    {rv?.reference_operateur && <span className="mt-1 block text-[12px] font-semibold tabular-nums text-encre-douce">Réf. {rv.reference_operateur}</span>}
                  </td>
                </tr>
              );
            })}
          </Tableau>
        )}
        {q.hasNextPage && (
          <div className="flex justify-center p-3">
            <Bouton variante="lien" onClick={() => q.fetchNextPage()} chargement={q.isFetchingNextPage}>
              Voir plus ({nombre(ventes.length)} sur {nombre(premiere?.pagination?.total)})
            </Bouton>
          </div>
        )}
      </Panneau>

      <Dialogue
        ouvert={!!confirmer}
        titre={`Confirmer votre numéro ${confirmer?.operateur || ''}`}
        confirmer="Oui, c’est le bon numéro"
        chargement={envoi}
        onConfirmer={confirmerNumero}
        onFermer={() => setConfirmer(null)}
      >
        {confirmer && (
          <>
            FANDRIO enverra votre argent au <b className="text-encre">{confirmer.numero}</b>
            {confirmer.titulaire ? ` (${confirmer.titulaire})` : ''}. Vérifiez bien : un argent envoyé au mauvais numéro est difficile à récupérer. Si vous changez ce numéro
            plus tard, il faudra le confirmer à nouveau.
          </>
        )}
      </Dialogue>
      <Dialogue ouvert={!!message} titre={message?.titre || ''} onFermer={() => setMessage(null)}>
        {message?.texte}
      </Dialogue>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Landmark } from 'lucide-react';
import { api, messageErreur } from '@/api/client';
import { obtenir } from '@/api/requetes';
import { Bouton, Carte, Dialogue, Erreur, Pastille, Selecteur, Squelette, Tiroir, Vide } from '@/components/ui';
import { Kpi, Tableau } from '@/components/tableau';
import { ariary, nombre, pluriel } from '@/utils/format';
import { depuisJours, etatCollecte } from '@/utils/systeme';
import { JournalCommission } from '@/components/commission/Commission';

/** Commissions FANDRIO versées par tranche de voyages : à verser, non versées depuis 7 jours, versées ; relancer, confirmer. */
export default function Collectes() {
  const [filtre, setFiltre] = useState('attente');
  const [compagnie, setCompagnie] = useState('');
  const [ouverte, setOuverte] = useState<number | null>(null);

  const cies = useQuery({ queryKey: ['systeme', 'commissions', 'compagnies'], queryFn: async () => ((await obtenir('/api/admin/commissions/compagnies')).data?.compagnies || []) as any[] });
  const liste = useInfiniteQuery({
    queryKey: ['systeme', 'collectes', filtre, compagnie],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) =>
      (
        await obtenir('/api/admin/commissions/collectes', {
          page: pageParam,
          per_page: 50,
          ...(filtre === 'payee' ? { statut: 2 } : filtre === 'attente' ? { statut: 1 } : filtre === 'retard' ? { en_retard: 1 } : {}),
          ...(compagnie ? { comp_id: compagnie } : {}),
        })
      ).data,
    getNextPageParam: (d: any) => (d?.pagination && d.pagination.current_page < d.pagination.last_page ? d.pagination.current_page + 1 : undefined),
  });
  const collectes: any[] = useMemo(() => (liste.data?.pages || []).flatMap((p: any) => p?.collectes || []), [liste.data]);
  const total = liste.data?.pages?.[0]?.pagination?.total ?? collectes.length;
  const montant = collectes.reduce((s, c) => s + Number(c.montant_commission || 0), 0);
  const retards = collectes.filter((c) => etatCollecte(c).cle === 'retard').length;

  return (
    <div className="flex flex-col gap-4 p-4 sm:px-7 sm:py-6">
      <section className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
        <Kpi marine icone={Landmark} libelle="Montant affiché" valeur={ariary(montant, false)} unite="Ar" detail={pluriel(collectes.length, 'tranche')} chargement={liste.isLoading} />
        <Kpi icone={Landmark} ton={retards ? 'danger' : 'neutre'} libelle="Non versées depuis 7 jours (affichées)" valeur={nombre(retards)} detail="Avertissement à 7 jours, suspension après 14 jours" chargement={liste.isLoading} />
      </section>

      <Carte className="flex flex-wrap items-end gap-3 p-4">
        <Selecteur libelle="Afficher" value={filtre} onChange={(e) => setFiltre(e.target.value)} className="min-w-[220px] flex-1">
          <option value="attente">À verser</option>
          <option value="retard">Non versées depuis 7 jours ou plus</option>
          <option value="payee">Versées</option>
          <option value="toutes">Toutes</option>
        </Selecteur>
        <Selecteur libelle="Compagnie" value={compagnie} onChange={(e) => setCompagnie(e.target.value)} className="min-w-[220px] flex-1">
          <option value="">Toutes les compagnies</option>
          {(cies.data || []).map((c) => (
            <option key={c.comp_id} value={c.comp_id}>
              {c.comp_nom}
            </option>
          ))}
        </Selecteur>
        <span className="pb-3 text-[13px] font-semibold text-encre-douce">{pluriel(Number(total) || 0, 'tranche')}</span>
      </Carte>

      <Carte className="overflow-hidden">
        {liste.isLoading ? (
          <div className="flex flex-col gap-2 p-4">{[0, 1, 2].map((i) => <Squelette key={i} className="h-12" />)}</div>
        ) : liste.isError ? (
          <div className="p-4">
            <Erreur message={messageErreur(liste.error)} onReessayer={() => liste.refetch()} />
          </div>
        ) : collectes.length === 0 ? (
          <Vide icone={Landmark} titre="Aucune tranche de commission" />
        ) : (
          <Tableau colonnes={[{ titre: 'Compagnie' }, { titre: 'Voyages' }, { titre: 'Billets', droite: true }, { titre: 'Ventes', droite: true }, { titre: 'Commission', droite: true }, { titre: 'À verser' }, { titre: 'État' }, { titre: 'Action', cache: true }]}>
            {collectes.map((c) => {
              const e = etatCollecte(c);
              return (
                <tr key={c.coll_id}>
                  <td className="font-bold">{c.comp_nom}</td>
                  <td className="whitespace-nowrap font-semibold tabular-nums">
                    <b className="block">{pluriel(Number(c.nb_voyages) || 0, 'voyage')}</b>
                    <span className="text-[12.5px] text-encre-douce">
                      {c.periode_debut} – {c.periode_fin}
                    </span>
                  </td>
                  <td className="text-right font-semibold tabular-nums">{c.nb_billets}</td>
                  <td className="whitespace-nowrap text-right font-semibold tabular-nums">{ariary(c.montant_brut)}</td>
                  <td className="whitespace-nowrap text-right font-extrabold tabular-nums">{ariary(c.montant_commission)}</td>
                  <td className="whitespace-nowrap font-semibold tabular-nums">
                    {c.date_prevue}
                    {e.cle !== 'payee' && <span className="block text-[12.5px] text-encre-douce">{depuisJours(c)}</span>}
                  </td>
                  <td>
                    <Pastille libelle={e.libelle} tonalite={e.tonalite} />
                  </td>
                  <td className="text-right">
                    <Bouton variante="secondaire" compact onClick={() => setOuverte(c.coll_id)}>
                      Ouvrir
                    </Bouton>
                  </td>
                </tr>
              );
            })}
          </Tableau>
        )}
        {liste.hasNextPage && (
          <div className="border-t border-separateur p-3 text-center">
            <Bouton variante="lien" onClick={() => liste.fetchNextPage()} chargement={liste.isFetchingNextPage}>
              Afficher plus
            </Bouton>
          </div>
        )}
      </Carte>

      <DetailCollecte collecteId={ouverte} onFermer={() => setOuverte(null)} />
    </div>
  );
}

/** Fiche d'une collecte : étapes, compagnie, relance, confirmation de la réception. */
export function DetailCollecte({ collecteId, onFermer }: { collecteId: number | null; onFermer: () => void }) {
  const queryClient = useQueryClient();
  const [action, setAction] = useState<null | 'confirmer' | 'relancer'>(null);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ titre: string; texte: string } | null>(null);
  const q = useQuery({ queryKey: ['systeme', 'collecte', collecteId], queryFn: async () => (await obtenir(`/api/admin/commissions/collectes/${collecteId}`)).data, enabled: !!collecteId });
  const c = q.data;
  const e = c ? etatCollecte(c) : null;

  const executer = async () => {
    setEnvoi(true);
    try {
      const r = await api.post(`/api/admin/commissions/collectes/${collecteId}/${action === 'confirmer' ? 'confirmer' : 'relancer'}`);
      queryClient.invalidateQueries({ queryKey: ['systeme'] });
      setMessage({ titre: action === 'confirmer' ? 'Versement confirmé' : 'Relance envoyée', texte: r.data?.message || (action === 'confirmer' ? 'La commission est versée. Si la compagnie était suspendue, ses voyages redeviennent visibles.' : 'La compagnie a reçu une notification de rappel.') });
    } catch (err) {
      setMessage({ titre: 'Action impossible', texte: messageErreur(err) });
    } finally {
      setEnvoi(false);
      setAction(null);
    }
  };

  return (
    <Tiroir
      ouvert={!!collecteId}
      titre={c ? `Commission · ${c.comp_nom || ''}` : 'Commission'}
      sousTitre={c ? `${pluriel(Number(c.nb_voyages) || 0, 'voyage')} du ${c.periode_debut} au ${c.periode_fin}` : undefined}
      onFermer={onFermer}
      pied={
        e &&
        e.cle !== 'payee' && (
          <>
            <Bouton icone={CheckCheck} onClick={() => setAction('confirmer')}>
              Confirmer le versement reçu
            </Bouton>
            <Bouton variante="secondaire" icone={Bell} onClick={() => setAction('relancer')}>
              Relancer la compagnie
            </Bouton>
          </>
        )
      }
    >
      {q.isLoading || !c ? (
        <Squelette className="h-64" />
      ) : (
        <div className="flex flex-col gap-4">
          <Carte marine className="flex flex-wrap items-end justify-between gap-3 p-5">
            <span>
              <span className="text-[13px] font-bold text-[#DCE8F5]">Commission {e?.cle === 'payee' ? 'versée' : 'à verser'}</span>
              <b className="block text-[28px] tabular-nums">{ariary(c.montant_commission)}</b>
            </span>
            {e && <Pastille libelle={e.libelle} tonalite={e.cle === 'payee' ? 'succes' : e.cle === 'retard' ? 'danger' : 'alerte'} />}
          </Carte>
          <Carte className="grid gap-0 p-0 sm:grid-cols-2">
            {[
              ['Ventes en ligne', ariary(c.montant_brut)],
              ['Billets vendus', nombre(c.nb_billets)],
              ['À verser depuis', e?.cle === 'payee' ? c.date_prevue : `${c.date_prevue} (${depuisJours(c)})`],
              [e?.cle === 'payee' ? 'Versée le' : 'Suspension si non versée le', e?.cle === 'payee' ? c.date_confirmation || '—' : c.suspension_le],
            ].map(([l, v], i) => (
              <div key={l} className={`flex flex-col gap-0.5 border-separateur px-4 py-3 ${i < 2 ? 'border-b' : ''} ${i % 2 === 0 ? 'sm:border-r' : ''}`}>
                <span className="text-[12.5px] font-bold text-encre-douce">{l}</span>
                <b className="text-[14px] tabular-nums">{v}</b>
              </div>
            ))}
          </Carte>
          {c.motif === 'delai' && <p className="m-0 rounded-xl bg-alerte-fond px-4 py-3 text-[13.5px] font-bold text-alerte">Tranche incomplète : due car 30 jours se sont écoulés depuis son premier voyage.</p>}
          <h3 className="m-0 text-[15px] font-extrabold">Voyages compris</h3>
          <Carte className="overflow-hidden">
            <Tableau colonnes={[{ titre: 'Voyage' }, { titre: 'Billets', droite: true }, { titre: 'Commission', droite: true }]}>
              {(c.voyages || []).map((v: any) => (
                <tr key={v.voyage_id}>
                  <td className="font-semibold">
                    <b className="block">{v.trajet}</b>
                    <span className="text-[12.5px] tabular-nums text-encre-douce">
                      {v.date} à {v.heure}
                    </span>
                  </td>
                  <td className="text-right font-semibold tabular-nums">{v.billets}</td>
                  <td className="whitespace-nowrap text-right font-extrabold tabular-nums">{ariary(v.commission)}</td>
                </tr>
              ))}
            </Tableau>
          </Carte>
          <h3 className="m-0 text-[15px] font-extrabold">Historique</h3>
          <Carte className="overflow-hidden">
            <JournalCommission journal={c.journal} />
          </Carte>
          {c.compagnie_detail && (
            <Carte className="grid gap-0 p-0 sm:grid-cols-2">
              {[
                ['Compagnie', c.compagnie_detail.nom],
                ['Téléphone', c.compagnie_detail.phone || '—'],
                ['E-mail', c.compagnie_detail.email || '—'],
                ['NIF · STAT', [c.compagnie_detail.nif, c.compagnie_detail.stat].filter(Boolean).join(' · ') || '—'],
              ].map(([l, v], i) => (
                <div key={l} className={`flex flex-col gap-0.5 border-separateur px-4 py-3 ${i < 2 ? 'border-b' : ''} ${i % 2 === 0 ? 'sm:border-r' : ''}`}>
                  <span className="text-[12.5px] font-bold text-encre-douce">{l}</span>
                  <b className="text-[14px]">{v}</b>
                </div>
              ))}
            </Carte>
          )}
        </div>
      )}
      <Dialogue
        ouvert={!!action}
        titre={action === 'confirmer' ? `Versement de ${ariary(c?.montant_commission)} reçu ?` : 'Relancer la compagnie ?'}
        confirmer={action === 'confirmer' ? 'Confirmer le versement' : 'Envoyer la relance'}
        chargement={envoi}
        onConfirmer={executer}
        onFermer={() => setAction(null)}
      >
        {action === 'confirmer' ? 'Confirmez seulement si l’argent est bien arrivé (paiement hors ligne). La commission passera « versée », la compagnie sera prévenue et votre nom sera inscrit dans l’historique.' : 'La compagnie recevra une notification lui rappelant de verser cette commission.'}
      </Dialogue>
      <Dialogue ouvert={!!message} titre={message?.titre || ''} onFermer={() => setMessage(null)}>
        {message?.texte}
      </Dialogue>
    </Tiroir>
  );
}

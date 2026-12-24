import { useMemo, useState } from 'react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Banknote, CheckCircle2, Coins, Landmark, RotateCcw, Send, Smartphone } from 'lucide-react';
import { api, champsErreurs, messageErreur } from '@/api/client';
import { obtenir } from '@/api/requetes';
import { Bouton, Carte, Champ, Dialogue, Erreur, Pastille, Selecteur, Squelette, Vide } from '@/components/ui';
import type { Tonalite } from '@/components/ui';
import { Kpi, Panneau, Tableau } from '@/components/tableau';
import { ariary, nombre, pluriel } from '@/utils/format';

/**
 * Encaissements directs (admin système) : paiements reçus par FANDRIO via les opérateurs,
 * commission gardée, part envoyée à chaque compagnie. En haut, ce que FANDRIO doit régler
 * à la main : clients à rembourser, envois aux compagnies bloqués.
 */

export const STATUT_PAIEMENT: Record<string, { libelle: string; ton: Tonalite }> = {
  en_attente: { libelle: 'Le client valide', ton: 'info' },
  reussie: { libelle: 'Payé', ton: 'succes' },
  echouee: { libelle: 'Refusé', ton: 'neutre' },
  expiree: { libelle: 'Temps dépassé', ton: 'neutre' },
  a_rembourser: { libelle: 'À rembourser', ton: 'danger' },
  remboursee: { libelle: 'Remboursé', ton: 'neutre' },
};
export const STATUT_ENVOI: Record<string, { libelle: string; ton: Tonalite }> = {
  a_envoyer: { libelle: 'En cours d’envoi', ton: 'info' },
  envoye: { libelle: 'Envoyé', ton: 'succes' },
  echoue: { libelle: 'Nouvel essai prévu', ton: 'alerte' },
  bloque: { libelle: 'Bloqué', ton: 'danger' },
};

/** Valeurs du filtre « Afficher » : statut du paiement, ou « envois bloqués ». */
const FILTRES = [
  { v: '', l: 'Tous les paiements' },
  { v: 'reussie', l: 'Payés' },
  { v: 'a_rembourser', l: 'Clients à rembourser' },
  { v: 'bloque', l: 'Envois aux compagnies bloqués' },
  { v: 'en_attente', l: 'En cours de validation' },
  { v: 'echouee', l: 'Refusés' },
  { v: 'expiree', l: 'Temps dépassé' },
  { v: 'remboursee', l: 'Remboursés' },
];

export default function EncaissementsDirects() {
  const queryClient = useQueryClient();
  const [filtre, setFiltre] = useState('');
  const [compagnie, setCompagnie] = useState('');
  const [rembourser, setRembourser] = useState<any | null>(null);
  const [reference, setReference] = useState('');
  const [erreurRef, setErreurRef] = useState<string>();
  const [envoi, setEnvoi] = useState<string | null>(null);
  const [message, setMessage] = useState<{ titre: string; texte: string } | null>(null);

  const listeCies = useQuery({
    queryKey: ['systeme', 'compagnies', 'noms'],
    queryFn: async () => ((await obtenir('/api/admin/compagnies/recupListecompagnie', { per_page: 200 })).data?.compagnies || []) as any[],
  });
  const params = useMemo(
    () => ({
      ...(filtre === 'bloque' ? { reversement: 'bloque' } : filtre ? { statut: filtre } : {}),
      ...(compagnie ? { comp_id: compagnie } : {}),
    }),
    [filtre, compagnie]
  );
  const q = useInfiniteQuery({
    queryKey: ['systeme', 'encaissements-directs', params],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => (await obtenir('/api/admin/transactions-paiement', { ...params, page: pageParam, per_page: 30 })).data,
    getNextPageParam: (d: any) => (d?.pagination && d.pagination.current_page < d.pagination.last_page ? d.pagination.current_page + 1 : undefined),
    refetchInterval: 60_000,
  });
  const lignes: any[] = useMemo(() => (q.data?.pages || []).flatMap((p: any) => p?.transactions || []), [q.data]);
  const premiere = q.data?.pages?.[0];
  const totaux = premiere?.totaux;
  const aTraiter = premiere?.a_traiter || { a_rembourser: 0, reversements_bloques: 0 };

  const rafraichir = () => {
    queryClient.invalidateQueries({ queryKey: ['systeme', 'encaissements-directs'] });
    queryClient.invalidateQueries({ queryKey: ['systeme', 'passerelles', 'a-traiter'] });
  };

  const relancer = async (envoiARelancer: any) => {
    setEnvoi(envoiARelancer.cle);
    try {
      const r = await api.post(`/api/admin/reversements/${envoiARelancer.id}/relancer`);
      setMessage({ titre: r.data?.statut ? 'Envoi réussi' : 'Envoi encore en échec', texte: r.data?.message || '' });
    } catch (e) {
      setMessage({ titre: 'Envoi impossible', texte: messageErreur(e) });
    } finally {
      setEnvoi(null);
      rafraichir();
    }
  };

  const confirmerRemboursement = async () => {
    if (reference.trim().length < 3) return setErreurRef('Indiquez la référence reçue par SMS après l’envoi.');
    setEnvoi(rembourser.reference);
    try {
      await api.post(`/api/admin/transactions-paiement/${rembourser.id}/rembourse`, { reference: reference.trim() });
      setRembourser(null);
      setMessage({ titre: 'Remboursement enregistré', texte: `${ariary(rembourser.montant)} rendus au ${rembourser.numero_client}.` });
      rafraichir();
    } catch (e) {
      setErreurRef(Object.values(champsErreurs(e))[0] || messageErreur(e));
    } finally {
      setEnvoi(null);
    }
  };

  if (q.isError) return <div className="p-4 sm:px-7 sm:py-6"><Erreur message={messageErreur(q.error)} onReessayer={() => q.refetch()} /></div>;

  const blocs = [
    {
      cle: 'a_rembourser',
      n: aTraiter.a_rembourser,
      icone: RotateCcw,
      titre: 'Clients à rembourser',
      texte: 'Le client a payé alors que sa réservation n’était plus valable (sièges libérés). Renvoyez-lui l’argent depuis le compte marchand, puis saisissez la référence.',
    },
    {
      cle: 'bloque',
      n: aTraiter.reversements_bloques,
      icone: AlertTriangle,
      titre: 'Envois aux compagnies bloqués',
      texte: 'Un envoi à une compagnie (sa part, ou la commission rendue après une annulation) a échoué 5 fois. Vérifiez son numéro avec elle, puis renvoyez.',
    },
  ];

  return (
    <div className="flex flex-col gap-[18px] p-4 sm:px-7 sm:py-6">
      <section className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
        <Kpi marine icone={Banknote} libelle="Encaissé par FANDRIO" valeur={ariary(totaux?.encaisse, false)} unite="Ar" detail={totaux ? pluriel(totaux.nombre, 'paiement réussi', 'paiements réussis') : undefined} chargement={q.isLoading} />
        <Kpi icone={Coins} ton="succes" libelle="Commission gardée" valeur={ariary(totaux?.commission, false)} unite="Ar" detail={totaux?.commission_rendue > 0 ? `${ariary(totaux.commission_rendue)} rendus aux compagnies (voyages annulés)` : 'Prélevée au paiement, rien à réclamer'} chargement={q.isLoading} />
        <Kpi icone={Landmark} libelle="Part des compagnies" valeur={ariary(totaux ? totaux.encaisse - totaux.commission : undefined, false)} unite="Ar" detail="Envoyée automatiquement" chargement={q.isLoading} />
      </section>

      <section className="flex flex-col gap-2.5">
        {q.isLoading
          ? [0, 1].map((i) => <Squelette key={i} className="h-[74px]" />)
          : blocs.map((b) => {
              const Icone = b.n ? b.icone : CheckCircle2;
              return (
                <div
                  key={b.cle}
                  className={`flex flex-wrap items-center gap-3.5 rounded-carte border px-4 py-3.5 ${b.n ? 'border-danger-bord bg-danger-fond text-danger' : 'border-[#BFE3CD] bg-succes-fond text-succes'}`}
                >
                  <Icone className="h-6 w-6 flex-none" aria-hidden />
                  <b className="min-w-[34px] text-[24px] tabular-nums">{b.n}</b>
                  <span className="min-w-[240px] flex-1">
                    <b className="block text-[14.5px]">{b.titre}</b>
                    <span className="text-[13px] font-semibold text-encre-douce">{b.n ? b.texte : 'Rien à faire.'}</span>
                  </span>
                  {b.n > 0 && (
                    <Bouton compact variante="secondaire" onClick={() => setFiltre(b.cle)}>
                      Voir la liste
                    </Bouton>
                  )}
                </div>
              );
            })}
      </section>

      <Carte className="flex flex-wrap items-end gap-3.5 p-4">
        <Selecteur libelle="Afficher" value={filtre} onChange={(e) => setFiltre(e.target.value)} className="min-w-[240px] flex-1">
          {FILTRES.map((f) => (
            <option key={f.v} value={f.v}>
              {f.l}
            </option>
          ))}
        </Selecteur>
        <Selecteur libelle="Compagnie" value={compagnie} onChange={(e) => setCompagnie(e.target.value)} className="min-w-[220px] flex-1">
          <option value="">Toutes les compagnies</option>
          {(listeCies.data || []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </Selecteur>
      </Carte>

      <Panneau titre={FILTRES.find((f) => f.v === filtre)?.l || 'Tous les paiements'} sousTitre="Du plus récent au plus ancien. « Essai » : paiement fait en simulation, sans argent." sansMarge>
        {q.isLoading ? (
          <div className="p-5"><Squelette className="h-32" /></div>
        ) : lignes.length === 0 ? (
          <Vide icone={Smartphone} titre="Aucun paiement">
            {filtre || compagnie ? 'Aucun paiement ne correspond à ces filtres.' : 'Les paiements directs apparaîtront ici dès qu’un opérateur sera activé dans « Paiement direct ».'}
          </Vide>
        ) : (
          <Tableau
            colonnes={[
              { titre: 'Date' },
              { titre: 'Compagnie' },
              { titre: 'Client' },
              { titre: 'Payé', droite: true },
              { titre: 'FANDRIO', droite: true },
              { titre: 'Paiement' },
              { titre: 'Envoi à la compagnie' },
              { titre: 'Action', cache: true },
            ]}
          >
            {lignes.map((t) => {
              const sp = STATUT_PAIEMENT[t.statut] || { libelle: t.statut, ton: 'neutre' as Tonalite };
              const rv = t.reversement;
              const se = rv ? STATUT_ENVOI[rv.statut] : null;
              return (
                <tr key={t.reference}>
                  <td className="whitespace-nowrap">
                    <span className="block font-semibold tabular-nums">{t.cree_le}</span>
                    {t.pilote === 'simulation' && <span className="text-[12px] font-bold text-alerte">Essai</span>}
                  </td>
                  <td>
                    <span className="block font-bold">{t.compagnie || '—'}</span>
                    <span className="text-[12px] font-semibold tabular-nums text-encre-douce">{t.res_numero ? `Billet ${t.res_numero}` : ''}</span>
                  </td>
                  <td>
                    <span className="block font-semibold">{t.operateur}</span>
                    <span className="text-[12px] font-semibold tabular-nums text-encre-douce">{t.numero_client}</span>
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <b className="block tabular-nums">{ariary(t.montant)}</b>
                    {Number(t.part_payee) === 50 && <span className="text-[12px] font-semibold text-encre-douce">moitié</span>}
                  </td>
                  <td className="whitespace-nowrap text-right font-semibold tabular-nums">
                    <span className={t.commission_rendue ? 'line-through text-encre-douce' : ''}>{t.statut === 'reussie' ? ariary(t.commission) : '—'}</span>
                    {t.commission_rendue && (
                      <span className={`mt-1 block text-[12px] font-bold ${t.commission_rendue.statut === 'bloque' ? 'text-danger' : 'text-encre-douce'}`}>
                        {t.commission_rendue.statut === 'envoye' ? 'Rendue' : t.commission_rendue.statut === 'bloque' ? 'Retour bloqué' : 'Retour en cours'}
                      </span>
                    )}
                  </td>
                  <td>
                    <Pastille libelle={sp.libelle} tonalite={sp.ton} />
                    {t.message && (t.statut === 'echouee' || t.statut === 'expiree' || t.statut === 'remboursee') && <span className="mt-1 block max-w-[220px] text-[12px] font-semibold text-encre-douce">{t.message}</span>}
                  </td>
                  <td>
                    {rv && se ? (
                      <>
                        <Pastille libelle={se.libelle} tonalite={se.ton} />
                        <span className="mt-1 block text-[12px] font-semibold tabular-nums text-encre-douce">
                          {ariary(rv.montant)} au {rv.numero}
                          {rv.statut !== 'envoye' && rv.tentatives > 0 ? ` · ${pluriel(rv.tentatives, 'essai')}` : ''}
                        </span>
                      </>
                    ) : (
                      <span className="text-encre-douce">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-right">
                    {t.statut === 'a_rembourser' && (
                      <Bouton compact variante="danger" icone={RotateCcw} onClick={() => { setRembourser(t); setReference(''); setErreurRef(undefined); }}>
                        Remboursé
                      </Bouton>
                    )}
                    {[rv, t.commission_rendue].filter((x: any) => x && (x.statut === 'bloque' || x.statut === 'echoue')).map((x: any) => (
                      <Bouton key={x.id} compact variante="secondaire" icone={Send} chargement={envoi === `${t.reference}-${x.id}`} onClick={() => relancer({ ...x, cle: `${t.reference}-${x.id}` })}>
                        {x === rv ? 'Renvoyer' : 'Rendre la commission'}
                      </Bouton>
                    ))}
                  </td>
                </tr>
              );
            })}
          </Tableau>
        )}
        {q.hasNextPage && (
          <div className="flex justify-center p-3">
            <Bouton variante="lien" onClick={() => q.fetchNextPage()} chargement={q.isFetchingNextPage}>
              Voir plus ({nombre(lignes.length)} sur {nombre(premiere?.pagination?.total)})
            </Bouton>
          </div>
        )}
      </Panneau>
      <p className="m-0 text-[12.5px] font-semibold text-encre-douce">
        « Renvoyer » utilise le numéro actuel de la compagnie : s’il était faux, demandez-lui de le corriger dans ses modes de paiement avant de renvoyer.
      </p>

      <Dialogue
        ouvert={!!rembourser}
        titre="Client remboursé"
        confirmer="Enregistrer"
        chargement={!!envoi}
        onConfirmer={confirmerRemboursement}
        onFermer={() => setRembourser(null)}
      >
        {rembourser && (
          <div className="flex flex-col gap-3">
            <span>
              Envoyez <b className="text-encre">{ariary(rembourser.montant)}</b> au <b className="text-encre">{rembourser.numero_client}</b> ({rembourser.operateur}) depuis le compte
              marchand FANDRIO, puis saisissez la référence de l’envoi.
            </span>
            <Champ libelle="Référence de l’envoi" value={reference} erreur={erreurRef} onChange={(e) => setReference(e.target.value)} autoFocus />
          </div>
        )}
      </Dialogue>
      <Dialogue ouvert={!!message} titre={message?.titre || ''} onFermer={() => setMessage(null)}>
        {message?.texte}
      </Dialogue>
    </div>
  );
}

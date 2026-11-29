import { ReactNode, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Bell, CalendarClock, CheckCheck, Hourglass, Landmark, Wallet, X } from 'lucide-react';
import { api, messageErreur } from '@/api/client';
import { obtenir, useVueGlobaleCommission } from '@/api/requetes';
import { Bouton, Carte, Dialogue, Erreur, Pastille, Selecteur, Squelette, Tiroir, Vide } from '@/components/ui';
import { Panneau, Tableau } from '@/components/tableau';
import { ariary, nombre, pluriel } from '@/utils/format';
import { depuisJours, etatCollecte, libelleSeuil } from '@/utils/systeme';
import { JournalCommission } from '@/components/commission/Commission';

/**
 * Commission FANDRIO : vue globale (pas encore dû, dû, à vérifier, encaissé), puis
 * les tranches par compagnie. La compagnie envoie la commission par mobile money et
 * déclare la référence : FANDRIO la compare avec le SMS reçu, puis confirme ou refuse.
 */

const FILTRES: Record<string, Record<string, unknown>> = {
  a_verifier: { statut: 3 },
  attente: { statut: 1 },
  retard: { en_retard: 1 },
  payee: { statut: 2 },
  toutes: {},
};

/** Confirmer ou refuser un versement (dialogues partagés par la liste et la fiche). */
function useActionsVersement() {
  const queryClient = useQueryClient();
  const [action, setAction] = useState<{ type: 'confirmer' | 'refuser' | 'relancer'; c: any } | null>(null);
  const [motif, setMotif] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ titre: string; texte: string } | null>(null);

  const ouvrir = (type: 'confirmer' | 'refuser' | 'relancer', c: any) => {
    setMotif('');
    setErreur('');
    setAction({ type, c });
  };

  const executer = async () => {
    if (!action) return;
    if (action.type === 'refuser' && motif.trim().length < 3) return setErreur('Expliquez à la compagnie pourquoi (ex. « Aucun SMS reçu avec cette référence »).');
    setEnvoi(true);
    try {
      const url = `/api/admin/commissions/collectes/${action.c.coll_id}/${action.type}`;
      const r = action.type === 'refuser' ? await api.post(url, { motif: motif.trim() }) : await api.post(url);
      queryClient.invalidateQueries({ queryKey: ['systeme'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setMessage({
        titre: action.type === 'confirmer' ? 'Versement confirmé' : action.type === 'refuser' ? 'Versement refusé' : 'Relance envoyée',
        texte:
          r.data?.message ||
          (action.type === 'confirmer'
            ? 'La commission est versée. Si la compagnie était suspendue, ses voyages redeviennent visibles.'
            : action.type === 'refuser'
              ? 'La compagnie a été prévenue et doit déclarer un nouveau versement.'
              : 'La compagnie a reçu une notification de rappel.'),
      });
      setAction(null);
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  const c = action?.c;
  const declare = Number(c?.statut) === 3;
  const dialogues = (
    <>
      <Dialogue
        ouvert={!!action}
        titre={
          action?.type === 'confirmer'
            ? `Versement de ${ariary(c?.montant_commission)} reçu ?`
            : action?.type === 'refuser'
              ? 'Refuser ce versement ?'
              : 'Relancer la compagnie ?'
        }
        confirmer={action?.type === 'confirmer' ? 'Oui, confirmer le versement' : action?.type === 'refuser' ? 'Refuser le versement' : 'Envoyer la relance'}
        danger={action?.type === 'refuser'}
        chargement={envoi}
        onConfirmer={executer}
        onFermer={() => setAction(null)}
      >
        {action?.type === 'confirmer' && (
          <span>
            {declare
              ? `${c?.comp_nom || 'La compagnie'} déclare avoir envoyé ${ariary(c?.montant_commission)}${c?.operateur ? ` par ${c.operateur}` : ''}, référence ${c?.reference || '—'}. Confirmez seulement si ce SMS est bien arrivé sur le téléphone FANDRIO.`
              : 'Confirmez seulement si l’argent est bien arrivé. La commission passera « versée », la compagnie sera prévenue et votre nom sera inscrit dans l’historique.'}
          </span>
        )}
        {action?.type === 'refuser' && (
          <div className="flex flex-col gap-3">
            <span>
              Référence déclarée : <b>{c?.reference || '—'}</b>
              {c?.operateur ? ` (${c.operateur})` : ''}. La compagnie verra votre motif et devra déclarer un nouveau versement.
            </span>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12.5px] font-bold text-encre-douce">Motif (obligatoire)</span>
              <textarea
                value={motif}
                onChange={(e) => setMotif(e.target.value.slice(0, 300))}
                rows={3}
                autoFocus
                placeholder="Ex. Aucun SMS reçu avec cette référence."
                className="w-full rounded-champ border-[1.5px] border-champ bg-white px-3 py-2 text-sm font-semibold text-encre outline-none placeholder:text-gris-clair focus:border-ocean-800 focus:ring-4 focus:ring-ocean-50"
              />
            </label>
          </div>
        )}
        {action?.type === 'relancer' && 'La compagnie recevra une notification lui rappelant de verser cette commission.'}
        {erreur && <p className="m-0 mt-2 text-[13px] font-bold text-danger">{erreur}</p>}
      </Dialogue>
      <Dialogue ouvert={!!message} titre={message?.titre || ''} onFermer={() => setMessage(null)}>
        {message?.texte}
      </Dialogue>
    </>
  );
  return { ouvrir, dialogues };
}

/** Grande carte de la vue globale. */
function CarteGlobale({ icone: Icone, titre, montant, detail, ton, chargement }: { icone: typeof Landmark; titre: string; montant: number; detail?: ReactNode; ton: 'neutre' | 'alerte' | 'info' | 'succes'; chargement?: boolean }) {
  const tons = {
    neutre: 'border-ligne bg-white text-encre',
    alerte: 'border-alerte-bord bg-alerte-fond text-alerte',
    info: 'border-ocean-200 bg-ocean-50 text-ocean-800',
    succes: 'border-succes-fond bg-succes-fond text-succes',
  };
  return (
    <div className={`flex flex-col gap-2 rounded-carte border-2 p-5 ${tons[ton]}`}>
      <span className="flex items-center gap-2 text-[14px] font-extrabold">
        <Icone className="h-5 w-5 flex-none" aria-hidden />
        {titre}
      </span>
      <b className="text-[30px] leading-none tabular-nums text-encre">{chargement ? '…' : ariary(montant)}</b>
      {detail && <span className="text-[13px] font-semibold text-encre-douce">{detail}</span>}
    </div>
  );
}

export default function Collectes() {
  const [params, setParams] = useSearchParams();
  const filtreUrl = params.get('filtre');
  const filtre = filtreUrl && FILTRES[filtreUrl] ? filtreUrl : 'attente';
  const setFiltre = (f: string) => setParams({ filtre: f }, { replace: true });
  const [compagnie, setCompagnie] = useState('');
  const [ouverte, setOuverte] = useState<number | null>(null);
  const actions = useActionsVersement();

  const vue = useVueGlobaleCommission();
  const tot = vue.data?.totaux;
  const parCompagnie: any[] = vue.data?.compagnies || [];

  const cies = useQuery({ queryKey: ['systeme', 'commissions', 'compagnies'], queryFn: async () => ((await obtenir('/api/admin/commissions/compagnies')).data?.compagnies || []) as any[] });
  const liste = useInfiniteQuery({
    queryKey: ['systeme', 'collectes', filtre, compagnie],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) =>
      (
        await obtenir('/api/admin/commissions/collectes', {
          page: pageParam,
          per_page: 50,
          ...FILTRES[filtre],
          ...(compagnie ? { comp_id: compagnie } : {}),
        })
      ).data,
    getNextPageParam: (d: any) => (d?.pagination && d.pagination.current_page < d.pagination.last_page ? d.pagination.current_page + 1 : undefined),
    refetchInterval: 2 * 60_000,
  });
  const collectes: any[] = useMemo(() => (liste.data?.pages || []).flatMap((p: any) => p?.collectes || []), [liste.data]);
  const total = liste.data?.pages?.[0]?.pagination?.total ?? collectes.length;
  const nbAVerifier = Number(tot?.nb_a_verifier) || 0;
  const duNonCollecte = (Number(tot?.non_reclame) || 0) + (Number(tot?.a_verser) || 0);

  return (
    <div className="flex flex-col gap-4 p-4 sm:px-7 sm:py-6">
      {/* Vue globale */}
      {vue.isError ? (
        <Erreur message={messageErreur(vue.error)} onReessayer={() => vue.refetch()} />
      ) : (
        <section aria-label="Vue globale de la commission" className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(230px,1fr))]">
          <CarteGlobale icone={CalendarClock} ton="neutre" titre="Pas encore dû" montant={Number(tot?.a_venir) || 0} detail="Billets vendus pour des voyages à venir" chargement={vue.isLoading} />
          <CarteGlobale
            icone={Landmark}
            ton="alerte"
            titre="Dû, pas encore collecté"
            montant={duNonCollecte}
            detail={
              <>
                {ariary(tot?.a_verser)} à verser · {ariary(tot?.non_reclame)} avant la fin de la tranche
                {Number(tot?.en_retard) > 0 && <b className="block text-danger">dont {ariary(tot?.en_retard)} en retard (7 jours et plus)</b>}
              </>
            }
            chargement={vue.isLoading}
          />
          <CarteGlobale
            icone={Hourglass}
            ton="info"
            titre="Versements à vérifier"
            montant={Number(tot?.a_verifier) || 0}
            detail={nbAVerifier ? `${pluriel(nbAVerifier, 'versement déclaré', 'versements déclarés')} : comparez la référence avec le SMS` : 'Aucun versement en attente de vérification'}
            chargement={vue.isLoading}
          />
          <CarteGlobale icone={Wallet} ton="succes" titre="Dans le portefeuille FANDRIO" montant={Number(tot?.encaisse) || 0} detail={`dont ${ariary(tot?.encaisse_mois)} ce mois-ci`} chargement={vue.isLoading} />
        </section>
      )}

      {nbAVerifier > 0 && filtre !== 'a_verifier' && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-carte border-2 border-ocean-800 bg-ocean-50 p-4">
          <Hourglass className="h-6 w-6 flex-none text-ocean-800" aria-hidden />
          <b className="min-w-[200px] flex-1 text-[15px] text-ocean-950">{pluriel(nbAVerifier, 'versement déclaré', 'versements déclarés')} par les compagnies à vérifier.</b>
          <Bouton onClick={() => setFiltre('a_verifier')}>Voir les versements à vérifier</Bouton>
        </div>
      )}

      {/* Par compagnie */}
      <Panneau titre="Par compagnie" sousTitre="Ce que chaque compagnie doit à FANDRIO, et ce qu’elle a déjà versé" sansMarge>
        {vue.isLoading ? (
          <div className="p-5">
            <Squelette className="h-32" />
          </div>
        ) : parCompagnie.length === 0 ? (
          <Vide icone={Landmark} titre="Pas encore de commission">
            La commission apparaît dès qu’une compagnie vend des billets en ligne.
          </Vide>
        ) : (
          <Tableau
            colonnes={[
              { titre: 'Compagnie' },
              { titre: 'Pas encore dû', droite: true },
              { titre: 'Dû, pas encore collecté', droite: true },
              { titre: 'À vérifier', droite: true },
              { titre: 'Encaissé', droite: true },
              { titre: 'Action', cache: true },
            ]}
          >
            {parCompagnie.map((c) => {
              const du = (Number(c.non_reclame) || 0) + (Number(c.a_verser) || 0);
              return (
                <tr key={c.comp_id}>
                  <td>
                    <b className="block">{c.comp_nom}</b>
                    <span className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-encre-douce">
                      {libelleSeuil(Number(c.seuil) || 5)}
                      {c.suspendue && <Pastille libelle="Suspendue" tonalite="danger" />}
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-right font-semibold tabular-nums text-encre-douce">{ariary(c.a_venir)}</td>
                  <td className="whitespace-nowrap text-right tabular-nums">
                    <b className="block">{ariary(du)}</b>
                    {Number(c.en_retard) > 0 && <span className="text-[12px] font-extrabold text-danger">dont {ariary(c.en_retard)} en retard</span>}
                  </td>
                  <td className={`whitespace-nowrap text-right font-bold tabular-nums ${Number(c.a_verifier) > 0 ? 'text-ocean-800' : 'text-encre-douce'}`}>{ariary(c.a_verifier)}</td>
                  <td className="whitespace-nowrap text-right font-semibold tabular-nums text-succes">{ariary(c.encaisse)}</td>
                  <td className="text-right">
                    <Bouton
                      variante="secondaire"
                      compact
                      onClick={() => {
                        setCompagnie(String(c.comp_id));
                        setFiltre(Number(c.a_verifier) > 0 ? 'a_verifier' : 'toutes');
                      }}
                    >
                      Voir les tranches
                    </Bouton>
                  </td>
                </tr>
              );
            })}
          </Tableau>
        )}
      </Panneau>

      {/* Tranches */}
      <Carte className="flex flex-wrap items-end gap-3 p-4">
        <Selecteur libelle="Afficher" value={filtre} onChange={(e) => setFiltre(e.target.value)} className="min-w-[220px] flex-1">
          <option value="a_verifier">À vérifier{nbAVerifier ? ` (${nbAVerifier})` : ''}</option>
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
          <Vide icone={Landmark} titre={filtre === 'a_verifier' ? 'Aucun versement à vérifier' : 'Aucune tranche de commission'}>
            {filtre === 'a_verifier' ? 'Quand une compagnie déclare « J’ai versé », son versement apparaît ici.' : 'Choisissez une autre liste dans « Afficher ».'}
          </Vide>
        ) : (
          <Tableau colonnes={[{ titre: 'Compagnie' }, { titre: 'Voyages' }, { titre: 'Commission', droite: true }, { titre: 'Versement' }, { titre: 'État' }, { titre: 'Actions', cache: true }]}>
            {collectes.map((c) => {
              const e = etatCollecte(c);
              const declare = Number(c.statut) === 3;
              return (
                <tr key={c.coll_id}>
                  <td className="font-bold">{c.comp_nom}</td>
                  <td className="whitespace-nowrap font-semibold tabular-nums">
                    <b className="block">{pluriel(Number(c.nb_voyages) || 0, 'voyage')}</b>
                    <span className="text-[12.5px] text-encre-douce">
                      {c.periode_debut} – {c.periode_fin}
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-right font-extrabold tabular-nums">{ariary(c.montant_commission)}</td>
                  <td className="font-semibold">
                    {declare || c.reference ? (
                      <>
                        <span className="block">{c.operateur || '—'}</span>
                        <b className="block text-[15px] tabular-nums tracking-wide">{c.reference || '—'}</b>
                        {c.declaree_le && <span className="text-[12px] text-encre-douce">déclaré le {c.declaree_le}</span>}
                      </>
                    ) : Number(c.statut) === 2 ? (
                      <span className="text-[13px] text-encre-douce">{c.date_confirmation ? `Confirmé le ${c.date_confirmation}` : '—'}</span>
                    ) : (
                      <span className="text-[13px] text-encre-douce">
                        À verser depuis le {c.date_prevue} ({depuisJours(c)})
                      </span>
                    )}
                    {c.refus_motif && Number(c.statut) === 1 && <span className="block text-[12px] font-bold text-danger">Refusé : {c.refus_motif}</span>}
                  </td>
                  <td>
                    <Pastille libelle={e.libelle} tonalite={e.tonalite} />
                  </td>
                  <td>
                    <span className="flex flex-wrap justify-end gap-2">
                      {declare && (
                        <>
                          <Bouton variante="succes" compact icone={CheckCheck} onClick={() => actions.ouvrir('confirmer', c)}>
                            Confirmer le versement
                          </Bouton>
                          <Bouton variante="danger" compact icone={X} onClick={() => actions.ouvrir('refuser', c)}>
                            Refuser
                          </Bouton>
                        </>
                      )}
                      <Bouton variante="secondaire" compact onClick={() => setOuverte(c.coll_id)}>
                        Ouvrir
                      </Bouton>
                    </span>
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
      <p className="m-0 text-[13px] font-semibold text-encre-douce">
        Les compagnies envoient la commission sur les comptes FANDRIO (menu « Comptes FANDRIO »), puis déclarent la référence. Aucun versement n’est confirmé sans votre vérification.
      </p>

      <DetailCollecte collecteId={ouverte} onFermer={() => setOuverte(null)} />
      {actions.dialogues}
    </div>
  );
}

/** Fiche d'une tranche : versement déclaré, relance, confirmation ou refus. */
export function DetailCollecte({ collecteId, onFermer }: { collecteId: number | null; onFermer: () => void }) {
  const actions = useActionsVersement();
  const q = useQuery({ queryKey: ['systeme', 'collecte', collecteId], queryFn: async () => (await obtenir(`/api/admin/commissions/collectes/${collecteId}`)).data, enabled: !!collecteId });
  const c = q.data;
  const e = c ? etatCollecte(c) : null;
  const declare = Number(c?.statut) === 3;

  return (
    <Tiroir
      ouvert={!!collecteId}
      titre={c ? `Commission · ${c.comp_nom || c.compagnie_detail?.nom || ''}` : 'Commission'}
      sousTitre={c ? `${pluriel(Number(c.nb_voyages) || 0, 'voyage')} du ${c.periode_debut} au ${c.periode_fin}` : undefined}
      onFermer={onFermer}
      pied={
        c &&
        e &&
        e.cle !== 'payee' &&
        (declare ? (
          <>
            <Bouton variante="succes" icone={CheckCheck} onClick={() => actions.ouvrir('confirmer', c)}>
              Confirmer le versement
            </Bouton>
            <Bouton variante="danger" icone={X} onClick={() => actions.ouvrir('refuser', c)}>
              Refuser
            </Bouton>
          </>
        ) : (
          <>
            <Bouton icone={CheckCheck} onClick={() => actions.ouvrir('confirmer', c)}>
              Confirmer le versement reçu
            </Bouton>
            <Bouton variante="secondaire" icone={Bell} onClick={() => actions.ouvrir('relancer', c)}>
              Relancer la compagnie
            </Bouton>
          </>
        ))
      }
    >
      {q.isLoading || !c ? (
        <Squelette className="h-64" />
      ) : (
        <div className="flex flex-col gap-4">
          <Carte marine className="flex flex-wrap items-end justify-between gap-3 p-5">
            <span>
              <span className="text-[13px] font-bold text-[#DCE8F5]">Commission {e?.cle === 'payee' ? 'versée' : declare ? 'déclarée versée' : 'à verser'}</span>
              <b className="block text-[28px] tabular-nums">{ariary(c.montant_commission)}</b>
            </span>
            {e && <Pastille libelle={e.libelle} tonalite={e.tonalite} />}
          </Carte>
          {declare && (
            <div className="flex flex-col gap-1 rounded-carte border-2 border-ocean-800 bg-ocean-50 p-4">
              <span className="text-[13px] font-bold text-encre-douce">Versement déclaré{c.declaree_le ? ` le ${c.declaree_le}` : ''}{c.initie_par ? ` par ${c.initie_par}` : ''}</span>
              <span className="text-[14px] font-bold text-encre">{c.operateur || 'Opérateur non précisé'}</span>
              <b className="break-all text-[28px] leading-tight tracking-wide tabular-nums text-ocean-950">{c.reference || '—'}</b>
              <span className="text-[13px] font-semibold text-encre-douce">Comparez cette référence et le montant avec le SMS reçu sur le téléphone FANDRIO.</span>
            </div>
          )}
          {c.refus_motif && Number(c.statut) === 1 && (
            <p className="m-0 flex items-start gap-2 rounded-xl bg-danger-fond px-4 py-3 text-[13.5px] font-bold text-danger">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" aria-hidden />
              Versement précédent refusé : {c.refus_motif}
            </p>
          )}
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
      {actions.dialogues}
    </Tiroir>
  );
}

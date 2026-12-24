import { useState } from 'react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Banknote, CalendarClock, CheckCircle2, Hourglass, Landmark, Percent, Send, Smartphone } from 'lucide-react';
import { api, messageErreur } from '@/api/client';
import { obtenir } from '@/api/requetes';
import { Bouton, Carte, Champ, Dialogue, Erreur, Pastille, Selecteur, Squelette, Vide } from '@/components/ui';
import { Kpi, Panneau, Tableau } from '@/components/tableau';
import { ariary, ariaryCourt, pluriel } from '@/utils/format';
import { depuisJours, etatCollecte } from '@/utils/systeme';
import { JournalCommission, ProgressionTranche } from '@/components/commission/Commission';

/**
 * Portefeuille : commission FANDRIO (5 % des ventes en ligne, rien sur le guichet),
 * due par tranche de voyages (5 par défaut). La compagnie envoie la commission par
 * mobile money sur un compte FANDRIO, puis déclare « J'ai versé » (opérateur +
 * référence) ; FANDRIO vérifie et confirme. Les ventes et le net sont dans « Chiffre d'affaires ».
 */

interface CompteFandrio {
  id: number;
  type_paie_id: number;
  operateur: string;
  numero: string;
  titulaire: string;
  actif: boolean;
}

/** Tranche à verser : formulaire « J'ai versé » (opérateur parmi les comptes FANDRIO + référence). */
function TrancheAVerser({ coll, comptes, onDeclare }: { coll: any; comptes: CompteFandrio[]; onDeclare: (coll: any, typePaieId: number, reference: string) => void }) {
  const [operateur, setOperateur] = useState(comptes.length === 1 ? String(comptes[0].type_paie_id) : '');
  const [reference, setReference] = useState('');
  const [erreur, setErreur] = useState('');
  const grave = coll.etat === 'averti' || coll.etat === 'suspendu';
  const compte = comptes.find((x) => String(x.type_paie_id) === operateur);

  const valider = () => {
    if (!operateur) return setErreur('Choisissez le compte FANDRIO sur lequel vous avez envoyé l’argent.');
    if (reference.trim().length < 5) return setErreur('Saisissez la référence reçue par SMS après l’envoi (5 caractères au moins).');
    setErreur('');
    onDeclare(coll, Number(operateur), reference.trim());
  };

  return (
    <div role={grave ? 'alert' : undefined} className={`flex flex-col gap-4 rounded-carte border-2 p-4 ${grave ? 'border-danger bg-danger-fond' : 'border-alerte-bord bg-alerte-fond'}`}>
      <div className="flex flex-wrap items-start gap-3">
        <Landmark className={`h-7 w-7 flex-none ${grave ? 'text-danger' : 'text-alerte'}`} aria-hidden />
        <span className="min-w-[220px] flex-1">
          <b className={`block text-[17px] ${grave ? 'text-danger' : 'text-alerte'}`}>
            {grave ? 'Avertissement : ' : ''}commission à verser : {ariary(coll.montant_commission)}
          </b>
          <span className="text-[13.5px] font-semibold text-encre-douce">
            {pluriel(Number(coll.nb_voyages) || 0, 'voyage')} terminé{Number(coll.nb_voyages) > 1 ? 's' : ''} · à verser {depuisJours(coll)}
            {coll.etat === 'suspendu' ? ' · vos voyages sont masqués aux clients' : ` · sans versement, voyages masqués aux clients le ${coll.suspension_le}`}
          </span>
        </span>
      </div>
      {coll.refus_motif && (
        <p className="m-0 rounded-xl border border-danger-bord bg-white px-3 py-2.5 text-[13.5px] font-bold text-danger">
          FANDRIO n’a pas trouvé votre versement précédent : « {coll.refus_motif} ». Vérifiez, puis déclarez à nouveau.
        </p>
      )}
      {comptes.length === 0 ? (
        <p className="m-0 text-[13.5px] font-bold text-encre">Les numéros FANDRIO ne sont pas encore disponibles. Contactez FANDRIO pour savoir où envoyer la commission.</p>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl bg-white p-4">
          <b className="text-[14px] text-encre">Envoyez {ariary(coll.montant_commission)} sur un compte FANDRIO, puis indiquez la référence reçue par SMS :</b>
          <div className="grid gap-3 sm:grid-cols-[minmax(200px,1fr)_minmax(200px,1fr)_auto] sm:items-end">
            <Selecteur libelle="Compte FANDRIO utilisé" value={operateur} onChange={(e) => setOperateur(e.target.value)}>
              <option value="">Choisir…</option>
              {comptes.map((x) => (
                <option key={x.id} value={x.type_paie_id}>
                  {x.operateur} · {x.numero}
                </option>
              ))}
            </Selecteur>
            <Champ libelle="Référence de l’envoi (SMS)" value={reference} maxLength={50} onChange={(e) => setReference(e.target.value.replace(/[^A-Za-z0-9.\-]/g, '').toUpperCase())} placeholder="Ex. MP241118.1234.A56789" autoComplete="off" />
            <Bouton icone={Send} onClick={valider}>
              J’ai versé
            </Bouton>
          </div>
          {compte && <span className="text-[12.5px] font-semibold text-encre-douce">Titulaire du compte : {compte.titulaire}</span>}
          {erreur && <span className="text-[13px] font-bold text-danger">{erreur}</span>}
        </div>
      )}
    </div>
  );
}

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const libelleMois = (m?: string) => {
  const [a, n] = String(m || '').split('-');
  return MOIS_COURTS[Number(n) - 1] ? `${MOIS_COURTS[Number(n) - 1]} ${a}` : '';
};
const PERIODES: Record<string, string> = { aujourdhui: 'Aujourd’hui', cette_semaine: 'Cette semaine', ce_mois: 'Ce mois', cette_annee: 'Cette année' };

export default function Portefeuille() {
  const queryClient = useQueryClient();
  const [periode, setPeriode] = useState('ce_mois');
  const [declaration, setDeclaration] = useState<{ coll: any; typePaieId: number; reference: string } | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ titre: string; texte: string } | null>(null);

  const porte = useInfiniteQuery({
    queryKey: ['portefeuille'],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => (await obtenir('/api/adminCompagnie/reservations/portefeuille', { page: pageParam, per_page: 25 })).data,
    getNextPageParam: (d: any) => (d?.pagination && d.pagination.current_page < d.pagination.last_page ? d.pagination.current_page + 1 : undefined),
  });
  const collecte = useQuery({ queryKey: ['ma-collecte'], queryFn: async () => (await obtenir('/api/adminCompagnie/reservations/ma-collecte')).data });

  const d = porte.data?.pages?.[0];
  const p = d?.par_periode?.[periode] || {};
  const c = collecte.data;
  const tranches: any[] = c?.a_verser || [];
  const aPayer = tranches.filter((x) => Number(x.statut) === 1);
  const aVerifier = tranches.filter((x) => Number(x.statut) === 3);
  const comptes: CompteFandrio[] = (c?.comptes_fandrio || []).filter((x: CompteFandrio) => x.actif !== false);
  const seuil = Number(c?.config?.seuil_voyages) || 5;
  const totalAPayer = Number(c?.totaux?.total_en_attente ?? aPayer.reduce((t: number, x: any) => t + (Number(x.montant_commission) || 0), 0)) || 0;
  const totalAVerifier = Number(c?.totaux?.total_a_verifier) || 0;
  const nbPayees = (c?.collectes || []).filter((x: any) => Number(x.statut) === 2).length;
  const totalPaye = Number(c?.totaux?.total_collecte) || 0;

  const declarer = async () => {
    if (!declaration) return;
    setEnvoi(true);
    try {
      const r = await api.post(`/api/adminCompagnie/commissions/collectes/${declaration.coll.coll_id}/declarer`, { type_paie_id: declaration.typePaieId, reference: declaration.reference });
      setMessage({ titre: 'Versement déclaré', texte: r.data?.message || 'Merci ! FANDRIO va vérifier votre versement et vous prévenir.' });
      queryClient.invalidateQueries({ queryKey: ['ma-collecte'] });
    } catch (e) {
      setMessage({ titre: 'Versement non déclaré', texte: messageErreur(e) });
    } finally {
      setEnvoi(false);
      setDeclaration(null);
    }
  };
  const compteDeclare = declaration ? comptes.find((x) => x.type_paie_id === declaration.typePaieId) : undefined;

  return (
    <div className="flex flex-col gap-5 p-4 sm:px-7 sm:py-6">
      {(porte.isError || collecte.isError) && <Erreur message={messageErreur(porte.error || collecte.error)} onReessayer={() => { porte.refetch(); collecte.refetch(); }} />}
      {/* Collecte à payer */}
      {c?.suspendu && (
        <div role="alert" className="flex items-start gap-3 rounded-carte border border-danger-bord bg-danger-fond p-4 text-danger">
          <AlertTriangle className="h-6 w-6 flex-none" aria-hidden />
          <p className="m-0 text-[14px] font-bold leading-relaxed">Votre compagnie est suspendue car la commission n’a pas été versée à temps : vos voyages sont cachés aux clients. Versez la commission ci-dessous pour les rendre de nouveau visibles.</p>
        </div>
      )}
      {/* Où envoyer la commission */}
      {c && (
        <Carte className="flex flex-col gap-3 border-l-4 border-l-ocean-800 p-4">
          <b className="text-[15px] text-encre">Où envoyer la commission FANDRIO</b>
          {comptes.length === 0 ? (
            <p className="m-0 text-[13.5px] font-semibold text-encre-douce">Les numéros FANDRIO ne sont pas encore disponibles. Contactez FANDRIO.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {comptes.map((x) => (
                <div key={x.id} className="flex items-center gap-3 rounded-xl bg-ocean-50 px-4 py-2.5">
                  <Smartphone className="h-5 w-5 flex-none text-ocean-800" aria-hidden />
                  <span>
                    <b className="block text-[13px] text-encre-douce">{x.operateur}</b>
                    <b className="block text-[18px] tabular-nums tracking-wide text-ocean-950">{x.numero}</b>
                    <span className="text-[12.5px] font-semibold text-encre-douce">au nom de {x.titulaire}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
          <p className="m-0 text-[13px] font-semibold text-encre-douce">
            Envoyez le montant par mobile money, puis touchez « J’ai versé » avec la référence reçue par SMS. FANDRIO vérifie et vous prévient.
          </p>
        </Carte>
      )}

      {aPayer.map((coll) => (
        <TrancheAVerser key={coll.coll_id} coll={coll} comptes={comptes} onDeclare={(x, typePaieId, reference) => setDeclaration({ coll: x, typePaieId, reference })} />
      ))}
      {aVerifier.map((coll) => (
        <div key={coll.coll_id} className="flex flex-wrap items-center gap-4 rounded-carte border-2 border-ocean-200 bg-ocean-50 p-4">
          <Hourglass className="h-7 w-7 flex-none text-ocean-800" aria-hidden />
          <span className="min-w-[220px] flex-1">
            <b className="block text-[15px] text-ocean-950">Versement à vérifier par FANDRIO : {ariary(coll.montant_commission)}</b>
            <span className="text-[13.5px] font-semibold text-encre-douce">
              Déclaré{coll.declaree_le ? ` le ${coll.declaree_le}` : ''}
              {coll.operateur ? ` · ${coll.operateur}` : ''}
              {coll.reference ? ` · référence ${coll.reference}` : ''}. Vous serez prévenu dès que FANDRIO l’aura confirmé.
            </span>
          </span>
          <Pastille libelle="Versement à vérifier par FANDRIO" tonalite="info" />
        </div>
      ))}

      {c && <ProgressionTranche tranche={c.tranche_en_cours} pourCompagnie />}

      {/* Indicateurs de commission */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="m-0 text-[18px] font-extrabold">Commission FANDRIO</h2>
        <Selecteur libelle="Période" libelleCache value={periode} onChange={(e) => setPeriode(e.target.value)} className="w-[200px]">
          {Object.entries(PERIODES).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </Selecteur>
      </div>
      <section className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
        <Kpi
          marine
          icone={Landmark}
          libelle="À verser maintenant"
          valeur={ariary(totalAPayer, false)}
          unite="Ar"
          detail={`${aPayer.length ? pluriel(aPayer.length, 'tranche') + ' à verser' : 'Rien à verser pour le moment'}${totalAVerifier > 0 ? ` · ${ariary(totalAVerifier)} en vérification` : ''}`}
          chargement={collecte.isLoading}
        />
        <Kpi icone={CalendarClock} libelle="Tranche en cours" valeur={c ? `${c.tranche_en_cours?.nb_voyages ?? 0} / ${seuil}` : '—'} unite="voyages" detail={c ? `${ariary(c.tranche_en_cours?.commission_cumulee)} cumulés · versement tous les ${seuil} voyages` : undefined} chargement={collecte.isLoading} />
        <Kpi icone={Percent} ton="alerte" libelle={`Commission · ${PERIODES[periode].toLowerCase()}`} valeur={ariary(p.commission, false)} unite="Ar" detail={`${d?.taux_commission ?? c?.config?.taux ?? 5} % des ventes en ligne`} chargement={porte.isLoading} />
        <Kpi icone={CheckCircle2} ton="succes" libelle="Déjà versé à FANDRIO" valeur={ariary(totalPaye, false)} unite="Ar" detail={pluriel(nbPayees, 'tranche versée', 'tranches versées')} chargement={collecte.isLoading} />
      </section>

      <Panneau titre="Commission par mois" sousTitre="Les 12 derniers mois (survolez une barre pour le détail)" lien="/compagnie/chiffre-affaires" libelleLien="Voir le chiffre d’affaires">
        {porte.isLoading ? (
          <Squelette className="h-[220px]" />
        ) : (d?.evolution_mensuelle || []).length === 0 ? (
          <Vide icone={Banknote} titre="Pas encore de ventes en ligne" />
        ) : (
          <div className="h-[220px]" role="img" aria-label="Commission FANDRIO par mois">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.evolution_mensuelle} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#EEF2F7" />
                <XAxis dataKey="mois" tickFormatter={libelleMois} tick={{ fill: '#33445C', fontSize: 11, fontWeight: 600 }} tickLine={false} axisLine={{ stroke: '#E3EAF2' }} />
                <YAxis tickFormatter={ariaryCourt} tick={{ fill: '#33445C', fontSize: 11, fontWeight: 600 }} tickLine={false} axisLine={false} width={48} />
                <Tooltip
                  cursor={{ fill: '#EBF2F9' }}
                  content={({ active, payload, label }: any) =>
                    active && payload?.length ? (
                      <div className="rounded-xl border border-ligne bg-white px-3 py-2 shadow-lg">
                        <p className="m-0 text-xs font-bold text-encre-douce">{libelleMois(label)}</p>
                        <p className="m-0 text-sm font-extrabold tabular-nums">Commission : {ariary(payload[0].payload.commission)}</p>
                      </div>
                    ) : null
                  }
                />
                <Bar dataKey="commission" fill="#E4A13A" radius={[5, 5, 0, 0]} maxBarSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panneau>

      {/* Tranches */}
      <Panneau titre="Versements de commission" sousTitre={c ? `Versement tous les ${seuil} voyages terminés, ou au plus tard 30 jours après le premier voyage` : undefined} sansMarge>
        {collecte.isLoading ? (
          <div className="p-5">
            <Squelette className="h-24" />
          </div>
        ) : (c?.collectes || []).length === 0 ? (
          <Vide icone={CalendarClock} titre="Aucun versement pour le moment">
            La commission est comptée sur chaque billet vendu en ligne et se verse tous les {seuil} voyages.
          </Vide>
        ) : (
          <Tableau colonnes={[{ titre: 'Voyages' }, { titre: 'Billets', droite: true }, { titre: 'Ventes', droite: true }, { titre: 'Commission', droite: true }, { titre: 'Versement' }, { titre: 'État' }]}>
            {c.collectes.map((x: any) => {
              const e = etatCollecte(x);
              return (
                <tr key={x.coll_id}>
                  <td className="whitespace-nowrap font-semibold tabular-nums">
                    <b className="block">{pluriel(Number(x.nb_voyages) || 0, 'voyage')}</b>
                    <span className="text-[12.5px] text-encre-douce">
                      du {x.periode_debut} au {x.periode_fin}
                    </span>
                  </td>
                  <td className="text-right font-semibold tabular-nums">{x.nb_billets}</td>
                  <td className="whitespace-nowrap text-right font-semibold tabular-nums">{ariary(x.montant_brut)}</td>
                  <td className="whitespace-nowrap text-right font-extrabold tabular-nums">{ariary(x.montant_commission)}</td>
                  <td className="font-semibold">
                    {x.reference ? (
                      <>
                        <span className="block">
                          {x.operateur ? `${x.operateur} · ` : ''}réf. <span className="tabular-nums">{x.reference}</span>
                        </span>
                        <span className="block text-[12.5px] text-encre-douce">
                          {x.initie_par ? `par ${x.initie_par}` : ''}
                          {x.date_confirmation ? ` · confirmé le ${x.date_confirmation}` : x.declaree_le ? ` · déclaré le ${x.declaree_le}` : ''}
                        </span>
                      </>
                    ) : Number(x.statut) === 2 ? (
                      <span className="block">
                        {x.confirme_par || x.initie_par || '—'}
                        {x.date_confirmation && <span className="block text-[12.5px] tabular-nums text-encre-douce">le {x.date_confirmation}</span>}
                      </span>
                    ) : (
                      '—'
                    )}
                    {x.refus_motif && Number(x.statut) === 1 && <span className="block text-[12.5px] font-bold text-danger">Refusé par FANDRIO : {x.refus_motif}</span>}
                  </td>
                  <td>
                    <Pastille libelle={e.libelle} tonalite={e.tonalite} />
                  </td>
                </tr>
              );
            })}
          </Tableau>
        )}
      </Panneau>

      <Panneau titre="Historique des actions" sousTitre="Qui a fait quoi, et quand" sansMarge>
        {collecte.isLoading ? (
          <div className="p-5">
            <Squelette className="h-24" />
          </div>
        ) : (
          <JournalCommission journal={c?.journal} limite={30} />
        )}
      </Panneau>

      <p className="m-0 text-[13px] font-semibold text-encre-douce">La commission FANDRIO ne s’applique pas aux ventes au guichet. Vos ventes, votre net et l’export Excel sont dans « Chiffre d’affaires ».</p>
      <Dialogue
        ouvert={!!declaration}
        titre={`Vous avez envoyé ${ariary(declaration?.coll?.montant_commission)} ?`}
        confirmer="Oui, j’ai versé"
        chargement={envoi}
        onConfirmer={declarer}
        onFermer={() => setDeclaration(null)}
      >
        {declaration &&
          `Sur le compte FANDRIO ${compteDeclare ? `${compteDeclare.operateur} ${compteDeclare.numero}` : ''}, référence ${declaration.reference}. FANDRIO va comparer cette référence avec le SMS reçu, puis confirmer le versement.`}
      </Dialogue>
      <Dialogue ouvert={!!message} titre={message?.titre || ''} onFermer={() => setMessage(null)}>
        {message?.texte}
      </Dialogue>
    </div>
  );
}

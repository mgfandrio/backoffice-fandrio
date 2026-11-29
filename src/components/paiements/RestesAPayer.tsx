import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, CheckCircle2 } from 'lucide-react';
import { api, messageErreur } from '@/api/client';
import { obtenir } from '@/api/requetes';
import { Bouton, Dialogue, Erreur, Pastille, Squelette, Vide } from '@/components/ui';
import { Panneau, Tableau } from '@/components/tableau';
import { ariary, pluriel } from '@/utils/format';

export interface ResteAPayer {
  res_id: number;
  billet: string;
  client: string;
  telephone?: string | null;
  voyage: string;
  voyage_id: number;
  aujourdhui: boolean;
  sieges: (string | number)[];
  canal: 'guichet' | 'en_ligne';
  montant_total: number;
  deja_paye: number;
  reste_a_payer: number;
}

/** Billets payés à moitié : le reste s'encaisse au guichet le jour du voyage. */
export function useRestesAPayer(voyageId?: number) {
  return useQuery({
    queryKey: ['restes', voyageId ?? 'tous'],
    queryFn: async () => (await obtenir('/api/adminCompagnie/reservations/restes-a-payer', voyageId ? { voyage_id: voyageId } : undefined)).data as { restes: ResteAPayer[]; total: number; montant: number },
    refetchInterval: 60_000,
  });
}

/**
 * Liste « Restes à payer » avec « Marquer comme payé » (après avoir encaissé).
 * `masquerSiVide` : rien n'est affiché quand il n'y a aucun reste (page Guichet).
 */
export function RestesAPayer({ masquerSiVide }: { masquerSiVide?: boolean }) {
  const queryClient = useQueryClient();
  const restes = useRestesAPayer();
  const [choisi, setChoisi] = useState<ResteAPayer | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ titre: string; texte: string } | null>(null);
  const liste = restes.data?.restes || [];

  if (masquerSiVide && !liste.length) return null;

  const regler = async () => {
    if (!choisi) return;
    setEnvoi(true);
    try {
      const r = await api.post(`/api/adminCompagnie/reservations/${choisi.res_id}/regler-reste`);
      setChoisi(null);
      setMessage({ titre: 'Billet entièrement payé', texte: r.data?.message || 'Le reste est encaissé.' });
      queryClient.invalidateQueries({ queryKey: ['restes'] });
      queryClient.invalidateQueries({ queryKey: ['caisse'] });
      queryClient.invalidateQueries({ queryKey: ['embarquement'] });
    } catch (e) {
      setChoisi(null);
      setMessage({ titre: 'Paiement non enregistré', texte: messageErreur(e) });
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Panneau
      titre="Restes à payer"
      sousTitre={
        liste.length
          ? `${pluriel(liste.length, 'billet payé', 'billets payés')} à moitié · ${ariary(restes.data?.montant)} à encaisser le jour du voyage`
          : 'Billets payés à moitié : le reste s’encaisse au guichet le jour du voyage.'
      }
      sansMarge
    >
      {restes.isLoading ? (
        <div className="p-5">
          <Squelette className="h-24" />
        </div>
      ) : restes.isError ? (
        <div className="p-5">
          <Erreur message={messageErreur(restes.error)} onReessayer={() => restes.refetch()} />
        </div>
      ) : !liste.length ? (
        <Vide icone={CheckCircle2} titre="Aucun reste à payer">
          Les billets payés à moitié apparaîtront ici jusqu’à ce que le client paie le reste.
        </Vide>
      ) : (
        <Tableau colonnes={[{ titre: 'Billet' }, { titre: 'Client' }, { titre: 'Voyage' }, { titre: 'Déjà payé', droite: true }, { titre: 'Reste à payer', droite: true }, { titre: 'Action', cache: true }]}>
          {liste.map((r) => (
            <tr key={r.res_id}>
              <td className="whitespace-nowrap">
                <b className="block tabular-nums">{r.billet}</b>
                <span className="text-[12px] font-semibold text-encre-douce">{r.canal === 'guichet' ? 'Guichet' : 'En ligne'}</span>
              </td>
              <td>
                <b className="block">{r.client}</b>
                {r.telephone && <span className="text-[12.5px] font-semibold tabular-nums text-encre-douce">{r.telephone}</span>}
              </td>
              <td className="min-w-[200px]">
                <span className="block font-semibold">{r.voyage}</span>
                <span className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-semibold text-encre-douce">
                  Siège{r.sieges.length > 1 ? 's' : ''} {r.sieges.join(', ')}
                  {r.aujourdhui && <Pastille libelle="Aujourd’hui" tonalite="alerte" />}
                </span>
              </td>
              <td className="whitespace-nowrap text-right font-semibold tabular-nums">{ariary(r.deja_paye)}</td>
              <td className="whitespace-nowrap text-right text-[16px] font-extrabold tabular-nums text-danger">{ariary(r.reste_a_payer)}</td>
              <td className="text-right">
                <Bouton variante="succes" compact icone={Banknote} onClick={() => setChoisi(r)}>
                  Marquer comme payé
                </Bouton>
              </td>
            </tr>
          ))}
        </Tableau>
      )}
      <Dialogue
        ouvert={!!choisi}
        titre={`Avez-vous encaissé ${ariary(choisi?.reste_a_payer)} ?`}
        confirmer="Oui, marquer comme payé"
        chargement={envoi}
        onConfirmer={regler}
        onFermer={() => setChoisi(null)}
      >
        {choisi && `Billet ${choisi.billet} (${choisi.client}). Le billet sera entièrement payé et l’argent compté dans la caisse du guichet.`}
      </Dialogue>
      <Dialogue ouvert={!!message} titre={message?.titre || ''} onFermer={() => setMessage(null)}>
        {message?.texte}
      </Dialogue>
    </Panneau>
  );
}

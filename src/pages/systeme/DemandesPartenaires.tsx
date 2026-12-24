import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Handshake, Mail, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, messageErreur } from '@/api/client';
import { obtenir } from '@/api/requetes';
import { avis, Bouton, Carte, Dialogue, Erreur, Pastille, Selecteur, Squelette, Tiroir, Vide } from '@/components/ui';
import type { Tonalite } from '@/components/ui';
import { Tableau } from '@/components/tableau';
import { pluriel } from '@/utils/format';

/** Demandes « Devenir partenaire » envoyées depuis le site public. */

const STATUTS: Record<number, { libelle: string; tonalite: Tonalite }> = {
  1: { libelle: 'Nouvelle', tonalite: 'alerte' },
  2: { libelle: 'Contactée', tonalite: 'info' },
  3: { libelle: 'Devenue partenaire', tonalite: 'succes' },
  4: { libelle: 'Sans suite', tonalite: 'neutre' },
};

const espacerTel = (t: string) => (t || '').replace(/^(\d{3})(\d{2})(\d{3})(\d{2})$/, '$1 $2 $3 $4');

export default function DemandesPartenaires() {
  const [filtre, setFiltre] = useState('');
  const [ouverte, setOuverte] = useState<any>(null);
  const q = useQuery({
    queryKey: ['systeme', 'partenaires', filtre],
    queryFn: async () => (await obtenir('/api/admin/partenaires', filtre ? { statut: filtre } : {})).data,
  });
  const demandes: any[] = q.data?.demandes || [];

  return (
    <div className="flex flex-col gap-4 p-4 sm:px-7 sm:py-6">
      <p className="m-0 max-w-[760px] text-[14px] font-semibold leading-relaxed text-encre-douce">
        Les compagnies qui remplissent « Devenir partenaire » sur le site arrivent ici. Rappelez-les, puis indiquez où vous en êtes.
      </p>
      <Carte className="flex flex-wrap items-end gap-3 p-4">
        <Selecteur libelle="Afficher" value={filtre} onChange={(e) => setFiltre(e.target.value)} className="min-w-[240px]">
          <option value="">Toutes les demandes</option>
          {Object.entries(STATUTS).map(([v, s]) => (
            <option key={v} value={v}>
              {s.libelle}
            </option>
          ))}
        </Selecteur>
        <span className="pb-3 text-[13px] font-semibold text-encre-douce">
          {pluriel(demandes.length, 'demande')}
          {q.data?.nouvelles ? ` · ${pluriel(q.data.nouvelles, 'nouvelle')} à traiter` : ''}
        </span>
      </Carte>

      <Carte className="overflow-hidden">
        {q.isLoading ? (
          <div className="flex flex-col gap-2 p-4">{[0, 1, 2].map((i) => <Squelette key={i} className="h-12" />)}</div>
        ) : q.isError ? (
          <div className="p-4">
            <Erreur message={messageErreur(q.error)} onReessayer={() => q.refetch()} />
          </div>
        ) : demandes.length === 0 ? (
          <Vide icone={Handshake} titre="Aucune demande pour le moment">
            Elles apparaîtront ici dès qu’une compagnie remplira le formulaire du site.
          </Vide>
        ) : (
          <Tableau colonnes={[{ titre: 'Compagnie' }, { titre: 'Contact' }, { titre: 'Voitures', droite: true }, { titre: 'Reçue le' }, { titre: 'État' }, { titre: 'Action', cache: true }]}>
            {demandes.map((d) => (
              <tr key={d.id}>
                <td>
                  <b className="block">{d.compagnie}</b>
                  <span className="text-[12.5px] font-semibold text-encre-douce">{d.ville}</span>
                </td>
                <td className="font-semibold">
                  {d.responsable}
                  <a href={`tel:${d.telephone}`} className="block text-[13px] tabular-nums">
                    {espacerTel(d.telephone)}
                  </a>
                </td>
                <td className="text-right font-semibold tabular-nums">{d.nb_voitures ? (d.nb_voitures > 20 ? '20 +' : `≤ ${d.nb_voitures}`) : '—'}</td>
                <td className="whitespace-nowrap font-semibold tabular-nums">{d.recue_le}</td>
                <td>
                  <Pastille libelle={STATUTS[d.statut]?.libelle || '—'} tonalite={STATUTS[d.statut]?.tonalite || 'neutre'} />
                </td>
                <td className="text-right">
                  <Bouton variante="secondaire" compact onClick={() => setOuverte(d)}>
                    Ouvrir
                  </Bouton>
                </td>
              </tr>
            ))}
          </Tableau>
        )}
      </Carte>

      <FicheDemande demande={ouverte} onFermer={() => setOuverte(null)} />
    </div>
  );
}

function FicheDemande({ demande: d, onFermer }: { demande: any; onFermer: () => void }) {
  const queryClient = useQueryClient();
  const [statut, setStatut] = useState('');
  const [note, setNote] = useState('');
  const [cle, setCle] = useState<number | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ titre: string; texte: string } | null>(null);

  // Réinitialise le formulaire à l'ouverture d'une autre demande
  if (d && cle !== d.id) {
    setCle(d.id);
    setStatut(String(d.statut));
    setNote(d.note || '');
  }

  const enregistrer = async () => {
    setEnvoi(true);
    try {
      await api.patch(`/api/admin/partenaires/${d.id}`, { statut: Number(statut), note: note.trim() || null });
      queryClient.invalidateQueries({ queryKey: ['systeme', 'partenaires'] });
      avis('La demande est enregistrée.');
      onFermer();
    } catch (e) {
      setMessage({ titre: 'Enregistrement impossible', texte: messageErreur(e) });
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Tiroir
      ouvert={!!d}
      titre={d?.compagnie || 'Demande'}
      sousTitre={d ? `${d.ville} · reçue le ${d.recue_le}` : undefined}
      onFermer={onFermer}
      pied={
        d && (
          <>
            <Bouton onClick={enregistrer} chargement={envoi}>
              Enregistrer
            </Bouton>
            {statut === '3' && (
              <Bouton variante="secondaire" vers="/systeme/compagnies">
                Créer la compagnie
              </Bouton>
            )}
          </>
        )
      }
    >
      {d && (
        <div className="flex flex-col gap-4">
          <Carte className="flex flex-col gap-3 p-4">
            <b className="text-[15px]">{d.responsable}</b>
            <div className="flex flex-wrap gap-2">
              <a href={`tel:${d.telephone}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ocean-800 px-4 text-[14px] font-extrabold text-white no-underline">
                <Phone className="h-4 w-4" aria-hidden /> {espacerTel(d.telephone)}
              </a>
              {d.email && (
                <a href={`mailto:${d.email}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl border-[1.5px] border-ocean-100 px-4 text-[14px] font-extrabold text-ocean-800 no-underline">
                  <Mail className="h-4 w-4" aria-hidden /> {d.email}
                </a>
              )}
            </div>
            {d.nb_voitures && <span className="text-[13.5px] font-semibold text-encre-douce">Voitures : {d.nb_voitures > 20 ? 'plus de 20' : `jusqu’à ${d.nb_voitures}`}</span>}
          </Carte>
          {d.message && (
            <Carte className="p-4">
              <span className="text-[12.5px] font-bold text-encre-douce">Message de la compagnie</span>
              <p className="m-0 mt-1 whitespace-pre-line text-[14px] font-semibold leading-relaxed">{d.message}</p>
            </Carte>
          )}
          <Selecteur libelle="Où en êtes-vous ?" value={statut} onChange={(e) => setStatut(e.target.value)}>
            {Object.entries(STATUTS).map(([v, s]) => (
              <option key={v} value={v}>
                {s.libelle}
              </option>
            ))}
          </Selecteur>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] font-bold text-encre-douce">Note (visible par les admins FANDRIO)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={4}
              maxLength={1000}
              placeholder="Ex. : rappeler lundi, 3 lignes vers Toamasina…"
              className="w-full rounded-champ border-[1.5px] border-champ bg-white px-3 py-2.5 text-sm font-semibold text-encre outline-none focus:border-ocean-800 focus:ring-4 focus:ring-ocean-50"
            />
          </label>
          {d.traite_par && (
            <p className="m-0 text-[12.5px] font-semibold text-gris">
              Dernière mise à jour par {d.traite_par} le {d.traite_le}
            </p>
          )}
          {statut === '3' && (
            <p className="m-0 rounded-xl bg-succes-fond px-4 py-3 text-[13px] font-bold text-succes">
              Pensez à créer son espace dans <Link to="/systeme/compagnies">Compagnies</Link>.
            </p>
          )}
        </div>
      )}
      <Dialogue ouvert={!!message} titre={message?.titre || ''} onFermer={() => setMessage(null)}>
        {message?.texte}
      </Dialogue>
    </Tiroir>
  );
}

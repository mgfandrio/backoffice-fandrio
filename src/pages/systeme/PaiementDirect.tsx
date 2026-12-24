import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, FlaskConical, Info, Smartphone } from 'lucide-react';
import { api, champsErreurs, messageErreur } from '@/api/client';
import { obtenir } from '@/api/requetes';
import { Bouton, Carte, Champ, Dialogue, Erreur, Pastille, Selecteur, Squelette } from '@/components/ui';
import type { Tonalite } from '@/components/ui';
import { MESSAGE_TELEPHONE, saisirTelephone, telephoneValide } from '@/utils/telephone';

/**
 * Paiement direct (admin système) : pour chaque opérateur, comment les clients paient.
 * - Référence SMS : fonctionnement actuel, la compagnie vérifie la référence ;
 * - Simulation : essais complets sans argent (aucun opérateur appelé) ;
 * - API de l'opérateur : l'argent arrive sur le compte marchand FANDRIO, qui garde
 *   sa commission et reverse le reste à la compagnie chez le même opérateur.
 */

type Pilote = 'manuel' | 'simulation' | 'api';
interface Reglage {
  type_paie_id: number;
  operateur: string;
  pilote: Pilote;
  environnement: 'test' | 'reel';
  actif: boolean;
  marchand_numero: string | null;
  marchand_nom: string | null;
  delai_minutes: number;
  api_prete: boolean;
}
interface Saisie {
  pilote: Pilote;
  environnement: 'test' | 'reel';
  marchand_numero: string;
  marchand_nom: string;
  delai_minutes: number;
}

const ETAT: Record<string, { libelle: string; ton: Tonalite }> = {
  manuel: { libelle: 'Référence SMS (actuel)', ton: 'neutre' },
  simulation: { libelle: 'Simulation, sans argent', ton: 'alerte' },
  api_test: { libelle: 'API, essais de l’opérateur', ton: 'info' },
  api_reel: { libelle: 'Argent réel', ton: 'succes' },
};
const etatDe = (pilote: Pilote, actif: boolean, env: string) => (!actif || pilote === 'manuel' ? ETAT.manuel : pilote === 'simulation' ? ETAT.simulation : env === 'reel' ? ETAT.api_reel : ETAT.api_test);

const saisieDe = (r: Reglage): Saisie => ({
  pilote: r.actif ? r.pilote : 'manuel',
  environnement: r.environnement,
  marchand_numero: r.marchand_numero || '',
  marchand_nom: r.marchand_nom || '',
  delai_minutes: r.delai_minutes || 5,
});

export default function PaiementDirect() {
  const q = useQuery({
    queryKey: ['systeme', 'passerelles'],
    queryFn: async () => ((await obtenir('/api/admin/passerelles')).data?.passerelles || []) as Reglage[],
  });

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 sm:px-7 sm:py-6">
      <div className="flex gap-3 rounded-carte border border-ocean-100 bg-ocean-50 p-4 text-ocean-800">
        <Info className="mt-0.5 h-5 w-5 flex-none" aria-hidden />
        <div className="text-[14px] font-semibold leading-relaxed">
          <p className="m-0">
            Choisissez, pour chaque opérateur, comment les clients paient. Avec le <b>paiement direct</b>, le client valide sur son téléphone, l’argent arrive sur le compte
            marchand FANDRIO, FANDRIO garde sa commission et envoie aussitôt le reste à la compagnie, chez le même opérateur.
          </p>
          <p className="m-0 mt-2">Tant qu’un opérateur reste sur « Référence SMS », rien ne change pour les clients ni pour les compagnies.</p>
        </div>
      </div>

      {q.isLoading ? (
        [0, 1, 2].map((i) => <Squelette key={i} className="h-44" />)
      ) : q.isError ? (
        <Erreur message={messageErreur(q.error)} onReessayer={() => q.refetch()} />
      ) : (
        (q.data || []).map((r) => <CarteOperateur key={r.type_paie_id} reglage={r} />)
      )}

      <Carte className="flex gap-3 p-4">
        <FlaskConical className="mt-0.5 h-5 w-5 flex-none text-alerte" aria-hidden />
        <div className="text-[13.5px] font-semibold leading-relaxed text-encre-douce">
          <b className="text-encre">Essais en simulation.</b> Aucun argent ne circule ; le paiement est accepté environ 10 secondes après la demande. Pour essayer les autres cas,
          le client paie avec un numéro qui se termine par <b>0000</b> (paiement refusé) ou <b>1111</b> (le client ne valide jamais). Un numéro de compagnie qui se termine
          par <b>9999</b> fait échouer l’envoi à la compagnie.
        </div>
      </Carte>
    </div>
  );
}

function CarteOperateur({ reglage }: { reglage: Reglage }) {
  const queryClient = useQueryClient();
  const [s, setS] = useState<Saisie>(() => saisieDe(reglage));
  const [erreurs, setErreurs] = useState<{ marchand_numero?: string }>({});
  const [envoi, setEnvoi] = useState(false);
  const [confirmerReel, setConfirmerReel] = useState(false);
  const [message, setMessage] = useState<{ titre: string; texte: string } | null>(null);

  useEffect(() => setS(saisieDe(reglage)), [reglage]);

  const initial = JSON.stringify(saisieDe(reglage));
  const modifie = JSON.stringify(s) !== initial;
  const maj = (x: Partial<Saisie>) => setS((v) => ({ ...v, ...x }));
  const etat = etatDe(reglage.actif ? reglage.pilote : 'manuel', reglage.actif, reglage.environnement);
  const passeEnReel = s.pilote === 'api' && s.environnement === 'reel' && !(reglage.actif && reglage.pilote === 'api' && reglage.environnement === 'reel');

  const valider = () => {
    if (s.pilote === 'api' && !telephoneValide(s.marchand_numero)) {
      setErreurs({ marchand_numero: s.marchand_numero ? MESSAGE_TELEPHONE : 'Indiquez le numéro du compte marchand FANDRIO.' });
      return;
    }
    if (s.marchand_numero && !telephoneValide(s.marchand_numero)) {
      setErreurs({ marchand_numero: MESSAGE_TELEPHONE });
      return;
    }
    setErreurs({});
    if (passeEnReel) setConfirmerReel(true);
    else enregistrer();
  };

  const enregistrer = async () => {
    setConfirmerReel(false);
    setEnvoi(true);
    try {
      await api.put(`/api/admin/passerelles/${reglage.type_paie_id}`, {
        pilote: s.pilote,
        actif: s.pilote !== 'manuel',
        environnement: s.pilote === 'api' ? s.environnement : 'test',
        marchand_numero: s.marchand_numero || null,
        marchand_nom: s.marchand_nom.trim() || null,
        delai_minutes: s.delai_minutes,
      });
      queryClient.invalidateQueries({ queryKey: ['systeme', 'passerelles'] });
      setMessage({
        titre: 'Réglage enregistré',
        texte:
          s.pilote === 'manuel'
            ? `${reglage.operateur} : les clients paient avec la référence SMS, vérifiée par la compagnie.`
            : `${reglage.operateur} : les clients des compagnies qui ont un numéro ${reglage.operateur} paient maintenant directement dans l’application.`,
      });
    } catch (e) {
      const champs = champsErreurs(e);
      setMessage({ titre: 'Réglage non enregistré', texte: Object.values(champs)[0] || messageErreur(e) });
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Carte className={`flex flex-col gap-4 p-5 ${reglage.actif && reglage.pilote !== 'manuel' ? 'border-ocean-800 ring-2 ring-ocean-50' : ''}`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-ocean-50 text-ocean-800">
          <Smartphone className="h-5 w-5" aria-hidden />
        </span>
        <b className="flex-1 text-[17px]">{reglage.operateur}</b>
        <Pastille libelle={etat.libelle} tonalite={etat.ton} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Selecteur libelle="Comment les clients paient" value={s.pilote} onChange={(e) => maj({ pilote: e.target.value as Pilote })}>
          <option value="manuel">Référence SMS vérifiée par la compagnie</option>
          <option value="simulation">Paiement direct : simulation (essais sans argent)</option>
          <option value="api" disabled={!reglage.api_prete}>
            Paiement direct : API de l’opérateur{reglage.api_prete ? '' : ' (pas encore branchée)'}
          </option>
        </Selecteur>
        {s.pilote !== 'manuel' && (
          <Selecteur
            libelle="Temps laissé au client pour valider"
            value={s.delai_minutes}
            onChange={(e) => maj({ delai_minutes: Number(e.target.value) })}
            aide="Les sièges restent bloqués pendant ce temps."
          >
            {[3, 5, 10, 15].map((m) => (
              <option key={m} value={m}>
                {m} minutes
              </option>
            ))}
          </Selecteur>
        )}
      </div>

      {s.pilote === 'api' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Selecteur libelle="Argent" value={s.environnement} onChange={(e) => maj({ environnement: e.target.value as 'test' | 'reel' })}>
            <option value="test">Essais de l’opérateur (faux argent)</option>
            <option value="reel">Argent réel</option>
          </Selecteur>
          <div className="hidden sm:block" />
          <Champ
            libelle="Numéro du compte marchand FANDRIO"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={s.marchand_numero}
            erreur={erreurs.marchand_numero}
            placeholder="034 00 000 00"
            onChange={(e) => maj({ marchand_numero: saisirTelephone(e.target.value) })}
          />
          <Champ libelle="Nom affiché au client" value={s.marchand_nom} placeholder="FANDRIO" onChange={(e) => maj({ marchand_nom: e.target.value })} aide="Le nom que le client voit sur son téléphone en validant." />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Bouton icone={Check} onClick={valider} chargement={envoi} disabled={!modifie}>
          Enregistrer
        </Bouton>
        {modifie && (
          <Bouton variante="lien" onClick={() => setS(saisieDe(reglage))} disabled={envoi}>
            Annuler les changements
          </Bouton>
        )}
      </div>

      <Dialogue
        ouvert={confirmerReel}
        titre={`Passer ${reglage.operateur} en argent réel ?`}
        confirmer="Oui, argent réel"
        danger
        onConfirmer={enregistrer}
        onFermer={() => setConfirmerReel(false)}
      >
        Les clients paieront avec leur vrai compte {reglage.operateur}. L’argent arrivera sur le compte marchand {s.marchand_numero || 'FANDRIO'} et la part des compagnies leur
        sera envoyée automatiquement.
      </Dialogue>
      <Dialogue ouvert={!!message} titre={message?.titre || ''} onFermer={() => setMessage(null)}>
        {message?.texte}
      </Dialogue>
    </Carte>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Search } from 'lucide-react';
import { api, champsErreurs, messageErreur } from '@/api/client';
import { obtenir } from '@/api/requetes';
import { Bouton, Champ, Dialogue, Selecteur, Squelette, Tiroir } from '@/components/ui';

import { MESSAGE_TELEPHONE, saisirTelephone, telephoneValide } from '../../utils/telephone';
import { emailValide, MESSAGE_EMAIL, nomValide, saisirNom } from '@/utils/saisie';
import { libelleSeuil, optionsSeuil } from '@/utils/systeme';
/**
 * Créer une compagnie (identité, activité, partenaires, administrateur) ou la
 * modifier (identité et activité). Mêmes règles que le formulaire mobile.
 */

const VIDE = {
  nom: '',
  description: '',
  telephone: '',
  email: '',
  adresse: '',
  nif: '',
  stat: '',
  localisation: '',
  seuilVoyages: '5',
  adminPrenom: '',
  adminNom: '',
  adminEmail: '',
  adminTelephone: '',
  adminMdp: '',
};

export function FormulaireCompagnie({ ouvert, compagnieId, onFermer, onEnregistre }: { ouvert: boolean; compagnieId?: number | null; onFermer: () => void; onEnregistre?: (id?: number) => void }) {
  const queryClient = useQueryClient();
  const edition = !!compagnieId;
  const etapes = edition ? ['Identité', 'Activité'] : ['Identité', 'Activité', 'Partenaires (recommandé)', 'Administrateur'];
  const [etape, setEtape] = useState(0);
  const [f, setF] = useState({ ...VIDE });
  const [desservies, setDesservies] = useState<number[]>([]);
  const [partenaires, setPartenaires] = useState<number[]>([]);
  const [rechercheP, setRechercheP] = useState('');
  const [modes, setModes] = useState<any[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ titre: string; texte: string; ok?: boolean } | null>(null);
  const [erreurs, setErreurs] = useState<Partial<Record<keyof typeof VIDE, string>>>({});
  const maj = (x: Partial<typeof VIDE>) => {
    setF((v) => ({ ...v, ...x }));
    // L'erreur d'un champ disparaît dès qu'on le corrige
    setErreurs((e) => {
      const n = { ...e };
      for (const k of Object.keys(x)) delete n[k as keyof typeof VIDE];
      return n;
    });
  };

  const provinces = useQuery({ queryKey: ['systeme', 'provinces', 'toutes'], queryFn: async () => ((await obtenir('/api/admin/provinces/recuperListeProvince', { per_page: 200 })).data?.provinces || []) as any[], enabled: ouvert });
  const compagnies = useQuery({ queryKey: ['systeme', 'compagnies', 'toutes'], queryFn: async () => ((await obtenir('/api/admin/compagnies/recupListecompagnie', { per_page: 200, statut: 1 })).data?.compagnies || []) as any[], enabled: ouvert && !edition });
  const existante = useQuery({ queryKey: ['systeme', 'compagnie', compagnieId], queryFn: async () => (await obtenir(`/api/admin/compagnies/detailCompagnie/${compagnieId}`)).data, enabled: ouvert && edition });

  useEffect(() => {
    if (!ouvert) return;
    setEtape(0);
    setF({ ...VIDE });
    setDesservies([]);
    setPartenaires([]);
    setRechercheP('');
    setModes([]);
    setErreurs({});
  }, [ouvert, compagnieId]);

  useEffect(() => {
    const c = existante.data;
    if (!ouvert || !edition || !c) return;
    setF({ ...VIDE, nom: c.nom || '', description: c.description || '', telephone: c.telephone || '', email: c.email || '', adresse: c.adresse || '', nif: c.nif || '', stat: c.stat || '', localisation: c.localisation?.id ? String(c.localisation.id) : '', seuilVoyages: String(c.seuil_voyages || 5) });
    setDesservies((c.provinces_desservies || []).map((p: any) => Number(p.id)));
    setModes((c.modes_paiement_acceptes || []).map((m: any) => ({ id: m.id, numero: m.numero || '', titulaire: m.titulaire || '' })));
  }, [existante.data, ouvert, edition]);

  const autres = useMemo(() => {
    const r = rechercheP.trim().toLowerCase();
    return (compagnies.data || []).filter((c) => !r || `${c.nom} ${c.localisation?.nom || ''}`.toLowerCase().includes(r));
  }, [compagnies.data, rechercheP]);

  /** Erreurs de l'étape, affichées sous chaque champ concerné. */
  const verifier = (n: number): Partial<Record<keyof typeof VIDE, string>> => {
    const e: Partial<Record<keyof typeof VIDE, string>> = {};
    if (n === 0) {
      if (!f.nom.trim()) e.nom = 'Indiquez le nom de la compagnie.';
      if (!f.description.trim()) e.description = 'Ajoutez une courte description.';
      if (!f.telephone.trim()) e.telephone = 'Indiquez le téléphone de la compagnie.';
      else if (!telephoneValide(f.telephone)) e.telephone = MESSAGE_TELEPHONE;
      if (!f.email.trim()) e.email = 'Indiquez l’e-mail de la compagnie.';
      else if (!emailValide(f.email)) e.email = MESSAGE_EMAIL;
      if (!f.adresse.trim()) e.adresse = 'Indiquez l’adresse du siège.';
    }
    if (n === 1) {
      if (!f.localisation) e.localisation = 'Choisissez la province du siège.';
      if (!f.nif.trim()) e.nif = 'Indiquez le NIF.';
      if (!f.stat.trim()) e.stat = 'Indiquez le numéro STAT.';
    }
    if (n === 3) {
      if (!f.adminPrenom.trim()) e.adminPrenom = 'Indiquez le prénom.';
      else if (!nomValide(f.adminPrenom)) e.adminPrenom = 'Le prénom doit contenir au moins 2 lettres.';
      if (!f.adminNom.trim()) e.adminNom = 'Indiquez le nom.';
      else if (!nomValide(f.adminNom)) e.adminNom = 'Le nom doit contenir au moins 2 lettres.';
      if (!emailValide(f.adminEmail)) e.adminEmail = f.adminEmail.trim() ? MESSAGE_EMAIL : 'Indiquez l’e-mail de connexion.';
      if (!f.adminTelephone.trim()) e.adminTelephone = 'Indiquez le téléphone de l’administrateur.';
      else if (!telephoneValide(f.adminTelephone)) e.adminTelephone = MESSAGE_TELEPHONE;
      if (f.adminMdp.length < 6) e.adminMdp = 'Le mot de passe doit avoir au moins 6 caractères.';
    }
    return e;
  };

  const suivant = () => {
    const e = verifier(etape);
    setErreurs(e);
    if (Object.keys(e).length) return;
    if (etape < etapes.length - 1) setEtape(etape + 1);
    else enregistrer();
  };

  const enregistrer = async () => {
    const base: any = {
      comp_nom: f.nom.trim(),
      comp_description: f.description.trim(),
      comp_phone: f.telephone.trim(),
      comp_email: f.email.trim(),
      comp_adresse: f.adresse.trim(),
      comp_nif: f.nif.trim(),
      comp_stat: f.stat.trim(),
      comp_localisation: Number(f.localisation),
      provinces_desservies: desservies,
      comm_seuil_voyages: Number(f.seuilVoyages),
    };
    setEnvoi(true);
    try {
      let id = compagnieId || undefined;
      if (edition) await api.put(`/api/admin/compagnies/updateCompagnie/${compagnieId}`, { ...base, modes_paiement: modes });
      else {
        const r = await api.post('/api/admin/compagnies/creerCompagnie', {
          ...base,
          modes_paiement: [],
          partenaires,
          admin_prenom: f.adminPrenom.trim(),
          admin_nom: f.adminNom.trim(),
          admin_email: f.adminEmail.trim(),
          admin_telephone: f.adminTelephone.trim(),
          admin_mot_de_passe: f.adminMdp,
        });
        id = r.data?.data?.compagnie?.id;
      }
      queryClient.invalidateQueries({ queryKey: ['systeme'] });
      setMessage({ titre: edition ? 'Compagnie modifiée' : 'Compagnie créée', texte: edition ? 'Les modifications sont enregistrées.' : `${f.adminPrenom} peut maintenant se connecter avec ${f.adminEmail}.`, ok: true });
      onEnregistre?.(id);
    } catch (e) {
      // Erreurs du serveur par champ (« e-mail déjà utilisé »…) : affichées sous le champ, à la bonne étape
      const serveur = champsErreurs(e);
      const CLES: Record<string, keyof typeof VIDE> = {
        comp_nom: 'nom', comp_description: 'description', comp_phone: 'telephone', comp_email: 'email', comp_adresse: 'adresse',
        comp_nif: 'nif', comp_stat: 'stat', comp_localisation: 'localisation',
        admin_prenom: 'adminPrenom', admin_nom: 'adminNom', admin_email: 'adminEmail', admin_telephone: 'adminTelephone', admin_mot_de_passe: 'adminMdp',
      };
      const parChamp: Partial<Record<keyof typeof VIDE, string>> = {};
      for (const [k, v] of Object.entries(serveur)) if (CLES[k]) parChamp[CLES[k]] = v;
      const ETAPE_DU_CHAMP: Record<string, number> = { nom: 0, description: 0, telephone: 0, email: 0, adresse: 0, localisation: 1, nif: 1, stat: 1 };
      const champs = Object.keys(parChamp);
      if (champs.length) {
        setErreurs(parChamp);
        setEtape(Math.min(...champs.map((c) => ETAPE_DU_CHAMP[c] ?? 3)));
      }
      setMessage({ titre: edition ? 'Modification impossible' : 'Création impossible', texte: champs.length ? 'Corrigez le champ indiqué en rouge, puis réessayez.' : messageErreur(e) });
    } finally {
      setEnvoi(false);
    }
  };

  const chargement = provinces.isLoading || (edition && existante.isLoading);
  return (
    <Tiroir
      ouvert={ouvert}
      titre={edition ? 'Modifier la compagnie' : 'Nouvelle compagnie'}
      sousTitre={`Étape ${etape + 1} sur ${etapes.length} · ${etapes[etape]}`}
      onFermer={onFermer}
      pied={
        <>
          {etape > 0 && (
            <Bouton variante="secondaire" onClick={() => setEtape(etape - 1)}>
              Retour
            </Bouton>
          )}
          <Bouton icone={etape === etapes.length - 1 ? Check : undefined} onClick={suivant} chargement={envoi} className="flex-1">
            {etape < etapes.length - 1 ? (etape === 2 && !edition && partenaires.length === 0 ? 'Passer cette étape' : 'Continuer') : edition ? 'Enregistrer' : 'Créer la compagnie'}
          </Bouton>
        </>
      }
    >
      {/* Progression */}
      <ol className="m-0 mb-5 flex list-none gap-2 p-0" aria-label="Étapes">
        {etapes.map((e, i) => (
          <li key={e} className="flex flex-1 flex-col gap-1.5">
            <span className={`h-1.5 rounded-full ${i <= etape ? 'bg-ocean-800' : 'bg-champ'}`} />
            <span className={`text-[12px] font-bold ${i === etape ? 'text-ocean-800' : 'text-encre-douce'}`}>
              {i + 1}. {e}
            </span>
          </li>
        ))}
      </ol>

      {chargement ? (
        <Squelette className="h-64" />
      ) : etape === 0 ? (
        <div className="flex flex-col gap-3">
          <Champ libelle="Nom de la compagnie" value={f.nom} maxLength={100} erreur={erreurs.nom} onChange={(e) => maj({ nom: e.target.value })} placeholder="Mahery Trans" />
          <label className="flex flex-col gap-1.5">
            <span className="text-[12.5px] font-bold text-encre-douce">Description</span>
            <textarea value={f.description} maxLength={1000} aria-invalid={erreurs.description ? true : undefined} onChange={(e) => maj({ description: e.target.value })} rows={3} placeholder="Ce que les voyageurs doivent savoir" className={`rounded-champ border-[1.5px] px-3 py-2.5 text-sm font-semibold outline-none focus:border-ocean-800 focus:ring-4 focus:ring-ocean-50 ${erreurs.description ? 'border-danger' : 'border-champ'}`} />
            {erreurs.description && <span className="text-[12.5px] font-bold text-danger">{erreurs.description}</span>}
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ libelle="Téléphone" type="tel" value={f.telephone} inputMode="numeric" maxLength={10} erreur={erreurs.telephone} onChange={(e) => maj({ telephone: saisirTelephone(e.target.value) })} placeholder="034 00 000 00" />
            <Champ libelle="E-mail" type="email" value={f.email} maxLength={150} erreur={erreurs.email} onChange={(e) => maj({ email: e.target.value.replace(/\s/g, '') })} placeholder="contact@…" />
          </div>
          <Champ libelle="Adresse du siège" value={f.adresse} maxLength={255} erreur={erreurs.adresse} onChange={(e) => maj({ adresse: e.target.value })} placeholder="Lot, quartier, ville" />
        </div>
      ) : etape === 1 ? (
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Selecteur
              libelle="Province du siège"
              erreur={erreurs.localisation}
              value={f.localisation}
              onChange={(e) => {
                maj({ localisation: e.target.value });
                const id = Number(e.target.value);
                if (id) setDesservies((d) => (d.includes(id) ? d : [...d, id]));
              }}
            >
              <option value="">Choisir</option>
              {(provinces.data || []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom}
                </option>
              ))}
            </Selecteur>
            <Selecteur libelle="Versement de la commission" value={f.seuilVoyages} onChange={(e) => maj({ seuilVoyages: e.target.value })}>
              {optionsSeuil(Number(f.seuilVoyages)).map((n) => (
                <option key={n} value={n}>
                  {libelleSeuil(n)}
                </option>
              ))}
            </Selecteur>
            <Champ libelle="NIF" value={f.nif} maxLength={30} erreur={erreurs.nif} aide="Tel qu’écrit sur la carte fiscale" onChange={(e) => maj({ nif: e.target.value.replace(/[^A-Za-z0-9 -]/g, '').replace(/ {2,}/g, ' ').toUpperCase() })} />
            <Champ libelle="STAT" value={f.stat} maxLength={30} erreur={erreurs.stat} onChange={(e) => maj({ stat: e.target.value.replace(/[^A-Za-z0-9 -]/g, '').replace(/ {2,}/g, ' ').toUpperCase() })} placeholder="N° statistique" />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-[12.5px] font-bold text-encre-douce">Provinces desservies (les trajets ne pourront arriver que dans ces provinces)</span>
            <div className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(170px,1fr))]">
              {(provinces.data || []).map((p) => {
                const actif = desservies.includes(Number(p.id));
                return (
                  <label key={p.id} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] px-3 py-2.5 text-[14px] font-bold ${actif ? 'border-ocean-800 bg-ocean-50' : 'border-champ bg-white'}`}>
                    <input type="checkbox" checked={actif} onChange={() => setDesservies((d) => (actif ? d.filter((x) => x !== Number(p.id)) : [...d, Number(p.id)]))} className="h-[18px] w-[18px] accent-ocean-800" />
                    {p.nom}
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      ) : etape === 2 ? (
        <div className="flex flex-col gap-3">
          <p className="m-0 rounded-xl bg-ocean-50 p-3 text-[13.5px] font-bold leading-relaxed text-ocean-950">
            Facultatif, mais recommandé. Vous pouvez passer cette étape : l’administrateur pourra ajouter des partenaires plus tard.
          </p>
          <p className="m-0 text-[14px] font-semibold leading-relaxed text-encre-douce">
            Les partenaires accueillent les voitures de cette compagnie à destination : au départ, ils reçoivent le véhicule, le chauffeur et la liste des voyageurs, puis confirment l’arrivée.
          </p>
          {(compagnies.data || []).length === 0 ? (
            <p className="m-0 rounded-xl bg-ocean-50 p-3 text-[14px] font-bold text-ocean-800">C’est la première compagnie : aucun partenaire à choisir pour le moment.</p>
          ) : (
            <>
              <span className="flex h-11 items-center gap-2 rounded-champ border-[1.5px] border-champ bg-white px-3 focus-within:border-ocean-800">
                <Search className="h-4 w-4 text-encre-douce" aria-hidden />
                <input value={rechercheP} onChange={(e) => setRechercheP(e.target.value)} placeholder="Nom de la compagnie ou province" aria-label="Rechercher une compagnie" className="min-w-0 flex-1 border-0 bg-transparent text-[14px] font-semibold outline-none placeholder:text-gris-clair" />
              </span>
              <b className="text-[13px] text-ocean-800">
                {partenaires.length} choisie{partenaires.length > 1 ? 's' : ''} sur {(compagnies.data || []).length}
              </b>
              <div className="flex max-h-[380px] flex-col overflow-auto rounded-xl border border-ligne bg-white">
                {autres.map((c, i) => {
                  const actif = partenaires.includes(Number(c.id));
                  return (
                    <label key={c.id} className={`flex cursor-pointer items-center gap-3 px-3 py-2.5 ${i ? 'border-t border-separateur' : ''} ${actif ? 'bg-ocean-50' : 'hover:bg-[#F8FAFD]'}`}>
                      <input type="checkbox" checked={actif} onChange={() => setPartenaires((p) => (actif ? p.filter((x) => x !== Number(c.id)) : [...p, Number(c.id)]))} className="h-5 w-5 accent-ocean-800" />
                      <span className="flex-1 text-[14px] font-bold">{c.nom}</span>
                      <span className="text-[13px] font-semibold text-encre-douce">{c.localisation?.nom || ''}</span>
                    </label>
                  );
                })}
                {autres.length === 0 && <p className="m-0 p-4 text-center text-[14px] font-semibold text-encre-douce">Aucune compagnie ne correspond.</p>}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[14px] font-semibold text-encre-douce">Ce compte gérera la compagnie dans l’application et sur le back-office (voyages, véhicules, paiements).</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Champ libelle="Prénom" value={f.adminPrenom} maxLength={60} erreur={erreurs.adminPrenom} onChange={(e) => maj({ adminPrenom: saisirNom(e.target.value) })} />
            <Champ libelle="Nom" value={f.adminNom} maxLength={60} erreur={erreurs.adminNom} onChange={(e) => maj({ adminNom: saisirNom(e.target.value) })} />
            <Champ libelle="E-mail de connexion" type="email" autoComplete="off" maxLength={150} value={f.adminEmail} erreur={erreurs.adminEmail} onChange={(e) => maj({ adminEmail: e.target.value.replace(/\s/g, '') })} />
            <Champ libelle="Téléphone" type="tel" value={f.adminTelephone} inputMode="numeric" maxLength={10} erreur={erreurs.adminTelephone} onChange={(e) => maj({ adminTelephone: saisirTelephone(e.target.value) })} />
          </div>
          <Champ libelle="Mot de passe provisoire" type="password" autoComplete="new-password" value={f.adminMdp} erreur={erreurs.adminMdp} onChange={(e) => maj({ adminMdp: e.target.value })} aide="Au moins 6 caractères. À transmettre à l’administrateur, qui pourra le changer." />
        </div>
      )}

      <Dialogue
        ouvert={!!message}
        titre={message?.titre || ''}
        onFermer={() => {
          const ok = message?.ok;
          setMessage(null);
          if (ok) onFermer();
        }}
      >
        {message?.texte}
      </Dialogue>
    </Tiroir>
  );
}

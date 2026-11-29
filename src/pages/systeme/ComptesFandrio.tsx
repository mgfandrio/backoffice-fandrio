import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Info, Smartphone } from 'lucide-react';
import { api, champsErreurs, messageErreur } from '@/api/client';
import { obtenir } from '@/api/requetes';
import { Bouton, Carte, Champ, Dialogue, Erreur, Pastille, Squelette, Vide } from '@/components/ui';
import { MESSAGE_TELEPHONE, saisirTelephone, telephoneValide } from '@/utils/telephone';

/**
 * Comptes FANDRIO : les numéros mobile money où les compagnies envoient la commission
 * (un compte par opérateur). Les compagnies les voient dans leur Portefeuille.
 */

interface Ligne {
  type_paie_id: number;
  operateur: string;
  numero: string;
  titulaire: string;
  actif: boolean;
}

export default function ComptesFandrio() {
  const queryClient = useQueryClient();
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [erreurs, setErreurs] = useState<Record<number, { numero?: string; titulaire?: string }>>({});
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ titre: string; texte: string } | null>(null);

  const q = useQuery({
    queryKey: ['systeme', 'comptes-fandrio'],
    queryFn: async () => (await obtenir('/api/admin/comptes-fandrio')).data as { comptes: any[]; operateurs: { id: number; nom: string }[] },
  });

  // Une ligne par opérateur mobile money, pré-remplie avec le compte existant
  useEffect(() => {
    if (!q.data) return;
    const comptes = q.data.comptes || [];
    setLignes(
      (q.data.operateurs || []).map((o) => {
        const c = comptes.find((x) => Number(x.type_paie_id) === Number(o.id));
        return { type_paie_id: Number(o.id), operateur: o.nom, numero: c?.numero || '', titulaire: c?.titulaire || '', actif: c ? c.actif !== false : true };
      })
    );
    setErreurs({});
  }, [q.data]);

  const maj = (id: number, x: Partial<Ligne>) => setLignes((l) => l.map((v) => (v.type_paie_id === id ? { ...v, ...x } : v)));

  const enregistrer = async () => {
    const e: Record<number, { numero?: string; titulaire?: string }> = {};
    lignes.forEach((l) => {
      if (!l.numero && !l.titulaire.trim()) return; // opérateur non utilisé
      if (!telephoneValide(l.numero)) e[l.type_paie_id] = { ...e[l.type_paie_id], numero: MESSAGE_TELEPHONE };
      if (l.titulaire.trim().length < 2) e[l.type_paie_id] = { ...e[l.type_paie_id], titulaire: 'Indiquez le nom du titulaire du compte.' };
    });
    setErreurs(e);
    if (Object.keys(e).length) return;
    setEnvoi(true);
    try {
      const comptes = lignes.filter((l) => l.numero).map((l) => ({ type_paie_id: l.type_paie_id, numero: l.numero, titulaire: l.titulaire.trim(), actif: l.actif }));
      const r = await api.put('/api/admin/comptes-fandrio', { comptes });
      queryClient.invalidateQueries({ queryKey: ['systeme', 'comptes-fandrio'] });
      setMessage({ titre: 'Comptes enregistrés', texte: r.data?.message || 'Les compagnies voient maintenant ces numéros dans leur Portefeuille.' });
    } catch (err) {
      const champs = champsErreurs(err);
      setMessage({ titre: 'Comptes non enregistrés', texte: Object.values(champs)[0] || messageErreur(err) });
    } finally {
      setEnvoi(false);
    }
  };

  const actifs = lignes.filter((l) => l.numero && l.actif).length;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 sm:px-7 sm:py-6">
      <div className="flex gap-3 rounded-carte border border-ocean-100 bg-ocean-50 p-4 text-ocean-800">
        <Info className="mt-0.5 h-5 w-5 flex-none" aria-hidden />
        <p className="m-0 text-[14px] font-semibold leading-relaxed">
          Les compagnies envoient la commission FANDRIO sur ces numéros, puis déclarent la référence reçue par SMS. Vous vérifiez ensuite dans « Collectes ». Un compte par
          opérateur ; laissez vide un opérateur que vous n’utilisez pas.
        </p>
      </div>

      {q.isLoading ? (
        <Squelette className="h-64" />
      ) : q.isError ? (
        <Erreur message={messageErreur(q.error)} onReessayer={() => q.refetch()} />
      ) : lignes.length === 0 ? (
        <Carte>
          <Vide icone={Smartphone} titre="Aucun opérateur mobile money">
            Les opérateurs (MVola, Orange Money, Airtel Money) doivent d’abord exister dans FANDRIO.
          </Vide>
        </Carte>
      ) : (
        <>
          {actifs === 0 && (
            <p role="alert" className="m-0 rounded-carte border-2 border-danger bg-danger-fond px-4 py-3 text-[14px] font-bold text-danger">
              Aucun compte actif : les compagnies ne savent pas où envoyer la commission. Ajoutez au moins un numéro.
            </p>
          )}
          {lignes.map((l) => {
            const err = erreurs[l.type_paie_id] || {};
            const rempli = !!l.numero;
            return (
              <Carte key={l.type_paie_id} className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-ocean-50 text-ocean-800">
                    <Smartphone className="h-5 w-5" aria-hidden />
                  </span>
                  <b className="flex-1 text-[16px]">{l.operateur}</b>
                  {rempli ? <Pastille libelle={l.actif ? 'Visible par les compagnies' : 'Caché aux compagnies'} tonalite={l.actif ? 'succes' : 'neutre'} /> : <Pastille libelle="Non utilisé" tonalite="neutre" />}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Champ
                    libelle="Numéro"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={l.numero}
                    erreur={err.numero}
                    placeholder="034 00 000 00"
                    onChange={(e) => maj(l.type_paie_id, { numero: saisirTelephone(e.target.value) })}
                    aide="10 chiffres, commence par 03."
                  />
                  <Champ libelle="Nom du titulaire" value={l.titulaire} erreur={err.titulaire} placeholder="FANDRIO SARL" onChange={(e) => maj(l.type_paie_id, { titulaire: e.target.value })} />
                </div>
                {rempli && (
                  <label className="flex cursor-pointer items-center gap-2.5 text-[14px] font-bold text-encre">
                    <input type="checkbox" checked={l.actif} onChange={(e) => maj(l.type_paie_id, { actif: e.target.checked })} className="h-5 w-5 accent-ocean-800" />
                    Montrer ce compte aux compagnies
                  </label>
                )}
              </Carte>
            );
          })}
          <div className="flex flex-wrap items-center gap-3">
            <Bouton icone={Check} onClick={enregistrer} chargement={envoi} className="h-12 px-6 text-[15px]">
              Enregistrer les comptes
            </Bouton>
            <span className="text-[13px] font-semibold text-encre-douce">Un numéro effacé retire le compte de la liste.</span>
          </div>
        </>
      )}

      <Dialogue ouvert={!!message} titre={message?.titre || ''} onFermer={() => setMessage(null)}>
        {message?.texte}
      </Dialogue>
    </div>
  );
}

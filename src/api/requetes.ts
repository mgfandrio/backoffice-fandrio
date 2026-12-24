import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import { useAuth } from '@/auth/AuthContext';

/** GET qui renvoie le corps JSON (les erreurs sont déjà normalisées par le client). */
export async function obtenir<T = any>(url: string, params?: Record<string, unknown>): Promise<T> {
  const r = await api.get(url, { params });
  return r.data as T;
}

/** Notifications non lues (cloche de la barre du haut) et urgentes (en rouge), relu chaque minute. */
export function useNonLues() {
  const { utilisateur } = useAuth();
  return useQuery({
    queryKey: ['notifications', 'non-lues'],
    queryFn: async () => {
      const r = await obtenir('/api/notifications/unread-count');
      const d = r?.data && typeof r.data === 'object' ? r.data : r;
      return { count: Number(d?.count) || 0, urgentes: Number(d?.urgentes) || 0, canal: (d?.canal as string | undefined) || null };
    },
    enabled: !!utilisateur,
    // Le temps réel prévient aussitôt ; cette relecture rattrape un signal manqué
    refetchInterval: 30_000,
    refetchIntervalInBackground: true,
  });
}

/** Pastilles du menu de l'admin compagnie : suivi des voyages et rappels de publication. */
export function useCompteursCompagnie() {
  const { utilisateur } = useAuth();
  const actif = utilisateur?.role === 2;
  const suivi = useQuery({
    queryKey: ['suivi', 'compteurs'],
    queryFn: async () => (await obtenir('/api/adminCompagnie/suivi/compteurs')).data as { a_cloturer: number; en_retard: number; en_route_vers_moi: number; total: number },
    enabled: actif,
    refetchInterval: 60_000,
  });
  const planning = useQuery({
    queryKey: ['planning', 'rappels'],
    queryFn: async () => (await obtenir('/api/adminCompagnie/voyage/rappels-publication')).data as { total: number; bientot_publies: any[]; a_publier: any[]; jours: number },
    enabled: actif,
    refetchInterval: 5 * 60_000,
  });
  const versements = useQuery({
    queryKey: ['versements', 'compteur'],
    queryFn: async () => (await obtenir('/api/adminCompagnie/versements/compteur')).data as { retard: number },
    enabled: actif,
    refetchInterval: 5 * 60_000,
  });
  // Paiements des clients à vérifier (pastille ROUGE, relue toutes les 30 s)
  const paiements = useQuery({
    queryKey: ['paiements', 'compteur'],
    queryFn: async () => (await obtenir('/api/adminCompagnie/paiements/compteur')).data as { total: number; en_retard: number },
    enabled: actif,
    refetchInterval: 30_000,
  });
  return { suivi, planning, versements, paiements };
}

/** Demandes de partenariat pas encore traitées (site public). */
export function useCompteurPartenaires() {
  const { utilisateur } = useAuth();
  return useQuery({
    queryKey: ['systeme', 'partenaires', 'compteur'],
    queryFn: async () => ({ total: Number((await obtenir('/api/admin/partenaires', { statut: 1 })).data?.nouvelles) || 0 }),
    enabled: utilisateur?.role === 3,
    refetchInterval: 5 * 60_000,
  });
}

/** Vue globale de la commission FANDRIO (admin système) : pastille « versements à vérifier ». */
export function useVueGlobaleCommission() {
  const { utilisateur } = useAuth();
  return useQuery({
    queryKey: ['systeme', 'commission', 'vue-globale'],
    queryFn: async () => (await obtenir('/api/admin/commissions/vue-globale')).data,
    enabled: utilisateur?.role === 3,
    refetchInterval: 2 * 60_000,
  });
}

/** Pastille du menu de l'admin système : paiements directs à régler à la main (remboursements, envois bloqués). */
export function useCompteurPasserelle() {
  const { utilisateur } = useAuth();
  return useQuery({
    queryKey: ['systeme', 'passerelles', 'a-traiter'],
    queryFn: async () => (await obtenir('/api/admin/passerelles/a-traiter')).data as { a_rembourser: number; reversements_bloques: number; total: number },
    enabled: utilisateur?.role === 3,
    refetchInterval: 2 * 60_000,
  });
}

/** Pastille du menu de l'admin système : contrôle des paiements (cas en retard ou « rien reçu »). */
export function useCompteurControle() {
  const { utilisateur } = useAuth();
  return useQuery({
    queryKey: ['systeme', 'controle-paiements'],
    queryFn: async () => (await obtenir('/api/admin/controle-paiements')).data,
    enabled: utilisateur?.role === 3,
    refetchInterval: 2 * 60_000,
  });
}

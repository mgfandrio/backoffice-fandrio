import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, BellRing, Menu as IconeMenu, Plus, X } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useNonLues } from '@/api/requetes';
import { useNotificationsEnDirect } from '@/api/tempsReel';
import { sons } from '@/utils/son';
import { entreeDe } from '@/navigation/menus';
import { Bouton, Dialogue, ZoneAvis } from '@/components/ui';
import { Menu } from './Menu';

/**
 * Cadre du back-office : menu latéral (fixe sur grand écran, tiroir sur petit
 * écran), barre du haut avec le titre, les notifications et la vente rapide.
 */
export function AppLayout() {
  const { utilisateur, deconnecter } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [tiroir, setTiroir] = useState(false);
  const [confirmerSortie, setConfirmerSortie] = useState(false);
  const [sortie, setSortie] = useState(false);
  const { data: compteNotifs } = useNonLues();
  const nonLues = compteNotifs?.count || 0;
  const urgentes = compteNotifs?.urgentes || 0;
  const entree = entreeDe(utilisateur?.role, location.pathname);
  const queryClient = useQueryClient();
  const [annonce, setAnnonce] = useState<{ urgente: boolean } | null>(null);
  const minuterie = useRef<number | null>(null);

  // Nouvelle notification (signal en direct) : cloche, listes et pastilles du menu relues aussitôt
  useNotificationsEnDirect(compteNotifs?.canal, ({ urgente }) => {
    // Seuls les écrans affichés sont relus (requêtes actives) : la liste peut être large sans coût
    for (const cle of [
      'notifications', 'paiements', 'suivi', 'planning', 'versements', 'systeme', 'remboursements', 'reservations',
      'ma-collecte', 'portefeuille', 'embarquement', 'restes', 'caisse', 'compagnie', 'voyage', 'voyages',
      'guichet', 'tableau-bord-financier', 'tableau-bord-exploitation', 'chiffre-affaires', 'factures',
    ]) {
      queryClient.invalidateQueries({ queryKey: [cle] });
    }
    if (urgente) sons.attention();
    setAnnonce({ urgente });
    if (minuterie.current) window.clearTimeout(minuterie.current);
    minuterie.current = window.setTimeout(() => setAnnonce(null), 8000);
  });
  useEffect(() => () => {
    if (minuterie.current) window.clearTimeout(minuterie.current);
  }, []);
  const compagnie = utilisateur?.role === 2;

  // Titre de l'onglet du navigateur
  useEffect(() => {
    document.title = `${entree?.libelle || 'Back-office'} · FANDRIO`;
  }, [entree]);

  // F2 : nouvelle vente au guichet (admin compagnie)
  useEffect(() => {
    if (!compagnie) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        navigate('/compagnie/guichet');
      }
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [compagnie, navigate]);

  // Le tiroir se ferme au changement de page
  useEffect(() => setTiroir(false), [location.pathname]);

  const seDeconnecter = async () => {
    setSortie(true);
    await deconnecter();
    setSortie(false);
    setConfirmerSortie(false);
    navigate('/connexion', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-fond font-sans text-encre">
      {/* Menu fixe (grand écran) */}
      <aside className="sticky top-0 hidden h-screen w-[248px] flex-none lg:block">
        <Menu onDeconnexion={() => setConfirmerSortie(true)} />
      </aside>

      {/* Menu en tiroir (petit écran) */}
      {tiroir && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-ocean-950/50" aria-label="Fermer le menu" onClick={() => setTiroir(false)} />
          <div className="absolute inset-y-0 left-0 w-[272px] max-w-[85vw]">
            <Menu onNaviguer={() => setTiroir(false)} onDeconnexion={() => setConfirmerSortie(true)} />
            <button
              type="button"
              onClick={() => setTiroir(false)}
              aria-label="Fermer le menu"
              className="absolute right-2 top-3 flex h-10 w-10 items-center justify-center rounded-xl text-marine-menu hover:bg-white/10"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center gap-3 border-b border-ligne bg-white px-4 py-3 sm:px-7">
          <button
            type="button"
            onClick={() => setTiroir(true)}
            aria-label="Ouvrir le menu"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-ligne text-ocean-950 lg:hidden"
          >
            <IconeMenu className="h-5 w-5" aria-hidden />
          </button>
          <h1 className="m-0 min-w-0 flex-1 truncate text-xl font-extrabold">{entree?.libelle || 'FANDRIO'}</h1>
          <Link
            to="/notifications"
            aria-label={nonLues ? `Notifications, ${nonLues} non lues${urgentes ? `, dont ${urgentes} urgentes` : ''}` : 'Notifications'}
            className={`relative flex h-11 w-11 items-center justify-center rounded-xl border ${urgentes > 0 ? 'border-danger bg-danger-fond text-danger hover:bg-danger-fond' : 'border-ligne text-ocean-950 hover:bg-ocean-50'}`}
          >
            <Bell className="h-5 w-5" aria-hidden />
            {nonLues > 0 && (
              <span
                className={`absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white px-1 text-[10px] font-extrabold text-white ${
                  urgentes > 0 ? 'bg-danger-vif' : 'bg-ocean-800'
                }`}
              >
                {nonLues > 99 ? '99+' : nonLues}
              </span>
            )}
          </Link>
          {compagnie && (
            <Bouton vers="/compagnie/guichet" icone={Plus} touche="F2" className="hidden sm:inline-flex">
              Nouvelle vente
            </Bouton>
          )}
        </header>

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>

        {/* Annonce d'une nouvelle notification (8 s) */}
        {annonce && location.pathname !== '/notifications' && (
          <div
            role="status"
            className={`fixed bottom-5 right-5 z-50 flex max-w-[calc(100vw-40px)] items-center gap-3 rounded-carte border-2 bg-white py-3 pl-4 pr-2 shadow-2xl ${annonce.urgente ? 'border-danger' : 'border-ocean-100'}`}
          >
            <BellRing className={`h-5 w-5 flex-none ${annonce.urgente ? 'text-danger' : 'text-ocean-800'}`} aria-hidden />
            <span className="text-[14px] font-bold">{annonce.urgente ? 'Nouvelle notification urgente' : 'Nouvelle notification'}</span>
            <Bouton compact variante={annonce.urgente ? 'danger' : 'secondaire'} onClick={() => { setAnnonce(null); navigate('/notifications'); }}>
              Voir
            </Bouton>
            <button type="button" onClick={() => setAnnonce(null)} aria-label="Fermer" className="flex h-9 w-9 items-center justify-center rounded-lg text-encre-douce hover:bg-fond">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}
      </div>

      <ZoneAvis />
      <Dialogue
        ouvert={confirmerSortie}
        titre="Se déconnecter ?"
        confirmer="Se déconnecter"
        danger
        chargement={sortie}
        onConfirmer={seDeconnecter}
        onFermer={() => setConfirmerSortie(false)}
      >
        Vous devrez saisir à nouveau vos identifiants.
      </Dialogue>
    </div>
  );
}

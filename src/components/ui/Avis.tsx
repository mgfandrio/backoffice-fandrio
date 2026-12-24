import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleAlert, CircleCheck, X } from 'lucide-react';

/**
 * Petit message de confirmation en bas de l'écran (« Partenaire retiré », « Impossible : … »).
 * Appelable de n'importe où : avis('Enregistré') ou avis('Échec…', 'erreur').
 */
type Ton = 'succes' | 'erreur';
type Message = { id: number; texte: string; ton: Ton };

let suivant = 1;
const abonnes = new Set<(m: Message) => void>();

export function avis(texte: string, ton: Ton = 'succes') {
  const m = { id: suivant++, texte, ton };
  abonnes.forEach((f) => f(m));
}

/** Zone d'affichage, montée une seule fois dans la mise en page. */
export function ZoneAvis() {
  const [liste, setListe] = useState<Message[]>([]);
  useEffect(() => {
    const ajouter = (m: Message) => {
      setListe((l) => [...l.slice(-2), m]);
      // Les erreurs restent plus longtemps : le temps de les lire
      window.setTimeout(() => setListe((l) => l.filter((x) => x.id !== m.id)), m.ton === 'erreur' ? 9000 : 4000);
    };
    abonnes.add(ajouter);
    return () => { abonnes.delete(ajouter); };
  }, []);
  if (liste.length === 0) return null;
  return createPortal(
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[60] flex w-[min(520px,calc(100vw-40px))] -translate-x-1/2 flex-col gap-2">
      {liste.map((m) => (
        <div
          key={m.id}
          role={m.ton === 'erreur' ? 'alert' : 'status'}
          className={`pointer-events-auto flex items-center gap-3 rounded-carte border-2 bg-white py-3 pl-4 pr-2 shadow-2xl ${m.ton === 'erreur' ? 'border-danger' : 'border-succes'}`}
        >
          {m.ton === 'erreur' ? <CircleAlert className="h-5 w-5 flex-none text-danger" aria-hidden /> : <CircleCheck className="h-5 w-5 flex-none text-succes" aria-hidden />}
          <span className="flex-1 text-[14px] font-bold">{m.texte}</span>
          <button type="button" onClick={() => setListe((l) => l.filter((x) => x.id !== m.id))} aria-label="Fermer" className="flex h-9 w-9 flex-none items-center justify-center rounded-lg text-encre-douce hover:bg-fond">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ))}
    </div>,
    document.body
  );
}

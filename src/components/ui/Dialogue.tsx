import { ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Bouton } from './Bouton';

interface Props {
  ouvert: boolean;
  titre: string;
  children?: ReactNode;
  confirmer?: string;
  annuler?: string;
  danger?: boolean;
  chargement?: boolean;
  onConfirmer?: () => void;
  onFermer: () => void;
}

/**
 * Fenêtre de confirmation (élément <dialog> natif : clavier, Échap et focus
 * gérés par le navigateur). Sans `onConfirmer`, un seul bouton « OK ».
 * Rendue à la racine de la page (portail) : jamais enfermée dans un tiroir qui se
 * ferme, sinon elle resterait ouverte mais invisible et bloquerait toute la page.
 */
export function Dialogue({ ouvert, titre, children, confirmer = 'Confirmer', annuler = 'Annuler', danger, chargement, onConfirmer, onFermer }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (ouvert && !d.open) d.showModal();
    if (!ouvert && d.open) d.close();
  }, [ouvert]);

  return createPortal(
    <dialog
      ref={ref}
      // React fait remonter « close »/« cancel » d'une fenêtre à ses parents : on ne réagit qu'aux siens
      onClose={(e) => {
        if (e.target === e.currentTarget) onFermer();
      }}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        if (!chargement) onFermer();
      }}
      className="w-[min(440px,calc(100vw-32px))] rounded-[20px] border-0 bg-white p-0 text-encre shadow-2xl backdrop:bg-ocean-950/50"
    >
      <div className="flex flex-col gap-3 p-6">
        <h2 className="m-0 text-lg font-extrabold">{titre}</h2>
        {children && <div className="text-sm font-semibold leading-relaxed text-encre-douce">{children}</div>}
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          {onConfirmer ? (
            <>
              <Bouton variante="secondaire" onClick={onFermer} disabled={chargement}>
                {annuler}
              </Bouton>
              <Bouton variante={danger ? 'danger' : 'principal'} onClick={onConfirmer} chargement={chargement} autoFocus>
                {confirmer}
              </Bouton>
            </>
          ) : (
            <Bouton onClick={onFermer} autoFocus>
              OK
            </Bouton>
          )}
        </div>
      </div>
    </dialog>,
    document.body
  );
}

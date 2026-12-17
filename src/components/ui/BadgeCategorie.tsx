/** Catégories de voyage : mêmes couleurs que l'application et le site. */
export const CATEGORIES_VOYAGE = [
  { v: 'classique', l: 'Classique' },
  { v: 'vip', l: 'VIP' },
  { v: 'premium', l: 'Premium' },
] as const;

export function categorieDe(v: any): 'classique' | 'vip' | 'premium' {
  const c = String(v?.categorie || v?.trajet?.categorie || '').toLowerCase();
  return c === 'vip' || c === 'premium' ? c : 'classique';
}

const STYLES = {
  classique: 'bg-classique text-white',
  vip: 'bg-vip text-vip-fonce',
  premium: 'bg-premium text-premium-or',
} as const;

const LIBELLES = { classique: 'Classique', vip: 'VIP', premium: 'Premium' } as const;

/** Badge coloré de la catégorie d'un voyage : Classique marine, VIP or, Premium bordeaux. */
export function BadgeCategorie({ categorie, className = '' }: { categorie: 'classique' | 'vip' | 'premium'; className?: string }) {
  return (
    <span className={`inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[11.5px] font-extrabold tracking-wide ${STYLES[categorie]} ${className}`}>
      {LIBELLES[categorie]}
    </span>
  );
}

/** Liseré de couleur à gauche d'une ligne ou d'une carte de voyage. */
export const LISERE_CATEGORIE = {
  classique: 'border-l-classique',
  vip: 'border-l-vip',
  premium: 'border-l-premium',
} as const;

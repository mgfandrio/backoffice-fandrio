import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { env } from '@/config/env';
import { session, Utilisateur } from '@/auth/session';

/**
 * Client de l'API FANDRIO : clé API, jeton de l'admin, renouvellement
 * automatique du jeton expiré, messages d'erreur en français.
 */
export const api = axios.create({
  baseURL: env.apiUrl,
  timeout: 30000,
  headers: { Accept: 'application/json', 'X-API-KEY': env.apiKey },
});

api.interceptors.request.use((config) => {
  const token = session.token();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Erreur normalisée : message lisible + erreurs de validation éventuelles. */
export class ErreurApi extends Error {
  constructor(
    message: string,
    public status?: number,
    public erreurs?: Record<string, string[]>,
    /** Corps complet de la réponse (ex. `validation`, `code`, `data` d'un refus 409). */
    public corps?: any
  ) {
    super(message);
  }
}

/** Textes techniques (anglais du framework, SQL…) qu'il ne faut jamais montrer tels quels. */
const TEXTE_TECHNIQUE = /unauthenticated|too many attempts|server error|no query results|sqlstate|exception|undefined|call to |stack trace|route \[/i;

function normaliser(error: AxiosError<any>): ErreurApi {
  if (!error.response) {
    return new ErreurApi(
      error.code === 'ECONNABORTED' ? 'Le serveur met trop de temps à répondre. Réessayez.' : 'Impossible de joindre le serveur. Vérifiez la connexion internet.'
    );
  }
  const { status, data } = error.response;
  const erreurs = data?.erreurs || data?.errors;
  const premiere = erreurs ? (Object.values(erreurs).flat()[0] as string | undefined) : undefined;
  const brut: string | undefined = typeof data?.message === 'string' ? data.message.trim() : undefined;
  const lisible = brut && !TEXTE_TECHNIQUE.test(brut) ? brut : undefined;
  const message =
    status === 403
      ? lisible || "Vous n'avez pas accès à cette action."
      : status === 429
        ? 'Trop d’essais d’affilée. Patientez une minute, puis réessayez.'
        : status === 413
          ? 'Le fichier est trop lourd. Choisissez un fichier plus petit (5 Mo maximum).'
          : (status === 422 && premiere) ||
            lisible ||
            (status >= 500
              ? 'Le serveur a rencontré un problème. Réessayez dans un instant ; si cela continue, contactez FANDRIO.'
              : status === 404
                ? 'Élément introuvable : il a peut-être été supprimé. Actualisez la page.'
                : 'L’action n’a pas abouti. Réessayez dans un instant.');
  return new ErreurApi(message, status, erreurs, data);
}

// Renouvellement du jeton : une seule demande à la fois, partagée par les requêtes en échec
let renouvellement: Promise<string | null> | null = null;

async function renouveler(): Promise<string | null> {
  const ancien = session.token();
  if (!ancien) return null;
  try {
    const r = await axios.post(
      `${env.apiUrl}/api/rafraichir-token`,
      {},
      { headers: { Accept: 'application/json', 'X-API-KEY': env.apiKey, Authorization: `Bearer ${ancien}` }, timeout: 15000 }
    );
    const token: string | undefined = r.data?.token;
    const utilisateur: Utilisateur | undefined = r.data?.utilisateur;
    if (!token || !utilisateur) return null;
    session.enregistrer(token, utilisateur, 'maj');
    return token;
  } catch {
    return null;
  }
}

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError<any>) => {
    const config = error.config as (InternalAxiosRequestConfig & { _rejoue?: boolean }) | undefined;
    const url = config?.url || '';
    const code = error.response?.data?.code;
    // Compte désactivé par l'admin principal ou FANDRIO : fin de session immédiate
    if (code === 'COMPTE_DESACTIVE' && session.token()) session.vider('deconnexion');
    // Mot de passe provisoire : l'application affiche l'écran de choix du mot de passe
    if (code === 'MDP_PROVISOIRE' && session.utilisateur() && !session.utilisateur()?.mdp_provisoire) session.majUtilisateur({ mdp_provisoire: true });
    if (error.response?.status === 401 && code !== 'COMPTE_DESACTIVE' && config && !config._rejoue && session.token() && !url.includes('/api/connexion')) {
      config._rejoue = true;
      renouvellement ??= renouveler().finally(() => {
        renouvellement = null;
      });
      const token = await renouvellement;
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        return api(config);
      }
      session.vider('expiree');
    }
    return Promise.reject(normaliser(error));
  }
);

/** Erreurs de validation par champ (premier message de chaque champ). */
export function champsErreurs(e: unknown): Record<string, string> {
  return e instanceof ErreurApi && e.erreurs ? Object.fromEntries(Object.entries(e.erreurs).map(([k, v]) => [k, Array.isArray(v) ? v[0] : String(v)])) : {};
}

export function messageErreur(e: unknown, defaut = 'L’action n’a pas abouti. Réessayez dans un instant.'): string {
  if (e instanceof Error && e.message) return e.message;
  return defaut;
}

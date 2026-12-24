import {
  Bell,
  Building2,
  Bus,
  CalendarDays,
  CreditCard,
  Handshake,
  Home,
  Landmark,
  LucideIcon,
  MapPinned,
  Navigation,
  QrCode,
  Receipt,
  RotateCcw,
  Route as IconeTrajet,
  Settings,
  Store,
  Ticket,
  UserRound,
  Users,
  Wallet, BarChart3, Banknote, ClipboardCheck, ArrowLeftRight, ShieldCheck, Smartphone, Zap, HandCoins } from 'lucide-react';
import type { Role } from '@/auth/session';

/**
 * Menus du back-office : TOUTES les fonctionnalités admin de l'app mobile.
 * `etape` : étape du plan qui livre l'écran (0 = disponible).
 * `compteur` : pastille alimentée par l'API (cf. layout/Menu).
 */
export interface EntreeMenu {
  chemin: string;
  libelle: string;
  icone: LucideIcon;
  etape: 0 | 2 | 3 | 4;
  compteur?: 'suivi' | 'planning' | 'controle' | 'versements' | 'partenaires' | 'paiements' | 'collectes' | 'passerelle';
  /** Ce que l'écran contiendra (affiché tant qu'il n'est pas livré). */
  contenu?: string;
}

export interface SectionMenu {
  titre: string;
  entrees: EntreeMenu[];
}

export const MENU_COMPAGNIE: SectionMenu[] = [
  {
    titre: 'Guichet',
    entrees: [
      { chemin: '/compagnie', libelle: 'Accueil', icone: Home, etape: 0 },
      { chemin: '/compagnie/paiements-a-verifier', libelle: 'Paiements à vérifier', icone: ShieldCheck, etape: 0, compteur: 'paiements', contenu: 'Paiements mobile money envoyés par les clients : comparer la référence avec le SMS reçu, confirmer ou refuser.' },
      { chemin: '/compagnie/guichet', libelle: 'Vente au guichet', icone: Store, etape: 0, contenu: 'Choix du départ, plan des sièges, saisie des voyageurs, encaissement en espèces, ticket imprimé.' },
      { chemin: '/compagnie/caisse', libelle: 'Caisse du guichet', icone: Banknote, etape: 0, contenu: 'Espèces encaissées par vendeur, clôture du soir, écarts et bon de clôture.' },
      { chemin: '/compagnie/embarquement', libelle: 'Embarquement', icone: QrCode, etape: 0, contenu: 'Lecture des billets à la douchette ou à la caméra, saisie du numéro, liste du voyage, clôture.' },
      { chemin: '/compagnie/reservations', libelle: 'Réservations', icone: Ticket, etape: 0, contenu: 'Réservations par voyage, détail des billets, fiche voyageurs imprimable.' },
      { chemin: '/compagnie/suivi', libelle: 'Suivi des voyages', icone: Navigation, etape: 0, compteur: 'suivi', contenu: 'Départs et arrivées, clôture de l’embarquement, confirmation d’arrivée, retards.' },
    ],
  },
  {
    titre: 'Exploitation',
    entrees: [
      { chemin: '/compagnie/voyages', libelle: 'Voyages', icone: Bus, etape: 0, contenu: 'Liste et détail des voyages : plan des sièges en direct, voyageurs, billets, modifier, publier, pause, annuler, reprogrammer, réactiver.' },
      { chemin: '/compagnie/planning', libelle: 'Planning', icone: CalendarDays, etape: 0, compteur: 'planning', contenu: 'Planning à venir et passé, filtres, rappels de publication, planification sur calendrier.' },
      { chemin: '/compagnie/chauffeurs', libelle: 'Chauffeurs', icone: Users, etape: 0, contenu: 'Ajouter, modifier, activer ou désactiver, supprimer.' },
      { chemin: '/compagnie/vehicules', libelle: 'Véhicules', icone: Bus, etape: 0, contenu: 'Ajouter, modifier, détail, éditeur du plan de sièges.' },
      { chemin: '/compagnie/trajets', libelle: 'Trajets', icone: IconeTrajet, etape: 0, contenu: 'Créer, modifier, activer ou désactiver.' },
    ],
  },
  {
    titre: 'Finances',
    entrees: [
      { chemin: '/compagnie/chiffre-affaires', libelle: 'Chiffre d’affaires', icone: BarChart3, etape: 0, contenu: 'Ventes, commission et net sur la période choisie, par trajet, paiement et vendeur ; export Excel.' },
      { chemin: '/compagnie/versements', libelle: 'Versements', icone: ArrowLeftRight, etape: 0, compteur: 'versements', contenu: 'Part des chauffeurs des voitures de particuliers, voyage par voyage : marquer comme réglé.' },
      { chemin: '/compagnie/portefeuille', libelle: 'Portefeuille', icone: Wallet, etape: 0, contenu: 'Commission FANDRIO : où l’envoyer, déclarer « J’ai versé » et historique des versements.' },
      { chemin: '/compagnie/factures', libelle: 'Factures', icone: Receipt, etape: 0, contenu: 'Factures des réservations.' },
      { chemin: '/compagnie/remboursements', libelle: 'Remboursements', icone: RotateCcw, etape: 0, contenu: 'Billets à rembourser quand la compagnie annule un voyage : envoyer l’argent, saisir la référence.' },
      { chemin: '/compagnie/paiements', libelle: 'Modes de paiement', icone: CreditCard, etape: 0, contenu: 'Numéros MVola, Orange Money et Airtel Money de la compagnie.' },
      { chemin: '/compagnie/paiements-directs', libelle: 'Paiements directs', icone: HandCoins, etape: 0, contenu: 'Billets payés directement dans l’application : commission déjà déduite, argent reçu de FANDRIO, confirmation de vos numéros.' },
    ],
  },
  {
    titre: 'Compagnie',
    entrees: [
      { chemin: '/compagnie/parametres', libelle: 'Informations publiques', icone: Settings, etape: 0, contenu: 'Description, contact, adresse, provinces desservies, logo.' },
      { chemin: '/compagnie/equipe', libelle: 'Équipe', icone: Users, etape: 0, contenu: 'Les personnes qui ont accès au back-office : ajout, désactivation, mot de passe.' },
      { chemin: '/compagnie/partenaires', libelle: 'Compagnies partenaires', icone: Handshake, etape: 0, contenu: 'Ajouter ou retirer les compagnies qui accueillent vos voitures à destination.' },
    ],
  },
];

export const MENU_SYSTEME: SectionMenu[] = [
  {
    titre: 'Administration',
    entrees: [
      { chemin: '/systeme', libelle: 'Accueil', icone: Home, etape: 0 },
      { chemin: '/systeme/utilisateurs', libelle: 'Utilisateurs', icone: Users, etape: 0, contenu: 'Liste, détail, désactiver, réactiver, restaurer, supprimer.' },
      { chemin: '/systeme/compagnies', libelle: 'Compagnies', icone: Building2, etape: 0, contenu: 'Liste, création, fiche : statut, offres VIP et Premium, commission.' },
      { chemin: '/systeme/provinces', libelle: 'Provinces', icone: MapPinned, etape: 0, contenu: 'Liste, ajout, modification, suppression.' },
      { chemin: '/systeme/partenaires', libelle: 'Demandes de partenariat', icone: Handshake, etape: 0, compteur: 'partenaires', contenu: 'Compagnies qui ont rempli « Devenir partenaire » sur le site : rappeler, suivre, noter.' },
    ],
  },
  {
    titre: 'Finances',
    entrees: [
      { chemin: '/systeme/chiffre-affaires', libelle: 'Chiffre d’affaires', icone: BarChart3, etape: 0, contenu: 'Ventes en ligne, commission FANDRIO, encaissé et reste à encaisser, par compagnie ; export Excel.' },
      { chemin: '/systeme/collectes', libelle: 'Collectes', icone: Landmark, etape: 0, compteur: 'collectes', contenu: 'Vue globale de la commission, versements déclarés à vérifier, relances, historique.' },
      { chemin: '/systeme/comptes-fandrio', libelle: 'Comptes FANDRIO', icone: Smartphone, etape: 0, contenu: 'Numéros mobile money où les compagnies envoient la commission.' },
      { chemin: '/systeme/paiement-direct', libelle: 'Paiement direct', icone: Zap, etape: 0, contenu: 'Pour chaque opérateur : référence SMS, simulation ou API, compte marchand FANDRIO.' },
      { chemin: '/systeme/encaissements-directs', libelle: 'Encaissements directs', icone: HandCoins, etape: 0, compteur: 'passerelle', contenu: 'Paiements reçus par FANDRIO, commission gardée, envois aux compagnies, clients à rembourser.' },
      { chemin: '/systeme/controle-paiements', libelle: 'Contrôle des paiements', icone: ClipboardCheck, etape: 0, compteur: 'controle', contenu: 'Paiements des clients pas encore vérifiés par les compagnies, remboursements à faire ou non reçus.' },
    ],
  },
];

/** Entrées communes (menu du compte). */
export const MENU_COMPTE: EntreeMenu[] = [
  { chemin: '/notifications', libelle: 'Notifications', icone: Bell, etape: 0 },
  { chemin: '/profil', libelle: 'Mon profil', icone: UserRound, etape: 0 },
];

export function menuDe(role: Role | undefined): SectionMenu[] {
  return role === 3 ? MENU_SYSTEME : MENU_COMPAGNIE;
}

/** Entrée correspondant à une adresse (la plus précise). */
export function entreeDe(role: Role | undefined, chemin: string): EntreeMenu | undefined {
  const toutes = [...menuDe(role).flatMap((s) => s.entrees), ...MENU_COMPTE];
  return toutes
    .filter((e) => chemin === e.chemin || chemin.startsWith(`${e.chemin}/`))
    .sort((a, b) => b.chemin.length - a.chemin.length)[0];
}

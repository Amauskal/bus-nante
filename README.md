# Bus nantais en direct

Page personnelle et non officielle : carte des trams et bus de Nantes en temps réel, prochains passages, perturbations, itinéraires, vélos et trafic routier.

## Comment ça marche

- `modele.html` : la page (carte MapLibre, panneau Passages / Itinéraire).
- `construire.py` : télécharge le réseau (GTFS Naolib et Zenbus, tracés OpenStreetMap) et produit `bus-nantes.html`.
- `.github/workflows/publier.yml` : reconstruit la page chaque nuit et la publie sur GitHub Pages.
- `cache-osm.json` : copie des tracés OpenStreetMap, utilisée si le serveur Overpass ne répond pas.

En local : `python construire.py`, puis ouvrir `bus-nantes.html` dans le navigateur.

## Application

La page est une web app installable (PWA) : `manifest.webmanifest` et `sw.js` (service worker qui garde les fichiers de la page pour une ouverture rapide et hors connexion ; les données temps réel passent toujours par le réseau). Sur Android : ouvrir la page dans Chrome, menu ⋮ → « Installer l'application », ou bouton « Installer l'appli » dans le menu ⋯ de la page.

## Jeu « Rebondor »

Dossier `jeu/`, publié à l'adresse `…/jeu/` : petit jeu idle façon usine. Un distributeur dépose les pièces sur un tapis roulant qui les verse dans la cage, où chaque rebond sur un tremplin rapporte. Pour fusionner deux pièces identiques, un électro-aimant les sort de la cage et une presse hydraulique les écrase en une pièce plus précieuse. Un manomètre monte à chaque rebond : dans le rouge, surchauffe et gains doublés. Des caisses bonus passent sur le tapis (à toucher pour les ouvrir). Six formes de cage, six finitions de métal. Installable sur Android comme la page des bus (Chrome, menu ⋮ → « Installer l'application »), et jouable hors connexion. La partie est sauvegardée dans le navigateur. Police Russo One (licence SIL Open Font License 1.1).

Version APK (application Android autonome, sans navigateur) : `android/construire-apk.sh` construit `android/rebondor.apk` à partir de `jeu/` (SDK Android : `platforms;android-35` et `build-tools;35.0.0`). L'appli affiche le jeu dans une WebView ; la clé de signature `android/rebondor.keystore` est créée au premier lancement et reste hors du dépôt.

## Composants inclus

- `vendor/` : MapLibre GL JS 4.7.1 (licence BSD-3-Clause), copié depuis le registre npm après vérification de son empreinte.
- `polices/` : Inter et Inter Tight (licence SIL Open Font License 1.1), via Fontsource.

La page n'appelle aucun CDN ni Google Fonts ; une politique de sécurité (CSP) limite ce qu'elle peut charger et contacter.

## Sources de données

- Nantes Métropole / Naolib : horaires, temps réel, perturbations, vélos (Licence Ouverte 2.0, via transport.data.gouv.fr) ; trafic routier (ODbL).
- Zenbus : positions GPS des lignes de périphérie et de nuit.
- OpenStreetMap (ODbL) : tracés des lignes ; fond de carte OpenFreeMap / OpenMapTiles.
- Transitous : calcul d'itinéraires. IGN Géoplateforme : recherche d'adresses.

# CHANGELOG

## Non publié

## [1.52.0] — 2026-12-23 — Accueil

- Accueil : sur un écran étroit, comme un téléphone, la carte ne s'allonge plus sans fin (défaut apparu avec la 1.51.0).
- Entretien : le code jamais branché est retiré (`connector`, `health`, `projection`, les états du domaine et des fonctions inutilisées de l'interface).
- Entretien : la carte de l'infrastructure est répartie en cinq scripts, sans changement de comportement.
- Base des observations : deux index en double sont supprimés au premier démarrage, soit environ un quart du fichier et moins d'écritures sur la carte SD. La place est rendue par tranches de 16 Mo à chaque purge.
- Démarrage plus rapide : le dernier état de chaque capacité est lu dans l'index, sans parcourir tout l'historique.
- Le nombre d'observations n'est plus recompté dans toute la base à chaque observation reçue.
- HTTPS et connexion : avec la section `security` de `vision.yaml`, écrite par `sudo ohana vision-access`, Vision s'ouvre en HTTPS sur le port 8443 et demande un mot de passe. Une session dure 30 jours après la dernière visite, par appareil. Changer le mot de passe ferme toutes les sessions. Sans cette section, rien ne change.
- Port 8000, une fois la connexion active : il ne sert plus qu'à la lecture de `/api/runtime/vitals` (Home Assistant), aux envois de l'Agent depuis INFRA-01 et au téléchargement de l'autorité. Un navigateur est renvoyé vers l'adresse HTTPS.
- Shizune garde son propre jeton et ne demande pas le mot de passe de Vision. Son adresse change : l'iPhone est à associer de nouveau.
- Sécurité : une page d'un autre site, ouverte sur un appareil de la maison, ne peut plus agir sur Vision (redémarrage, réparation, configuration) ni ouvrir son WebSocket. Un nom de domaine public pointé vers INFRA-01 est refusé, sauf s'il est déclaré dans `web.allowed_hosts`. Vision ne s'affiche plus dans un cadre d'un autre site. L'Agent, Home Assistant et l'Installer ne sont pas concernés.
- Incidents : une observation enregistrée dont le traitement d'incident avait échoué (base verrouillée) est reprise dès que l'Agent la renvoie. Vision la prenait pour un simple doublon et l'incident ne s'ouvrait, ou ne se fermait, qu'à son redémarrage.
- Observations : la réception d'un doublon ne laisse plus de transaction ouverte, qui empêchait d'acquitter ou de mettre en sourdine un incident jusqu'à l'observation suivante.

## [1.51.0] — 2026-12-21 — Carte de l'infrastructure

- Carte de l'infrastructure : elle devient un schéma de câblage. Les switches et la box sont des blocs avec un port par câble, le tronc descend à gauche, les équipements pendent sous leur port et les clients Wi-Fi et Z-Wave sont listés par leur nom à côté de leur borne. Le débit est écrit à côté de chaque câble.
- Liaisons : l'éditeur d'architecture saisit un numéro de port de chaque côté (métadonnées `source_port` et `target_port`), affiché dans le port sur la carte. La liste des débits propose 8 Gb/s, et un débit qui n'y figure pas n'est plus effacé à l'enregistrement.
- Couleurs : le 100 Mb/s passe du rouge au vert clair, pour que le rouge ne signale que les pannes.

## [1.50.0] — 2026-12-13 — Mise à jour système

- Mise à jour système : le bouton « Redémarrer INFRA-01 » apparaît quand un redémarrage est requis (installation des mises à jour terminée). Il demande une confirmation avant d'envoyer `POST /api/administration/agent/system-updates/reboot`, et la passerelle Shizune relaie la même action `reboot`. L'Agent garde le refus d'un redémarrage non requis.

## [1.49.0] — 2026-12-06 — Carte de l'infrastructure

- Carte de l'infrastructure : les équipements sont des icônes officielles (plus de boîtes), les Z-Wave et Wi-Fi nombreux se replient en grappes, la carte se recadre selon la taille de la fenêtre, un chemin vers Internet se met en évidence à la sélection, une recherche et une navigation entre les pannes sont ajoutées, et des points animés suivent les liens Ethernet (cadence = capacité, jamais un trafic mesuré).

## [1.48.1] — 2026-12-04 — Panne

- Panne : après une réinstallation, chaque requête répondait « 500 ». FastAPI, que Vision ne limitait pas, était passé en 0.165.1, dont la télémétrie échoue avec la bibliothèque OpenTelemetry installée avec lui. Vision reste désormais sous FastAPI 0.142.

## [1.48.0] — 2026-12-04 — WireGuard, écrans alignés sur le module complémentaire Home Assistant

- WireGuard, écrans alignés sur le module complémentaire Home Assistant : la page du plugin demande l'adresse de Home Assistant et le jeton (plus rien sur la Freebox), et le service de l'architecture porte l'entité « Running », pré-remplie avec `binary_sensor.wireguard_en_cours_d_execution`. Demande l'Agent à plugin refondu.

## [1.47.0] — 2026-11-16 — Page Tsunade

- Page Tsunade : les incidents deviennent un tableau de triage. Chaque ligne donne l'équipement et le problème suivi (plus le message de rétablissement d'un incident résolu), la cause probable propre à l'incident (`interpretation`), sa certitude (Confirmée, Probable, Contexte insuffisant, avec la confiance), l'action (réparation à autoriser en premier) et la date d'ouverture avec la durée. Recherche sans accents ni majuscules, regroupement par équipement, gravité ou jour, et filtres d'état conservés. Choisir une ligne affiche à droite la carte de l'incident et ouvre son dossier, avec les mêmes boutons qu'avant. La surveillance (À surveiller, Journaux, Réparations connues, Bilan) passe en onglets à côté de « Incidents ».
- Page Tsunade : en bas du tableau, « Charger les 100 incidents résolus plus anciens » remonte l'historique au-delà des 100 derniers (`GET /api/administration/tsunade/incidents/{id}/older`, relayé vers l'Agent). Les pages chargées restent pendant les rafraîchissements et la ligne indique combien d'incidents sont chargés sur le total. Nécessite l'Agent qui sert `/v1/incidents/{id}/older` ; avec un Agent plus ancien, le bouton affiche que l'historique plus ancien est indisponible.
- Page Tsunade : la carte et le dossier d'un incident donnent sa cause probable propre (`interpretation`) au lieu de la phrase générique commune aux investigations ; le dossier l'affiche sur une ligne « Cause probable ».
- Page Tsunade : un incident résolu se retrouve par son symptôme d'ouverture (`opening_message`, servi par l'Agent), que la carte affiche (« À l'ouverture : … ») à la place du message de rétablissement ; sans analyse, la ligne du tableau donne ce constat. Avec un Agent plus ancien, le comportement reste celui d'avant.
- Page Tsunade : les noms d'équipements du tableau sont redessinés quand la topologie arrive après les incidents.

## [1.46.0] — 2026-11-15 — Architecture

- Architecture : la fiche d'un équipement porte la case « Équipement critique ». Son absence du réseau ouvre alors un incident critique ; sinon l'incident est dégradé. La case est cochée d'office pour un équipement qui héberge un service critique actif, et seul un choix différent de ce défaut est enregistré (`metadata.critical`). Nécessite l'Agent qui lit ce champ pour la gravité des incidents.
- Passerelle Shizune : `GET /api/shizune/system/updates` relaie l'état des mises à jour du système de l'hôte de l'Agent, et `POST /api/shizune/system/updates/refresh` et `/apply` relaient les deux demandes du compagnon (lecture jusqu'à 30 s). Toute autre action est refusée par la passerelle, et un refus de l'Agent est transmis avec son motif. Nécessite l'Agent qui expose ces routes au compagnon.

## [1.45.0] — 2026-11-09 — Page Plugins

- Page Plugins : le plugin « Prise connectée » (Agent avec le plugin `power_plug`) se règle comme les autres : adresse de Home Assistant, jeton d'accès (jamais réaffiché, laissé vide pour le conserver), interrupteur, capteur de puissance optionnel et délais, avec le bouton « Tester » qui lit la prise sans la commander.
- Vue Ohana : la ligne « Cycle de réveil » indique la prise connectée de Bubule (allumée, délai avant le réveil, coupée avec la raison et la consommation, ou échec d'allumage ou de coupure, une coupure en échec rendant le cycle dégradé) sans ouvrir de cycle de plus. Nécessite l'Agent qui journalise la prise.

## [1.44.0] — 2026-11-07 — La page Plugins permet de régler l'alerte Z-Wave sans contact

- La page Plugins permet de régler l'alerte Z-Wave sans contact : un délai pour les équipements sur secteur et un pour ceux sur batterie (minutes, vide = désactivée). Nécessite l'Agent qui porte ces réglages.

## [1.43.2] — 2026-11-04 — Les demandes d'actualisation et de mise à jour attendent jusqu'à 30 se

- Les demandes d'actualisation et de mise à jour attendent jusqu'à 30 secondes l'Agent, et un refus ou un dépassement de délai rappelle que la demande a pu être prise en compte au lieu d'annoncer « refusée ».

- La page « Mise à jour système » réutilise le rendu de cartes de la vue Ohana au lieu d'en copier le code ; `formatDate` affiche toujours l'heure de Paris, quel que soit le fuseau du navigateur.
- `incidents.js` (2 713 lignes) est découpé : le contrôleur et son rendu restent dans `incidents.js` (940 lignes) ; la maintenance préventive, les journaux, les réparations, les décisions de Tsunade et les réparations connues passent dans `incidents_preventive.js`, `incidents_logs.js`, `incidents_repairs.js`, `incidents_decisions.js` et `incidents_experiences.js`, et les libellés dans `incidents_shared.js`. Chaque module ajoute ses méthodes au contrôleur à son chargement (importés par `application.js`) ; aucun changement de comportement, 94 méthodes avant et après. Les tests de rendu chargent l'ensemble par `tests/web/incidents_source.js`.

## [1.43.1] — 2026-11-04 — Relais du diagnostic de mémoire de l'Agent

- Relais du diagnostic de mémoire de l'Agent : `GET /api/administration/agent/diagnostics/memory` et `POST /api/administration/agent/diagnostics/memory/trace` (lecture jusqu'à 60 s). Pas d'interface : usage ponctuel en ligne de commande.

## [1.43.0] — 2026-11-04 — Page « Mise à jour système »

- Page « Mise à jour système » : la barre latérale ouvre une vue en lecture seule sur les mises à jour du système Linux d'INFRA-01 (verdict, âge des listes de paquets, paquets de sécurité en premier, paquets retenus, redémarrage requis, dernière opération apt). Vision relaie `GET /v1/system/updates` de l'Agent par `/api/administration/agent/system-updates` ; elle demande un Agent 1.54.0 ou plus récent. Deux boutons lancent « Actualiser les listes » et « Mettre à jour » (confirmation avant l'installation, avancement suivi toutes les 4 s) ; « Mettre à jour » reste grisé tant que les listes sont périmées ou que rien n'est en attente.

## [1.42.0] — 2026-10-27 — Incident de journaux dont l'investigation est terminée sans conclusion

- Incident de journaux dont l'investigation est terminée sans conclusion : le
  bouton « Autoriser : étendre aux 24 h précédentes » apparaît à côté de la suite
  recommandée. Le clic vaut autorisation explicite ; Vision transmet à l'Agent,
  qui reprend le même motif et les mêmes limites de volume en lecture seule.

## [1.41.0] — 2026-10-25 — Les relevés de santé (`/api/runtime/vitals`) publient la mémoire résid

- Les relevés de santé (`/api/runtime/vitals`) publient la mémoire résidente de
  Vision (`process.rss_bytes`). L'Agent 1.51.0 l'enregistre pour désigner le
  processus qui grossit quand la mémoire d'INFRA-01 monte.

## [1.40.0] — 2026-10-25 — Phase 10

- Phase 10 : un test de restauration issu d'un rapport d'Ohana-Installer est
  signalé comme tel dans le bloc « Sauvegardes restaurées ».
- Un travail Katsuyu en attente de worker est présenté comme « en attente du
  prochain lot de 05:00 (Bubule éteint) » au lieu de « Katsuyu indisponible » : les
  analyses d'incident de journée sont reportées à ce lot (Agent 1.50.0).
- Phase 10 : le bloc « Sauvegardes restaurées » affiche l'état de la session iCloud
  (ouverte, expirée, injoignable…) avec la date de son dernier contrôle, depuis
  quand elle est dans cet état et sa dernière session valide.
- Plugin Sauvegardes : champ « Archives conservées dans iCloud » pour chaque cible
  HAOS (HA-01, LINKY-01, ZWAVE-01), comme pour INFRA-01 (0 conserve tout). Il
  demande Agent 1.50.0 ou plus pour que la rotation s'applique.
- Phase 10 : le bloc « Sauvegardes restaurées » affiche, pour chaque cible,
  l'intégrité de la dernière archive relue par l'Agent (conforme, altérée,
  absente, non chiffrée ou remote illisible) et un bouton « Vérifier maintenant ».
  Passerelle `/api/administration/tsunade/backups/archives/verify`.

## [1.39.0] — 2026-10-25 — Restaurations de sauvegarde

- Phase 10 : bloc « Sauvegardes restaurées » dans l'onglet « À surveiller » de
  la page Tsunade. Il liste chaque cible sauvegardée (jamais testée, vérifiée,
  échouée, ancienne) et permet de déclarer le résultat d'une restauration
  réellement faite (réussie, partielle, échouée). Passerelle
  `/api/administration/tsunade/backups/restore-tests` vers l'Agent.

## [1.38.1] — 2026-10-10 — Formulaire AdGuard sans contrôle DNS

- Formulaire de surveillance AdGuard : suppression du nom DNS de contrôle,
  délai réservé aux API et retrait du champ historique dans les enregistrements.

- Contrôle documentaire D06/D14 : cycle de livraison indépendant de
  l'observation Agent et charte alignée sur les tokens CSS effectivement chargés.
  Cette correction documentaire conserve les styles de l'interface.

## [1.38.0] — 2026-10-10 — Capacité de synchronisation AdGuard

- Fiche Synchronisation AdGuard : configuration des URL et utilisateurs,
  mots de passe masqués et conservés lorsqu’un champ reste vide, vérification
  des accès, activation et désactivation du moteur installé par Installer.
- Le moteur et la surveillance sont administrés séparément. Les changements
  d’accès sont refusés pendant un cycle actif ; les opérations restent portées
  par l’API authentifiée d’Agent, sans conservation des secrets dans Vision.

## [1.37.0] — 2026-10-10 — Supervision de la synchronisation AdGuard

- Administration du plugin Synchronisation AdGuard : activation, intervalle,
  délais, âge maximal et nom DNS de contrôle, sans champ de nouvelle tentative
  incompatible. Les accès de synchronisation existants sont conservés.

## [1.36.0] — 2026-10-03 — Dossier d'incident explicable

### Ajouté

- Parcours chronologique daté, preuves et provenance, hypothèses et contradictions,
  contexte manquant et limites de collecte dans le dossier d'incident.
- Étapes de réparation : proposition, autorisation ou refus, report, exécution
  et vérification avec résultat daté.

### Corrigé

- Une origine absente n'est plus attribuée à Katsuyu ; la décision courante
  ne reprend pas les hypothèses d'un ancien diagnostic.
- Les preuves Supervisor et les dossiers mobiles restent lisibles.

### Validation

- 932 tests Vision et scénario Sandbox `incident-dossier` (neuf contrôles).
- API locale p95 < 55 ms ; génération HTML p95 < 4 ms sur 1 000 événements.
  Ces mesures excluent le DOM, la production et l'inférence IA.

## [1.35.0] — 2026-09-29 — Suivi des décisions dans la passerelle Shizune

Publiée le jour même de 1.34.1, à la demande de l'utilisateur.

### Ajouté

- Passerelle Shizune : `GET /api/shizune/requests/recent` relaie les demandes
  Tsunade déjà traitées (contrat Agent existant `/v1/incidents/requests/all`)
  pour le suivi des décisions dans Shizune.

## [1.34.1] — 2026-09-29 — Réveil provoqué par un contrôle manuel

Publiée le jour même de 1.34.0, à la demande de l'utilisateur.

### Corrigé

- Carte Katsuyu : un réveil provoqué par le « contrôle manuel des journaux »
  s'affiche « contrôle demandé depuis Vision ».
## [1.34.0] — 2026-09-29 — Cycles de réveil et fiabilité du réveil de Katsuyu dans la vue Ohana

Publiée le jour même de 1.33.0, à la demande de l'utilisateur.

### Ajouté

- Vue « Ohana », carte Katsuyu : une ligne « Cycle de réveil » par cycle (trois
  derniers) dit pourquoi Ohana a réveillé le PC (travaux en attente ou test
  manuel), en combien de secondes il s'est connecté, ce qu'il a exécuté et
  comment le cycle s'est terminé (PC éteint, PC laissé allumé avec la raison,
  sans réponse, réveil impossible à envoyer).
- Carte Katsuyu : ligne « Fiabilité du réveil » (réveils suivis d'une
  connexion, délai médian et maximal, retards, sans-réponse, abandons) ; un
  cycle réveillé plusieurs fois affiche ses tentatives, « Réveil abandonné »,
  « Connecté en retard » ou « PC démarré à la main ».

## [1.33.0] — 2026-09-29 — Page Tsunade en deux colonnes, composants de journaux et statistiques

Publiée le jour même de 1.32.0, à la demande de l'utilisateur.

### Ajouté

- Journaux lus par composant : l'onglet « Journaux » de la page Tsunade liste,
  pour chaque source, les composants (Tapo, Kasa, Shelly...) avec leurs
  occurrences et leur gravité, et un bouton « Accepter » (ou « Compter à
  nouveau ») ; le dossier d'un incident de journaux groupe ses anomalies par
  composant, toutes présentées (8 sur 36 l'étaient), avec « Accepter <composant> ».
  Un composant accepté ignore les variantes du texte d'erreur, sauf les lignes
  critiques.
- Réparations : l'onglet « Bilan » détaille les statistiques (7 jours, 30
  jours, depuis le début ; par réparation et par équipement ; causes d'échec)
  et « Réparations connues » est classée par fiabilité (`#1`, « Fiable »,
  « Instable »...).
- À surveiller : dépendance déclarée en amont, équipements dépendants qui
  dérivent aussi, incident ouvert en amont.

### Corrigé

- Page Tsunade : déplier « Règles appliquées » ne bloque plus la navigation. Sur
  écran large, les règles agrandissaient le bloc « À surveiller » jusqu'à
  écraser la liste des incidents, dans une page qui coupe ce qui dépasse.

### Modifié

- Page Tsunade en deux colonnes : les incidents à gauche (filtres et bouton
  « Contrôler les journaux » fixes en haut, compteurs dans les filtres), la
  surveillance à droite en quatre onglets (« À surveiller », « Journaux »,
  « Réparations connues », « Bilan »), chaque colonne défilant seule. Un
  bandeau d'une ligne donne le nombre de dérives et l'heure du dernier
  contrôle des journaux. Les règles préventives forment une liste (titre, état,
  mesure) dont le critère s'ouvre au clic. Sous 1000 px, une seule colonne et un
  seul défilement. L'onglet choisi est retenu pour la session.

## [1.32.0] — 2026-09-29 — Historique et vue Ohana détaillée

- Vue Ohana (durcissement de la Phase 5) : l'Agent y montre le retard de son
  planificateur, sa file vers Vision, ses travaux Katsuyu, la taille et la
  croissance de ses bases et sa version comparée à la recommandée ; Vision
  son retard d'ingestion (médiane, 95 %, maximum sur 15 min), la taille et la
  croissance de `vision.db`, sa rétention, ses pages ouvertes (WebSocket) et
  sa version ; Katsuyu son espace de travail, le détail du runtime IA et sa
  version comparée à la dernière publiée ; Shizune l'échéance de chaque
  association (à surveiller sous 14 jours). `/api/runtime/vitals` ajoute
  `version`, `ingestion_lag`, `storage` et `websocket` ; relais
  `/api/administration/agent/vitals`.
- Maintenance préventive : faits des nouvelles règles, dérives simultanées,
  dérives déjà suivies par un incident, bouton « Ignorer 30 jours » et liste
  des dérives ignorées avec « Surveiller de nouveau » ; relais
  `/api/administration/tsunade/preventive/mute` et `/unmute`.
- Vue « Historique » (durcissement de la Phase 3) : recherche des incidents
  par période, équipement, capacité et issue, fiche par équipement, frise des
  30 derniers jours avec les réparations ; bouton « Incidents semblables » sur
  chaque carte d'incident (ressemblance expliquée et issue des incidents
  passés).

## [1.31.0] — 2026-09-28 — Ohana supervise Ohana

Publiée le jour même de 1.30.0, à la demande de l'utilisateur.
À déployer **avant** Ohana-Agent 1.40.0, qui lit `/api/runtime/vitals`.

- Phase 5, lot 5 : vue **Ohana** (navigation, après « Hôte ») avec une carte
  par composant — Agent, Vision, Katsuyu, Shizune —, chacune lue à sa propre
  source : une source indisponible n'en masque aucune autre. Katsuyu éteint
  est « Hors ligne », présenté comme normal. Heures de Paris. La page Hôte
  nomme les raisons de la Phase 5.
- Shizune servi avec `Cache-Control: no-cache`, comme l'interface Vision :
  sans cet en-tête, Safari sur iPhone pouvait garder l'ancien `app.js` de
  Shizune pendant un à deux jours (fraîcheur heuristique) et n'affichait pas
  la carte « Prévention » de Shizune 0.4.0. Les fichiers inchangés restent à
  un aller-retour 304.
- Phase 5, lot 4 : Vision mesure sa passerelle Shizune (`shizune_gateway`
  dans `GET /api/runtime/vitals`) : `unconfigured`, `unused`, `available`,
  `failing`, dernier succès et dernier échec à l'heure de Paris avec la
  cause. Seuls un Agent injoignable ou une erreur 5xx comptent comme panne ;
  un refus de l'Agent (4xx) prouve que le pont fonctionne. Mémoire seule.
- Phase 5, lot 3 : Vision repère l'Agent silencieux après 300 s sans
  ingestion avec sa propre horloge monotone (`agent` dans les vitaux).
  Bandeau global actualisé toutes les 15 s sans dépendre d'événements Agent ;
  ancienne santé de l'hôte affichée comme état actuel inconnu. Au démarrage,
  attente de réception, jamais sain par défaut ; une erreur de lecture
  Vision est distincte du silence Agent. Aucun redémarrage automatique.
- Vitaux de Vision (Phase 5) : `GET /api/runtime/vitals`, sans cache, lu par
  l'Agent. État, démarrage, dernière ingestion et silence d'ingestion, heures
  de Paris. La dernière ingestion est l'heure de réception par Vision
  (`last_ingested_at`, aussi dans `/api/runtime`), pas l'heure de
  l'observation rejouée. Nouvelle dépendance `tzdata`.

- Version de Shizune au pied de page lue sans cache : après le déploiement de
  Shizune 0.4.0 le 28 septembre, un navigateur affichait encore v0.3.0.

## [1.30.0] — 2026-09-28 — Maintenance préventive

Publiée le jour même de 1.29.1, à la demande de l'utilisateur. Requiert
Ohana-Agent 1.39.0 ; avec un Agent plus ancien, la section l'indique.

- Tsunade : section « Maintenance préventive », hors de l'historique replié.
  Elle affiche la synthèse de Tsunade (« Konoha est stable. », dérives à
  surveiller avec leur détail, les urgentes marquées, conclusion), puis les
  règles appliquées sur 7 jours avec leur état (Normal, À surveiller,
  Historique insuffisant) et les faits par nœud, nombres en français. Les
  règles restent dépliées d'une actualisation à l'autre.
- Rattrapage de l'historique : état du dernier rattrapage Katsuyu (en
  attente, en cours, terminé avec les jours lus dans Home Assistant, échoué,
  expiré) et bouton « Rattraper l'historique avec Katsuyu » quand l'Agent le
  propose. Les faits du disque indiquent les jours reconstruits depuis Home
  Assistant.
- Routes `GET /api/administration/tsunade/preventive` et
  `POST /api/administration/tsunade/preventive/backfill`, relais des routes
  de l'Agent.

## [1.29.1] — 2026-09-28 — Réparations connues accessibles et cause des 502

- Administration : quand l'Agent échoue sans refus explicite, Vision répond
  toujours 502 mais journalise la cause en `WARNING` (« Ohana-Agent
  administration failed: … »). Le 28 septembre, seize 502 sur la liste des
  incidents Tsunade ne laissaient que la ligne d'accès.
- Tsunade : « Contrôles, bilan et réparations connues » déplié défile dans
  sa propre zone. Le panneau coupait tout ce qui dépassait sa hauteur, et le
  bouton « Réactiver » d'une réparation connue devenait inaccessible.
- Réparations connues : la section indique « Chargement des réparations
  connues… » au lieu de « Aucune réparation connue. » pendant le chargement,
  et s'affiche dès leur réception sans attendre le détail des incidents.
- « J'ai corrigé manuellement » reste disponible 10 minutes après la
  résolution d'un incident, comme le permet Ohana-Agent. Un formulaire en
  cours de saisie reste affiché si l'incident se résout entre-temps.

## [1.29.0] — 2026-09-28 — Réparations connues, résolution manuelle et WAL hors ingestion

- Ingestion : Vision ne recopie plus le WAL SQLite dans `vision.db`
  pendant le commit d'une observation. Un thread dédié le fait toutes les
  30 s avec sa propre connexion (`wal_autocheckpoint=0` sur les connexions
  d'écriture). Sur la carte SD d'INFRA-01, cette recopie bloquait la requête
  plus de 5 s environ toutes les 4 minutes, et l'Agent abandonnait la
  livraison. Le traitement d'une observation quitte aussi la boucle asyncio :
  une écriture lente ne fige plus l'interface ni le WebSocket.
- « J'ai corrigé manuellement » sur un incident actif : un formulaire
  demande ce que l'utilisateur a fait. Le texte saisi survit au
  rafraîchissement de la liste, et la carte suit ensuite la vérification de
  Shikamaru. Une action confirmée apparaît dans « Réparations à confirmer »
  avec l'avertissement sur la causalité et « Conserver comme piste connue ».
  Les pistes manuelles connues s'affichent sur un incident semblable comme
  actions à appliquer soi-même, et dans la liste des réparations connues.
- Proposition de réparation : un encadré « Réparation connue » montre, avant
  toute décision, l'historique de la réparation reproduite et les critères
  explicites partagés (symptôme, preuve, action), avec l'éventuel
  avertissement.
- Réparations connues : une section du bilan Tsunade liste chaque réparation
  connue avec ses tentatives, réussites, échecs, dernière réussite et son
  état, et propose « Désactiver », « Rendre obsolète » ou « Réactiver ». La
  carte du bilan devient « Réparations connues » et ne compte que les
  actives. Routes relais `/api/administration/tsunade/experiences`.

## [1.28.0] — 2026-09-27 — Bruit de fond et anomalies connues

- Santé des journaux : chaque source affiche « Sain », « Bruit de fond »
  (anomalies sans gravité ou acceptées) ou « À examiner » (incident actif), au
  lieu de « Anomalie » dès la moindre ligne suspecte. La liste des anomalies
  acceptées comme connues propose « Compter à nouveau ».
- Carte d'incident de journaux : chaque anomalie significative porte
  « Accepter comme connue ». Le nombre d'anomalies sans gravité non comptées
  et d'anomalies acceptées est indiqué à part. Routes relais
  `/api/administration/tsunade/incidents/logs/accepted` et `…/revoke`.

## [1.27.1] — 2026-09-26 — Espace disque et cause des échecs

- Carte d'incident : la cause d'une réparation en échec (« chrony.service est
  masqué ») s'affiche sous « Échec confirmé », sans ouvrir le dossier.
- `vision.db` rend l'espace libéré : la base passe en
  `auto_vacuum=INCREMENTAL` par une reconstruction unique au premier
  démarrage, puis chaque purge rend ses pages libres. Sur INFRA-01, le
  fichier faisait 267 Mo pour environ 45 Mo de données.
- Carte d'incident : l'état de l'évaluation (par exemple « Investigation
  terminée — suite à préciser ») n'est plus répété sous le titre et dans le
  bloc de décision.

## [1.27.0] — 2026-09-26 — Réparations à confirmer

- Réparations vérifiées faciles à enregistrer : une section « Réparations à
  confirmer », au-dessus de la liste et quel que soit le filtre, propose
  « Enregistrer la réparation connue » pour chaque réparation confirmée par
  Shikamaru. Le bandeau « Réparation confirmée par Shikamaru. » et la carte
  fermée portent le même bouton. Le 26 septembre, après la réparation Z-Wave
  JS, il fallait le chercher : l'incident, résolu une vingtaine de secondes
  après la réparation, quittait « Tous les actifs », et le bouton n'était que
  dans son dossier, sous « Résolus ».
- Vision ne sature plus INFRA-01. Le 26 septembre, le processus tournait
  entre 90 et 110 % de CPU et l'Agent a vu 432 livraisons d'observations
  expirer en neuf heures, d'où des états affichés en retard. Cause : chaque
  page ouverte rechargeait la chronologie de 24 h à chaque observation
  (environ une par seconde), et cette chronologie coûtait environ 18 secondes
  sur INFRA-01 (26 000 lignes relues et une sous-requête corrélée de 15,8 s
  pour les états reportés).
  - La chronologie ne lit plus que l'état reporté de chaque capacité et ses
    changements de statut (`state_changes_window`, nouvel index couvrant
    `observations_identity_status`, créé au démarrage) : même résultat,
    1 211 ms → 49 ms sur une base de deux jours à l'échelle de Konoha.
  - Les pages ne rechargent la chronologie qu'après un changement de statut
    (`status_changed` dans l'événement `observation.accepted`), les
    observations et compteurs au plus toutes les 5 secondes et la page Tsunade
    au plus toutes les 15 secondes.
  - L'ingestion ne reconstruit plus sa chronologie de suivi à partir de tous
    les changements de santé depuis le démarrage : seuls les 16 derniers par
    capacité sont conservés.

## [1.26.0] — 2026-09-26 — Cartes d'incident à jour

- Carte d'incident à jour après une décision : l'état des réparations vient
  de la liste rechargée périodiquement, et un dossier ouvert est relu à chaque
  rechargement. Le 26 septembre, après l'échec d'une autorisation Z-Wave JS,
  la carte avait gardé « En attente de validation » et ses boutons sur un
  incident résolu jusqu'au rechargement de la page.
- Bandeau d'autorisation fidèle : il affiche le résultat renvoyé par l'Agent
  (échec et sa cause, ou vérification en cours), puis l'issue constatée par
  Shikamaru (« Réparation confirmée », échec, non confirmée) ; une
  confirmation disparaît au bout de 30 secondes.
- Titre de carte : un incident de service porte le nom du service et de
  l'équipement (« Chrony · INFRA-01 ») au lieu du message brut de
  l'observation (« timed out »), qui reste affiché dessous.
- Une procédure déterministe n'est plus présentée comme « Analyse Katsuyu »
  dans le dossier : « Analyse déterministe de Tsunade · Propositions » ;
  « Analyse Katsuyu · Hypothèses exploitables » est réservé aux résultats de
  Katsuyu.

## [1.25.0] — 2026-09-25 — Risque visible avant l'autorisation

- Pendant la vérification d'une réparation, l'état affiche l'échéance :
  « vérification attendue avant … ».
- Tant qu'une réparation attend une décision, la carte d'incident affiche son
  risque, ses conséquences et le résultat attendu : autoriser ne demande plus
  d'ouvrir le dossier. Politique par niveau de risque : une réparation à
  risque faible s'autorise en un clic, une réparation à risque moyen ou élevé
  demande une confirmation explicite.
- Le journal d'accès d'uvicorn est désactivé : chaque observation poussée par
  l'Agent et chaque rafraîchissement de l'interface écrivaient une ligne `INFO`
  dans le journal d'INFRA-01 analysé par Katsuyu. Les refus (4xx, `INFO`) et
  les erreurs (5xx, `WARNING`) restent journalisés par l'application, sans
  chaîne de requête.
- Les fichiers de l'interface (`/ui`) sont servis avec `Cache-Control: no-cache` :
  le navigateur revérifie chaque fichier (réponse 304 s'il n'a pas changé) et ne
  garde plus d'anciens modules après une mise à jour. Il fallait vider le cache
  pour voir « Dépend de » après Vision 1.23.0.
## [1.24.0] — 2026-09-25 — Refuser ou reporter une réparation

- Une réparation proposée peut être refusée (« Refuser », avec confirmation,
  définitif et sans exécution) ou reportée (« Plus tard », une heure au plus)
  depuis Vision, et plus seulement depuis Shizune. L'état affiche
  « reportée jusqu'à … » pendant le report et « refusée depuis vision » après
  un refus. Nécessite Ohana-Agent avec les routes `repairs/refuse` et
  `repairs/defer`.
- La carte d'incident affiche l'état de sa dernière réparation (proposée,
  reportée, refusée, en vérification, réussie…) sans ouvrir le dossier.

## [1.23.0] — 2026-09-25 — Dépendances de services et réparations du catalogue

- Le formulaire de service de l'architecture expose « Dépend de » : une case par
  autre service déclaré, enregistrée dans `metadata.depends_on` (huit au plus).
  Tsunade (Agent) s'en sert pour rattacher un incident à l'incident actif d'un
  service amont au lieu de solliciter Katsuyu. La suppression d'un service
  retire son identifiant des dépendances des autres services.
- Les réparations supervisées affichent tous les états d'Agent, dont les
  nouveaux `expired` (« Proposition expirée, aucune action exécutée ») et
  `unverified` (« Exécutée, résultat non confirmé par Shikamaru »).
- « Proposer le redémarrage de dnsmasq », affiché dès que « dns » apparaissait
  dans l'incident, devient « Demander la réparation connue » : visible sur un
  incident actif dont le diagnostic est confirmé par sonde et sans réparation
  en cours. Tsunade choisit la réparation du catalogue et Vision n'envoie plus
  d'opération. L'autorisation depuis Vision attend jusqu'à 60 s, le temps que
  l'Agent exécute la réparation (redémarrage d'add-on par le Supervisor).
- `configuration.js` (6 551 lignes) est découpé en modules ES par domaine sous
  `static/configuration/` : workers, compagnons, réseau, DHCP, vue et éditeur
  d'architecture, plugins, plus `shared.js` pour les validateurs. Aucun
  changement de comportement.
- Des tests Node chargent ces modules, détectent les collisions de méthodes et
  couvrent les validateurs réseau et d'empreinte TLS.

## [1.22.14] — 2026-09-14 — Suivi des investigations Tsunade

- Le dossier affiche l’état de la collecte complémentaire et ses limites.
- Ouvrir le dossier ne réactive plus un bouton de diagnostic sans suite disponible.
- Les demandes de collecte disposent d’un accès explicite à Shizune.

## [1.22.13] — 2026-09-11 — Priorités Tsunade

- Les incidents sont regroupés par prochaine étape ; les statistiques, journaux
  détaillés, hypothèses et historiques restent accessibles dans le dossier.
- La décision et sa fraîcheur viennent de la synthèse Agent. Une liste de huit
  exemples ne remplace plus le nombre total d’anomalies.
- L’« État courant » exclut les équipements absents de la topologie actuelle,
  y compris après actualisation ; leurs périodes restent consultables dans l’historique.
- Shizune peut ouvrir le dossier d’un incident et demander un diagnostic via
  son canal compagnon authentifié.

Toutes les évolutions importantes du projet sont documentées dans ce fichier.

Le projet suit les principes de Semantic Versioning.

---

# [1.22.10] — Source de journaux INFRA-01 — 2026-08-29

## Ajouté

- La configuration Tsunade propose `infra-01` avec les sources HAOS.
- Les incidents issus des journaux Agent et Vision affichent le libellé
  `INFRA-01` dans le cockpit.

# [1.22.9] — Décision Tsunade prioritaire — 2026-08-28

## Corrigé

- La page Tsunade affiche la décision, la confiance et les actions avant le
  détail des journaux et l'analyse Katsuyu.
- Les incidents de santé des journaux apparaissent comme « À approfondir » au
  lieu de « Critique ».

## Ergonomie

- Les anomalies de journaux disposent d'un bouton dédié pour les afficher ou les
  masquer sans ouvrir l'évolution complète de l'incident.

# [1.22.8] — Échecs Katsuyu visibles — 2026-08-27

## Corrigé

- La page Tsunade affiche l’erreur technique exacte lorsqu’une analyse Katsuyu
  échoue, au lieu de laisser croire qu’aucune nouvelle information n’existe.
- Le détail reste attaché au bloc d’analyse concerné et ne fournit aucune voie
  d’exécution depuis Shizune.

# [1.22.7] — Commandes réservées à Tsunade — 2026-08-27

## Corrigé

- La passerelle Shizune n’expose plus les commandes d’investigation destinées à
  être copiées depuis un poste d’administration.
- La page incident Tsunade reste le point de consultation et de copie des modèles
  Home Assistant ciblés produits par Agent.

# [1.22.6] — Tsunade exploitable — 2026-08-27

## Ajouté

- La page incident Tsunade met en avant l'analyse Katsuyu AI hors de la frise
  et affiche les hypothèses avec leurs preuves et niveaux de confiance.
- La passerelle Shizune relaie les suggestions d'investigation copiables fournies
  par Agent.

## Ergonomie

- Les commandes proposées sont présentées dans des blocs dédiés avec copie en un
  geste, afin de pouvoir les lancer manuellement sur la machine cible.

# [1.22.5] — Passerelle Shizune PWA — 2026-08-27

## Ajouté

- exposition de la PWA installée sous `/shizune/` sur le listener Vision ;
- passerelle de même origine `/api/shizune` vers le contrat compagnon borné
  d’Agent/Tsunade ;
- affichage de la version Shizune dans le pied de page de Vision.

## Sécurité

- aucune conservation du jeton compagnon dans Vision ;
- vérification TLS du listener Agent avec une CA dédiée ;
- réponses privées marquées `Cache-Control: no-store`.

# [1.22.0] — Wake-on-LAN des workers — 2026-08-25

## Ajouté

- **Configuration > Workers** affiche la politique Wake-on-LAN effective fournie
  par Agent : activation, broadcast, port, délai de réveil et fenêtre de présence.
- Chaque worker affiche la MAC WOL annoncée par Katsuyu, son état
  `AVAILABLE` / `UNAVAILABLE` / `WAKING`, la provenance et la date du dernier
  réveil ainsi que sa dernière connexion.
- Un worker indisponible et compatible expose **Tester le réveil**, action qui
  reste exécutée par Agent/Tsunade et ne duplique aucune logique WOL dans Vision.

# [1.21.1] — Suivi des contrôles de journaux — 2026-08-24

## Corrigé

- Vision suit désormais le job `logs.health_check` créé par Tsunade jusqu'à son
  état terminal et affiche sa progression, son résultat ou son erreur.
- La zone Santé des journaux reflète l'état durable du job pendant son exécution
  au lieu de rester sans retour après la mise en file d'attente.

# [1.21.0] — Administration Shizune et maîtrise du WAL — 2026-08-24

## Ajouté

- La configuration expose les demandes d’association Shizune et permet leur
  validation ou leur refus après comparaison du code et de l’empreinte TLS.
- Les compagnons associés peuvent être révoqués depuis Vision sans fournir à
  l’interface de voie d’exécution contournant Agent ou Tsunade.

## Corrigé

- La purge de rétention SQLite est découpée en lots et effectue des checkpoints
  WAL passifs, afin d’éviter un journal volumineux et une longue contention au
  moment où Agent prépare une sauvegarde distribuée.
- La taille cible du WAL est bornée sans charger l’historique complet en mémoire.

# [1.20.0] — Cockpit Tsunade complet — 2026-08-24

## Ajouté

- La page **Tsunade** permet de proposer puis d’autoriser explicitement le
  redémarrage supervisé de dnsmasq. Vision ne fait que transmettre la décision
  et affiche ensuite la vérification de Shikamaru.
- Après une réparation confirmée, Vision présente la demande manuelle
  **Enregistrer comme réparation connue ?** et transmet la provenance de cette
  validation à Agent.
- La page **Tsunade** expose **Contrôler les journaux** pour demander à Agent
  un contrôle déterministe immédiat des sources configurées.
- Un incident `logs.health` actif expose **Approfondir les journaux** avec un
  motif borné. Vision transmet l’autorisation à Agent/Tsunade et ne construit
  ni n’exécute elle-même aucun job Katsuyu.

## Modifié

- Le cockpit utilise Konoha pour désigner l’infrastructure et Shikamaru pour la
  supervision, tout en conservant Ohana-Vision et Ohana-Agent dans les
  informations techniques et de version.
- La page Tsunade affiche la santé quotidienne des journaux HA-01, LINKY-01 et
  ZWAVE-01, la dernière analyse, les occurrences de référence et leur
  évolution, sans présenter les lignes brutes.
- Les réparations affichent leur risque, leurs conséquences, leur résultat et
  les indicateurs historiques de réparations apprises et de réussite.

## Corrigé

- Les libellés de chronologie et les anciens messages de diagnostic connus sont
  présentés en français.

# [1.19.0] — Expertise Tsunade — 2026-08-24

## Ajouté

- Un incident actif peut demander à Agent d'exécuter le cycle de diagnostic
  Tsunade ; Vision ne lance directement ni investigation ni job Katsuyu.
- La chronologie distingue les diagnostics déterministes confirmés des
  hypothèses Katsuyu AI en attente de décision.
- Chaque hypothèse expose confiance, causes possibles, éléments concordants et
  contradictoires, ainsi que les investigations seulement proposées.
- L'état d'expertise indique notamment qu'une analyse Katsuyu est déjà en file
  et empêche une demande concurrente depuis l'interface.

# [1.18.0] — Incidents Tsunade — 2026-08-24

## Ajouté

- La page **Incidents** affiche désormais la source de vérité Tsunade détenue
  par Agent : nouveaux incidents, traitements en cours, résultats et
  résolutions.
- Chaque carte expose la sévérité, les occurrences, les récurrences, les
  anomalies compactes de Katsuyu et l'évolution détaillée chargée à la demande.
- Vision réutilise son proxy d'administration authentifié et ne duplique aucun
  état d'incident dans une nouvelle base.

# [1.17.0] — Disponibilité énergétique de Katsuyu — 2026-08-20

## Ajouté

- La page **Workers Katsuyu** affiche les workers enregistrés, leur état
  `AVAILABLE`, `UNAVAILABLE` ou `WAKING`, leur dernière connexion et leurs
  capacités.
- La provenance du réveil distingue explicitement un réveil Ohana d'un
  démarrage humain ou système, sans recopier cet état hors d'Agent.

# [1.16.0] — Appairage Katsuyu avec confiance TLS — 2026-08-20

## Ajouté

- La page **Workers Katsuyu** affiche l'empreinte SHA-256 de l'autorité TLS à
  comparer avec celle présentée par l'installateur sur Bubule.
- La confirmation d'autorisation rappelle simultanément le code local et
  l'empreinte complète avant d'appeler le contrat Agent existant.

## Corrigé

- Vision distingue désormais un Agent compatible dont les jobs distribués
  sont désactivés d'une version Agent réellement incompatible.

# [1.15.0] — Appairage Katsuyu — 2026-08-20

## Ajouté

- La configuration expose une page **Workers Katsuyu** qui liste les demandes
  en attente et permet de les autoriser ou de les refuser après comparaison du
  code affiché sur Bubule.
- Vision relaie uniquement le contrat d'administration Agent existant et ne
  reçoit jamais le secret de sondage ni le jeton worker.

# [1.14.4] — Rafraîchissement Hôte hors pool de workers — 2026-08-20

## Corrigé

- Le routeur Hôte, qui ne réalise plus aucune entrée-sortie bloquante, s'exécute
  directement sur la boucle ASGI et ne dépend plus de la disponibilité du pool
  de threads occupé par les vagues d'ingestion.

# [1.14.3] — État compact des capacités équipement — 2026-08-20

## Corrigé

- L'état compact conserve aussi le dernier état des capacités de type `device`,
  dont `host.health`, sans les injecter dans la timeline de santé des services.
- La page Hôte retrouve ainsi son instantané frais sans lecture SQLite ni
  chargement de l'historique.

# [1.14.2] — Lecture Hôte sans contention SQLite — 2026-08-20

## Corrigé

- La page Hôte lit désormais le dernier état `host.health` depuis l'état compact
  déjà maintenu par le processeur persistant, sans attendre le verrou SQLite
  pendant les vagues périodiques d'observations.
- Aucun historique supplémentaire n'est chargé ou dupliqué en mémoire.

# [1.14.1] — Ingestion persistante et fraîcheur Hôte — 2026-08-20

## Corrigé

- Le processeur d'observations est désormais composé une seule fois avec
  l'application. Chaque POST réutilise son état courant au lieu de relancer la
  reconstruction SQLite des capacités.
- Un index ordonné par capacité et date accélère la lecture du dernier
  `host.health` sans balayage global ni tri temporaire.
- Le rattrapage de la file Agent ne monopolise plus un cœur et la page Hôte
  rejoint les mesures courantes après redémarrage.

## Validation

- 862 tests réussis, Ruff, réutilisation du processeur et plan SQLite de la
  requête Hôte validés.

# [1.14.0] — Historique borné et supervision légère — 2026-08-20

## Modifié

- Vision ne charge plus l'intégralité des observations SQLite en mémoire au
  démarrage : l'état courant est reconstruit par requêtes indexées et bornées.
- Les lectures historiques sont paginées et limitées à une fenêtre explicite ;
  la rétention et la purge automatique sont configurables.
- La timeline en mémoire conserve les derniers états et leurs transitions au
  lieu de dupliquer chaque observation reçue.
- Les statistiques runtime exposent la durée des traitements et des accès au
  stockage pour mesurer la supervision sur INFRA-01.

## Validation

- 858 tests réussis, Ruff et contrôles de distribution validés.

# [1.13.1] — Carte de sauvegarde stable — 2026-08-13

## Corrigé

- Les rafraîchissements temps réel de la fiche équipement mettent à jour ses
  informations sans masquer puis recharger l'action de sauvegarde. Le bouton
  **Sauvegarder** et l'état **Backup in progress** ne clignotent plus.
- Sur mobile, l'état **Backup in progress** conserve le nom de l'équipement sur
  une seule ligne et évite le décalage vertical de la carte.

## Validation

- 854 tests réussis, Ruff et syntaxe JavaScript validés.

# [1.13.0] — Identité age automatique — 2026-08-13

## Modifié

- Le destinataire public `age` n'est plus saisi dans Vision : Ohana-Installer
  crée l'identité d'INFRA-01 et Agent utilise automatiquement son fichier public.
- L'interface indique que la copie de récupération est conservée dans iCloud
  Drive et retire l'ancienne procédure manuelle Windows.

## Validation

- 852 tests réussis, Ruff et syntaxe JavaScript validés.

# [1.12.1] — Clé age et libellé Sauvegardes — 2026-08-13

## Corrigé

- Le plugin est nommé **Sauvegardes** au lieu de **Sauvegardes HAOS**.
- Le champ du destinataire `age` explique la génération de la paire de clés
  depuis Windows PowerShell et distingue explicitement la clé publique du
  fichier privé à conserver hors d'INFRA-01.

# [1.12.0] — Sauvegarde d'INFRA-01 — 2026-08-13

## Ajouté

- La configuration du plugin de sauvegarde expose une cible distincte
  `INFRA-01`, son horaire, son destinataire public `age` et sa rétention iCloud.
- La fiche de l'équipement `infra-01` peut déclencher immédiatement sa propre
  sauvegarde et affiche son état d'exécution.
- La valeur de rétention `0` conserve toutes les sauvegardes ; une valeur
  positive explique explicitement les conditions sûres de rotation.

## Validation

- 852 tests réussis, Ruff et syntaxe JavaScript validés.

# [1.11.8] — Topologie stable et préparation Z-Wave optionnelle — 2026-08-11

## Corrigé

- Les changements de santé et de présence mettent désormais à jour les nœuds,
  les liaisons, les libellés et les attributs d’accessibilité directement dans
  le SVG existant, sans reconstruire la carte ni rejouer ses animations.
- Le champ d’action Home Assistant avant sauvegarde de ZWAVE-01 reste réellement
  vide après **Appliquer**. Vision ne transforme plus le nom d’exemple
  `script.ohana_backup_zwave_nvm` en configuration active.
- L’interface recommande la planification NVM native de Z-Wave JS UI et conserve
  l’action Home Assistant uniquement comme option avancée.

## Validation

- 850 tests réussis, Ruff et syntaxe JavaScript validés.

# [1.11.7] — Sauvegarde immédiate par équipement — 2026-08-11

## Ajouté

- La fiche d'un équipement associé exactement à une cible active du plugin
  **Sauvegardes HAOS** propose désormais **Sauvegarder** en haut de la carte.
  L'action déclenche immédiatement cette cible et confirme son démarrage en
  arrière-plan.
- Pendant l'exécution réelle, le bouton est remplacé par **Backup in progress**
  et Vision actualise automatiquement l'état avant de rendre l'action à
  nouveau disponible.

## Corrigé

- La connexion ou reconnexion iCloud et le test du plugin de sauvegarde
  disposent d'un délai dédié de 60 secondes pour absorber le démarrage à froid
  de rclone sans augmenter le délai des autres opérations d'administration.

# [1.11.6] — Application fiable des sauvegardes HAOS — 2026-08-11

## Corrigé

- Les champs Apple masqués d'une connexion iCloud déjà configurée ne
  bloquent plus silencieusement le bouton **Appliquer**.
- L'identifiant Apple, le mot de passe et le code 2FA sont validés uniquement
  au moment de connecter ou renouveler iCloud.
- **Tester maintenant** signale les modifications non appliquées au lieu de
  tester silencieusement l'ancienne configuration enregistrée par Agent.
- L'état non appliqué du formulaire reste conservé pendant le parcours iCloud
  et sa validation 2FA.

# [1.11.5] — Terminologie et formulaire de sauvegarde — 2026-08-11

## Corrigé

- Le champ ambigu **Mot de passe de chiffrement** devient **Clé de chiffrement
  des sauvegardes** et indique son emplacement exact dans Home Assistant.
- Le flux de connexion et de validation 2FA iCloud conserve désormais tous les
  réglages HAOS non encore appliqués, y compris les secrets saisis et l'état
  ouvert des sections avancées.
- Une connexion iCloud déjà configurée replie les identifiants Apple et précise
  que ceux-ci ne sont pas conservés ; seul le jeton de confiance rclone l'est.

# [1.11.4] — Secrets HAOS et connexion iCloud — 2026-08-11

## Modifié

- Les noms de variables ont été remplacés par des champs masqués permettant de
  saisir directement les jetons Home Assistant et les mots de passe de
  chiffrement. Vision indique ensuite seulement si chaque secret est présent.
- La destination distante est présentée comme un dossier iCloud, le nom du
  remote rclone étant géré automatiquement.
- Une section **Connexion iCloud** recueille l'identifiant Apple et le mot de
  passe, puis le code 2FA demandé par Apple ; elle permet aussi de renouveler
  une session expirée.

# [1.11.3] — Administration des sauvegardes HAOS — 2026-08-11

## Ajouté

- La page **Configuration / Plugins / Sauvegardes HAOS** pilote l'activation
  globale et l'activation individuelle de HA-01, LINKY-01 et ZWAVE-01.
- Chaque cible expose son adresse HAOS, son heure quotidienne, son délai, la
  vérification TLS et les noms des variables contenant ses secrets.
- La destination rclone/iCloud et le script de préparation NVM de ZWAVE-01 sont
  modifiables depuis la même interface.
- Vision indique si les secrets sont présents sur Agent sans jamais recevoir
  ni afficher leur valeur.

## Sécurité

- Le bouton de test utilise le diagnostic en lecture seule d'Agent : aucune
  sauvegarde n'est créée, envoyée ou supprimée.
- Le formulaire rappelle qu'une sauvegarde locale est conservée sur chaque
  HAOS et que la rotation intervient uniquement après validation distante.

## Qualité

- Tests statiques du formulaire, de la sérialisation des heures quotidiennes,
  de la présence des contrôles par cible et de la frontière des secrets.

---

# [1.11.2] — Cockpit de santé de l'hôte — 2026-08-10

## Amélioré

- La page **Supervision / Hôte** adopte un cockpit synthétique qui met en avant
  l'état courant, la disponibilité, les ressources principales et le
  diagnostic de la machine Agent.
- Trois pictogrammes dédiés, grands et sans score numérique, distinguent les
  états sain, dégradé et critique. Les images PNG transparentes sont intégrées
  aux assets officiels de Vision.
- Les ressources CPU, mémoire, disque et température disposent de jauges et de
  contextes lisibles. La charge, le swap et les redémarrages restent visibles
  dans des cartes secondaires compactes.
- Les uptimes hôte et Agent, les alertes actives et les unités systemd en échec
  sont regroupés dans des zones de disponibilité et de diagnostic.

## Qualité

- Les 845 tests Vision, Ruff et le contrôle de format réussissent.
- Le rendu a été vérifié localement aux largeurs 1920, 1024 et 600 pixels, sans
  erreur JavaScript et avec chargement des trois pictogrammes 1024 × 1024.

---

# [1.11.1] — Supervision de l'hôte Agent — 2026-08-10

## Ajouté

- La page **Supervision / Hôte** présente l'état de santé de la machine qui
  exécute Agent, son système, sa dernière mesure et ses ressources CPU,
  mémoire, swap et disque.
- La charge normalisée, la température disponible, les uptimes lisibles, les
  redémarrages d'Agent, les raisons actives et les unités systemd en échec sont
  affichés depuis la dernière observation `host.health`.
- L'API `GET /api/host-health` expose le dernier snapshot hôte persisté.
- L'éditeur de services expose le groupe de disponibilité utilisé pour agréger
  les instances redondantes. Les services DNS proposent automatiquement le
  groupe `dns` tout en laissant ce choix modifiable.

## Qualité

- Tests du contrat API, du routage, de l'intégration de la navigation et des
  ressources statiques, complétés par une validation visuelle locale.

---

# [1.11.0] — Persistance et centre d'incidents — 2026-08-10

## Ajouté

- Les observations, leurs identifiants immuables et leurs messages sont
  persistés dans SQLite et restaurés au redémarrage.
- Un Centre d'incidents ouvre, actualise et résout une dégradation continue par
  équipement, service et capacité. Il conserve l'historique, le nombre
  d'occurrences, les acquittements et les silences temporaires.
- Les opérateurs peuvent filtrer les incidents actifs ou résolus, acquitter un
  incident, suspendre ses notifications pendant une heure puis les réactiver.
- Le démarrage réconcilie les observations durables qui n'auraient pas encore
  été projetées en incident lors d'une interruption, sans doublon ni perte des
  acquittements.
- La vue Observations regroupe les évaluations identiques par équipement,
  service, capacité et statut, indique leur nombre et leur plage temporelle,
  et permet de déplier les événements bruts.
- Des filtres par statut, équipement et service facilitent l'affichage des
  seules anomalies.
- La carte Configuration / Architecture accepte désormais le zoom à la
  molette, le déplacement par glisser du fond et des commandes de zoom et de
  recentrage, sans modifier le glisser-déposer des équipements.
- Un bouton « + » permet de transformer un bail DHCP dynamique en
  réservation avec le nom, l'adresse IP et l'adresse MAC préremplis.

## Modifié

- Les replays Agent sont acceptés de manière idempotente grâce à
  `observation_id`.
- Les paliers Ethernet 5 et 8 Gbit/s sont retirés de l'éditeur de liaisons,
  de la carte Infrastructure et de sa légende ; les paliers conservés sont
  100 Mbit/s, 1, 2,5 et 10 Gbit/s.

## Qualité

- Validation visuelle du Centre d'incidents en vue bureau, incluant ouverture,
  acquittement, silence, réactivation et résolution temps réel.
- 834 tests, lint et formatage validés avant publication.

---

# [1.10.9] — Suppression des troncs radio artificiels — 2026-08-04

## Corrigé

- La carte ne génère plus de segments Wi-Fi ou Z-Wave synthétiques entre une
  passerelle et ses équipements : chaque chemin affiché correspond désormais
  exactement à une liaison déclarée dans la topologie.
- Les verticales, boucles et amorces de ligne sans liaison réelle disparaissent
  lorsque les cartes radio sont réparties sur plusieurs lignes ou colonnes.

## Qualité

- Validation visuelle locale avec 9 équipements Wi-Fi et 9 modules Z-Wave :
  18 liaisons déclarées, 18 rendues et aucun tronc radio synthétique.
- Suite complète, lint et formatage validés avant publication.
- Version du paquet alignée sur `1.10.9`.

---

# [1.10.8] — Routage radio sans liaisons artificielles — 2026-08-04

## Corrigé

- Les troncs Wi-Fi et Z-Wave conservent leur rendu pointillé, y compris pour
  leurs segments horizontaux et verticaux mutualisés.
- Les cartes radio compactes séparent désormais le badge de santé du point de
  présence afin que les deux indicateurs restent lisibles.
- Le routage ne crée plus de tronc radio intermédiaire lorsqu’une ou deux
  branches seulement partagent une direction après un déplacement de cartes.

## Qualité

- Tests ciblés du canvas topologique pour le rendu des troncs et le placement
  des indicateurs.
- Version du paquet alignée sur `1.10.8`.

---

# [1.10.7] — Modules et liaisons Z-Wave harmonisés — 2026-08-04

## Ajouté

- Le type « Module Z-Wave » est disponible dans l’éditeur Architecture et
  utilise une icône dédiée, inspirée du « Z » et des ondes de la marque, dans
  toutes les vues d’équipement et dans la configuration du plugin.

## Amélioré

- Les cartes radio compactes réservent désormais toute leur largeur au nom,
  avec réduction ou ellipse après insertion dans le SVG ; le nom complet reste
  disponible dans l’infobulle et le libellé ne dépasse plus du cadre.
- À partir de trois modules, les liaisons d’une passerelle Z-Wave partagent des
  troncs discrets par direction au lieu de superposer un éventail de chemins.
- Les liaisons Wi-Fi partagent désormais les mêmes troncs radio harmonisés que
  les modules Z-Wave, tout en conservant leur couleur propre.
- Le bandeau de supervision est recentré sur quatre indicateurs complémentaires :
  disponibilité, équipements, alertes actives et capacités supervisées.

## Corrigé

- Les modules Z-Wave découverts automatiquement sont reconnus comme supervisés
  grâce à leurs observations de santé ciblées, même sans `node_id` propre ; leur
  état contribue désormais au compteur des équipements sains.
- Les cartes redondantes Infrastructure, Services, Incidents (24 h) et Santé
  globale ont été retirées du bandeau principal.

## Qualité

- Validation visuelle dans Chromium d’un scénario à 12 modules : noms bornés,
  icône dédiée, 12 branches regroupées en 3 troncs.
- Tests statiques du type, de l’icône, du dimensionnement et du routage groupé.
- Contrôle visuel local du bandeau à quatre indicateurs, sans erreur navigateur.
- Suite complète : 813 tests réussis et Ruff sans erreur.
- Version du paquet alignée sur `1.10.7`.

---

# [1.10.6] — Positionnement explicite des équipements découverts — 2026-08-04

## Ajouté

- La page Architecture compare la configuration persistée avec la topologie
  dynamique et indique le nombre d’équipements Z-Wave restant à positionner.
- L’action « Positionner automatiquement » ajoute ces équipements et leurs
  liaisons au brouillon, autour de leur passerelle, sans modifier la carte avant
  la confirmation « Appliquer l’architecture ».

## Qualité

- Simulation du placement des 19 équipements réels d’INFRA-01 : 59 positions
  uniques et validation du brouillon par le modèle strict d’Ohana-Agent.
- Tests statiques du compteur, de l’action explicite et de sa présentation.
- Version du paquet alignée sur `1.10.6`.

---

# [1.10.5] — Correction du rendu des liaisons multiples — 2026-08-04

## Corrigé

- Le calcul des points d’ancrage utilise désormais l’équipement porté par le
  groupe de liaisons. Une passerelle reliée à plusieurs équipements, notamment
  une passerelle Z-Wave, n’interrompt plus le rendu de la topologie.

## Qualité

- Test de non-régression du dimensionnement des points d’ancrage partagés.
- Version du paquet alignée sur `1.10.5`.

---

# [1.10.4] — Groupes radio et état des nœuds Z-Wave — 2026-08-04

## Ajouté

- La carte d’infrastructure propose des commandes indépendantes pour replier
  ou déplier les groupes Wi-Fi et Z-Wave.
- Les observations ciblées `zwave.node.alive` alimentent directement la santé
  visuelle des équipements découverts par l’Agent.

## Amélioré

- Les équipements radio terminaux sont affichés sous forme de cartes compactes
  centrées sur leur icône et leur état, tout en conservant leurs informations
  complètes dans le détail et l’infobulle.
- Les liaisons Z-Wave disposent d’un style distinct et le routage s’adapte aux
  dimensions réduites des équipements.

## Qualité

- Tests statiques des groupes repliables, des cartes compactes et de la santé
  ciblée des équipements Z-Wave.
- Version du paquet alignée sur `1.10.4`.

---

# [1.10.3] — Cohérence de la carte et des plages horaires — 2026-08-04

## Corrigé

- La réception d'une observation force désormais la relecture de la timeline,
  sans attendre le délai de rafraîchissement, afin que la carte et la liste des
  observations restent cohérentes.
- La carte réconcilie la timeline avec les observations de santé plus récentes
  et ignore les observations de présence réseau réservées aux équipements.
- La reconstruction d'une fenêtre de timeline conserve l'état suspendu puis
  rouvre correctement la période lors de la reprise de la surveillance.

## Qualité

- Tests de non-régression de la carte, du rafraîchissement temps réel et des
  timelines bornées par une plage horaire.
- Version du paquet alignée sur `1.10.3`.

---

# [1.10.2] — Cohérence de la santé des services — 2026-08-02

## Corrigé

- La carte des services utilise désormais la timeline complète, comme la
  fiche équipement, au lieu de déduire la santé des 100 dernières
  observations globales.
- Les capacités et leur état restent visibles même lorsque leurs observations
  ont été évincées de la liste récente.

## Qualité

- Tests statiques ajoutés pour garantir l'usage de la timeline dans la vue
  Services.
- Version du paquet alignée sur `1.10.2`.

---

# [1.10.1] — Lecture des capacités réseau — 2026-07-31

## Amélioré

- Légende de topologie restructurée pour distinguer le type Ethernet de sa
  capacité négociée ou déclarée.
- Palette chaude à froide pour repérer immédiatement les liaisons Ethernet les
  plus lentes.
- Animation des liaisons Ethernet calibrée sur leur capacité, sans suggérer une
  mesure de trafic ou de saturation.
- Respect de la préférence système de réduction des animations.

## Qualité

- Tests statiques adaptés à la hiérarchie de légende et aux cadences par débit.
- Version du paquet alignée sur `1.10.1`.

---

# [1.10.0] — Lot C : réseau de l’Agent — 2026-07-30

## Ajouté

- Page **Configuration → Réseau Agent** affichant l’état NetworkManager réel
  d’INFRA-01.
- Formulaire IPv4 statique ou DHCP avec adresse, passerelle, DNS et délai de
  retour automatique.
- Confirmation explicite de la nouvelle configuration et restauration manuelle
  de l’ancienne configuration pendant la fenêtre de sécurité.
- Redirection vers la nouvelle adresse IPv4 lorsque l’adresse de l’hôte change.

## Sécurité

- Avertissement avant toute application et aucun accès direct de Vision à
  NetworkManager ou aux privilèges root.
- Les opérations sont proxifiées vers l’API authentifiée d’Ohana-Agent.

## Qualité

- Tests des routes de proxy, des contrôles statiques et de la navigation.
- Version du paquet alignée sur `1.10.0`.

---

# [1.9.0] — Lot B : Téléinformation directe et surveillance planifiée — 2026-07-30

## Ajouté

- Mode recommandé **Réception HTTP directe** pour le plugin Téléinformation.
- Configuration du port d’écoute, du jeton d’ingestion et de la source
  `teleinfo2mqtt` depuis la page Plugins.
- Identifiant du compteur et identifiant de source dans les services
  Téléinformation.
- Plage horaire facultative dans la fiche d’un équipement : jours, début, fin,
  fuseau horaire et délai de démarrage.
- État visuel **Suspendu** dans les cartes, détails, topologie et timeline.

## Compatibilité

- Les champs Home Assistant historiques restent accessibles dans une section de
  compatibilité pendant la migration vers l’envoi direct.
- Les équipements sans plage horaire conservent exactement leur comportement.

## Qualité

- Tests du nouvel état de santé et des contrats statiques des formulaires.
- Version du paquet alignée sur `1.9.0`.

---

# [1.8.0] — Lot A : télémétrie et formulaires de services — 2026-07-30

## Modifié

- Renommage de Shelly Telemetry en **Télémétrie Home Assistant**.
- Migration automatique des services `shelly_telemetry` affichés dans l’éditeur.
- Champ **Hôte ou adresse IP** acceptant les noms DNS.
- Champ Port affiché uniquement pour les types de service qui permettent une surcharge.

---

# v1.7.1 — Validation des noms DHCP — 2026-07-29

## Corrigé

- Validation immédiate des noms d’hôte dans le formulaire de réservation DHCP.
- Message explicite lorsque le caractère `_`, un espace ou un autre caractère
  incompatible DNS est utilisé.
- Suggestion automatique utilisant un tiret, par exemple
  `esp-lave_vaiselle` → `esp-lave-vaiselle`.
- Contrôle de l’ensemble des réservations avant l’envoi vers Agent.
- Signalement visuel des réservations au nom invalide dans le tableau DHCP.
- Ajustement automatique de la taille des noms d’équipements longs dans la
  topologie afin qu’ils restent à l’intérieur de leur carte.
- Troncature de secours avec conservation du nom complet dans l’infobulle SVG
  pour les libellés exceptionnellement longs.

## Qualité

- Validation frontend alignée sur le contrat `DHCPReservation` d’Ohana-Agent.
- Version du paquet alignée sur `1.7.1`.

# v1.7.0 — Téléinformation Linky — 2026-07-29

## Ajouté

- Support graphique du plugin Agent `teleinformation`.
- Type de service **Téléinformation** dans l’éditeur d’architecture.
- Champs dédiés à `SINSTS`, `NTARF` et aux index Tempo `EASF01` à `EASF06`.
- Paramétrage de la connexion Home Assistant et test immédiat depuis la page
  Plugins.
- Icône officielle de compteur dans les cartes Plugins et Services.
- Activation du plugin pilotée par la présence d’un service sur RPI-Linky.

## Qualité

- Tests statiques complétés pour les formulaires Architecture et Plugins.
- Version du paquet alignée sur `1.7.0`.

# v1.6.3 — Fluidité et cohérence visuelle — 2026-07-29

## Corrigé

- Le compteur de tâches des plugins est rechargé immédiatement après
  l’application d’une architecture, notamment pour Shelly Telemetry.
- Les vues Architecture, Infrastructure, Services et détails utilisent désormais
  les mêmes icônes officielles pour tous les types d’équipements.
- Les liaisons pleines affichent un flux lumineux animé lors de la sélection
  d’un équipement, tandis que les liaisons pointillées conservent leur
  animation existante.
- La grille de configuration passe à 15 colonnes et 10 lignes.
- L’API et la page Observations ne renvoient plus que les 100 observations les
  plus récentes.
- Les rafales d’observations WebSocket sont regroupées afin d’éviter les
  rechargements concurrents et les rendus inutiles des vues masquées.
- La timeline est actualisée au maximum toutes les cinq secondes et ne traite
  plus que les dernières 24 heures, avec conservation de l’état antérieur
  nécessaire au début de la plage.
- La page Plugins recharge ses compteurs à chaque ouverture.

## Qualité

- 796 tests réussis et syntaxe JavaScript validée.
- Version du paquet alignée sur `1.6.3`.

# v1.6.2 — Services et Shelly Telemetry — 2026-07-28

## Ajouté

- Nouvelle page **Services** dans la section Supervision, placée sous
  Infrastructure.
- Carte logique regroupant les services par équipement hôte, avec leur état,
  leur type, leur criticité et le nombre de capacités observées.
- Filtres par texte, état, type et criticité.
- Inspecteur de service avec l’équipement hôte, l’adresse, l’implémentation, la
  dernière observation et le détail des capacités.
- Accès direct depuis la carte des services vers l’équipement correspondant
  dans la topologie physique.
- Paramètres d'export Home Assistant dans le formulaire du plugin MQTT :
  activation, MQTT Discovery, préfixe Discovery, topic racine et battement.

## Corrigé

- Le paramétrage Shelly Telemetry a été retiré des propriétés générales des
  équipements.
- Le type de service `Shelly Telemetry` est disponible dans l’éditeur de
  l’architecture.
- Chaque service permet de saisir l’entité de puissance, l’entité d’énergie
  facultative, l’âge maximal, l’activation et la criticité.
- La page globale du plugin conserve uniquement la connexion à Home Assistant.

## Qualité

- Version du paquet alignée sur `1.6.2`.
- 784 tests réussis et syntaxe JavaScript validée.

# v1.6.1 — Santé critique et versions — 2026-07-28

## Corrigé

- Le statut métier `unavailable` est maintenant normalisé en état critique dans
  tous les KPI, comme il l’était déjà dans la topologie.
- Les capacités rattachées à un service critique influencent désormais les KPI
  de santé globale, de disponibilité, d’alertes et d’incidents.
- Les observations sont regroupées par nœud, service et capacité afin d’éviter
  les collisions entre capacités portant le même identifiant.
- Le délai d’administration par défaut passe à 10 secondes pour permettre les
  tests de plugins avec nouvelle tentative.
- La liste globale des équipements Shelly est supprimée de la page Plugins.
  Shelly Telemetry se configure désormais directement dans la fiche de chaque
  équipement de l’architecture.

## Ajouté

- Version d’Ohana-Agent affichée sous la version d’Ohana-Vision dans la barre
  latérale.
- Prise en compte directe de la criticité des services déclarés dans
  l’infrastructure pour les alertes du dashboard.
- Indication du serveur WebSocket Z-Wave JS sur le port 3000 dans le formulaire
  du plugin.
- Champs par équipement pour activer Shelly Telemetry et renseigner les entités
  Home Assistant de puissance et d’énergie.

## Qualité

- Version du paquet alignée sur `1.6.1`.
- Tests statiques ajoutés pour la version Agent et la propagation des capacités
  critiques dans les KPI.
- 779 tests réussis et syntaxe JavaScript validée.

---

# v1.6.0 — Freebox WireGuard et Shelly Telemetry — 2026-07-27

## Corrigé

- Le formulaire WireGuard ne propose plus le contrôle d’une interface locale ni l’âge d’un échange.
- La configuration correspond maintenant au serveur WireGuard réellement fourni par la Freebox.

## Ajouté

- Configuration de l’identifiant d’application, de la version, du jeton Freebox et de la vérification TLS.
- Carte et formulaire **Shelly Telemetry**.
- Configuration de l’URL Home Assistant, du jeton, de l’âge maximal et de la liste des équipements Shelly.
- Saisie d’une ligne par équipement sous la forme `Nom | capteur de puissance | compteur d’énergie facultatif`.

## Qualité

- 775 tests unitaires, API et statiques réussis.
- Vérification syntaxique du JavaScript de configuration.

---

# v1.5.0 — Plugins Z-Wave et WireGuard — 2026-07-27

## Corrigé

- La page **Observations** affiche désormais toute la liste disponible dans sa zone défilante au lieu de la limiter aux six derniers éléments.

## Ajouté

- Prise en charge des plugins **Z-Wave** et **WireGuard** dans la page Plugins.
- Formulaire Z-Wave avec activation de la vérification TLS.
- Formulaire WireGuard avec contrôle optionnel de l’âge du dernier échange.
- Type de service **WireGuard** dans l’éditeur d’architecture.
- Icônes officielles pour les deux nouveaux plugins.

## Qualité

- 775 tests unitaires, API et statiques réussis.
- Tests statiques ajoutés pour la liste complète des observations et les nouveaux formulaires de plugins.

# v1.4.4 — Configuration par équipement et finitions UI — 2026-07-27

## Corrigé

- L’activation de la présence réseau est désormais définie sur chaque
  équipement adressable dans la page **Architecture**.
- Le plugin réseau conserve ses paramètres globaux de fréquence, délai et
  seuil, sans proposer le bouton d’activation par équipement dans son
  inspecteur.
- La page **Observations** occupe toute la hauteur disponible et fait défiler uniquement la liste.
- L’information technique **Nœud** a été retirée de la carte de détail d’un équipement.

## Modifié

- La page **Architecture** adopte un véritable espace de travail plein écran
  avec une cartographie extensible et un inspecteur latéral indépendant.
- La page **Plugins** utilise une disposition maître-détail plus lisible :
  liste compacte à gauche et inspecteur principal à droite.
- Les équipements dont la présence réseau est désactivée ne présentent plus
  d’indicateur de présence dans la topologie.

## Qualité

- Tests statiques et tests de construction de la configuration réseau adaptés
  au réglage `metadata.network_presence_enabled`.

# v1.4.3 — Vue d’ensemble et navigation de configuration — 2026-07-27

## Modifié

- La vue d’ensemble place désormais l’état courant de l’infrastructure à droite
  de la topologie.
- Le panneau latéral n’affiche que le dernier état connu de chaque nœud et
  dispose d’un défilement vertical lorsque la liste dépasse la hauteur
  disponible.
- La topologie utilise toute la hauteur restante sous les indicateurs.
- Les pages **DHCP**, **Architecture** et **Plugins** sont maintenant accessibles
  directement depuis le menu **Configuration**, sans onglets internes.

## Ajouté

- Le formulaire d’un équipement permet de renseigner son rôle.
- Le rôle est conservé dans `topology.devices[].metadata.role` et reste affiché
  dans la carte et l’inspecteur de l’équipement.

## Qualité

- Tests statiques adaptés à la navigation séparée, au rôle d’équipement et au
  mode compact de la timeline.

# v1.4.2 — Configuration réseau et DHCP — 2026-07-27

## Corrigé

- La présence réseau peut être désactivée depuis l’onglet **Plugins** sans que
  les champs obligatoires du formulaire empêchent l’application de
  `enabled: false`.
- Le formulaire de présence réseau expose désormais le seuil d’échecs avant
  de déclarer un équipement absent.
- L’onglet **Baux DHCP** reste accessible lorsque l’administration DHCP est
  indisponible ou non exposée par Agent ; un état explicite remplace la
  désactivation complète de l’onglet.
- Les contrôles DHCP sont protégés tant que la configuration n’est pas chargée.
- Le nouveau plugin d’observation DHCP utilise un formulaire conforme au modèle
  strict d’Agent, sans champ `retries` non supporté.

## Qualité

- Tests statiques ajoutés pour la désactivation de la présence réseau,
  l’accessibilité du panneau DHCP et le formulaire du plugin DHCP.

# v1.4.0 — Présence réseau des équipements — 2026-07-27

## Ajouté

- Interprétation des observations `network.reachable` produites par
  Ohana-Agent.
- Rattachement de la dernière observation à l’équipement grâce à
  `metadata.device_id`.
- Indicateur de présence discret sur les cartes des équipements adressables.
- États **Présent**, **Absent** et **Inconnu**, indépendants de la santé des
  services.
- Détails de la dernière vérification dans l’inspecteur : date, méthode,
  latence et échecs consécutifs.
- État inconnu explicite pour les équipements ayant une adresse IP mais encore
  aucune observation de présence.

## Modifié

- Les observations ciblant un équipement (`target_type: device`) sont
  conservées dans l’historique mais exclues de la timeline et du calcul de
  santé globale.
- Le chargement de la topologie réutilise désormais la timeline et les
  observations déjà présentes dans l’état frontend.
- Les événements WebSocket actualisent uniquement les ressources concernées :
  les observations ne rechargent plus la définition de la topologie ni
  l’éditeur d’architecture.

## Corrigé

- Suppression du clignotement périodique de la carte lorsque les observations
  conservent le même état visuel.
- Protection des formulaires d’administration en cours de saisie contre les
  rafraîchissements automatiques provoqués par les observations.

## Qualité

- 767 tests réussis.
- Syntaxe des modules JavaScript validée avec Node.js.
- Construction validée des artefacts wheel et sdist 1.4.0.

# v1.3.0 — Administration des plugins — 2026-07-27

## Ajouté

- Onglet **Plugins** dans la section Configuration.
- Cartes d’état pour les plugins DNS, NTP et MQTT enregistrés dans Agent.
- Inspecteur affichant version, capacités, planification, exécutions et dernière
  erreur.
- Formulaires spécialisés pour DNS, NTP et MQTT.
- Activation, désactivation et reconfiguration à chaud après confirmation.
- Test immédiat avec résultat, message et latence.
- États vides, indisponibles, dégradés et erreurs d’application.
- Proxy backend pour l’inventaire, la lecture, l’écriture et le test des plugins.

## Sécurité

- Aucun fichier YAML de plugin n’est lu ou écrit par Vision.
- Le jeton d’administration reste exclusivement dans le backend.
- Le mot de passe MQTT n’est jamais affiché et une saisie vide conserve le
  secret existant.

## Qualité

- 759 tests réussis.
- Syntaxe des modules JavaScript validée avec Node.js.
- Construction validée des artefacts wheel et sdist 1.3.0.

# v1.2.0 — Administration graphique — 2026-07-24

## Ajouté

- Nouvelle section **Configuration** cohérente avec l'interface Vision.
- Écran **Baux DHCP** pour les paramètres du serveur, les réservations et les
  baux actifs.
- Cartographie **Architecture** sur grille avec déplacement des équipements
  par glisser-déposer et persistance des positions `row` / `column`.
- Mode **Relier** en deux clics, sélection et édition graphique des liaisons.
- Édition de la source, de la destination, de la technologie, du sens et du
  débit d'une liaison existante.
- Association et édition des services directement depuis leur équipement.
- Gestion graphique des services DNS, DHCP, MQTT, NTP, Home Assistant,
  Z-Wave, téléinformation et services personnalisés.
- Découverte des capacités réellement proposées par Ohana-Agent.
- Proxy backend authentifié : le jeton Agent n'est jamais exposé au navigateur.
- Confirmations explicites avant l'application d'une configuration.

## Modifié

- Le contrat d'infrastructure transporte désormais l'implémentation,
  l'activation, la criticité et les métadonnées de chaque service.

---

# v1.1.2 — Ressources graphiques installables

## Corrigé

- Inclusion des icônes et logos de l'interface dans les artefacts Python.
- Ajout du manifeste web référencé par l'interface.
- Redirection de l'URL racine vers `/ui/`.
- Ajout de contrôles de packaging pour éviter une nouvelle release incomplète.

---

# v1.1.1 — Nommage Ohana cohérent

## Modifié

- Harmonisation du nom du projet, du package et des commandes avec `Ohana`.
- Préparation d'artefacts `ohana_vision` distincts de la release `v1.1.0`
  publiée avec l'ancien nom.
- Alignement de la version affichée dans l'interface sur la version du package.
- Modernisation des métadonnées de licence du package.

---

# v1.1.0 — Infrastructure dynamique pilotée par Ohana-Agent

## Ajouté

### Contrat d'infrastructure

- Endpoint `PUT /api/infrastructure`.
- Modèles Pydantic stricts et versionnés.
- Validation des nœuds, services, équipements, liaisons et layouts.
- Réponse typée indiquant le nombre de nœuds et de services acceptés.
- Événement WebSocket `infrastructure.updated`.

### Topologie complète

- Réception des équipements et de leurs métadonnées.
- Réception des liaisons, directions et bandes passantes.
- Réception des layouts et des positions logiques.
- Association des équipements aux nœuds supervisés.
- Projection des services dans les métadonnées des équipements.

### Grille horizontale

- Positions exprimées en `column` / `row`.
- Conversion en coordonnées graphiques réalisée par Vision.
- Calcul automatique des dimensions du canvas.
- Rejet des cellules de grille dupliquées.

### État initial

- Topologie vide `unconfigured` avant la première synchronisation.
- Message d'attente explicite dans l'interface.

---

## Modifié

### Source de vérité

- Ohana-Agent devient propriétaire de la définition de l'infrastructure et de la topologie.
- Vision ne lit aucune copie de `infrastructure.yaml`.
- Le snapshot reçu remplace atomiquement la définition précédente.

### Bootstrap

- Suppression du chargement de la topologie Ohana-House codée en dur en production.
- Conservation du constructeur historique uniquement pour les tests ciblés.

### Interface

- Rafraîchissement automatique de la topologie après l'événement `infrastructure.updated`.
- Conservation du rendu horizontal et responsive existant.

### Version

- Alignement de la version CLI, du package, de FastAPI et d'OpenAPI sur `1.1.0`.

---

## Intégration

Les scénarios suivants ont été validés de bout en bout avec Ohana-Agent :

1. Vision démarre avant Agent ;
2. Agent démarre avant Vision ;
3. Vision devient indisponible puis redémarre ;
4. Agent s'arrête proprement pendant une attente de synchronisation.

L'Agent suspend les observations tant que Vision n'a pas accepté le snapshot, puis les reprend automatiquement après resynchronisation.

---

## Qualité

- 745 tests passent.
- Validation complète du contrat Agent → Vision.
- Validation des références et des identifiants.
- Nettoyage des métadonnées `egg-info` et des fichiers temporaires suivis par Git.
- Contrôle Ruff et tests complets réussis.

---

# v0.4.0 — Frontend modulaire et Timeline métier

## Ajouté

### Frontend modulaire

- Découpage complet du JavaScript en modules spécialisés.
- Introduction d'un `ApplicationController` responsable de l'orchestration.
- Centralisation de l'état partagé dans `application_state.js`.
- Séparation des contrôleurs :
  - Dashboard
  - Navigation
  - Topologie
  - Timeline
  - Observations
  - Détails des équipements
  - WebSocket

### CSS modulaire

Découpage complet de la feuille de style en modules indépendants :

- foundations.css
- layout.css
- components.css
- dashboard.css
- topology.css
- timeline.css
- observations.css
- device-details.css
- responsive.css

### Navigation

- Navigation latérale entièrement modulaire.
- Synchronisation avec l'URL (`location.hash`).
- Conservation de la vue active.
- Vue d'ensemble regroupant dashboard, topologie et timeline.

### Timeline

Refonte complète de la timeline.

Le frontend n'utilise plus les observations pour reconstruire l'historique.

La timeline repose désormais sur les périodes métier calculées par le backend.

Ajouts :

- modèle JavaScript `TimelinePeriod`
- rendu par périodes
- compteur de périodes
- affichage des périodes par nœud
- simplification importante du contrôleur Timeline

### Dashboard

- restauration complète de la vue d'ensemble
- intégration de la topologie
- intégration de la timeline
- amélioration du responsive
- optimisation des proportions du tableau de bord

### Qualité

- suppression du code mort
- suppression des anciens styles de timeline
- suppression des anciens regroupements d'observations
- suppression des logs JavaScript de production
- amélioration des messages d'erreur utilisateur

---

## Modifié

### Architecture Frontend

Le frontend devient un moteur de visualisation.

Toute la logique métier est désormais calculée côté backend.

Le navigateur ne reconstruit plus les modèles métier.

### Timeline

Abandon définitif du pipeline :

```
Observation
    ↓
Javascript
    ↓
Regroupement
```

au profit de :

```
Observation
    ↓
TimelineEngine
    ↓
StatePeriod
    ↓
API
    ↓
TimelinePeriod
    ↓
Frontend
```

### Interface

- amélioration de la disposition générale
- meilleure séparation des responsabilités
- simplification de la navigation
- amélioration de la cohérence visuelle

---

## Supprimé

- ancien rendu fondé sur les observations
- `renderEvent()`
- `renderRow()`
- `groupObservationsByNode()`
- `groupPeriodsByNode()`
- `isObservationVisible()`
- styles `timeline-event`
- compteur d'événements
- logs JavaScript de production

---

## Qualité

- 620 tests unitaires
- validation complète du responsive
- audit du frontend
- audit du CSS
- audit de la timeline
- audit d'hygiène du dépôt

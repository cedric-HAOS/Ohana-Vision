# Administration graphique

Ohana-Vision 1.10.0 permet d’administrer le réseau de l’Agent, le DHCP, l’architecture et les plugins
intégrés sans modifier directement les fichiers YAML. Vision présente les
formulaires et transmet les changements à l'API locale authentifiée
d'Ohana-Agent. Agent valide, écrit et applique seul la configuration.

## Ouvrir la configuration

1. Ouvrir `http://ADRESSE_DU_SERVEUR:8000`.

La PWA Shizune installée par Ohana-Installer est accessible sur le même
serveur, sans utiliser un second port :

```text
http://ADRESSE_DU_SERVEUR:8000/shizune/
```

Vision expose également `/api/shizune`, une passerelle strictement limitée au
contrat compagnon synthétique d’Agent/Tsunade. Elle relaie l’association, la
synthèse, les demandes (en attente ou déjà traitées, `GET
/api/shizune/requests/recent`), l’activité et les réponses structurées, sans conserver
le jeton compagnon et sans exposer les routes d’administration. Depuis le
10 novembre 2026, elle relaie aussi l’état des mises à jour du système
d’INFRA-01 (`GET /api/shizune/system/updates`) et les deux demandes
`POST /api/shizune/system/updates/refresh` et `/apply` : l’Agent applique les
mêmes refus que depuis la page « Mise à jour système ».
2. Choisir **Configuration** dans la barre latérale.
3. Choisir **Réseau Agent**, **Baux DHCP**, **Architecture** ou **Plugins**.

Les onglets indisponibles sont désactivés selon les capacités réellement
annoncées par l'Agent.

## HTTPS et connexion

Sans réglage, tout appareil du réseau local peut ouvrir et administrer Vision en
HTTP. La commande `sudo ohana vision-access` d'Ohana-Installer active HTTPS et la
connexion ; son guide décrit l'activation, le certificat et le mot de passe perdu.

Une fois la connexion active :

| Adresse | Ce qui passe |
| --- | --- |
| `https://vision.ohana.lan:8443` | Tout, après le mot de passe. Shizune (`/shizune/`) utilise son propre jeton. |
| `http://ADRESSE:8000`, tout appareil | `GET /api/runtime/vitals` et `/ohana-vision-ca.crt` ; un navigateur est renvoyé vers HTTPS. |
| `http://127.0.0.1:8000`, INFRA-01 seulement | En plus, les envois de l'Agent et `GET /api/version`. |

- Il y a un seul mot de passe. Une session dure 30 jours après la dernière visite
  sur l'appareil ; « Se déconnecter » la ferme.
- Après cinq erreurs, l'adresse fautive attend de plus en plus longtemps, jusqu'à
  15 minutes. Les connexions acceptées et refusées sont au journal.
- Le mot de passe et les sessions sont hachés dans
  `/var/lib/ohana-vision/access.db`, qui n'est pas sauvegardée.
- Si le certificat est illisible, Vision ne démarre pas : elle ne revient jamais
  d'elle-même à un accès sans mot de passe.

Pour revenir au HTTP sans connexion, retirer la section `security` de
`/etc/ohana-vision/vision.yaml` et redémarrer `ohana-vision.service`.

## Requêtes refusées par Vision

Connexion active ou non, Vision refuse, avec le statut 403, ce qu'un autre site
lui envoie à travers le navigateur :

- une action (`POST`, `PUT`, `DELETE`) ou un WebSocket dont l'en-tête `Origin`
  ne correspond pas à l'adresse de Vision ;
- toute requête faite sous un nom de domaine public. Les adresses IP, les noms
  sans point et les noms en `.lan`, `.local`, `.internal`, `.localhost` et
  `.home.arpa` sont acceptés.

Vision ne peut pas non plus être affichée dans un cadre d'un autre site. Les
programmes (Agent, Home Assistant, Installer) n'envoient pas d'`Origin` et ne
sont pas concernés.

Pour ouvrir Vision avec un nom de domaine public, le déclarer dans `vision.yaml` :

```yaml
web:
  allowed_hosts: [vision.example.com]
```

## Administrer le réseau d’INFRA-01

La page **Réseau Agent** lit l’état NetworkManager exposé par Agent :
interface active, nom de connexion, adresse IPv4, passerelle, DNS et mode DHCP
ou statique.

Pour modifier la connexion :

1. saisir la nouvelle configuration et choisir un délai de retour ;
2. confirmer l’avertissement ;
3. laisser Vision appliquer la configuration par l’intermédiaire d’Agent ;
4. se reconnecter à la nouvelle adresse si nécessaire ;
5. cliquer sur **Confirmer la nouvelle adresse** avant l’expiration du délai.

Sans confirmation, Agent restaure automatiquement l’ancienne connexion. Le
bouton **Restaurer maintenant** permet de déclencher cette restauration sans
attendre. Vision n’accède jamais directement à `nmcli`, `sudo` ou aux fichiers
NetworkManager.

## Administrer les plugins

L'onglet **Plugins** présente les plugins réellement enregistrés dans
Ohana-Agent. La version 1.3.0 prend en charge DNS, NTP et MQTT.

Chaque carte indique :

- l'état actif, désactivé, en attente ou dégradé ;
- la version ;
- le nombre de tâches et d'exécutions ;
- la dernière exécution ;
- la dernière erreur connue.

La sélection d'une carte ouvre l'inspecteur. Il permet de :

- activer ou désactiver le plugin ;
- modifier son intervalle, son délai maximal et ses tentatives ;
- modifier les paramètres propres à DNS, NTP ou MQTT ;
- appliquer la configuration après confirmation ;
- lancer un test immédiat et consulter son résultat.

Les services DNS, NTP et MQTT ciblés restent déclarés dans l'onglet
**Architecture**. Les formulaires de plugins ne dupliquent pas leurs adresses.

Le mot de passe MQTT n'est jamais affiché. Lorsque le champ est laissé vide,
Agent conserve le secret déjà enregistré.

DHCP reste administré dans l'onglet **Baux DHCP**. Il n'est pas présenté comme
un plugin tant qu'Agent ne dispose pas d'un véritable plugin d'observation DHCP.

## Cartographier les équipements

La vue Architecture représente chaque équipement dans une cellule de grille.

1. Activer le mode **Déplacer**.
2. Faire glisser un équipement vers la cellule souhaitée.
3. Si la cellule est occupée, les deux équipements échangent leur position.
4. Cliquer sur **Appliquer l'architecture** pour rendre les positions
   persistantes.

Les coordonnées enregistrées restent les cellules logiques `column` et `row`.
Le navigateur calcule seul les coordonnées d'affichage.

## Gérer les services

1. Cliquer sur l'équipement qui héberge le service.
2. Vérifier son hôte ou son adresse IP.
3. Dans **Services associés**, choisir un service ou cliquer sur
   **Ajouter un service**.
4. Renseigner le type, les options affichées pour ce type, l'implémentation, l'activation et la criticité.
5. Enregistrer le brouillon puis appliquer l'architecture.

Un service est rattaché au nœud de l'équipement sélectionné. Un équipement doit
donc avoir une adresse IPv4 ou un nom DNS avant de pouvoir héberger un service.

## Créer ou modifier une liaison

1. Activer le mode **Relier**.
2. Cliquer sur l'équipement source.
3. Cliquer sur l'équipement de destination.
4. Compléter la technologie, le sens, le débit et le libellé dans l'inspecteur.
5. Enregistrer puis appliquer l'architecture.

Cliquer directement sur une ligne existante ouvre le même inspecteur. La source
et la destination peuvent être changées : un équipement peut ainsi être relié
à la box, à un commutateur déterminé, à un point d'accès ou à tout autre
équipement déclaré.

## Gérer les workers et le Wake-on-LAN

L'onglet **Workers** conserve Agent comme source de vérité. Vision affiche :

- l'état `AVAILABLE`, `UNAVAILABLE` ou `WAKING` calculé par Agent ;
- la MAC Wake-on-LAN annoncée par Katsuyu ;
- la provenance et la date du dernier réveil ;
- la dernière connexion et les capacités du worker ;
- la politique WOL effective : activation, broadcast, port et délais.

Lorsque le Wake-on-LAN est activé, qu'une MAC est connue et que le worker est
`UNAVAILABLE`, **Tester le réveil** demande à Agent/Tsunade d'envoyer un seul
Magic Packet. Vision n'envoie jamais elle-même de paquet réseau et ne stocke
aucune copie de la MAC ou de la politique WOL.

## États et erreurs

L'interface distingue :

- Agent ne proposant pas l'administration des plugins ;
- aucun plugin enregistré ;
- erreur de chargement de l'inventaire ;
- configuration refusée par Agent ;
- test réussi, échoué ou impossible.

Une modification refusée laisse le formulaire affiché et présente le message
retourné par Agent.

## Sécurité et validation

- le jeton Agent n'est jamais envoyé au navigateur ;
- toute application complète demande confirmation ;
- une modification réseau conserve l’ancienne connexion jusqu’à confirmation
  ou restauration automatique ;
- Vision ne lit et n'écrit aucun fichier de configuration de plugin ;
- Agent refuse les documents invalides ;
- les écritures sont atomiques et la configuration précédente est restaurée en
  cas d'échec d'application ;
- les secrets MQTT ne transitent jamais vers le navigateur.

## Superviser la synchronisation AdGuard (1.37.0)

Avec Agent 1.46.0, ouvrir **Configuration → Plugins → Synchronisation AdGuard**.
Activer le plugin, régler l’intervalle, le délai API et l’âge maximal du dernier
cycle, enregistrer puis lancer **Tester**. Le service
local est préparé automatiquement au démarrage en production de l’Agent avec
son administration activée ; aucun ajout manuel ni fichier YAML à créer.
Les identifiants restent dans le fichier de synchronisation existant.

Le contrôle est en lecture seule : timer/service, dernier cycle, comparaison
des sections répliquées entre les deux instances. La disponibilité DNS relève
du plugin DNS. La synthèse compagnon
transmet **Synchro AdGuard** à Shizune dans **Services essentiels**. Une mesure
absente, ancienne ou un plugin désactivé reste non vérifié. Le moteur
`adguardhome-sync` et ses accès doivent déjà être installés sur le serveur.
Voir le [guide Agent](https://github.com/cedric-HAOS/Ohana-Agent/blob/main/docs/adguard-sync-supervision.md).

## Surveillance AdGuard (1.38.1)

Avec Agent 1.48.0, le formulaire ne propose plus de nom DNS à tester. Le délai
concerne uniquement les API AdGuard ; le contrôle porte sur le cycle réussi,
sa fraîcheur et les sections répliquées. La disponibilité DNS relève du plugin
DNS. Shizune 0.5.0 affiche l’âge du dernier cycle réussi fourni par Agent.

## Moteur AdGuard (1.38.0)

Avec Agent 1.47.0 et Installer 1.16.0, la fiche **Synchronisation AdGuard**
distingue **Moteur de synchronisation** et **Surveillance activée**.
Renseigner les deux URL, les utilisateurs et les mots de passe, puis choisir
**Enregistrer et vérifier les accès**. Les secrets déjà enregistrés sont masqués ;
un champ vide les conserve. Les accès doivent être modifiés moteur arrêté.
**Activer la synchronisation** valide les deux API avant d’activer le timer ;
**Désactiver la synchronisation** arrête le timer et le cycle. La validation
initiale ne lance aucune synchronisation et n’exige pas encore les réécritures DNS.

Le choix durable du moteur est sauvegardé pour sa restauration par Installer.
Vision ne conserve pas les mots de passe. Les routes `GET/PUT
/api/administration/adguard-sync` et `PUT
/api/administration/adguard-sync/activation` relaient les opérations authentifiées
d’Agent. Voir [le guide Installer](https://github.com/cedric-HAOS/Ohana-Installer/blob/main/docs/AdGuard-Sync.md).

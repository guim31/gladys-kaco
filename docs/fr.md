# KACO blueplanet

Lit un onduleur solaire **KACO blueplanet** sur votre réseau local en
**Modbus TCP (SunSpec)** : production instantanée, du jour et totale,
puissance, tension et intensité des panneaux par tracker MPP, réseau,
température, état de fonctionnement et événements. Sans cloud, sans compte.
En lecture seule : l'intégration n'écrit jamais rien dans l'onduleur.

> Développée sans le matériel, à partir de la table de registres d'un vrai
> blueplanet 8.6 TL3 INT (micrologiciel V5.53) : vos retours sont les
> bienvenus.

## Prérequis

- Un onduleur KACO blueplanet relié à votre réseau en Ethernet (ou en Wi-Fi),
  avec **SunSpec en Modbus TCP** : les gammes blueplanet actuelles (3.0 à
  20.0 TL3, 25 à 165 TL3, NX3, hybrid) le parlent. Les anciens onduleurs sans
  SunSpec (Powador, page `/realtime.csv` seule) ne sont pas pris en charge.
- **Modbus TCP activé** dans l'interface web de l'onduleur (Paramètres →
  Interfaces → Services réseau, parfois sous « Modbus/SunSpec »), port 502.
- Une **adresse IP fixe** pour l'onduleur (réservation DHCP dans votre box).
- L'onduleur n'accepte **qu'un client Modbus à la fois** : arrêtez tout autre
  enregistreur ou domotique qui le lit en Modbus.

## Configuration

1. Ouvrez l'onglet **Configuration** de l'intégration.
2. Saisissez l'**adresse IP** de l'onduleur. Gardez le port **502** et
   l'identifiant d'esclave **1**, sauf derrière une passerelle RS-485 vers
   Modbus TCP.
3. Choisissez l'**intervalle de rafraîchissement** (30 secondes par défaut,
   de 10 secondes à 5 minutes) et la **langue** des textes de l'appareil
   (noms, état, événements).
4. Enregistrez, ouvrez l'onglet **Découverte** et ajoutez l'onduleur.

**Tester la connexion** (sous le formulaire) lit l'onduleur aussitôt et
affiche son modèle, son micrologiciel, ses trackers, sa puissance et son
état, ou la raison pour laquelle il ne peut pas être lu.

## Appareil

Un appareil par onduleur, au nom de son modèle, avec les valeurs qu'il
fournit :

- **Puissance AC** (W), **Production du jour** et **Production totale**
  (kWh) ;
- **Intensité AC** et tension de chaque phase ;
- **Puissance DC**, tension et intensité des panneaux, et les mêmes **par
  tracker MPP** s'il en a deux ou plus ;
- **Température de l'onduleur** ;
- **État de l'onduleur** (En production, En veille, Défaut…) et
  **Événements de l'onduleur** (défaut d'isolement, tension réseau,
  surchauffe…), en texte.

SunSpec fournit le compteur total, pas la production du jour : « Production
du jour » est ce compteur moins sa valeur en début de journée. Installée en journée, elle apparaît le lendemain matin, car une journée
partielle serait fausse ; installée la nuit ou avant le lever du soleil,
aussitôt. L'onduleur reste joignable en Modbus la nuit (il ne
fait que dormir) : la puissance vaut 0 et les autres valeurs gardent leur
dernière valeur de la journée.

## Scènes

Cartes de l'éditeur de scènes (Gladys 5.1 ou plus récent), dans
**Intégrations** :

- **Onduleur KACO : événement ou défaut** (déclencheur) — un nouvel
  événement apparaît, ou l'onduleur passe en défaut. Filtrez sur les
  événements qui vous intéressent ; les actions suivantes disposent de la
  clé de l'événement et de sa description. Un même événement se déclenche
  au plus une fois toutes les 10 minutes. Onduleur en veille ou éteint, seul
  un défaut le déclenche (les signalements de la nuit sont courants).
- **L'onduleur KACO ne répond plus** (déclencheur) — l'onduleur n'a pas
  répondu trois lectures de suite (réseau, alimentation, autre client
  Modbus).
- **L'onduleur KACO répond à nouveau** (déclencheur) — il répond de nouveau.
- **Lire l'onduleur KACO** (action) — le lit tout de suite et transmet aux
  actions suivantes la puissance AC, la production du jour et totale, l'état,
  « en production » et les événements, par exemple pour un message de
  production au coucher du soleil.

## Tableau de bord

Le widget **Onduleur KACO** affiche la production instantanée, du jour et
totale, la température, un graphique de production sur 24 heures et une
liste d'état : état, événements, panneaux, trackers MPP, tensions et
fréquence du réseau, heure de la lecture. Le graphique et les lignes de
détail ont chacun un réglage pour les masquer.

## Limites

- Lecture seule : ni bridage de puissance, ni réglage écrit.
- Un onduleur par installation de l'intégration.
- Sans le matériel, les valeurs ont été vérifiées sur de vraies captures de
  registres, pas sur un onduleur en fonctionnement.

## Dépannage

- **L'onduleur refuse la connexion** : Modbus TCP est désactivé, ou un autre
  port est réglé.
- **L'onduleur a coupé la connexion** : un autre client Modbus est connecté
  (enregistreur, autre domotique).
- **Pas de table SunSpec** : SunSpec est désactivé, ou ce n'est pas un
  onduleur SunSpec.
- Journaux détaillés : journaux de l'intégration dans Gladys, avec
  `LOG_LEVEL=debug`.

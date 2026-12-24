# Mettre Bricothèque en ligne sur o2switch

Procédure complète, de zéro jusqu'au site en ligne avec la mise à jour automatique des données. Remplace partout :

- `USER` par ton identifiant cPanel ;
- `bricotheque.exemple.fr` par ton domaine ou sous-domaine.

Le dossier de l'application sera `/home/USER/bricotheque`. Il est **hors** de `public_html`, pour qu'aucun fichier ne soit téléchargeable directement.

---

## 1. Préparer le domaine et le HTTPS

1. **Sous-domaine (si besoin)** : cPanel › **Sous-domaines** (pas « Domaines supplémentaires »). Crée `bricotheque.exemple.fr`. Garde le dossier racine proposé : il servira seulement au fichier `.htaccess`.
2. **Certificat** : cPanel › **Statut SSL/TLS** › coche le domaine › **Exécuter AutoSSL**. Après un changement DNS, laisse le temps à la propagation DNS et au certificat avant de chercher plus loin.

## 2. Créer la base de données

cPanel › **Bases de données MySQL** :

1. **Nouvelle base** : `USER_bricotheque`.
2. **Nouvel utilisateur** : `USER_briquo`, avec un mot de passe long, généré par le bouton « Générateur ». Note-le, il ira dans `.env`.
3. **Ajouter l'utilisateur à la base** : **TOUS LES PRIVILÈGES**.

L'hôte est `localhost` et le port `3306`.

## 3. Créer l'adresse d'envoi des e-mails

1. cPanel › **Comptes de messagerie** › crée `ne-pas-repondre@exemple.fr`, avec un mot de passe long composé **uniquement de lettres et de chiffres** (24 caractères ou plus) : les caractères comme `$`, `#` ou `"` sont mal lus dans `.env` et provoquent l'erreur « 535 Incorrect authentication data ».
2. Dans la ligne du compte, ouvre **Connect Devices** pour noter le **serveur SMTP sortant**, le port **465** (SSL) et l'identifiant (l'adresse complète).
3. cPanel › **Délivrabilité des e-mails** › pour le domaine, clique sur **Réparer** si SPF ou DKIM ne sont pas « Valide ». Sans cela, les e-mails de confirmation risquent d'arriver en indésirables (règle Opquast 217).

## 4. Préparer l'archive sur le Mac

Dans le dossier du projet :

```bash
npm run package
```

La commande produit `bricotheque-build.zip`, d'environ 1 Mo :

- build de production ;
- dossier `tmp/` vide ;
- droits 755 sur les dossiers et 644 sur les fichiers ;
- ni `node_modules`, ni `.env`, ni fichiers `._`.

Le script copie le build sur le disque interne du Mac avant de corriger les droits : sur le disque externe (exFAT), `chmod` n'a aucun effet et l'archive provoquerait des erreurs 403.

## 5. Envoyer l'application

1. cPanel › **Gestionnaire de fichiers** › dans `/home/USER`, crée le dossier `bricotheque`.
2. Entre dans `bricotheque` › **Charger** › envoie `bricotheque-build.zip`.
3. Clic droit sur l'archive › **Extraire** dans `/home/USER/bricotheque`, puis supprime l'archive.

On doit voir directement `ace.js`, `bin/`, `app/`, `public/`, `package.json`, `tmp/`… et non un sous-dossier `build/`.

## 6. Créer l'application Node.js

cPanel › **Setup Node.js App** › **Create Application** :

| Champ                    | Valeur                                                                     |
| ------------------------ | -------------------------------------------------------------------------- |
| Node.js version          | **24** (le projet exige Node ≥ 24 ; s'il n'est pas proposé, voir plus bas) |
| Application mode         | **Production**                                                             |
| Application root         | `bricotheque`                                                              |
| Application URL          | `bricotheque.exemple.fr` (racine du domaine)                               |
| Application startup file | `server.cjs`                                                               |

Clique sur **Create**. En haut de la page de l'application, cPanel affiche une commande du type :

```bash
source /home/USER/nodevenv/bricotheque/24/bin/activate && cd /home/USER/bricotheque
```

**Copie-la** : elle sert aux étapes 7 à 12. Elle met la bonne version de Node dans le terminal.

> Si **Node 24 n'apparaît pas** dans la liste, ne choisis pas une version plus ancienne : AdonisJS 7 ne démarrera pas. Demande au support o2switch si Node 24 peut être activé, puis préviens-moi.

## 7. Installer les dépendances

cPanel › **Terminal**, puis colle la commande copiée et lance l'installation :

```bash
source /home/USER/nodevenv/bricotheque/24/bin/activate && cd /home/USER/bricotheque
npm ci --omit=dev
```

N'utilise pas le bouton « Run NPM Install » : il installe aussi les outils de développement, inutiles en ligne.

## 8. Créer le fichier `.env`

Toujours dans le Terminal, génère d'abord une clé secrète :

```bash
node ace generate:key --show
```

Puis, dans le Gestionnaire de fichiers, crée `/home/USER/bricotheque/.env` avec ce contenu (sans espace autour des `=`, et une valeur contenant des caractères spéciaux entre guillemets) :

```ini
TZ=Europe/Paris
PORT=3333
HOST=127.0.0.1
NODE_ENV=production
LOG_LEVEL=info
APP_KEY=la_cle_generee_juste_avant
APP_URL=https://bricotheque.exemple.fr

LEGAL_PUBLISHER="Ton nom"
CONTACT_EMAIL=contact@exemple.fr
CONTACT_ISSUES_URL=https://github.com/ton-compte/ton-depot/issues

SESSION_DRIVER=cookie

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=USER_briquo
DB_PASSWORD="le_mot_de_passe_de_la_base"
DB_DATABASE=USER_bricotheque

LIMITER_STORE=database

BRICKSET_API_KEY="ta_cle_brickset"
BRICKSET_DAILY_LIMIT=100
BRICKSET_IMAGES_DAILY_LIMIT=20
DEEPL_API_KEY="ta_cle_deepl:fx"
DEEPL_SETS_PER_NIGHT=20
REBRICKABLE_API_KEY="ta_cle_rebrickable"

MAIL_MAILER=smtp
MAIL_FROM_NAME=Bricothèque
MAIL_FROM_ADDRESS=ne-pas-repondre@exemple.fr
SMTP_HOST=le_serveur_smtp_note_a_l_etape_3
SMTP_PORT=465
SMTP_USERNAME=ne-pas-repondre@exemple.fr
SMTP_PASSWORD="le_mot_de_passe_de_la_boite"
```

Puis protège-le :

```bash
chmod 600 .env
```

`PORT` et `HOST` sont remplacés par Passenger au démarrage, mais les commandes `node ace` en ont besoin. Ne mets jamais ce fichier dans Git.

## 9. Créer les tables

```bash
node ace migration:run --force
```

`--force` est obligatoire en production.

## 10. Importer le catalogue

```bash
node ace import:rebrickable
node ace import:brickset
```

- **Rebrickable** : 1 à 3 minutes. Les fichiers sont téléchargés dans `tmp/rebrickable`.
- **Brickset** : un passage complet utilise environ **98 appels**. Depuis novembre 2026, tous les appels comptent dans les 100 autorisés par jour, et 20 sont gardés pour les photos supplémentaires des sets (`BRICKSET_IMAGES_DAILY_LIMIT`). L'import s'arrête donc vers 78 appels et reprend automatiquement la nuit suivante, grâce au cron de l'étape 12.

## 11. Démarrer le site et créer ton compte administrateur

1. **Setup Node.js App** › ton application › **Restart**.
2. Ouvre `https://bricotheque.exemple.fr`. Le site doit s'afficher en HTTPS.
3. Inscris-toi sur le site et clique sur le lien reçu par e-mail. Si l'e-mail n'arrive pas, vérifie les indésirables et l'étape 3.
4. Dans le Terminal (environnement activé, comme à l'étape 7) :

   ```bash
   node ace user:make-admin ton@adresse.fr
   ```

5. Recharge le site : « Administration » apparaît dans ton menu de compte.

## 12. Programmer les tâches automatiques (cron)

cPanel › **Tâches Cron** › ajoute deux tâches. Remplace le chemin `nodevenv` par celui de l'étape 6.

**Mises à jour demandées avec le bouton**, à lancer chaque minute (réglage « Une fois par minute ») :

```
source /home/USER/nodevenv/bricotheque/24/bin/activate && cd /home/USER/bricotheque && node ace jobs:work >> tmp/jobs.log 2>&1
```

**Mise à jour automatique de la nuit**, tous les jours à 3 h 30. Une fois par semaine, elle commence par une sauvegarde de la base. Elle envoie ensuite les alertes wishlist par e-mail aux membres qui les ont activées, vérifie un lot de 5 000 images (les cassées apparaissent dans Administration › Images manquantes), puis récupère les photos supplémentaires des sets les plus collectionnés et traduit 20 descriptions avec DeepL (si `DEEPL_API_KEY` est remplie) :

```
source /home/USER/nodevenv/bricotheque/24/bin/activate && cd /home/USER/bricotheque && node ace sync:all >> tmp/sync.log 2>&1
```

Si o2switch refuse la fréquence d'une minute, mets « toutes les 5 minutes » (`*/5`). Le bouton fonctionnera pareil, avec un démarrage un peu plus lent.

## 13. Forcer le HTTPS et choisir avec ou sans `www`

Ajoute ces lignes **tout en haut** du fichier `.htaccess` du dossier racine du domaine (celui de l'étape 1, où cPanel a écrit les lignes `PassengerAppRoot`) :

```apache
RewriteEngine On
# HTTPS partout (Opquast 197)
RewriteCond %{HTTPS} off
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
# Adresse sans www (Opquast 218)
RewriteCond %{HTTP_HOST} ^www\.(.+)$ [NC]
RewriteRule ^ https://%1%{REQUEST_URI} [L,R=301]
```

Ne supprime pas les lignes `Passenger…` écrites par cPanel.

## 14. Vérifier

- [ ] `http://…` et `https://www.…` redirigent vers `https://bricotheque.exemple.fr`.
- [ ] Inscription → e-mail reçu → compte activé.
- [ ] Les mentions légales affichent ton nom et ton contact, et plus « à compléter ».
- [ ] Le **bouton de mise à jour** fonctionne :
  1. `/admin/mises-a-jour` › **Mettre à jour les LEGO** : l'état passe à « En attente » ;
  2. au plus tard une minute après (cinq si cron toutes les 5 minutes), il passe à « En cours » avec l'étape et la barre ;
  3. au bout de 2 à 5 minutes : « Terminée », notification, liste des nouveautés et historique mis à jour ;
  4. s'il reste « En attente », regarde `tmp/jobs.log` dans le Gestionnaire de fichiers : en général, c'est le chemin `nodevenv` du cron qui est faux.
- [ ] Sur ton Mac, `A11Y_BASE_URL=https://bricotheque.exemple.fr npm run test:a11y` ne signale aucune erreur.

## Photos supplémentaires des sets

Brickset fournit plusieurs photos par set, mais chaque set coûte un appel du quota quotidien. Elles sont donc récupérées petit à petit, au plus `BRICKSET_IMAGES_DAILY_LIMIT` sets par jour (20 par défaut) :

- à la première visite de la fiche d'un set, puis gardées en base et rafraîchies tous les 90 jours ;
- la nuit, pour la moitié de ce budget, en commençant par les sets les plus présents dans les collections.

Un set n'est demandé que si Brickset annonce des photos pour lui : ce nombre arrive avec l'import de nuit, il faut donc une passe complète de l'import Brickset avant que les premières photos apparaissent. Si Brickset répond par une erreur (quota atteint), les demandes s'arrêtent une heure ; la fiche s'affiche normalement, avec la seule image principale.

## Sauvegardes de la base

Une fois par semaine, la tâche de nuit `sync:all` exporte toute la base dans `/home/USER/bricotheque/storage/backups` (fichiers `bricotheque-AAAA-MM-JJ-HHMM.sql.gz`, les 4 derniers sont gardés). Ce dossier est hors de `public_html` et n'est jamais écrasé par une mise à jour.

- **Sauvegarde à la main** : `node ace db:backup` dans le Terminal (environnement activé).
- **Restaurer** : cPanel › **phpMyAdmin** › base `USER_bricotheque` › **Importer** › le fichier `.sql.gz` › **Importer**, puis **Setup Node.js App** › **Restart**.

## Mettre à jour le site plus tard

1. Sur le Mac : `npm run package`.
2. Gestionnaire de fichiers : envoie et **extrais** l'archive dans `/home/USER/bricotheque` en écrasant les fichiers. `.env` et `tmp/` ne sont pas dans l'archive, ils sont conservés.
3. Terminal (environnement activé) :

   ```bash
   npm ci --omit=dev
   node ace migration:run --force
   ```

4. **Setup Node.js App** › **Restart**.

## En cas de problème

Commence par **Administration › Santé du site** : elle indique si la tâche cron passe, la date des dernières mises à jour, la taille de la base, et affiche la fin de `tmp/jobs.log` et `tmp/sync.log`. Elle permet aussi de s'envoyer un e-mail de test et de vérifier le quota Brickset.

| Symptôme                                          | Piste                                                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Erreur 503 / « Incomplete response »              | Le site n'a pas démarré : `stderr.log` dans `/home/USER/bricotheque`. Souvent une variable manquante dans `.env`.         |
| « Oups, une erreur est survenue » à l'inscription | Envoi d'e-mail en échec. Teste la connexion SMTP (commande ci-dessous) ; `535` = mot de passe de la boîte mal lu.         |
| Erreur 403                                        | Droits de fichiers : refais l'archive avec `npm run package`, ne zippe jamais le dossier à la main sur le disque externe. |
| Liens de partage en `http://`                     | Le HTTPS n'est pas forcé (étape 13).                                                                                      |
| Le bouton reste « En attente »                    | Le cron ne tourne pas : vérifie la commande de l'étape 12 et `tmp/jobs.log`.                                              |
| Une mise à jour tombe en « Erreur »               | Le message d'erreur est affiché sur la page ; le détail est dans `tmp/jobs.log` ou `tmp/sync.log`.                        |

Test de la connexion SMTP (Terminal, environnement activé) :

```bash
node --env-file=.env -e "require('nodemailer').createTransport({host:process.env.SMTP_HOST,port:+process.env.SMTP_PORT,secure:true,auth:{user:process.env.SMTP_USERNAME,pass:process.env.SMTP_PASSWORD}}).verify().then(()=>console.log('SMTP OK'),e=>console.error('SMTP KO:',e.message))"
```

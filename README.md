# LAB 7 — Authentification et autorisation avec JWT

Node.js, Express, MySQL, bcrypt et rôles USER/ADMIN.

Ce projet prolonge le LAB 6 : les produits et catégories sont conservés en MySQL. L’accès est désormais contrôlé par un JWT et deux middlewares : `authenticate` identifie l’utilisateur, `authorize` vérifie ses droits.

## Installation sous Windows

Prérequis : Node.js 22 ou supérieur, MySQL 8.4, MySQL Workbench et Git. Aucun Docker ou WSL n’est nécessaire.

Dans PowerShell :

```powershell
git clone https://github.com/medfree2/lab7-node-jwt.git
cd lab7-node-jwt
npm ci
Copy-Item .env.example .env
```

Dans Workbench, exécuter dans cet ordre :

1. `sql/create_database.sql` : base, produits et catégories.
2. `sql/create_users.sql` : utilisateurs avec rôle USER par défaut.
3. `sql/seed_data.sql` : uniquement sur une base vide, une seule fois. Si la base du LAB 6 existe déjà, conserver ses données et ne pas réexécuter ce dernier script.

Créer un utilisateur MySQL local dédié avec SELECT, INSERT, UPDATE et DELETE sur `lab_product.*`, puis renseigner les paramètres DB dans `.env`. Ne pas utiliser le compte administrateur MySQL pour exécuter l’API.

Générer une clé aléatoire :

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Copier le résultat dans `JWT_SECRET` de `.env`, sans guillemets. Ce secret n’a aucune valeur par défaut et doit faire au moins 32 octets. Garder `JWT_EXPIRES_IN=1h`. Ne jamais publier `.env`.

```powershell
npm start
```

- Interface de démonstration : **http://localhost:3007/demo**
- Documentation Swagger : **http://localhost:3007/api-docs/**
- Spécification : **http://localhost:3007/api-docs.json**

Le serveur vérifie MySQL au démarrage. Adapter `DB_PORT` si votre installation n’utilise pas 3306. Le port de l’API est configurable via `PORT`.

## Démonstration pas à pas

L’interface `/demo` envoie de vraies requêtes HTTP à l’API. Les résultats ne sont pas simulés. Les identifiants préremplis sont des exemples locaux et ne correspondent à aucun compte externe.

1. Cliquer sur **Mon profil** avant connexion : 401.
2. Cliquer sur **Inscription** : 201, compte USER.
3. Cliquer sur **Connexion** : 200, JWT reçu et conservé en mémoire.
4. Cliquer sur **Mon profil** : 200, sans mot de passe.
5. Cliquer sur **Créer un produit** : 403 avec USER.
6. Cliquer sur **Renouveler le token** : 200 si le JWT est encore valide.

Pour tester ADMIN, promouvoir uniquement un compte de votre base de laboratoire depuis Workbench :

```sql
UPDATE lab_product.users SET role = 'ADMIN' WHERE username = 'demo7';
```

Ou, avec un utilisateur SQL disposant du droit UPDATE sur `users` :

```powershell
node scripts/promote-user.cjs demo7
```

Se reconnecter pour obtenir un JWT portant le nouveau rôle. La création de produit retourne alors 201. L’inscription publique refuse un champ `role` fourni par le client : personne ne peut s’inscrire directement comme ADMIN.

## Routes et droits

| Méthode | Route | Accès | Réponse attendue |
|---|---|---|---|
| POST | `/api/auth/register` | Public | 201, 400 ou 409 |
| POST | `/api/auth/login` | Public | 200 avec JWT, ou 401 |
| GET | `/api/auth/me` | Connecté | 200 avec profil sûr |
| POST | `/api/auth/refresh` | JWT encore valide | 200 avec nouveau JWT |
| DELETE | `/api/auth/me` | Connecté | 204 sans corps |
| GET | `/api/products`, `/api/products/:id`, `/api/products/search` | USER ou ADMIN | 200 |
| POST, PUT, DELETE | Routes produits du LAB 6 | ADMIN | 201, 200 ou 204 |
| GET | Routes catégories | USER ou ADMIN | 200 |
| POST, PUT, DELETE | Routes catégories | ADMIN | Selon CRUD du LAB 6 |

En-tête requis pour les routes protégées :

```http
Authorization: Bearer <token>
```

Corps d’inscription :

```json
{"username":"etudiant7","email":"etudiant7@example.test","password":"Exemple-Lab7!2026"}
```

Corps de connexion :

```json
{"email":"etudiant7@example.test","password":"Exemple-Lab7!2026"}
```

## Fonctionnement à expliquer au professeur

1. Le contrôleur reçoit les données et la validation contrôle leur forme.
2. L’inscription hache le mot de passe avec `bcrypt.hash(password, 10)` et insère un USER via des paramètres SQL `?`.
3. La connexion cherche l’utilisateur, puis appelle `bcrypt.compare`.
4. Si les identifiants sont corrects, `jwt.sign` produit un JWT HS256 contenant `id`, `role`, `iat`, `exp`, `iss`, `aud` et `jti`. Aucun mot de passe n’y figure.
5. À chaque requête protégée, `jwt.verify` contrôle signature, algorithme, émetteur, destinataire et expiration.
6. Le compte est relu en base. Son rôle actuel détermine les permissions : un ancien token ADMIN ne conserve pas ce privilège après rétrogradation SQL.
7. `authorize('ADMIN')` protège les écritures ; `next()` poursuit uniquement si les contrôles réussissent.

Un JWT signé n’est pas un coffre chiffré : son contenu est lisible. bcrypt est un hachage à sens unique ; deux hachages d’un même mot de passe diffèrent grâce au sel. La validation refuse les mots de passe dépassant 72 octets UTF-8, limite de bcrypt.

## Codes d’erreur et choix pédagogiques

- **400** : validation invalide ; les réponses d’authentification n’exposent pas les valeurs des mots de passe.
- **401** : token absent ou mal formé, identifiants incorrects, compte supprimé.
- **403** : rôle insuffisant ; token invalide ou expiré, pour reproduire le middleware présenté dans le support LAB 7.
- **409** : e-mail ou nom d’utilisateur déjà utilisé.
- **429** : limite des tentatives atteinte.
- **500** : erreur interne, sans détail SQL exposé.

La convention usuelle d’une API Bearer associe plutôt un token invalide à 401. Ici, le choix 403 est conservé pour rester cohérent avec le code étudié dans le lab.

Le projet conserve CommonJS (`require`) du LAB 6 ; le support LAB 7 montre ES Modules (`import`). Les responsabilités et comportements sont les mêmes. Swagger et l’interface `/demo` sont des compléments de démonstration.

## Exercices complémentaires réalisés

- **Renouvellement** : `/refresh` vérifie un JWT encore valide et émet un nouveau JWT avec un identifiant distinct. Ce mécanisme pédagogique n’est pas un système de refresh tokens séparés avec rotation. L’ancien JWT reste utilisable jusqu’à expiration tant que le compte existe.
- **Suppression du compte** : `/me` supprime uniquement le compte authentifié. La relecture du compte en base bloque ensuite ses anciens JWT.
- **Journalisation** : chaque échec de login pour identifiants incorrects produit un événement `login_failed` horodaté, sans mot de passe, token ou e-mail. Les refus de validation ou de limitation sont traités avant le login.

Le service ne crée pas de session HTTP. Il consulte néanmoins MySQL à chaque accès pour vérifier l’existence du compte et ses droits actuels. Effacer le token du navigateur ne révoque pas sa signature.

## Sécurité

Secret obligatoire hors Git, algorithme HS256 imposé à la vérification, expiration, validation des entrées, requêtes paramétrées, rôles contrôlés côté serveur, Helmet, CORS limité par `CORS_ORIGINS` et limitation des routes d’authentification. Par défaut : 30 requêtes par IP sur 15 minutes pour l’ensemble de `/api/auth`. Les origines CORS ne remplacent pas l’authentification. Utiliser HTTPS lors d’un déploiement réel. La documentation et la démonstration sont publiques pour ce laboratoire.

## Organisation

| Chemin | Responsabilité |
|---|---|
| `src/config` | Pool MySQL et configuration JWT |
| `src/routes/authRoutes.js` | Inscription, connexion, profil, refresh, suppression |
| `src/services/authService.js` | Hachage, émission et vérification des JWT |
| `src/repositories/userRepository.js` | Requêtes SQL utilisateurs |
| `src/middlewares/auth.js` | Authentification et autorisation |
| `src/middlewares/authValidation.js` | Validation sans fuite de mot de passe |
| `src/controllers`, `src/services`, `src/repositories` | CRUD produits et catégories repris du LAB 6 |
| `public` | Interface de démonstration HTTP réelle |
| `sql`, `docs`, `postman`, `test` | Schéma, documentation et vérification |

## Tests

```powershell
npm test
npm run test:integration
```

Les tests unitaires ne nécessitent pas MySQL. Les tests d’intégration exigent une base préparée et `.env` renseigné ; ils créent puis nettoient uniquement leurs propres comptes et produits. Ne pas les lancer sur une base de production.

**Résultats observés : 4 tests unitaires réussis ; 14 scénarios d’intégration réussis sur MySQL 8.4.0.** Le lanceur Node affiche 15 tests pour l’intégration, car il compte aussi le test parent. Vérifications : bcrypt, doublons, refus d’élévation ADMIN, mauvais identifiants, profil sans secret, accès USER, CRUD ADMIN, tokens modifiés/expirés/mauvais algorithme, changement de rôle, refresh, validation, suppression et limitation 429.

Importer `postman/Lab7.postman_collection.json` et exécuter ses 12 requêtes dans l’ordre. Le compte a un nom unique généré automatiquement ; le token est mémorisé, puis le compte est supprimé. Le scénario ADMIN se teste séparément avec la promotion SQL expliquée ci-dessus.

## Captures après exécution

Huit captures natives prises après exécution des tests et démarrage réel de l’API sur MySQL 8.4. Les codes HTTP sont vérifiés avant chaque prise de vue. Environnement Linux dans GitHub Actions ; ces images ne proviennent pas du poste Windows.

[Exécution validée](https://github.com/medfree2/lab7-node-jwt/actions/runs/47237097170) · commit `3337f91425f3cfe49ba8fe1395ea555bde3e3229` · [réponses HTTP](docs/preuves-captures/reponses-http.json) · [tests unitaires](docs/preuves-captures/unitaires.xml) · [tests d’intégration MySQL](docs/preuves-captures/integration.xml).

Les écrans proviennent de l’interface `/demo` existante. Le JWT reste masqué par cette interface. Le compte est jetable et sa promotion ADMIN est limitée à la base MySQL de démonstration de cette exécution. Aucun token ni mot de passe n’est publié dans les preuves.

### Profil sans token refusé — HTTP 401

![Profil sans token refusé](docs/captures/lab7-01.jpg)

### Inscription avec rôle USER — HTTP 201

![Inscription avec rôle USER](docs/captures/lab7-02.jpg)

### Connexion et JWT masqué — HTTP 200

![Connexion et JWT masqué](docs/captures/lab7-03.jpg)

### Profil USER authentifié — HTTP 200

![Profil USER authentifié](docs/captures/lab7-04.jpg)

### Création refusée au rôle USER — HTTP 403

![Création refusée au rôle USER](docs/captures/lab7-05.jpg)

### Renouvellement du JWT — HTTP 200

![Renouvellement du JWT](docs/captures/lab7-06.jpg)

### Connexion après promotion ADMIN de démonstration — HTTP 200

![Connexion après promotion ADMIN de démonstration](docs/captures/lab7-07.jpg)

### Création autorisée au rôle ADMIN — HTTP 201

![Création autorisée au rôle ADMIN](docs/captures/lab7-08.jpg)

Le workflow commenté `.github/workflows/captures.yml` permet de reproduire la vérification. Les [empreintes des images](docs/preuves-captures/execution.json) identifient les fichiers publiés.

## Références

- [Support LAB 7](https://mliaedu.toubkalit.com/student/courses/53/labs/508)
- [Documentation jsonwebtoken](https://github.com/auth0/node-jsonwebtoken)
- [Documentation bcrypt](https://github.com/kelektiv/node.bcrypt.js)

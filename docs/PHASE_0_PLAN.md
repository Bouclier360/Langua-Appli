# LinguaLife AI — Plan de Phase 0

**Statut :** proposition en attente de validation du propriétaire. Aucun code applicatif n'a été écrit.
**Date :** 4 décembre 2026
**Document source :** `docs/SPEC.md` v3.0 (lu en entier, sections 1 à 122)
**Objectif de la Phase 1 demandé par le propriétaire :** une conversation vocale en anglais qui fonctionne sur mobile.

---

## Table des matières

0. [Méthode et limites de vérification](#0-méthode-et-limites-de-vérification)
1. [Synthèse des exigences, contradictions et ambiguïtés](#1-synthèse-des-exigences-contradictions-et-ambiguïtés)
2. [Architecture technique et structure du monorepo](#2-architecture-technique-et-structure-du-monorepo)
3. [Fournisseurs d'IA recommandés et coûts estimés](#3-fournisseurs-dia-recommandés-et-coûts-estimés)
4. [Décisions à prendre par le propriétaire](#4-décisions-à-prendre-par-le-propriétaire)
5. [Backlog priorisé de la Phase 1](#5-backlog-priorisé-de-la-phase-1)
6. [Annexe : sources](#6-annexe--sources)

---

## 0. Méthode et limites de vérification

- La spécification a été lue en entier. Les références `§n` renvoient à ses sections.
- Les prix et les capacités des fournisseurs viennent de **recherches web limitées aux domaines officiels** (openai.com, developers.openai.com, ai.google.dev, cloud.google.com, azure.microsoft.com, elevenlabs.io, deepgram.com, docs.replit.com, docs.livekit.io, docs.expo.dev). Les prix Claude viennent de la documentation Anthropic à jour (novembre 2026).
- **Limite :** cette session cloud ne pouvait pas ouvrir directement les pages des fournisseurs (`developers.openai.com`, `ai.google.dev` et `docs.replit.com` sont bloqués par sa politique réseau). Les chiffres viennent donc des extraits que le moteur de recherche indexe pour ces pages officielles. Quand les sources se contredisaient, je l'indique. **Tous les prix doivent être reconfirmés** sur les pages officielles avant d'engager un budget. Cette vérification fera partie du `PROVIDER_ELIGIBILITY_MATRIX.md` (exigé par §117).
- Tous les prix sont en **USD, hors taxes**. Les coûts par minute sont des **estimations calculées**, pas des mesures. Les vraies valeurs seront mesurées pendant la Phase 1, comme l'exige §12 (« Measure response latency and report actual performance »).

---

## 1. Synthèse des exigences, contradictions et ambiguïtés

### 1.1 Synthèse des exigences

**Vision.** Une seule plateforme technique porte deux produits vendus séparément :

| Produit                        | Promesse                                                   | Cœur fonctionnel                                                                                                                                                  |
| ------------------------------ | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **LinguaLife Speak**           | Immersion linguistique conversationnelle (anglais d'abord) | Conversation libre vocale (Free Talk), correction douce, English Rescue, vocabulaire, prononciation, expériences Adulte, Enfants/Ados et Famille                  |
| **LinguaLife Academy**         | « Your content. Your professor. Your future. »             | Le contenu importé (PDF, etc.) devient un cours interactif donné par un professeur IA vocal. RAG avec citations, certifications, examens blancs, examinateur oral |
| **Character Studio** (partagé) | Compagnons et professeurs personnalisés                    | Personnages fictifs, voix standard, puis jumeaux numériques d'adultes consentants (Phase 8 seulement)                                                             |

**Socle partagé (§3) :** authentification, comptes, tenants, base de données, orchestration IA, voix, personnages, avatars, RAG, documents, mémoire, sécurité, confidentialité, facturation, droits d'accès (entitlements), suivi d'usage et de coûts, notifications, administration.

**Séparé par produit :** onboarding, navigation, interface, objectifs, plans d'abonnement, quotas, progression, analytique, identité marketing.

**Principes non négociables (§5)** à garder en tête pour toute la conception :

- Voix d'abord, texte toujours disponible.
- Indépendance vis-à-vis des fournisseurs IA.
- Confidentialité, sécurité et sécurité des enfants dès la conception.
- Aucune métrique inventée, aucun mémoire inventée, aucune citation inventée.
- Pas de dépendance émotionnelle.
- Identité IA transparente.
- Optimisation des coûts.
- Pas de complexité inutile.

**Exigences voix temps réel (§12)**, qui sont le cœur de la Phase 1 :

- Audio bidirectionnel avec détection d'activité vocale (VAD) et tour de parole naturel.
- Mains libres **et** appui-pour-parler (push-to-talk).
- L'utilisateur peut interrompre l'IA, qui coupe alors son audio.
- Tolérance aux hésitations, surtout pour les débutants et les enfants.
- Coupure du micro, choix de la sortie audio, Bluetooth.
- Sous-titres et transcription en option.
- Réécoute de la réponse IA.
- Reconnexion automatique et repli texte.
- Le micro ne s'active jamais hors d'une session lancée explicitement, et un indicateur d'enregistrement est toujours visible.
- Gestion des interruptions audio du système d'exploitation.
- La latence est mesurée.

**Pile imposée (§91) :**

- Mobile et web : React Native, Expo, TypeScript, Expo Router.
- Serveur : Node.js et TypeScript, en monolithe modulaire (pas de microservices).
- Données : PostgreSQL avec un ORM typé et pgvector. Stockage objet privé compatible S3.
- Outillage : GitHub comme source de vérité, Replit pour l'exécution et l'hébergement, Expo/EAS pour les builds mobiles.

**Feuille de route (§103–113) :**

- Phase 0 : fondation (ce document).
- Phase 1 : socle partagé avec une session conversationnelle de bout en bout.
- Phase 2 : MVP Speak.
- Phase 3 : MVP Academy.
- Phase 4 : intelligence d'apprentissage.
- Phase 5 : certifications.
- Phase 6 : Character Studio.
- Phase 7 : immersion avancée.
- Phase 8 : jumeaux numériques.
- Phase 9 : lancement commercial.
- Phase 10 : expansion.

### 1.2 Contradictions identifiées

La spec demande (§103) de trancher les contradictions en faveur de la sécurité, de la fiabilité, de la maintenabilité, de la portabilité et du coût. Chaque contradiction ci-dessous a une **résolution proposée** ; celles qui demandent votre arbitrage renvoient à une décision de la section 4.

| #       | Contradiction                                                                                                                                                                                                                                                                                                                                                                                                  | Références         | Résolution proposée                                                                                                                                                                                                                                                                                                                                                |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **C1**  | La Phase 1 de la spec est très large : tenants, profils famille, droits d'accès, RAG, coûts, sécurité… Votre objectif est plus étroit : une conversation vocale anglaise sur mobile. §122 demande aussi de _prioriser_ « le moteur conversationnel et une expérience vocale mobile réellement fonctionnelle ».                                                                                                 | §104, §122         | Faire une **tranche verticale** : le socle est créé au minimum (schéma multi-tenant, profils, droits d'accès, plafonds de coût), mais seul le parcours vocal Speak est livré. Le RAG documentaire part en Phase 3. Les profils famille existent dans le schéma, mais leur interface arrive en Phase 2. → **D1**                                                    |
| **C2**  | La spec suggère une trentaine de packages dans le monorepo, mais impose aussi « monolithe modulaire », « pas de complexité inutile » et « pas de microservices ».                                                                                                                                                                                                                                              | §92, §91, §5.21    | Démarrer avec **environ 7 packages**. Les autres domaines (academy, assessment, etc.) sont d'abord des **modules internes** de `services/api`. On les extrait en packages seulement quand un deuxième consommateur existe. La spec l'autorise (« Adjust structure only when justified by maintainability »).                                                       |
| **C3**  | L'indépendance des fournisseurs (§13) se heurte à la voix speech-to-speech native. Le VAD, l'interruption et les voix appartiennent au fournisseur, et les voix personnalisées (ElevenLabs) ne passent pas dans les API speech-to-speech d'OpenAI ou de Google. La spec le reconnaît elle-même en §35.                                                                                                         | §13, §35           | L'abstraction se fait **au niveau de la session vocale** (une interface `VoiceSessionProvider`), pas au niveau du flux audio. On prévoit deux architectures vocales : **(a)** speech-to-speech natif en Phase 1, et **(b)** une chaîne STT → LLM → TTS pour les voix personnalisées et les personnages à partir de la Phase 6.                                     |
| **C4**  | « Ne pas conserver l'audio brut par défaut » se heurte à la réécoute audio de l'IA, à la relecture de conversation (Conversation Replay) et aux preuves de prononciation.                                                                                                                                                                                                                                      | §12, §30, §70, §85 | La réécoute se limite à la **mémoire du téléphone pendant la session**. Le Conversation Replay utilise la **transcription texte**, conservée seulement si l'utilisateur l'accepte. Les preuves de prononciation stockent des **scores**, pas l'audio. → **D12**                                                                                                    |
| **C5**  | La spec vise des enfants (expérience Enfants/Ados, usage familial privé au départ), mais les fournisseurs restreignent l'âge. OpenAI exige au moins 13 ans avec permission parentale avant 18 ans, et ses consignes API déconseillent de traiter les données d'enfants de moins de 13 ans sans zero data retention. Les conditions Google pour l'API Gemini restreignent les mineurs, à revérifier (voir 3.5). | §20, §86, §117     | **En Phase 1, seuls les profils adultes sont activés** ; les profils enfants sont bloqués par un feature flag. Les fonctions enfants arrivent seulement après la matrice d'éligibilité et une revue de sécurité enfants, comme l'exige §86. → **D7**                                                                                                               |
| **C6**  | « Multi-tenant SaaS commercial dès le début » se heurte à « usage familial privé au départ » et « pas de complexité inutile ».                                                                                                                                                                                                                                                                                 | §74, §1, §5        | Le **modèle de données** est multi-tenant dès la Phase 1 (`tenant_id` partout, contrôles d'accès côté serveur). En revanche, l'**interface** d'administration des tenants, la facturation et les offres commerciales ne sont pas construites (§112 : « l'architecture des droits d'accès doit exister dès la Phase 1, même si le paiement est activé plus tard »). |
| **C7**  | Les exigences de **mesure linguistique** se heurtent à la reconnaissance vocale. Les moteurs de transcription ont tendance à **normaliser** les fautes : « I goed » peut devenir « I went ». La détection d'erreurs (§23) et le profil linguistique (Language DNA, §27) reposent pourtant sur la transcription, et §26 interdit de confondre erreur de reconnaissance et erreur de l'apprenant.                | §23, §26, §27      | En Phase 1, les corrections viennent **du modèle vocal, qui entend l'audio**. L'analyse asynchrone des transcriptions (Phase 2+) doit afficher le niveau de confiance, et un **spike de mesure** vérifiera si la transcription fidèle (verbatim) préserve les fautes (backlog E0). Aucune statistique d'erreur n'est publiée tant que ce point n'est pas validé.   |
| **C8**  | Le mode de prévisualisation Expo de Replit repose sur **Expo Go**, alors que la voix WebRTC native (react-native-webrtc, LiveKit) **ne tourne pas dans Expo Go**. Il faut un _development build_, ce que la doc LiveKit/Expo confirme.                                                                                                                                                                         | §81, §6, §119      | Replit **héberge le serveur** (API, base de données, émission des jetons). L'application mobile est compilée avec **EAS Build** en _development build_ et testée sur de vrais téléphones. Le web (Expo Web) peut être servi depuis Replit.                                                                                                                         |
| **C9**  | La spec demande 43 documents (§120) mais interdit de décrire comme opérationnel ce qui n'existe pas.                                                                                                                                                                                                                                                                                                           | §120, §118         | Les documents sont créés **au fil des phases**, quand leur contenu est réel. La liste de la Phase 1 est dans le backlog (E1).                                                                                                                                                                                                                                      |
| **C10** | La spec liste plus de 22 modules adultes et 25 modes de conversation, mais dit aussi « Free Talk est le mode par défaut, ne pas forcer de leçons ».                                                                                                                                                                                                                                                            | §18, §30           | Un mode est un **préréglage de configuration** du même moteur (consigne, style, niveau de correction). Ce n'est pas un écran ni un bot séparé (§33 : « Do not create independently hard-coded chatbots »). En Phase 1, seul **Free Talk** est livré.                                                                                                               |
| **C11** | §122 dit de commencer par une matrice concurrentielle complète (§4) avant de coder, mais votre consigne Phase 0 ne la demande pas.                                                                                                                                                                                                                                                                             | §4, §122           | La matrice est **reportée** dans un document séparé, à faire en parallèle de la Phase 1 et avant le MVP Speak. → **D13**                                                                                                                                                                                                                                           |
| **C12** | La spec prévoit `apps/web` **et** Expo Web.                                                                                                                                                                                                                                                                                                                                                                    | §91, §92           | Une seule application Expo (iOS, Android et Web) dans `apps/mobile`. On ne crée `apps/web` que si un besoin web propre apparaît (SEO, marketing).                                                                                                                                                                                                                  |

### 1.3 Ambiguïtés à clarifier

| #      | Ambiguïté                                                                                                                         | Pourquoi c'est important                                                                                                                                                                          |
| ------ | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A1** | Quelles **langues maternelles** pour English Rescue (§24) et l'aide en langue native ? La spec donne un exemple en français.      | Cela change le prompt système, les tests et le choix des voix. → **D8**                                                                                                                           |
| **A2** | Qui sont les **premiers utilisateurs** (famille privée ? bêta-testeurs ?), combien sont-ils, et dans quels pays ?                 | Cela détermine le droit applicable (Loi 25 du Québec, RGPD, COPPA), la région d'hébergement et les quotas. → **D6, D7**                                                                           |
| **A3** | La « cible de latence » n'est pas chiffrée.                                                                                       | Il faut un critère d'acceptation mesurable. Je propose : médiane < 1,2 s entre la fin de la parole de l'utilisateur et le premier son de l'IA, en Wi-Fi ou en 4G. → **D17**                       |
| **A4** | « Free accounts » et « limited allowance » ne sont pas chiffrés.                                                                  | Il faut des plafonds serveur dès la Phase 1 pour protéger le budget IA. → **D9**                                                                                                                  |
| **A5** | « Separate development and production environments » sur Replit : un seul Repl ou deux ? Une base ou deux ?                       | Cela touche le coût Replit et l'isolation des données. → **D11**                                                                                                                                  |
| **A6** | Le stockage « S3-compatible privé » : le stockage objet de Replit, ou un service externe ?                                        | Ce n'est pas nécessaire en Phase 1 (aucun fichier, aucun audio stocké). À décider avant la Phase 3.                                                                                               |
| **A7** | Faut-il un **web retrieval** (vérification des faits, §14) dès la Phase 1 ?                                                       | La spec le met dans le socle, mais c'est un coût et un risque d'injection de prompt. Je propose de le **reporter en Phase 2** : en Phase 1, l'IA reconnaît qu'elle n'a pas d'informations à jour. |
| **A8** | Les modes « Bible and Faith » et « Faith and Spirituality » : quelle neutralité confessionnelle, et quelle politique de contenu ? | Ce n'est pas bloquant en Phase 1, mais il faut une politique écrite avant le MVP Speak.                                                                                                           |
| **A9** | La langue de la documentation et du code.                                                                                         | Je propose code et documentation technique en **anglais** (portabilité, futurs contributeurs) et rapports de jalons au propriétaire en **français**. → **D16**                                    |

---

## 2. Architecture technique et structure du monorepo

### 2.1 Vue d'ensemble (Phase 1)

```
┌───────────────────────────────┐         ┌─────────────────────────────────────┐
│  apps/mobile (Expo, RN, TS)   │  HTTPS  │  services/api (Node, Fastify, TS)    │
│  iOS · Android · Web          │◄───────►│  monolithe modulaire — hébergé       │
│                               │  REST   │  sur Replit (Reserved VM)            │
│  • Auth (jeton en SecureStore)│         │                                      │
│  • Écran Talk                 │         │  modules/                            │
│  • VoiceClient (adaptateur)   │         │   auth · tenancy · profiles          │
│  • Repli texte                │         │   entitlements · usage-cost          │
└──────────────┬────────────────┘         │   conversation · voice · safety      │
               │                          │   feature-flags · audit              │
               │ WebRTC (audio)           │                                      │
               │ + data channel           │  ① vérifie auth, droits, budget      │
               │ jeton éphémère ②         │  ② émet un jeton éphémère fournisseur│
               ▼                          │     avec la config de session        │
┌───────────────────────────────┐         │     construite côté serveur          │
│ Fournisseur voix temps réel   │◄────────┤  ③ (option) canal de contrôle        │
│ (OpenAI Realtime en Phase 1)  │ serveur │     serveur (« sideband »)           │
└───────────────────────────────┘         └──────────────┬──────────────────────┘
                                                         │
                                          ┌──────────────▼──────────────┐
                                          │ PostgreSQL (+ pgvector)      │
                                          │ Drizzle ORM, migrations      │
                                          └──────────────────────────────┘
```

**Principes clés :**

1. **Aucune clé permanente côté client (§13, §84).** Le serveur vérifie l'authentification, les droits d'accès et le budget restant. Il construit **lui-même** le prompt système à partir de la configuration de confiance (§99), puis émet un **jeton éphémère** lié à cette session. OpenAI documente ce schéma : `POST /v1/realtime/client_secrets` pour les clients navigateur et mobile, en WebRTC.
2. **Audio direct entre le téléphone et le fournisseur.** C'est le chemin de latence le plus court. L'audio ne transite pas par Replit, ce qui économise la bande passante et réduit les points de panne.
3. **L'abstraction des fournisseurs est côté serveur.** Une interface `VoiceSessionProvider` expose `createSession(config) → { transport, credentials, expiresAt }`. Le client a un adaptateur par transport : WebRTC OpenAI en Phase 1 ; WebSocket Gemini ou LiveKit plus tard.
4. **Traçabilité des coûts.** Chaque session vocale crée une ligne `conversation_sessions`. Le serveur impose une durée maximale. Les événements d'usage de tokens remontés par le fournisseur alimentent `usage_records` et `cost_records` en **estimé**, et un rapprochement avec les factures du fournisseur viendra plus tard (§83 : distinguer l'estimé du facturé).
5. **Canal de contrôle serveur.** OpenAI propose une connexion serveur à une session WebRTC existante, pour recevoir les transcriptions et les appels d'outils sans passer par le client. **À vérifier dans la doc officielle lors du spike E0-1.** Si c'est confirmé, on l'utilise pour que transcriptions et usage ne dépendent pas d'un client non fiable. Sinon, le client les envoie à l'API, l'usage est marqué « déclaré par le client », et le plafond serveur reste la durée de session.

#### Pourquoi pas LiveKit dès la Phase 1 ?

LiveKit (WebRTC + framework d'agents en Node ou Python, plugins OpenAI, Gemini et chaîne STT/TTS) serait la meilleure base **à long terme** pour la Table ronde (§37), les voix personnalisées (§35) et les avatars (§36). Il a un SDK React Native avec plugin Expo. Mais il ajoute un worker d'agent permanent, un serveur ou LiveKit Cloud, et une couche de plus à déboguer. **Ma recommandation :** OpenAI en WebRTC direct pour la Phase 1, avec une architecture qui permet d'ajouter un transport LiveKit en Phase 6/7, au moment où la chaîne STT → LLM → TTS devient nécessaire. → **D3**

### 2.2 Pile technique proposée

| Couche                   | Choix                                                                                                                                      | Justification                                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Gestionnaire de paquets  | **pnpm workspaces** (+ Turborepo pour le cache des tâches)                                                                                 | Standard monorepo TypeScript. Les docs Replit mentionnent pnpm comme configuration monorepo par défaut. Lockfile obligatoire (§118).      |
| Runtime                  | **Node.js 24 LTS** (à confirmer selon les modules Nix de Replit)                                                                           | LTS actif.                                                                                                                                |
| Langage                  | TypeScript `strict` partout                                                                                                                | §91                                                                                                                                       |
| Mobile et web            | **Expo SDK (dernière stable)**, Expo Router, `expo-dev-client`, `react-native-webrtc` (+ config plugin), `expo-secure-store`, `expo-audio` | §6, §91. Un _development build_ est requis pour WebRTC.                                                                                   |
| Gestion de session audio | API audio de react-native-webrtc et module natif si nécessaire (Bluetooth, haut-parleur, interruptions iOS)                                | §6, §12. **À valider en spike sur vrais téléphones.**                                                                                     |
| État client              | TanStack Query (serveur) et Zustand (état local de session)                                                                                | Léger, typé                                                                                                                               |
| Serveur                  | **Fastify** + Zod (validation) + `@fastify/rate-limit` + `@fastify/helmet`                                                                 | Performant, modulaire, schémas typés partagés avec le client                                                                              |
| ORM                      | **Drizzle ORM** + drizzle-kit (migrations SQL versionnées)                                                                                 | Typé, SQL lisible, pgvector supporté, portable                                                                                            |
| Base de données          | **PostgreSQL 16+** avec l'extension `pgvector` (inutilisée en Phase 1, mais vérifiée)                                                      | §43, §91                                                                                                                                  |
| Authentification         | **Better Auth** (bibliothèque open source auto-hébergée, intégration Expo) — **à vérifier dans le spike E0-3**                             | Portabilité (§81 : « Avoid unnecessary proprietary dependencies »), données dans notre base. Alternatives : Clerk, Supabase Auth → **D5** |
| Tests                    | Vitest (unitaires et intégration), Testcontainers ou base de test pour Postgres, Maestro (E2E mobile, Phase 1 tardive)                     | §114, §118                                                                                                                                |
| CI                       | GitHub Actions : lint, typecheck, tests, audit des dépendances                                                                             | §84, §118                                                                                                                                 |
| Observabilité            | Pino (logs JSON) et Sentry (erreurs mobile et serveur ; offre gratuite à confirmer)                                                        | §91 → **D15**                                                                                                                             |
| Builds mobiles           | **EAS Build** (dev, preview, production) et EAS Submit plus tard                                                                           | §81                                                                                                                                       |

### 2.3 Compatibilité Replit

| Besoin          | Mise en œuvre                                                                                                                                                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lancer l'API    | `.replit` : `run = "pnpm --filter @lingualife/api dev"`, port exposé sur `0.0.0.0`. Le fichier `.replit` est en TOML ; il configure la commande de lancement, l'environnement et les ports.                                                 |
| Déploiement     | **Reserved VM** (machine toujours active, coût mensuel fixe, adaptée aux connexions persistantes et sans démarrage à froid sur l'émission des jetons). L'Autoscale réduit à zéro machine au repos et ajoute un démarrage à froid. → **D11** |
| Base de données | PostgreSQL géré par Replit **ou** externe (Neon, Supabase). Il faut vérifier pgvector et la séparation dev/prod. La décision **D6** dépend aussi de la région (Loi 25).                                                                     |
| Secrets         | Secrets Replit uniquement. Le dépôt contient `.env.example` sans aucune valeur (§84, §119).                                                                                                                                                 |
| Migrations      | `pnpm db:migrate` est exécuté dans la commande de build du déploiement.                                                                                                                                                                     |
| Mobile          | **Pas compilé sur Replit.** EAS Build dans le cloud Expo. Metro peut tourner en local ; `EXPO_PUBLIC_API_URL` pointe vers le serveur Replit.                                                                                                |
| Web             | `expo export --platform web` produit un build statique, servi par l'API ou par un déploiement statique Replit.                                                                                                                              |
| Portabilité     | Rien ne dépend de Replit Agent. Tout se lance en local avec `pnpm dev` et un Postgres Docker (`docker-compose.yml` fourni). Un `Dockerfile` pour l'API permet un autre hébergeur (§81).                                                     |

Documents fournis en Phase 1 : `REPLIT_SETUP.md` (import du dépôt GitHub, secrets, commandes) et `DEPLOYMENT.md`.

### 2.4 Structure du monorepo

**Structure en Phase 1** (environ 7 packages, ce qui résout C2) :

```
/
├── apps/
│   └── mobile/                 # Expo (iOS, Android, Web) — Expo Router
│       ├── app/                # routes : (auth)/, (speak)/talk, (account)/
│       ├── src/features/       # speak/, account/, product-selector/
│       └── src/voice/          # VoiceClient + adaptateurs de transport
├── services/
│   └── api/                    # Fastify — monolithe modulaire
│       └── src/modules/
│           ├── auth/           ├── tenancy/       ├── profiles/
│           ├── entitlements/   ├── usage-cost/    ├── feature-flags/
│           ├── conversation/   ├── voice/         ├── safety/
│           └── audit/
├── packages/
│   ├── shared/                 # types, schémas Zod, contrats d'API, constantes
│   ├── database/               # schéma Drizzle, migrations, seed
│   ├── ai-engine/              # interfaces fournisseurs + adaptateurs (openai, anthropic, simulation)
│   ├── conversation-engine/    # constructeur de prompts (§96–99), modes, politique de correction
│   ├── language-packs/         # en/ (config langue, ressources English Rescue par langue maternelle)
│   └── config/                 # tsconfig, eslint, prettier partagés
├── docs/
│   ├── SPEC.md
│   ├── PHASE_0_PLAN.md
│   └── adr/                    # décisions d'architecture (ARCHITECTURAL_DECISIONS)
├── .github/workflows/ci.yml
├── .replit · replit.nix
├── docker-compose.yml          # Postgres local + pgvector
├── .env.example
├── pnpm-workspace.yaml · turbo.json · package.json
└── README.md
```

**Correspondance avec la structure suggérée par la spec (§92)**, pour savoir quand chaque package apparaît :

| Package de la spec                                                                        | Où il vit en Phase 1                                                | Extraction prévue                       |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------- |
| `apps/mobile`                                                                             | ✅ créé                                                             | —                                       |
| `apps/web`                                                                                | couvert par Expo Web                                                | si besoin web spécifique                |
| `apps/admin`                                                                              | —                                                                   | Phase 9 (ou plus tôt si besoin)         |
| `services/api`                                                                            | ✅ créé                                                             | —                                       |
| `shared`, `database`, `ai-engine`, `conversation-engine`, `language-packs`                | ✅ créés                                                            | —                                       |
| `auth`, `security`, `entitlements`, `cost-management`, `safety`, `analytics`              | modules de `services/api`                                           | quand un deuxième service les consomme  |
| `voice-engine`                                                                            | `ai-engine` (côté serveur) et `apps/mobile/src/voice` (côté client) | Phase 2, si l'abstraction s'étoffe      |
| `ui`                                                                                      | `apps/mobile/src/ui`                                                | quand `apps/admin` existe               |
| `speak`, `language-engine`, `spaced-repetition`                                           | —                                                                   | Phase 2 / Phase 4                       |
| `academy`, `knowledge-engine`, `document-processing`, `course-engine`, `professor-engine` | —                                                                   | Phase 3                                 |
| `learning-engine`, `assessment-engine`                                                    | —                                                                   | Phase 4                                 |
| `certification-engine`                                                                    | —                                                                   | Phase 5                                 |
| `character-engine`, `avatar-engine`                                                       | —                                                                   | Phase 6 / Phase 7                       |
| `billing`                                                                                 | —                                                                   | Phase 9 (droits d'accès dès la Phase 1) |

### 2.5 Schéma de données de la Phase 1

Seules les tables utiles en Phase 1 sont créées. Elles sont conçues pour s'étendre au schéma complet de §93 sans refonte.

| Domaine      | Tables                                                                                                                                                                                                                                          |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identité     | `users`, `auth_accounts`, `auth_sessions`, `auth_verifications` (selon la bibliothèque d'auth)                                                                                                                                                  |
| Plateforme   | `tenants` (type : `individual`, `family`), `memberships` (user ↔ tenant, rôle), `roles` (enum), `consents` (type, version, date, preuve)                                                                                                       |
| Profils      | `learning_profiles` (tenant, user facultatif, tranche d'âge, langue maternelle, langue cible, niveau CECR auto-déclaré, mode de correction, préférences)                                                                                        |
| Produits     | `products` (speak, academy, character_studio), `product_memberships`, `subscription_plans` (seed : `speak_free`, `internal_unlimited` avec plafond), `entitlements`, `feature_flags`                                                            |
| Conversation | `conversation_sessions` (profil, produit, mode, fournisseur, modèle, début/fin, durée, statut, raison de fin, métriques de latence), `conversation_turns` (rôle, texte transcrit, horodatage — **seulement si la conservation est activée**)    |
| Coûts        | `usage_records` (session, fournisseur, type d'unité, quantité, source : fournisseur ou client), `cost_records` (montant estimé, devise, version de la grille tarifaire), `provider_price_tables` (prix configurables, jamais codés en dur, §74) |
| Gouvernance  | `safety_events`, `audit_events`, `provider_configurations`                                                                                                                                                                                      |

**Règles :**

- `tenant_id` sur toute donnée métier.
- Contrôle d'accès vérifié dans **chaque** requête via un helper `assertCanAccess(actor, resource)`.
- Clés étrangères et index sur `(tenant_id, …)`.
- Suppression en cascade pour la suppression de compte.

### 2.6 Sécurité en Phase 1 (sous-ensemble de §84)

- HTTPS uniquement. Jetons d'auth en `expo-secure-store`. Sessions courtes avec rotation.
- Le jeton éphémère du fournisseur n'est émis **qu'après** ces contrôles : authentification, appartenance au tenant, profil adulte, droit `speak.voice`, budget journalier restant, nombre de sessions simultanées inférieur à la limite.
- Rate limiting par IP et par utilisateur sur l'auth et l'émission des jetons.
- Validation Zod en entrée de chaque route.
- Le prompt système n'est **jamais** fourni par le client (§99).
- Aucun audio stocké. Transcriptions désactivées par défaut.
- Logs sans contenu de conversation.
- Dependabot ou `pnpm audit` en CI. Les secrets ne vivent que dans les variables d'environnement.

---

## 3. Fournisseurs d'IA recommandés et coûts estimés

### 3.1 Hypothèses de calcul

Pour **1 minute de conversation** : environ 25 s de parole de l'utilisateur, 30 s de parole de l'IA, 5 s de silence, environ 3 tours de parole.

**Conversion audio → tokens (documentation officielle) :**

- **OpenAI :** environ 1 token par 100 ms d'audio en entrée, environ 1 token par 50 ms en sortie.
- **Gemini :** environ 25 tokens par seconde d'audio.

Les modèles speech-to-speech **refacturent l'historique de la conversation** en entrée à chaque réponse (partiellement en cache). Le coût par minute **augmente donc avec la longueur de la session**. Cela justifie une durée maximale de session et un résumé de contexte.

### 3.2 Voix temps réel (speech-to-speech) — comparatif

| Option                                                                     | Prix vérifiés (par 1 M tokens, sauf indication)                                                                                                                                                              | Coût estimé par minute de conversation                                                                | Atouts                                                                                                                                                  | Limites                                                                                                                                                                                                                        |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **OpenAI `gpt-realtime-2.1-mini`**                                         | Audio : 10 $ en entrée / 0,30 $ en cache / 20 $ en sortie. Texte : 0,60 $ / 2,40 $                                                                                                                           | **≈ 0,015 $ hors contexte**, **≈ 0,02–0,03 $** avec l'historique d'une session de 10–15 min           | WebRTC et jetons éphémères documentés pour le mobile ; VAD et interruption gérés par le fournisseur ; voix de bonne qualité ; outils (function calling) | Verrouillage sur les voix OpenAI ; 13 ans minimum (voir 3.5)                                                                                                                                                                   |
| **OpenAI `gpt-realtime-2.1`**                                              | Audio : 32 $ / 0,40 $ en cache / 64 $. Texte : 4 $ / 24 $. Contexte 128 k                                                                                                                                    | **≈ 0,046 $ hors contexte**, **≈ 0,05–0,08 $** avec historique                                        | Meilleure compréhension, meilleur suivi des consignes (corrections plus fines)                                                                          | 3 à 4 fois plus cher que mini                                                                                                                                                                                                  |
| **Google Gemini 3.8 Live**                                                 | Audio : 3 $ en entrée / 12 $ en sortie. Texte : 0,75 $ / 4,50 $ (page Vertex AI ; la page Gemini API était tronquée)                                                                                         | **≈ 0,011 $ hors contexte**, **≈ 0,015–0,04 $** avec historique (refacturation du contexte à mesurer) | Le moins cher par minute ; jetons éphémères (en préversion)                                                                                             | Transport **WebSocket** (pas de WebRTC natif) : il faut gérer soi-même l'audio sur mobile ; conditions d'âge à vérifier (voir 3.5) ; les modèles Live précédents ont été retirés le 17/11/2026 selon un tiers, rotation rapide |
| **ElevenLabs Agents** (plateforme complète)                                | 0,08 $/min (dépassement) ; plans de 0 $ (15 min) à 990 $/mois                                                                                                                                                | **≈ 0,08 $/min**, plus le LLM selon les sources (contradictoires)                                     | Voix personnalisées et clonage autorisé (utile pour la Phase 6 et plus) ; SDK React Native                                                              | Le plus cher ; dépendance plateforme forte                                                                                                                                                                                     |
| **Chaîne STT → LLM → TTS** (Deepgram Flux + Claude + TTS ElevenLabs Flash) | Flux : ≈ 0,0077 $/min de flux. Claude Haiku 5.5 : 0,10 $ / 0,50 $. Claude Sonnet 5.5 : 2 $ / 10 $ (lecture du cache : 0,10 $). ElevenLabs Flash : ≈ 0,04–0,05 $ / 1 000 caractères (sources contradictoires) | **≈ 0,025–0,045 $/min** (STT ≈ 0,008 + LLM 0,001–0,01 + TTS ≈ 0,016–0,02)                             | Indépendance totale ; choix du LLM (Claude) ; voix personnalisées ; transcription contrôlée                                                             | Latence plus élevée (3 étapes) ; tour de parole et interruption à construire soi-même ; demande un serveur média (LiveKit) → **pas pour la Phase 1**                                                                           |

**Exemple de budget mensuel**, pour 4 profils adultes × 20 min/jour × 30 jours = **2 400 minutes par mois** :

| Option                | Estimation mensuelle                              |
| --------------------- | ------------------------------------------------- |
| gpt-realtime-2.1-mini | **≈ 50–70 $**                                     |
| gpt-realtime-2.1      | ≈ 120–190 $                                       |
| Gemini 3.8 Live       | ≈ 35–95 $ (fourchette large : contexte à mesurer) |
| Chaîne STT/LLM/TTS    | ≈ 60–110 $                                        |
| ElevenLabs Agents     | ≈ 190 $ et plus                                   |

### 3.3 LLM texte (repli texte, analyse asynchrone, futurs besoins Academy)

Prix Anthropic au 3 novembre 2026, par 1 M tokens :

| Usage                                                                                   | Modèle recommandé                           | Prix entrée / sortie      | Raison                                                                                               |
| --------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------- |
| Repli texte de la conversation, résumés de session, extraction de vocabulaire (Phase 2) | **Claude Haiku 5.5** (`claude-haiku-5-5`)   | 0,10 $ / 0,50 $           | Très bon marché, bon pour les tâches simples (§13 : « affordable models for straightforward tasks ») |
| Analyse pédagogique fine, évaluation du niveau, professeur Academy                      | **Claude Sonnet 5.5** (`claude-sonnet-5-5`) | 2 $ / 10 $ (cache 0,10 $) | Bon équilibre qualité / coût                                                                         |
| Construction de cours, validation de questions d'examen à fort enjeu (Phase 3+)         | **Claude Opus 5.5** (`claude-opus-5-5`)     | 4 $ / 20 $                | Exactitude quand l'enjeu le justifie (§60, §115)                                                     |

Le prompt caching d'Anthropic réduit fortement le coût des prompts système longs et répétés, comme les prompts universel et Speak de §96–97. Le choix final des modèles est **votre décision (D4)** ; il sera confirmé par une petite évaluation (§115).

### 3.4 Services spécialisés (après la Phase 1)

| Besoin                                  | Candidat                                       | Prix indicatif                                                                                                                                             | Phase                                                                          |
| --------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Évaluation de prononciation (§26)       | **Azure AI Speech – Pronunciation Assessment** | La page officielle n'affichait pas le montant US dans les extraits. Azure Chine : ¥3,05/h. Forum Microsoft : ≈ 1–1,32 $/h d'audio évalué (**à confirmer**) | Phase 7 (prononciation avancée), éventuellement une version de base en Phase 2 |
| Voix personnalisées et autorisées (§35) | ElevenLabs                                     | Voir 3.2                                                                                                                                                   | Phase 6/8                                                                      |
| Avatars temps réel (§36)                | HeyGen ou autres                               | Non évalué en Phase 0 (non prioritaire, §122)                                                                                                              | Phase 7/8                                                                      |
| Embeddings et RAG (§43)                 | À évaluer en Phase 3                           | —                                                                                                                                                          | Phase 3                                                                        |

### 3.5 Éligibilité et âge (à formaliser dans `PROVIDER_ELIGIBILITY_MATRIX.md`)

| Fournisseur                 | Ce qui est vérifié                                                                                                                                                                                                                                                                              | Conséquence                                                                                                                                                                        |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OpenAI                      | Conditions d'utilisation : 13 ans minimum (ou plus selon le pays) et permission parentale avant 18 ans. Consignes API pour les mineurs : éviter de traiter les données d'enfants de moins de 13 ans sans **zero data retention** ; conformité COPPA et lois locales à la charge du développeur. | Profils enfants de moins de 13 ans **interdits** sans ZDR (qui demande une approbation d'OpenAI). Profils 13–17 ans possibles plus tard, avec consentement parental et garde-fous. |
| Google Gemini API           | **Non vérifié dans cette session.** Il me semble que les conditions additionnelles de l'API Gemini restreignent l'usage par les moins de 18 ans et les applications qui leur sont destinées, **mais je dois le confirmer**.                                                                     | Si c'est confirmé, Gemini est **inadapté** aux expériences Famille et Enfants.                                                                                                     |
| Anthropic                   | Conditions d'usage avec des mineurs : **à vérifier** (garde-fous supplémentaires requis, à ma connaissance)                                                                                                                                                                                     | À vérifier avant la Phase 2                                                                                                                                                        |
| ElevenLabs, Deepgram, Azure | À vérifier                                                                                                                                                                                                                                                                                      | Avant leur intégration                                                                                                                                                             |

### 3.6 Recommandation

1. **Phase 1 : OpenAI `gpt-realtime-2.1-mini` en WebRTC direct**, avec jetons éphémères émis par notre serveur. Le modèle est **configurable** (§13) : on peut passer à `gpt-realtime-2.1` profil par profil, ou en test A/B, pour comparer la qualité des corrections.
   _Pourquoi :_ c'est le chemin le plus court vers une conversation vocale mobile fiable. Tour de parole, interruption et VAD sont gérés par le fournisseur, et le WebRTC mobile est documenté. Le coût reste maîtrisé (≈ 0,02–0,03 $/min), sans serveur média à opérer sur Replit.
2. **Repli texte et tâches asynchrones : Claude Haiku 5.5**, puis **Claude Sonnet 5.5** pour l'analyse pédagogique à partir de la Phase 2.
3. **Garder Gemini Live comme alternative à évaluer** (prix plus bas), sous réserve de la vérification de l'âge et d'un adaptateur WebSocket mobile.
4. **Planifier LiveKit et la chaîne STT/LLM/TTS** pour la Phase 6/7 (voix personnalisées, Table ronde, avatars).

---

## 4. Décisions à prendre par le propriétaire

**🔴 bloquantes** avant de démarrer la Phase 1 · **🟠 nécessaires** pendant la Phase 1 · **⚪ plus tard**.

| ID      | Priorité | Décision                                    | Options                                                                                                              | Ma recommandation                                                                                                              |
| ------- | -------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **D1**  | 🔴       | Périmètre de la Phase 1                     | (a) Tranche verticale voix plus socle minimal · (b) Phase 1 complète de la spec (§104)                               | **(a)**, voir C1                                                                                                               |
| **D2**  | 🔴       | Fournisseur voix de la Phase 1              | gpt-realtime-2.1-mini · gpt-realtime-2.1 · Gemini Live · chaîne STT/LLM/TTS                                          | **gpt-realtime-2.1-mini** (configurable)                                                                                       |
| **D3**  | 🔴       | Transport audio                             | WebRTC direct fournisseur · LiveKit (Cloud ou auto-hébergé) · relais WebSocket par notre serveur                     | **WebRTC direct** en Phase 1, LiveKit plus tard                                                                                |
| **D4**  | 🟠       | LLM texte et analyse                        | Claude Haiku 5.5 / Sonnet 5.5 / Opus 5.5 · autre                                                                     | **Haiku 5.5** (repli texte), Sonnet 5.5 (analyse, Phase 2)                                                                     |
| **D5**  | 🔴       | Authentification                            | Better Auth (auto-hébergé) · Clerk · Supabase Auth                                                                   | **Better Auth**, sous réserve du spike E0-3                                                                                    |
| **D6**  | 🔴       | Base de données et région                   | Postgres Replit · Neon · Supabase ; région Canada / US / UE                                                          | Dépend des premiers utilisateurs (A2). Si la Loi 25 s'applique, **région Canada** à étudier.                                   |
| **D7**  | 🔴       | Utilisateurs autorisés en Phase 1           | Adultes seulement · adultes + ados 13–17 avec accord parental                                                        | **Adultes seulement** (C5)                                                                                                     |
| **D8**  | 🔴       | Langue(s) maternelle(s) pour English Rescue | Français · autres (à préciser)                                                                                       | Au moins le **français** ; dites-moi s'il en faut d'autres                                                                     |
| **D9**  | 🔴       | Budget IA                                   | Budget mensuel de dev ; plafond par profil (min/jour) ; durée max de session                                         | Proposition : **100 $/mois** en dev, **30 min/jour/profil**, **20 min/session**                                                |
| **D10** | 🔴       | Comptes développeur                         | Apple Developer (≈ 99 $/an), Google Play Console (frais uniques), compte Expo/EAS, clé API OpenAI, clé API Anthropic | Nécessaires pour tester sur vrais téléphones. Les clés vont dans les **Secrets Replit**, jamais dans le chat ni dans le dépôt. |
| **D11** | 🟠       | Offre et déploiement Replit                 | Reserved VM · Autoscale ; un ou deux environnements (dev/prod)                                                       | **Reserved VM** + bases dev et prod séparées                                                                                   |
| **D12** | 🟠       | Conservation des transcriptions             | Désactivée · 30 jours · jusqu'à suppression par l'utilisateur                                                        | **Désactivée par défaut**, activable par l'utilisateur                                                                         |
| **D13** | 🟠       | Matrice concurrentielle (§4)                | Maintenant · en parallèle de la Phase 1 · avant la Phase 2                                                           | **En parallèle**, livrée avant le MVP Speak                                                                                    |
| **D14** | 🟠       | Identifiants d'application                  | Bundle ID iOS / package Android (ex. `ai.lingualife.app`), nom affiché                                               | À fournir (nom de domaine possédé ?)                                                                                           |
| **D15** | 🟠       | Suivi des erreurs                           | Sentry (offre gratuite) · autre · aucun en Phase 1                                                                   | **Sentry**                                                                                                                     |
| **D16** | 🟠       | Langue du code et de la documentation       | Anglais · français                                                                                                   | Code et docs techniques **en anglais**, rapports de jalons **en français**                                                     |
| **D17** | 🟠       | Cible de latence (A3)                       | Chiffre à valider                                                                                                    | Médiane **< 1,2 s**, 90e centile **< 2 s** (fin de parole → premier son de l'IA)                                               |
| **D18** | ⚪       | Stockage objet (A6)                         | Stockage objet Replit · S3 · R2                                                                                      | À décider avant la Phase 3                                                                                                     |
| **D19** | ⚪       | Politique de contenu religieux (A8)         | —                                                                                                                    | À écrire avant le MVP Speak                                                                                                    |

---

## 5. Backlog priorisé de la Phase 1

### 5.1 Objectif et critère d'acceptation global

> **Sur un vrai iPhone et un vrai téléphone Android**, un adulte se connecte, ouvre **Speak → Talk**, lance une session et parle anglais d'un sujet de son choix. L'IA répond **à voix haute en anglais**, de façon pertinente et naturelle. Elle applique **une correction douce au plus par tour**, aide en anglais quand l'utilisateur parle **en français** (English Rescue), et peut être **interrompue**. L'utilisateur voit les sous-titres, peut couper son micro, passer en texte, et terminer la session. La session, sa durée, sa latence et son coût estimé sont **enregistrés**, et les plafonds serveur sont **appliqués**.

Rien n'est déclaré « fonctionnel » sans **test réel** sur les deux plateformes (§114 : « Do not report features as working solely because an API returned a successful response »).

### 5.2 Priorités

- **P0** : indispensable au critère d'acceptation.
- **P1** : exigé par la spec pour la Phase 1, réalisable dans la foulée.
- **P2** : souhaitable, peut glisser en Phase 2.

### 5.3 Épopées et récits

#### E0 — Spikes de dérisquage (P0, à faire en premier, environ 3 jours)

| ID   | Récit                                                                                                                                                                 | Critère d'acceptation                                                                                                                                                                                                                      |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| E0-1 | **Spike voix mobile :** une application Expo minimale (_development build_) se connecte à OpenAI Realtime en WebRTC avec un jeton éphémère émis par un petit serveur. | Conversation audio aller-retour sur un iPhone **et** un Android réels. Interruption fonctionnelle. Latence mesurée et notée. Bluetooth et haut-parleur testés. Disponibilité du canal de contrôle serveur vérifiée dans la doc officielle. |
| E0-2 | **Spike Replit :** l'API Fastify « hello » est déployée en Reserved VM avec Postgres.                                                                                 | Endpoint HTTPS accessible. Migration Drizzle appliquée. `CREATE EXTENSION vector` réussi (ou alternative documentée).                                                                                                                      |
| E0-3 | **Spike auth :** Better Auth avec Expo (e-mail par code unique ou lien magique, puis Apple et Google).                                                                | Connexion depuis le téléphone. Session stockée en SecureStore. Déconnexion. Sinon, bascule vers l'alternative D5.                                                                                                                          |
| E0-4 | **Spike transcription fidèle (C7) :** 10 phrases fautives enregistrées passent dans la transcription d'entrée du fournisseur.                                         | Mesure du nombre de fautes préservées ou normalisées, notée dans un ADR.                                                                                                                                                                   |

#### E1 — Fondation du monorepo et outillage (P0)

| ID   | Récit                                                                                                                                                                                                                        | Critère d'acceptation                                               |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| E1-1 | Workspace pnpm et Turborepo, TS strict, ESLint, Prettier, `packages/config`                                                                                                                                                  | `pnpm lint`, `pnpm typecheck` et `pnpm test` passent à la racine    |
| E1-2 | CI GitHub Actions (lint, typecheck, tests, audit des dépendances)                                                                                                                                                            | CI verte sur une PR                                                 |
| E1-3 | `.replit`, `replit.nix`, `.env.example`, `docker-compose.yml` (Postgres + pgvector), `Dockerfile` de l'API                                                                                                                   | Lancement en local **et** sur Replit avec les commandes documentées |
| E1-4 | Documentation initiale : `README.md`, `ARCHITECTURE.md`, `REPLIT_SETUP.md`, `DEPLOYMENT.md`, `docs/adr/` (ADR 001 à 005 : monorepo, ORM, auth, fournisseur voix, transport), `DEVELOPMENT_STATUS.md`, `KNOWN_LIMITATIONS.md` | Docs alignées sur ce qui existe réellement                          |

#### E2 — Base de données et multi-tenant minimal (P0)

| ID   | Récit                                                                                                                           | Critère d'acceptation                                                                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| E2-1 | Schéma Drizzle des tables de la section 2.5, migrations, seed (produits, plans, feature flags)                                  | `pnpm db:migrate` et `pnpm db:seed` reproductibles                                                    |
| E2-2 | À l'inscription : création automatique d'un tenant `individual`, d'une membership `owner` et d'un profil d'apprentissage adulte | Test d'intégration                                                                                    |
| E2-3 | Helper d'autorisation `assertCanAccess` et tests **d'isolation entre tenants**                                                  | Un utilisateur A ne peut pas lire la session d'un utilisateur B (test qui échoue s'il y a une faille) |

#### E3 — Authentification et compte (P0/P1)

| ID   | Prio | Récit                                                                                                                                         | Critère d'acceptation                                            |
| ---- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| E3-1 | P0   | Inscription, connexion et déconnexion depuis le mobile                                                                                        | Fonctionne sur iOS, Android et Web                               |
| E3-2 | P0   | Restriction d'âge : déclaration de la tranche d'âge, profils de moins de 18 ans bloqués par feature flag (D7)                                 | Un profil mineur ne peut pas obtenir de jeton vocal (test)       |
| E3-3 | P1   | Consentements : conditions d'utilisation, politique de confidentialité, traitement par des fournisseurs IA tiers (versionnés dans `consents`) | Pas de session vocale sans consentement enregistré               |
| E3-4 | P1   | Suppression de compte (avec cascade) et récupération de compte                                                                                | Test : la suppression efface profils, sessions et transcriptions |

#### E4 — Profil et sélecteur de produit (P0/P1)

| ID   | Prio | Récit                                                                                                                                                                 | Critère d'acceptation                                                |
| ---- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| E4-1 | P0   | Onboarding court : objectif (§7, Speak uniquement en Phase 1), niveau d'anglais auto-déclaré, langue maternelle (D8)                                                  | Valeurs stockées dans `learning_profiles`                            |
| E4-2 | P1   | Sélecteur de produit qui retient le dernier produit choisi. Academy et Character Studio sont **masqués** par feature flag, pas affichés comme boutons inactifs (§118) | Aucun bouton sans action                                             |
| E4-3 | P1   | Réglages Speak : mode de correction (Gentle par défaut, §23), vitesse de parole, sous-titres activés ou non, conservation des transcriptions (D12)                    | Les réglages modifient bien la configuration de session côté serveur |

#### E5 — Droits d'accès, quotas et contrôle des coûts (P0)

| ID   | Récit                                                                                                                                                | Critère d'acceptation                                                                        |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| E5-1 | Service d'entitlements : `speak.voice`, `speak.text` avec quotas (min/jour, durée max de session, sessions simultanées), configurables en base (§74) | Aucune valeur commerciale codée en dur                                                       |
| E5-2 | Vérification du budget **avant** l'émission du jeton, et durée de session imposée côté fournisseur et côté client                                    | Au-delà du quota : refus clair à l'utilisateur ; la session se termine à la durée max (test) |
| E5-3 | Enregistrement de l'usage (tokens audio et texte, minutes) et calcul du **coût estimé** à partir de `provider_price_tables`                          | Le coût de chaque session est visible, marqué « estimé »                                     |
| E5-4 | Plafond global de dépenses (budget mensuel de la plateforme)                                                                                         | Les sessions sont refusées au-delà du plafond, avec une alerte dans les logs                 |

#### E6 — Abstraction des fournisseurs IA (P0)

| ID   | Récit                                                                                                                                                                                                  | Critère d'acceptation                                    |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| E6-1 | Interfaces dans `packages/ai-engine` : `VoiceSessionProvider`, `ChatProvider`, `ModerationProvider` ; sélection du modèle par configuration                                                            | Changer de modèle ne demande aucune modification de code |
| E6-2 | Adaptateur **OpenAI Realtime** : création du jeton éphémère et configuration de session (instructions, voix, VAD semantic ou serveur réglé pour laisser du temps de réflexion, transcription d'entrée) | Tests unitaires et test réel                             |
| E6-3 | Adaptateur **Anthropic** (repli texte, streaming)                                                                                                                                                      | Réponse en texte en streaming dans l'application         |
| E6-4 | Fournisseur **Simulation** (dev uniquement, bandeau « SIMULATION » visible, §118)                                                                                                                      | Impossible à activer en production (test)                |
| E6-5 | Délais d'attente, annulation, nouvelles tentatives et disjoncteur ; erreurs fournisseur affichées honnêtement, sans réponse inventée (§94)                                                             | Tests avec panne simulée                                 |

#### E7 — Moteur de conversation Speak (P0)

| ID   | Récit                                                                                                                                                                                               | Critère d'acceptation                                                                   |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| E7-1 | Constructeur de prompt côté serveur : prompt universel (§96) + prompt Speak (§97) + profil (niveau, langue maternelle, mode de correction) + mode Free Talk ; règles de sécurité prioritaires (§99) | Tests instantanés (snapshots) du prompt ; aucun champ client injecté tel quel           |
| E7-2 | Politique de correction douce : une correction importante au plus par tour, reconnaissance du sens d'abord (exemples de §23)                                                                        | Mini jeu d'évaluation : 20 cas, dont « I goed… » et « I am agree… », relus manuellement |
| E7-3 | English Rescue : l'utilisateur parle français, l'IA propose la formulation anglaise puis revient à l'anglais (§24)                                                                                  | 10 cas d'évaluation                                                                     |
| E7-4 | Cycle de vie de la session : création, actif, terminé ou interrompu ; persistance des métriques ; transcriptions seulement si l'option est activée                                                  | Test d'intégration                                                                      |
| E7-5 | Limites honnêtes : sans recherche web en Phase 1, l'IA dit qu'elle peut ne pas avoir d'informations récentes (§14)                                                                                  | Cas d'évaluation « actualité »                                                          |

#### E8 — Expérience vocale mobile (P0/P1)

| ID    | Prio | Récit                                                                                                                                 | Critère d'acceptation                                                                          |
| ----- | ---- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| E8-1  | P0   | Écran **Talk** : démarrer et terminer la session, états (connexion, écoute, réflexion, parole), **indicateur micro toujours visible** | Le micro n'est jamais actif hors session (vérifié avec les indicateurs système iOS et Android) |
| E8-2  | P0   | Mode mains libres avec VAD ; interruption de l'IA par la voix, qui coupe immédiatement son audio                                      | Test manuel sur les deux plateformes                                                           |
| E8-3  | P0   | Couper et réactiver le micro                                                                                                          | —                                                                                              |
| E8-4  | P0   | Gestion des permissions micro : refus, puis réglages                                                                                  | Parcours de refus testé                                                                        |
| E8-5  | P0   | Interruptions du système (appel entrant, Siri, mise en arrière-plan) : pause ou fin propre de la session                              | Testé sur les deux plateformes                                                                 |
| E8-6  | P1   | Appui-pour-parler (push-to-talk), au choix de l'utilisateur                                                                           | —                                                                                              |
| E8-7  | P1   | Sortie audio : haut-parleur, écouteurs, **Bluetooth**                                                                                 | Testé avec un casque Bluetooth                                                                 |
| E8-8  | P1   | Sous-titres en direct (transcription du fournisseur) et historique de la session à l'écran                                            | —                                                                                              |
| E8-9  | P1   | Reconnexion automatique après une coupure réseau, avec message clair                                                                  | Test en mode avion bref                                                                        |
| E8-10 | P1   | **Repli texte** : bascule voix ↔ texte dans la même conversation                                                                     | —                                                                                              |
| E8-11 | P1   | Réécoute de la dernière réponse de l'IA (mémoire locale de la session uniquement, C4)                                                 | Aucun fichier audio persisté                                                                   |
| E8-12 | P2   | Accessibilité : lecteur d'écran (libellés), taille de texte dynamique, contraste, mouvement réduit, mode sombre et clair              | Vérification VoiceOver et TalkBack de base                                                     |
| E8-13 | P2   | Mises en page tablette et paysage                                                                                                     | —                                                                                              |

#### E9 — Sécurité de base (P0/P1)

| ID   | Prio | Récit                                                                                                               | Critère d'acceptation   |
| ---- | ---- | ------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| E9-1 | P0   | Règles de sécurité dans le prompt système (identité IA, pas de dépendance émotionnelle, sujets sensibles, §96, §86) | Cas d'évaluation dédiés |
| E9-2 | P1   | Modération des entrées et sorties en mode texte ; journal `safety_events` (sans contenu inutile)                    | —                       |
| E9-3 | P1   | Signalement d'une réponse inappropriée depuis l'application                                                         | Un événement est créé   |

#### E10 — Observabilité et mesure (P0/P1)

| ID    | Prio | Récit                                                                                                                       | Critère d'acceptation                                                                             |
| ----- | ---- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| E10-1 | P0   | Mesure de la latence côté client (fin de la parole utilisateur → premier son de l'IA ; temps de connexion), envoyée à l'API | Médiane et 90e centile calculés sur au moins 50 tours, publiés dans `DEVELOPMENT_STATUS.md` (D17) |
| E10-2 | P1   | Sentry sur le mobile et l'API ; logs JSON sans contenu de conversation                                                      | —                                                                                                 |
| E10-3 | P1   | Petit tableau de bord interne (route protégée ou script) : sessions, minutes, coût estimé par jour et par profil            | Les données sont réelles, pas inventées                                                           |

#### E11 — Qualité, évaluation et clôture de phase (P0)

| ID    | Récit                                                                                                                                        | Critère d'acceptation                            |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| E11-1 | `TEST_PLAN.md` et grille de tests manuels sur appareils réels (iPhone, Android, Web)                                                         | Grille remplie et datée                          |
| E11-2 | `AI_EVALUATION.md` et jeu d'évaluation conversationnel (corrections, English Rescue, sécurité, actualité), avec ses résultats                | Résultats enregistrés (§115)                     |
| E11-3 | `PROVIDER_ELIGIBILITY_MATRIX.md` pour OpenAI et Anthropic (prix confirmés, âge, conservation des données, entraînement des modèles, régions) | Sources datées                                   |
| E11-4 | `SECURITY.md` et `PRIVACY.md` (version Phase 1 : flux de données, sous-traitants, conservation)                                              | Aucune affirmation de conformité juridique (§85) |
| E11-5 | Rapport de jalon (§121) en français, et mise à jour de `DEVELOPMENT_STATUS.md`                                                               | —                                                |

### 5.4 Ordre d'exécution proposé

| Étape | Contenu                                                                                            | Durée indicative |
| ----- | -------------------------------------------------------------------------------------------------- | ---------------- |
| 1     | E0 (spikes) → **point d'arrêt** : je vous présente les résultats (latence réelle, choix confirmés) | ~3 j             |
| 2     | E1, E2, E3-1/2, E6-1/2/4                                                                           | ~1 semaine       |
| 3     | E5, E7, E8 (P0)                                                                                    | ~1–1,5 semaine   |
| 4     | E3-3/4, E4, E6-3/5, E8 (P1), E9, E10                                                               | ~1 semaine       |
| 5     | E11 → validation sur appareils → rapport de jalon                                                  | ~3 j             |

Les durées sont indicatives ; elles dépendent surtout de votre disponibilité pour les tests sur vrais téléphones.

### 5.5 Hors périmètre de la Phase 1 (rappel explicite)

- Academy (import de documents, RAG, cours).
- Character Studio, avatars, voix personnalisées.
- Profils enfants et adolescents, interface famille.
- Facturation et paiements.
- Recherche web.
- Évaluation de prononciation, vocabulaire intelligent, Language DNA.
- Real-Life Vision (caméra), Table ronde.
- Notifications push, interface d'administration.

Le **schéma** prépare tout cela, mais aucune interface n'est affichée pour ces fonctions.

---

## 6. Annexe : sources

Consultées le 4 décembre 2026, via les résultats de recherche des pages officielles (voir la limite décrite en section 0).

**OpenAI**

- [Pricing](https://developers.openai.com/api/docs/pricing)
- [gpt-realtime-2.1](https://developers.openai.com/api/docs/models/gpt-realtime-2.1)
- [gpt-realtime-2.1-mini](https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini)
- [gpt-realtime](https://developers.openai.com/api/docs/models/gpt-realtime)
- [Realtime costs](https://developers.openai.com/docs/guides/realtime-costs)
- [WebRTC](https://developers.openai.com/api/docs/guides/voice-webrtc)
- [Realtime getting started](https://developers.openai.com/api/docs/guides/realtime)
- [Under-18 API guidance](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance)
- [Terms of Use](https://openai.com/policies/row-terms-of-use/)

**Google**

- [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Vertex AI pricing](https://docs.cloud.google.com/vertex-ai/generative-ai/pricing)
- [Ephemeral tokens](https://ai.google.dev/gemini-api/docs/live-api/ephemeral-tokens)
- Source tierce (date de retrait des modèles) : [Cekura – Gemini Live pricing](https://www.cekura.ai/blogs/gemini-live-api-pricing)

**Anthropic**

- Grille tarifaire des modèles Claude au 3 novembre 2026 (documentation Anthropic) : Haiku 5.5 0,10/0,50 $, Sonnet 5.5 2/10 $, Opus 5.5 4/20 $ par 1 M tokens

**ElevenLabs**

- [Agents pricing](https://elevenlabs.io/pricing/agents)
- [API pricing](https://elevenlabs.io/pricing/api)
- [Voice agent pricing guide](https://elevenlabs.io/blog/ai-voice-agent-pricing-guide)
- Sources tierces contradictoires : [CloudZero](https://www.cloudzero.com/blog/elevenlabs-pricing/), [AssemblyAI](https://www.assemblyai.com/blog/tts-api-pricing)

**Deepgram**

- [Pricing](https://deepgram.com/pricing)

**Azure**

- [Speech pricing](https://azure.microsoft.com/pricing/details/speech/)
- [Microsoft Q&A – Pronunciation Assessment pricing](https://learn.microsoft.com/en-us/answers/questions/5608069/pricing-and-usage-of-pronunciation-assessment-feat)

**Replit**

- [Deployment types](https://docs.replit.com/features/publishing/deployment-types)
- [Deployment pricing](https://docs.replit.com/billing/deployment-pricing)
- [Replit App configuration](https://docs.replit.com/replit-app/configuration)
- [Ports](https://docs.replit.com/features/project-setup/ports)
- [Expo on Replit](https://docs.replit.com/tutorials/expo-on-replit)

**LiveKit / Expo**

- [LiveKit Expo quickstart](https://docs.livekit.io/transport/sdk-platforms/expo/)
- [LiveKit React Native SDK](https://docs.livekit.io/reference/client-sdk-react-native/)
- [Expo – Using LiveKit](https://docs.expo.dev/guides/using-livekit/)

---

_Fin du plan de Phase 0. Prochaine étape : votre validation, et vos réponses aux décisions 🔴 de la section 4._

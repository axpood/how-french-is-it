# Guide SEO pas à pas — How French Is It?

Ce guide explique, pour un débutant, comment faire connaître le site aux moteurs de recherche **honnêtement**, et comment vérifier où on en est. Les captures d'écran sont décrites en texte (entre crochets).

> **À retenir avant tout.** Google décide seul si, quand et comment il indexe et classe une page. Rien dans ce projet ni dans ce guide ne peut garantir une indexation ou une position. Ce que le site garantit, et qui est vérifié automatiquement : chaque page répond, contient son texte sans JavaScript, a un titre, une description et une adresse canonique corrects, et figure dans le sitemap.

---

## 0. Ce que le site fait déjà

| Élément | Où le voir |
|---|---|
| Une vraie adresse par page, qui répond 200 : `…/how-french-is-it/`, `…/quiz/`, `…/overview/`, `…/findings/`, `…/explorer/`, `…/time/`, `…/compare/`, `…/method/`, `…/limitations/`, `…/sources/` | menu du site |
| Chaque page est **pré-rendue** au build (`scripts/prerender.mjs`) : son titre, son texte et ses tableaux sont déjà dans le HTML ; Google n'a pas besoin d'exécuter JavaScript pour les lire | « Afficher le code source » d'une page |
| `<title>` (50–60 caractères) et meta description (120–155 caractères) uniques, balise canonical absolue, Open Graph et Twitter card | `src/lib/seo.ts` |
| Données structurées JSON-LD : `WebSite` (accueil), `Dataset` (page Sources), `BreadcrumbList` (sous-pages) | `src/lib/seo.ts` |
| `sitemap.xml` avec les 10 adresses, date du build | https://axpood.github.io/how-french-is-it/sitemap.xml |
| Les anciens liens `…/#/quiz` redirigent vers `…/quiz/` (réglages conservés) | `index.html` |
| Une adresse inexistante affiche « Page not found » avec un lien vers l'accueil (code 404, sans redirection) | `…/how-french-is-it/nimportequoi/` |
| Les réglages (pays, secteur, année) vont dans l'adresse (`?country=…`) mais ne créent **pas** de pages séparées : la canonical reste l'adresse de base de la page | Explorer, Over time, Compare |
| Aucun cookie, aucun traceur, aucun script externe | — |

### Pourquoi il n'y a pas de `robots.txt`

Un robot ne lit `robots.txt` qu'**à la racine du domaine** : ici `https://axpood.github.io/robots.txt`. Ce site est un « site de projet » GitHub Pages, publié dans le sous-dossier `/how-french-is-it/` : la racine du domaine `axpood.github.io` n'appartient pas à ce dépôt. Un fichier `https://axpood.github.io/how-french-is-it/robots.txt` serait ignoré. On ne compte donc pas dessus : le sitemap est **soumis directement dans Search Console** (étape 1.4). Sans `robots.txt`, rien n'est bloqué : tout est explorable par défaut.

### Contrôler le site soi-même

```bash
npm run build          # construit et pré-rend les 10 pages
npm run check:seo      # contrôle les 10 pages sans JavaScript (codes, titres, descriptions, canonical, JSON-LD, liens, 404)
node scripts/check-seo.mjs --url https://axpood.github.io/how-french-is-it/   # même contrôle sur le site en ligne
```

---

## 1. Google Search Console

### 1.1 Créer la propriété (type « Préfixe de l'URL »)

1. Aller sur https://search.google.com/search-console et se connecter avec un compte Google.
   [Écran d'accueil : deux grandes cases côte à côte, « Domaine » à gauche, « Préfixe de l'URL » à droite.]
2. **Choisir la case de droite, « Préfixe de l'URL »**, et taper exactement :
   `https://axpood.github.io/how-french-is-it/`
   (avec `https://` et la barre finale). Cliquer **Continuer**.
3. Ne **pas** choisir « Domaine » : ce type se vérifie par un enregistrement DNS, et on ne contrôle pas le DNS de `github.io`.

### 1.2 Vérifier la propriété

[Fenêtre « Valider la propriété » : une méthode recommandée en haut (« Fichier HTML »), puis une liste dépliable « Autres méthodes de validation » : Balise HTML, Google Analytics, Google Tag Manager, Fournisseur de nom de domaine.]

Deux méthodes possibles, au choix. **N'invente jamais de code** : utilise uniquement celui que Search Console affiche.

**Méthode A — Fichier HTML (la plus simple)**

1. Télécharger le fichier proposé (nom du type `google1234abcd5678.html`).
2. Le copier **sans le modifier ni le renommer** dans le dossier `public/` du projet.
3. Publier :
   ```bash
   git checkout -b google-verification
   git add public/google*.html
   git commit -m "Add Google Search Console verification file"
   git push -u origin google-verification
   ```
   puis ouvrir une pull request et la fusionner (voir `docs/PUBLISH.md`, « Updating the live site »).
4. Attendre la coche verte dans l'onglet **Actions** (1 à 3 minutes), puis ouvrir dans le navigateur `https://axpood.github.io/how-french-is-it/google1234abcd5678.html` : le fichier doit s'afficher.
5. Revenir dans Search Console et cliquer **Valider**. [Message vert : « Propriété validée ».]

Le fichier doit rester en place : Search Console revérifie régulièrement. Ne le supprime pas.

**Méthode B — Balise meta**

1. Dans « Autres méthodes de validation », ouvrir **Balise HTML**. Search Console affiche une ligne du type
   `<meta name="google-site-verification" content="AbCdEf…" />`.
   Copier **seulement la valeur entre les guillemets de `content`**.
2. Sur GitHub, dans le dépôt : **Settings → Secrets and variables → Actions → onglet Variables → New repository variable**.
   - Name : `GOOGLE_SITE_VERIFICATION`
   - Value : la valeur copiée.
3. Relancer le déploiement : onglet **Actions** → « Build, test and deploy to GitHub Pages » → **Run workflow** (sur `main`).
4. Une fois la coche verte affichée, vérifier avec « Afficher le code source » de l'accueil que la balise `google-site-verification` est présente, puis cliquer **Valider** dans Search Console.

Sans cette variable, aucune balise n'est ajoutée (c'est l'état actuel). La valeur n'est acceptée que si elle contient uniquement des lettres, chiffres, `-` et `_`.

### 1.3 Pourquoi les deux méthodes marchent ici

La propriété « Préfixe de l'URL » porte sur `https://axpood.github.io/how-french-is-it/` : Google cherche le fichier de vérification **à cette adresse-là**, c'est-à-dire dans le dossier du projet, que tu contrôles via `public/`.

### 1.4 Soumettre le sitemap

1. Dans le menu de gauche : **Sitemaps**.
   [Champ « Ajouter un sitemap » précédé de l'adresse de la propriété.]
2. Taper `sitemap.xml` et cliquer **Envoyer**.
3. Après quelques minutes ou quelques jours, la ligne du sitemap indique **« Opération effectuée »** et **10 pages découvertes**. « Impossible de récupérer » juste après l'envoi est fréquent : revenir plus tard.

### 1.5 Inspection de l'URL, puis « Demander l'indexation »

1. Dans la barre de recherche tout en haut (« Inspecter n'importe quelle URL… »), coller `https://axpood.github.io/how-french-is-it/`.
   [Résultat : « L'URL n'est pas sur Google » au début, c'est normal.]
2. Cliquer **Tester l'URL en direct** : le résultat doit être « L'URL est disponible pour Google ». **Afficher la page testée** montre le HTML que Google a lu : le texte de la page doit y être.
3. Cliquer **Demander l'indexation**. Attendre le message de confirmation (une à deux minutes).
4. Recommencer pour les pages principales, **une seule fois chacune** :
   - `…/quiz/`
   - `…/overview/`
   - `…/findings/`
   - `…/method/`
   - `…/sources/`

Le nombre de demandes par jour est limité ; le sitemap suffit pour les autres pages.

---

## 2. Bing Webmaster Tools (Bing, et les moteurs qui utilisent son index)

1. Aller sur https://www.bing.com/webmasters et se connecter (compte Microsoft, Google ou autre proposé).
2. Sur la page d'accueil, choisir **Importer vos sites depuis Google Search Console** → **Importer** → **Continuer**.
   [Fenêtre d'autorisation Google : accepter l'accès en lecture à Search Console.]
3. Cocher `https://axpood.github.io/how-french-is-it/` et cliquer **Importer**. Le site est vérifié sans autre démarche, et les sitemaps déjà envoyés à Google sont importés.
4. Vérifier dans **Sitemaps** (menu de gauche) que `https://axpood.github.io/how-french-is-it/sitemap.xml` apparaît ; sinon cliquer **Soumettre un sitemap** et coller cette adresse.

Faire l'import **après** que la propriété Google est validée (étape 1.2). Si plus tard tu retires l'accès de Bing à ton compte Google, il faudra réimporter ou vérifier autrement.

---

## 3. Comment vérifier où on en est

### 3.1 La requête `site:`

Dans Google, taper :

```
site:axpood.github.io/how-french-is-it
```

Cela liste les pages de ce dossier que Google a déjà dans son index. **Aucun résultat pendant les premiers jours est normal.** Ce chiffre est approximatif ; la source fiable est Search Console.

### 3.2 Le rapport « Pages » de Search Console

Menu de gauche : **Indexation → Pages**.
[Deux compteurs : « Indexées » (vert) et « Non indexées » (gris), avec en dessous la liste des raisons.]

- « Détectée, actuellement non indexée » ou « Explorée, actuellement non indexée » : Google connaît la page mais ne l'a pas (encore) retenue. C'est fréquent pour un site neuf ; patienter.
- « Autre page avec balise canonique correcte » sur une adresse avec `?country=…` : **c'est voulu**, ces adresses de réglages renvoient à la page de base.
- « Introuvable (404) » sur une adresse que tu ne connais pas : quelqu'un a mal recopié un lien ; rien à faire.

### 3.3 Le délai normal

De **quelques jours à plusieurs semaines** pour un site neuf, parfois plus. Il n'y a pas de date garantie.

### 3.4 Ce qu'il ne faut pas faire

- Ne pas cliquer « Demander l'indexation » tous les jours sur la même page : cela n'accélère rien.
- Ne pas acheter de liens, ni s'inscrire dans des annuaires « SEO » payants ou des échanges de liens : c'est contraire aux règles de Google et peut nuire au site.
- Ne pas ajouter de mots-clés cachés, de texte invisible ou de pages copiées : interdit par les règles de Google, et contraire aux principes de ce projet.
- Ne pas modifier les chiffres, les textes de Method et Limitations ou les données pour « plaire » à Google.

### 3.5 Validation des données structurées (à faire toi-même)

Les blocs JSON-LD sont vérifiés automatiquement (syntaxe JSON valide, un bloc par type attendu). Leur validation par les outils de Google n'a **pas** pu être faite d'ici :

1. https://search.google.com/test/rich-results → coller `https://axpood.github.io/how-french-is-it/sources/` (bloc `Dataset` et `BreadcrumbList`), puis l'accueil (bloc `WebSite`).
2. https://validator.schema.org → mêmes adresses, pour une validation Schema.org générale.

Des avertissements sur des propriétés « recommandées » manquantes (par exemple `creator` du jeu de données du site) sont possibles : elles ont été laissées de côté volontairement quand l'information n'était pas sûre. Une **erreur** en revanche serait à corriger.

---

## 4. Aider le site à être trouvé, honnêtement

Les liens depuis d'autres pages aident Google à **découvrir** le site. Ils ne garantissent **aucun** classement.

1. **Dépôt GitHub** : sur la page du dépôt, roue dentée à côté de « About » → champ **Website** : `https://axpood.github.io/how-french-is-it/` ; dans **Description**, une phrase claire, par exemple « Interactive site on where the value of what France buys is added (OECD TiVA data) ».
2. **README** : l'adresse est déjà en haut (« Live site »).
3. **Profil LinkedIn** : section « Projets » (ou « Sélection »), avec l'adresse et une phrase de description.
4. **CV** : une ligne « Projet : How French Is It? — https://axpood.github.io/how-french-is-it/ ».
5. **Là où c'est pertinent** : dans une présentation, un exposé ou un travail de classe qui parle du commerce international ou du made in France, citer l'adresse comme source de tes graphiques.

---

## 5. Ce que tu peux espérer

- **Une recherche sur le nom exact « How French Is It? »** a de bonnes chances de faire apparaître le site **une fois qu'il est indexé**, parce que ce nom figure dans tous les titres et que peu de pages l'utilisent.
- **Une recherche sur des termes génériques** (« valeur ajoutée made in France », « part française de la consommation ») dépend de la concurrence : des sites officiels, des journaux et des institutions publient sur ces sujets. Le site peut ne **jamais** arriver en tête sur ces requêtes, et ce n'est pas un échec technique.

Rien de plus ne peut être promis.

# SCRAP — kit pour le portfolio

Tout ce qu'il faut pour ajouter SCRAP au portfolio (dépôt `mustaphajefferson/Portfolio-`, site achillevalleur.com), au même format que les autres projets : une carte dans `PJ_CARDS` et une page de détail.

---

## 1. Consignes

1. **Ajouter SCRAP juste après Sea Shepherd**, au même format que les autres projets.
2. **Retirer La Calle m'a dit du site** : sa carte dans `PJ_CARDS` et sa page de détail `'la-calle-ma-dit'`. Garder ses images (`img/calle/`, `img/thumbs/la-calle-ma-dit.webp`) dans le dépôt, au cas où.
3. **Mettre Neuf-seizièmes et Défense d'afficher à la fin.**

Ordre final de `PJ_CARDS` :

> Radio Classique · ParisianVibe · AFP · UMA · Méduse · Sea Shepherd · **SCRAP** · Pierre figée · Neuf-seizièmes · Défense d'afficher

Les textes ci-dessous suivent le ton des autres pages ; à ajuster si besoin. Projet fait en binôme : si Goat veut créditer son binôme, lui demander le nom.

---

## 2. Images

Copier `img/scrap/` vers `img/scrap/` et `img/thumbs/scrap.webp` vers `img/thumbs/scrap.webp` dans le portfolio.

- Vignette : `img/thumbs/scrap.webp`, 880 × 549 (paysage, comme UMA ou Sea Shepherd).
- Site vitrine : captures 16:10, en `-s` (900 px) et `-l` (1800 px).
- App : écrans de téléphone 390:844, en `-s` (560 px) et `-l` (1170 px).

---

## 3. La carte

```js
{ slug: 'scrap', title: 'SCRAP', cat: 'app mobile · expérience immersive', img: 'img/thumbs/scrap.webp' }
```

---

## 4. La page de détail

**title** : SCRAP
**kicker** : app mobile & site vitrine

**Couverture** : `scrap-vitrine-accueil` (ar 16/10)
Légende : « Ta ville en morceaux. » L'accueil du site vitrine : les affiches s'attrapent et se lancent.

**lead**

1. « **SCRAP** est une application qui fait sortir les gens dans leur quartier. Les **affiches de la rue** deviennent des **collections à compléter** : on en capture une avec son téléphone, elle devient un **scrap**, numéroté selon le nombre de personnes qui l'ont trouvée avant nous. »
2. « Projet mené **en binôme** pendant le workshop « Expériences immersives » du Mastère Direction Artistique de LISAA, sur le thème de la **ville en réalité augmentée**. La consigne : une expérience qui **sort de l'écran**. Ici, le téléphone n'est qu'un prétexte : tout se passe dans la rue. »

**meta**

```js
[['contexte', 'Workshop LISAA · en binôme'], ['rôle', 'Concept, UX/UI et prototype codé'], ['supports', 'App mobile · site vitrine']]
```

**cols**

1. **Capturer la rue** — « On vise une affiche : le viseur se verrouille tout seul sur ses quatre coins, et elle devient un **scrap**. Son numéro dit sa **rareté** : les cinq premiers à la capturer ont un scrap **mythique**. Une affiche croisée tous les jours devient une trouvaille. »
2. **Coller, collectionner** — « Chaque scrap se colle sur un **scrapbook** personnel, façon moodboard : on le déplace, on le **scotche**, on le **déchire**, on change le papier du fond. Les scraps se rangent aussi en **douze collections**. Quand il en manque un, la **carte** montre où aller le chercher. Une collection complète s'ouvre comme un **pack** et donne un scrap exclusif. »
3. **Une app qui fait sortir** — « Le but n'est pas de garder les gens sur leur téléphone, mais de les **faire marcher**. Pas de rappel culpabilisant, une position qui ne quitte pas le téléphone, un scrapbook privé par défaut : on photographie des affiches, **jamais des gens**. Certaines affiches sont même **vivantes** : l'app reconnaît leur version animée et la joue, sans jamais en faire la publicité. »

**media** (dans cet ordre)

| Bloc | Image(s) | Légende |
|---|---|---|
| Rangée de 2 (ar 16/10) | `scrap-vitrine-viseur` · `scrap-vitrine-capture` | **Le viseur** : il se verrouille sur l'affiche · **La capture** : le papier se décolle du mur, numéroté et tamponné |
| Image (ar 16/10) | `scrap-vitrine-rarete` | Le numéro dit la rareté : mythique, rare, peu vue, commune |
| Texte | — | voir « Le site vitrine » ci-dessous |
| Image (ar 16/10) | `scrap-vitrine-scrapbook` | Le scrapbook, à essayer sur le site : déplacer, scotcher, déchirer, changer de fond |
| Rangée de 2 (ar 16/10) | `scrap-vitrine-collections` · `scrap-vitrine-pack` | **Douze collections** : il manque un scrap aux Concerts · **Le pack** : on tire la languette, le scrap exclusif sort |
| Image (ar 16/10) | `scrap-vitrine-carte` | La carte de Belleville : les scraps repérés et le chemin à pied jusqu'au dernier |
| Rangée de 2 (ar 16/10) | `scrap-vitrine-vivante-colle-fraiche` · `scrap-vitrine-vivante-terrain-vague` | Les affiches vivantes : elles bougent avec la souris et se secouent au clic |
| Texte | — | voir « L'app » ci-dessous |
| Rangée de 4 (ar 390/844) | `scrap-app-01-accueil` · `scrap-app-13-carte` · `scrap-app-19-affiche-vivante` · `scrap-app-21-scrap-capture` | Accueil · Carte · Affiche vivante · Scrap capturé |
| Rangée de 4 (ar 390/844) | `scrap-app-24-scrapbook` · `scrap-app-28-collection` · `scrap-app-31-concerts` · `scrap-app-32-pack` | Scrapbook · Ma collection · Concerts 7/8 · Le pack |
| Image (ar 16/10) | `scrap-vitrine-fin` | La fin du site : télécharger l'app, ou scanner le QR code avec son téléphone |

**Texte « Le site vitrine »**

- « Sur ordinateur et tablette, l'adresse de l'app ouvre un **site vitrine**. On découvre le concept en faisant défiler, et surtout on l'**essaie** : attraper les affiches, en capturer une, déchirer un scrap, ouvrir un pack. »
- « Tout est pensé en **animation** : la page se déchire à l'ouverture, les affiches se décollent du mur, la carte se dessine au défilement. Sur téléphone, la même adresse ouvre directement l'app. »

**Texte « L'app »**

- « Un prototype **codé et testable** sur téléphone : vraie caméra, carte de Belleville, et un compte de démo déjà rempli pour la présentation. »
- « 58 écrans, du lancement aux réglages, sur le **design system** de l'équipe : la typo Inter, un seul rouge pour l'action, une grille apparente en fond. »

---

## 5. Liens

- Site : https://mustaphajefferson.github.io/experience-immersive/ — sur ordinateur, le site vitrine ; sur téléphone, l'app.
- L'app sur ordinateur : https://mustaphajefferson.github.io/experience-immersive/?app
- Le site vitrine sur téléphone : https://mustaphajefferson.github.io/experience-immersive/vitrine/?vitrine

Si le format des pages le permet, ajouter un lien « Voir le site » vers la première adresse.

---

## 6. Idées (facultatif)

- **Vidéo de couverture** : les pages acceptent une vidéo YouTube en couverture (`kind: 'vidéo'`, comme La Calle m'a dit). Une captation du site vitrine en défilement ferait une bonne couverture.
- **Module interactif** : Sea Shepherd a son ticket à gratter et ses languettes. Pour SCRAP, l'équivalent serait une affiche à déchirer ou le pack à ouvrir en tirant la languette.

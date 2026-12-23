# Maquette Pencil : tout sort du design system

Fichier : `design/xxxx.pen`. Le design system (DS) est dans ce fichier et nulle part ailleurs :

- les variables du fichier ;
- les frames de documentation du DS (tokens, composants, états), s'il y en a ;
- les composants réutilisables du fichier.

## La règle

Tout ce qui est posé sur le canvas sort du DS. Si le DS ne contient pas ce qu'il faut (une variable, un composant, un effet, un état, ou la frame DS elle-même), on ne le crée pas. On s'arrête et on pose la question.

On n'invente rien. On ne prend pas « le plus proche » en silence. On ne complète pas le DS de sa propre initiative.

La question tient en une fois : ce qui manque, où on en a besoin, ce que le DS a de plus proche. Puis on attend la réponse.

## Avant de toucher

1. `get_app_state()` : le document actif est le `.pen` visé. Sinon on s'arrête.
2. `read_skill()` : les instructions de pen.dev (schéma, opérations). Elles disent comment faire, ce fichier dit ce qui est permis. En cas de conflit, ce fichier gagne.
3. Lire les variables et les composants réutilisables du fichier. Le fichier fait foi.
4. Lire la frame visée avant de l'éditer.

## Valeurs

- **Couleurs** : fill, stroke et couleur d'ombre sont des variables de couleur du DS. Aucun hex, aucune nouvelle couleur, aucune opacité ajoutée pour en fabriquer une. Seule exception : le transparent.
- **Typographie** : famille, graisse, taille et interlettrage viennent des variables de police du DS. Aucune autre police, aucune autre taille.
- **Espacements** : gap et padding sont des variables d'espacement du DS. Pas de valeur intermédiaire, pas d'arrondi vers une grille de 4 ou de 8.
- **Arrondis et bordures** : ceux du DS, ou 0.
- **Effets** : ceux du DS, avec leurs couches telles que spécifiées. Pas de nouvelle ombre, de nouveau flou, de dégradé, d'opacité, de rotation ni de mode de fusion.
- **États** : survol et focus viennent du DS. Le focus ne remplace jamais le survol.
- **Icônes** : celles du DS uniquement.
- **Images** : celles déjà dans le fichier ou dans ses assets. Pas d'image générée, pas de photo de stock.
- **Variables** : on n'en crée pas, on n'en renomme pas, on n'en supprime pas, on ne change pas leur valeur. Pas de thème.
- **`get_style`** : on ne l'appelle pas. Ce sont des styles de référence de pen.dev. Ici le style est le DS.

## Composants

- Un composant existe pour le besoin : on pose une instance (`ref`). On ne le redessine pas, on ne le copie pas à plat, on ne détache pas l'instance.
- Une variation passe par les surcharges de l'instance (textes, propriétés exposées). Si elle demande de changer la structure, c'est une question.
- Le composant source ne se modifie que sur demande explicite : il met à jour chaque écran qui l'utilise.
- Boutons, liens et états interactifs : ceux du DS, repris à l'identique.
- Pas de nouveau composant, pas de `reusable: true` ajouté de soi-même.

## Structure

- Conteneurs en layout (vertical ou horizontal) avec gap et padding. Pas de positionnement absolu pour empiler ou aligner. Rien ne se chevauche, rien n'est coupé.
- Une frame par écran, nommée comme l'existant. Un nouvel écran ne se crée que sur demande, dans un espace vide du canvas.
- Calques nommés par rôle, comme l'existant. Pas de « Frame 12 ».
- On édite un nœud en place. On ne le supprime pas pour le recréer : le code peut citer les IDs.

## Périmètre

- On ne touche que les frames nommées dans la demande. Pas de nettoyage, d'alignement ni de renommage au passage.
- Intouchables sans demande explicite : les frames de documentation du DS, les archives, les explorations.
- L'habillage des frames de documentation n'est pas le DS. On ne le reprend pas sur un écran.
- Des écrans peuvent porter des valeurs en dur hors DS. Ce ne sont pas des précédents. On ne les recopie pas, on ne les corrige pas sans demande, on les signale. Si un nouvel élément doit s'aligner sur l'une d'elles, c'est une question.
- Pas de variantes, pas d'agents en parallèle, pas d'exploration « Style » ou « Creative » sans demande.
- Édition par le MCP pencil uniquement. Pas d'édition directe du JSON (`sed`, script). La lecture seule est permise.
- Pas de `save` sans demande.

## Contenu

- Les textes viennent de la demande, de l'écran existant ou du code. On n'invente ni chiffre, ni règle, ni libellé. Pas de lorem ipsum : s'il manque un texte, c'est une question.

## De la maquette au code

- On lit les nœuds, les variables et les instances, pas une capture d'écran.
- Une valeur de maquette absente des tokens du code ne devient pas un nouveau token CSS : question.
- Un composant de maquette correspond à un composant de code. Si le code cite déjà un ID Pencil, on le conserve.

## Du code à la maquette

- Le code n'est pas une source du DS. Un état, une variante, un effet ou une valeur présent dans le code mais absent de la maquette n'entre pas dans le DS : on le signale comme écart et on pose la question.
- Mettre à jour un composant d'après le code, c'est reprendre ce que la maquette prévoit déjà, pas importer tout ce que le code contient. Exemple : un `:focus-visible` écrit dans un CSS n'est pas un état « focus » du DS.
- Dans un compte rendu, ne pas présenter une valeur du code comme une décision de design. Dire d'où elle vient (fichier, commit) et qu'elle n'est pas dans la maquette.
- Une variable n'a une valeur par mode (light | dark) que si le code utilise ces deux valeurs. Pas de valeur de mode « pour plus tard ».
- Faire au plus simple. Ne pas proposer de nouveaux noms, de nouvelles variables ni de nouveaux modes pour résoudre un problème : retirer ce qui ne sert pas, garder les noms existants.
- Une pastille de couleur, c'est un seul calque rempli de sa variable. Pas de fond dessous, pas de calques imbriqués, rien à ajouter « pour que ça se voie ».

## Après

- Capture de chaque frame modifiée : rien de coupé, rien qui déborde, rien qui se chevauche.
- Compte rendu : nœuds créés ou modifiés (nom et ID), variables et composants utilisés, valeurs hors DS rencontrées, questions ouvertes.

## Exemple

Demande : « ajoute un bandeau d'alerte orange ». Le DS n'a ni orange ni bandeau. Il a des couleurs d'alerte et une carte. On ne crée pas d'orange, on ne dessine pas de bandeau. On demande : « Ni orange ni bandeau dans le DS. Le plus proche : une carte, ou un bloc dans les couleurs d'alerte. Lequel ? »

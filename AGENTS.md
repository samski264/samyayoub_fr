<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Git

Ces règles existent parce qu’un agent a déjà squashé une PR, reconstitué l’historique avec de nouveaux hash, laissé `origin/dev` sur l’ancien historique, puis recalé `dev` local sur `main` sans mettre à jour le distant. Un autre agent a aussi créé `origin/dev` alors que la demande était seulement de committer et de pousser.

## Interdit sans demande explicite

- Squash, rebase, amend, `reset`, `commit-tree`, filter, ou toute réécriture d’historique.
- Recréer des commits « propres » avec de nouveaux hash pour remplacer des commits existants.
- Merger une PR en squash, rebase, ou avec une stratégie autre que celle déjà utilisée sur le dépôt, sauf si l’utilisateur la nomme.
- Force-push, y compris `--force-with-lease`.
- Créer une branche locale ou distante, y compris `git push -u origin HEAD` quand la branche n’a pas d’upstream.
- Publier une branche d’intégration parallèle (`portfolio-lab-…`, `commit-tree`, PR depuis un snapshot) au lieu de pousser les commits demandés.
- Changer la branche distante cible (`dev` → `main`, ou l’inverse) pour contourner un push refusé.
- Recaler une branche locale sur une autre (`reset` de `dev` vers `main`, checkout d’un autre historique) sans dire à l’utilisateur ce que ça change pour le tracking distant.

Si des fichiers trop lourds, ignorés, ou indésirables sont déjà dans des commits, **arrêter**. Expliquer le problème et attendre. Ne pas squash, ne pas reconstruire l’historique, ne pas publier une branche d’intégration parallèle pour « éviter » ces fichiers.

## Si la demande ne peut pas être faite telle quelle

Si une contrainte empêche de faire exactement ce qui a été demandé, **s’arrêter et le dire**. Ne pas choisir une autre action à la place.

Exemple : l’utilisateur demande de refaire un commit combiné avec `1d1b840`, de le pousser, et de partir de là. L’agent conclut qu’il ne peut pas amender, crée un second commit, le pousse, et prépare le worktree. C’est interdit. Il fallait s’arrêter à « je ne peux pas faire d’amend », le dire, et attendre. Les décisions prises ensuite pour contourner la contrainte sont forcément mauvaises.

## Avant commit, merge, ou push

1. Lire `git status -sb`, la branche courante, son upstream, et `git worktree list`.
2. Comparer avec **l’upstream réel** de la branche (`origin/dev` si on est sur `dev`, `origin/main` si on est sur `main`). Ne pas conclure à partir d’une autre branche.
3. Si l’historique local et distant ont divergé : ne pas pull, rebase, merge, ni force-push. Dire quels commits sont de chaque côté, et attendre.
4. Pousser uniquement vers un distant qui existe déjà. Ne pas créer `origin/<branche>` pour « pouvoir pousser ».
5. Après un merge dans `main`, ne pas laisser `dev` / `origin/dev` sur un historique différent sans que l’utilisateur l’ait décidé.

## Si l’utilisateur demande de commit et push

« Commit », « pousse », « pousse sur le distant », « commit et push » veulent dire : créer les commits demandés, puis les envoyer sur le distant déjà en place. Ça ne veut pas dire créer une branche.

Committer sur la branche courante, puis pousser vers son upstream existant. Si la branche n’a pas d’upstream, ou si le push créerait une nouvelle branche distante : s’arrêter, le dire, et attendre. Si le push est rejeté, s’arrêter et expliquer. Ne pas inventer une autre destination.


## Maquette Pencil (`design/xxxx.pen`)

Avant tout appel au MCP pencil, et avant de coder à partir de la maquette, lire `design/AGENTS.md` en entier et l'appliquer. Ce qui ne se discute pas :

- Tout sort du design system du fichier : ses variables, ses composants réutilisables.
- Si ce qu'il faut n'existe pas dans le design system, on ne le crée pas : on pose la question.
- Aucune nouvelle couleur, police, taille, valeur d'espacement, arrondi, effet, icône, variable ni composant.
- On ne touche que ce qui est demandé. Pas de `save` sans demande.

## Code

- On modifie le moins possible l'architecture de la codebase.
- Si un nom pose problème, on pose la question. On n'invente pas le naming.
- Pas de constante de module en majuscules (`const UNREADABLE = "..."`) pour un message ou pour une valeur qui ne sert qu'à un endroit : on l'écrit en clair là où elle sert.

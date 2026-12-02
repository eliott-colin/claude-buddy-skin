# Contribuer à claude-code-skin

Ce document fixe les règles de contribution au mod `claude-code-skin`. Il complète le `README.md`, qui décrit l'installation et la configuration.

## Structure du dépôt

| Chemin | Rôle |
| --- | --- |
| `hooks/register.tsx` | Code du mod : lecture de `.env`, réduction du logo, effets et rendu animé |
| `hooks/hooks.json` | Déclaration des modules chargés par Claude Code |
| `.claude-plugin/plugin.json` | Manifeste du plugin (nom, version, description) |
| `.env.example` | Valeurs par défaut, lues à chaque démarrage |
| `.env.<nom>.example` | Préréglages prêts à copier en `.env` |
| `ascii.example` | Bibliothèque de dessins `SKIN="..."` |
| `types/` | Déclarations de types du plugin |

Le dossier `.claude-plugin/types/` est généré localement et ignoré par git. Il ne doit pas être versionné.

## Flux de travail

1. Créer une branche depuis `main`, nommée selon la nature du changement : `feat/<sujet>`, `fix/<sujet>`, `docs/<sujet>`, `chore/<sujet>`.
2. Faire des commits courts et ciblés : un commit par changement logique.
3. Ouvrir une pull request vers `main`. Aucun push direct sur `main`.
4. Attendre au moins une relecture avant de fusionner.

## Messages de commit

Les messages suivent la convention [Conventional Commits](https://www.conventionalcommits.org/fr/) et sont rédigés en français, au présent de l'indicatif.

```text
<type>: <description courte, sans point final>

<corps optionnel : le pourquoi du changement>
```

| Type | Usage |
| --- | --- |
| `feat` | Nouvel effet, nouveau préréglage, nouvelle option |
| `fix` | Correction d'un comportement erroné |
| `docs` | README, CONTRIBUTING, commentaires seuls |
| `refactor` | Restructuration du code sans changement de comportement |
| `chore` | Configuration, `.gitignore`, manifeste |

Exemple : `feat: ajoute les préréglages .env Griffith et Lucy`

## Ajouter un préréglage

- Nom de fichier en minuscules, sans accent ni espace : `.env.<nom>.example`.
- Reprendre l'en-tête des préréglages existants : nom, thème et commande `cp .env.<nom>.example .env`.
- Définir explicitement `EFFECT`, les `COLORn`, `DIVIDE` et `SKIN`, avec les commentaires d'usage de `.env.example`.
- Couleurs au format `#RGB` ou `#RRGGBB`, numérotées à partir de `COLOR1` sans trou.
- Vérifier le rendu en local avant d'ouvrir la pull request.

## Ajouter un dessin à `ascii.example`

- Faire précéder le bloc d'un commentaire `#` qui nomme le dessin.
- Encadrer le dessin de guillemets doubles (`SKIN="..."`), une ligne par rangée ; le caractère `"` est interdit à l'intérieur.
- Privilégier le braille (`⠀` à `⣿`) : la réduction `DIVIDE` y est plus fine.
- Mettre à jour la liste des dessins dans le `README.md`.

## Modifier le code

- Identifiants en anglais, commentaires en français.
- Aucune dépendance externe : le mod n'importe que le module `claude-code` fourni par l'hôte.
- Les réglages de rendu restent des constantes nommées en tête de `register.tsx`, chacune commentée.
- Tout nouvel effet s'ajoute à `EFFECTS`, au tableau des effets du `README.md` et au commentaire `EFFECT` de `.env.example` et des préréglages.
- Toute nouvelle variable a une valeur par défaut dans `.env.example` et une valeur de repli dans le code. Une valeur invalide est ignorée, jamais bloquante.
- Aucune erreur de type dans l'éditeur (le `tsconfig.json` s'appuie sur `.claude-plugin/types/`).

## Vérifier un changement

Le dépôt ne contient pas de tests automatisés. Chaque changement est vérifié manuellement :

```bash
cp .env.<nom>.example .env   # ou modifier .env
claude --plugin-dir .
```

À contrôler : logo affiché sans décalage, effet et palette conformes au `.env`, dégradé fixe avec `EFFECT=statique`, valeurs de `.env.example` appliquées en l'absence de `.env`. Indiquer les configurations testées dans la pull request.

## Sécurité et confidentialité

- **Ne jamais versionner `.env`** : il est ignoré par git et reste propre à chaque poste.
- Les fichiers `*.example` ne contiennent que des valeurs d'affichage : aucun secret, token, chemin personnel ou donnée personnelle.
- Les commandes d'installation du `README.md` modifient `~/.claude/settings.json` : toute évolution doit préserver le contenu existant et rester idempotente.

## Checklist de pull request

- [ ] Branche à jour avec `main`
- [ ] Messages de commit conformes à la convention
- [ ] Rendu vérifié en local, configurations testées indiquées
- [ ] `README.md` et `.env.example` mis à jour si une option ou un effet change
- [ ] Aucun fichier `.env` ni secret dans le diff
# claude-buddy-skin

Mod Claude Code qui remplace le logo de l'écran d'accueil par un art ASCII ou braille au choix, animé par des ondes de couleur (argent, rose, lavande, bleu glacé).

## Aperçu

Deux exemples de rendu, obtenus avec les préréglages fournis dans le dépôt :

| Griffith (`.env.griffith.example`) | Lucy (`.env.lucy.example`) |
| --- | --- |
| ![Logo Griffith en braille, dégradé de rouges](docs/screenshots/griffith.png) | ![Logo Lucy en braille, dégradé pastel](docs/screenshots/lucy.png) |

Ces préréglages ne sont que des points de départ : vous pouvez personnaliser votre claude-buddy comme vous le souhaitez, en choisissant le dessin, l'animation et les couleurs. Les sections suivantes détaillent chaque réglage.

## Choisir son logo

```bash
cp .env.example .env
```

Modifier ensuite la variable `SKIN` dans `.env`. La valeur est multiligne, entre guillemets doubles, une ligne par rangée :

```env
SKIN="⠀⣠⣴⣶⣦⣄⠀
⣾⣿⣿⣿⣿⣿⣷
⠙⠻⠿⠿⠿⠟⠋"
```

Le fichier `ascii.example` rassemble des dessins prêts à l'emploi (netrunneuse, chat, fusée, crâne, fantôme, cœur, robot, café, sapin, éclair, champignon, cactus, étoile, lune). Copier le bloc `SKIN="..."` choisi et le coller dans `.env` à la place de la ligne `SKIN` existante. Le caractère `"` est interdit à l'intérieur d'un dessin.

`DIVIDE` réduit le logo d'un facteur donné, en largeur et en hauteur : `DIVIDE=2` divise sa taille par deux, `DIVIDE=1.5` est accepté, `1` conserve la taille d'origine. Pour un dessin entièrement en braille, la réduction se fait point par point et préserve les traits fins ; pour un autre dessin, un caractère sur N est conservé.

Sans `.env`, le skin par défaut de `.env.example` s'affiche. Le fichier `.env` est ignoré par git : chaque personne garde son propre logo.

## Effet et couleurs

`EFFECT` choisit l'animation :

| Valeur | Rendu |
| --- | --- |
| `radial` | anneaux concentriques autour de centres qui se déplacent (défaut) |
| `vague` | ondes horizontales ondulées |
| `diagonale` | bandes diagonales qui défilent |
| `verticale` | bandes horizontales qui défilent de haut en bas |
| `pulsation` | tout le logo change de couleur d'un bloc |
| `statique` | dégradé fixe, sans animation |

Les couleurs se définissent avec `COLOR1`, `COLOR2`, … `COLORn`, sans limite de nombre, au format hexadécimal `#RGB` ou `#RRGGBB`. Elles sont parcourues dans l'ordre numérique. Les numéros manquants sont ignorés, de même que les valeurs invalides.

```env
EFFECT=vague
COLOR1=#00FFCC
COLOR2=#FF00AA
COLOR3=#7A00FF
```

Une variable absente de `.env` reprend la valeur de `.env.example`. Seule exception : dès que `.env` définit au moins une couleur, la palette de `.env.example` est entièrement ignorée.

## Lancement

Pour une session :

```bash
claude --plugin-dir ../claude-buddy-skin
```

Pour toutes les sessions (y compris l'application desktop), ajouter le chemin dans `~/.claude/settings.json` :

```json
{
  "env": {
    "CLAUDE_CODE_PLUGIN_DIRS": "/chemin/vers/claude-buddy-skin"
  }
}
```

> **Avant de lancer une commande copiée depuis ce README, la relire.** Les commandes ci-dessous modifient `~/.claude/settings.json`. Vérifier que le chemin ciblé est le bon et lancer la commande depuis la racine du dépôt.

Pour le faire depuis le terminal sur Mac ou Linux, lancer depuis la racine du dépôt :

```bash
f=~/.claude/settings.json; [ -f "$f" ] || echo '{}' > "$f"
jq --arg d "$PWD" '.env.CLAUDE_CODE_PLUGIN_DIRS |= (if . == null or . == "" then $d elif (split(":") | index($d)) then . else . + ":" + $d end)' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
```

La commande conserve le reste du fichier, ajoute le chemin à la suite d'éventuels dossiers déjà déclarés et ne crée pas de doublon si elle est relancée. Elle requiert `jq` (fourni avec macOS 15 et ultérieur, sinon `brew install jq` ; sous Linux, via le gestionnaire de paquets, par exemple `sudo apt install jq`).

Sous Windows, lancer depuis la racine du dépôt dans PowerShell (5.1 ou 7) :

```powershell
$f = Join-Path $HOME '.claude\settings.json'
if (-not (Test-Path $f)) { New-Item -ItemType Directory -Force (Split-Path $f) | Out-Null; '{}' | Out-File $f -Encoding ascii }
Copy-Item $f "$f.bak" -Force
$s = Get-Content $f -Raw | ConvertFrom-Json
if (-not $s) { $s = [pscustomobject]@{} }
if (-not $s.env) { $s | Add-Member -NotePropertyName env -NotePropertyValue ([pscustomobject]@{}) -Force }
$d = (Get-Location).Path
$cur = $s.env.CLAUDE_CODE_PLUGIN_DIRS
if (-not $cur) { $new = $d } elseif (($cur -split ';') -contains $d) { $new = $cur } else { $new = "$cur;$d" }
$s.env | Add-Member -NotePropertyName CLAUDE_CODE_PLUGIN_DIRS -NotePropertyValue $new -Force
[IO.File]::WriteAllText("$f.tmp", ($s | ConvertTo-Json -Depth 100), (New-Object Text.UTF8Encoding $false))
Move-Item "$f.tmp" $f -Force
```

La commande suit le même principe, avec `;` comme séparateur entre dossiers, car les chemins Windows contiennent déjà `:`. Elle ne requiert pas `jq`, écrit le fichier en UTF-8 sans BOM et conserve l'original dans `settings.json.bak`.

Le dossier est surveillé : une modification de `.env` s'applique au prochain démarrage de session.

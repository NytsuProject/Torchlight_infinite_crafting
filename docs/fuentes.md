# 🔗 Fuentes autorizadas

Catálogo usado por `data/fuentes.json` y por el laboratorio para verificar/citar. Regla de conflicto:
**oficial > prensa > comunidad consolidada > foro**.

| id | fuente | URL | tipo | confianza base |
|----|--------|-----|------|----------------|
| `oficial_tlidb` | Torchlight: Infinite Wiki (patch notes) | https://tlidb.com/ | oficial | alta |
| `tlicompendium` | TLI Compendium — Damage for Beginners | https://tlicompendium.com/en/getting-started/damage-for-beginners | comunidad | alta |
| `tliwiki` | Torchlight Infinite Wiki — Damage Calculation | https://torchlightinfinite.wiki/damage-calculation | comunidad | alta |
| `musabots` | MUSA bots — 12 heroes / 28 traits | https://musabots.com/blog/torchlight-infinite-classes | comunidad | media-alta |
| `vhpg` | VHPG — SS14 tier list & legendary gear | https://www.vhpg.com/ | comunidad | media |
| `tlifaq` | TLI FAQ — tier list actualizable | https://tlifaq.pages.dev/ | comunidad | media |
| `inven` | Inven Global — noticias/crossovers | https://www.invenglobal.com/ | prensa | alta |
| `steam` | Página de Steam (descripción oficial) | https://store.steampowered.com/app/1974050/ | oficial | alta |
| `pcgamesn` | PCGamesN — cobertura de temporada | https://www.pcgamesn.com/torchlight-infinite/ | prensa | media-alta |
| `reddit_tli` | r/TorchlightInfinite — discusión de parche | https://www.reddit.com/r/TorchlightInfinite/ | comunidad | baja-media |
| `arpgfinder` | ARPG Finder — próxima temporada/countdown | https://arpgfinder.com/arpg/torchlight-infinite/ | comunidad | media |

## Cómo verificar una cifra

1. Busca el valor en `oficial_tlidb` (patch notes).
2. Corrobora con `tlicompendium` / `tliwiki` (fórmulas) o `musabots`/`vhpg`/`tlifaq` (datos de héroe).
3. Si coinciden → `confianza: alta`. Si discrepan → anota ambas, usa oficial, marca `confianza: media`.
4. Para fechas de temporada usa `inven`/`steam`/`arpgfinder`.
5. Nunca cites `reddit_tli` como primaria para números; úsala para detectar cambios y luego confirmar en oficial.

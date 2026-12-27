# Piezas de ECC en Casa

Ayudas para Claude al programar. No forman parte de la app: `tools/build-pages.mjs` solo publica `index.html`, `.nojekyll` y `casa/`.

Origen: https://github.com/affaan-m/ECC, versión 2.2.3, commit `88e768f5966094ce7ee163d205ce61c0a566ae31`. Licencia MIT (`LICENSE`).

| Pieza | Para qué |
| --- | --- |
| `.claude/agents/code-reviewer.md` | Busca fallos en un cambio antes de publicarlo |
| `.claude/agents/security-reviewer.md` | Revisa acceso, datos guardados y archivos |
| `.claude/skills/verification-loop/` | Lista de comprobaciones antes de publicar |

Cambios sobre el original: descripciones en español, reglas propias de Casa y, en `verification-loop`, quitadas las secciones «Continuous Mode» (incluida la descarga de Throng, una herramienta externa) e «Integration with Hooks».

No se ha instalado nada más: ni hooks, ni servidores MCP, ni permisos, ni memoria, ni el resto de guías y agentes. No se actualiza solo.

Para quitarlo: borrar esas tres piezas y esta carpeta.

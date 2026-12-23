# Tres en raya

Juego de tres en raya para dos jugadores locales o contra el computador, creado con HTML, CSS y JavaScript, sin frameworks ni dependencias externas.
https://icleegar.github.io/TicTacToe/

## Funcionalidades

- Partidas de jugador contra jugador o contra el computador.
- Tres dificultades: fácil (aleatoria), medio (reglas) y difícil (Minimax).
- Detección de victorias y empates, resaltado de la línea ganadora y reinicio.
- Marcadores independientes por modo, conservados al reiniciar una partida. Se reinician al recargar la página.
- Temas claro y oscuro, animaciones, sonidos y diseño adaptable a móviles.

## Ejecutar localmente

Abre [index.html](index.html) en un navegador moderno. El juego funciona directamente en el navegador; no necesita servidor ni instalación.

## Ejecutar las pruebas

Con Node.js 20 o posterior instalado, ejecuta desde la carpeta del proyecto:

```shell
node --test
```

Node.js solo es necesario para ejecutar las pruebas, no para jugar.

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub y sube los archivos del proyecto a su raíz. En GitHub Free, utiliza un repositorio público.
2. En el repositorio, abre **Settings > Pages**.
3. En **Build and deployment**, selecciona **Deploy from a branch**.
4. Elige la rama que contiene los archivos (por ejemplo, `main`), selecciona la carpeta **/(root)** y guarda.
5. Espera a que termine el despliegue. La página de configuración mostrará la dirección publicada, normalmente `https://USUARIO.github.io/NOMBRE-REPOSITORIO/`.

Si el repositorio se llama `USUARIO.github.io`, la dirección habitual será `https://USUARIO.github.io/`.

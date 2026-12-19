# Leo Plan

Creada y desarrollada por **Leonardo Rebolledo** (2026).

Guía y app web de musculación e hipertrofia pensada para un turno de trabajo 7x7 (7 días de turno y 7 de descanso).

## Qué incluye

- **Hoy:** la sesión que toca según la semana de turno o descanso, con registro rápido de series y temporizador de descanso.
- **Rutina:** plan de 8 semanas (3 ciclos y una descarga), series semanales por músculo y progresión.
- **3D:** modelo anatómico que anima 35 ejercicios y colorea cada músculo según su función (principal, ayuda, estabiliza, opuesto).
- **Técnica:** paso a paso revisado con fichas de la NSCA y del ACE, errores comunes y alternativas.
- **Registro:** marcas guardadas solo en el navegador del dispositivo, con copia en CSV.

En pantallas de teléfono se ve como app con pestañas; en computador, como página completa.

## Cómo abrirla

Es una página estática: `index.html` con sus archivos `.js` y `hmr.json` en la misma carpeta. Ábrela con un servidor web local, por ejemplo:

```
python3 -m http.server 8000
```

y entra a `http://localhost:8000`. Abrir `index.html` con doble clic no carga el modelo 3D, porque el navegador bloquea la lectura de `hmr.json` desde el disco; en ese caso la guía muestra un modelo simplificado.

Las librerías three.js r128 y su GLTFLoader se cargan desde cdnjs y jsDelivr, así que necesita internet.

## Archivos

| Archivo | Contenido |
|---|---|
| `index.html` | Página, estilos y lógica de la app |
| `data.js` | Músculos, ejercicios, planes, ciclos y fuentes |
| `anim.js` | Posturas y equipos de cada ejercicio |
| `model.js` | Visor 3D y animación |
| `hmr.json` | Modelo anatómico human-muscle-rig (glTF con datos embebidos) |
| `hmrmap.js` | Relación entre músculos de la guía y colores del modelo |

## Autor y créditos

Leo Plan: © 2026 Leonardo Rebolledo, creador y desarrollador.

Componentes de terceros: ver [NOTICE.md](NOTICE.md). El modelo 3D es de terceros con licencia CC BY 4.0 y exige mantener su crédito.

## Aviso

Guía de referencia preparada con estudios revisados en diciembre de 2026. No reemplaza la indicación de un médico, profesor o entrenador.

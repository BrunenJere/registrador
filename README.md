# HaveIt

HaveIt (suena a *have it* y a *habit*) es una app web para anotar desde el celular lo que pasa en el día: **ingresos y egresos**,
deporte, tiempo y comidas. Funciona sin internet y guarda todo en el celular.

> Nació como herramienta personal: el objetivo es que anotar sea más fácil que olvidarse.
> Está en uso y se puede probar; si la usás, contame qué te faltó.

## Cómo se hizo

El código lo escribió una IA (Claude, de Anthropic) a partir de una especificación que armé yo:
qué tiene que hacer cada función, cómo se guardan los datos y qué se prueba. Cada función se
revisó conmigo antes de pasar a la siguiente.

## Qué hace

- Se instala en Android desde Chrome ("Agregar a la pantalla principal") y abre sin conexión.
- Los datos quedan en el celular (localStorage). No hay servidor, cuenta ni base de datos, y no
  se envía nada a ningún lado.
- Cada uno elige qué lleva (plata, deporte, comidas, peso, tiempo, hábitos, tareas): lo que se apaga desaparece
  de la pantalla, pero lo anotado no se borra.
- Las categorías de ingresos y egresos y los medios de pago se agregan y se quitan desde los
  ajustes. Quitar una no cambia lo ya anotado.
- Muestra gráficos del día, la semana, el mes o el año (comidas, deporte, plata y tiempo) contra
  objetivos propios, que se cargan en los ajustes y quedan sólo en el celular. En el año: días
  entrenados por semana en promedio y km acumulados, con por dónde habría que ir a la fecha.
- Tiene un seguidor de hábitos: cada uno arma su lista con una meta de días por semana y los
  marca como hechos con un toque.
- Lleva el peso (uno por día) contra un objetivo, que puede ser un número o un rango, y un ritmo
  por semana: muestra si se va arriba o abajo de lo esperado y la línea del mes o del año.
- Organiza tareas para un día, para la semana o sin fecha. Lo que no se hizo queda en
  "Atrasadas" hasta que se decide qué hacer con eso.
- Copia como texto lo que se está mirando (un día, una semana, un mes o un año): un resumen
  legible o, si se elige en los ajustes, todo lo anotado (la plata en filas CSV). La plata entera
  se puede descargar en CSV, y todo se respalda e importa en un archivo JSON.
- No usa IA: todo funciona con reglas propias, para que ande sin internet.

## Estado

| Parte | Qué incluye | Estado |
|---|---|---|
| Plata | Ingresos y egresos, con categorías y medios propios | Hecha |
| Deporte | Correr, fuerza y otras actividades, con el resumen de la semana | Hecha |
| Tiempo | Minutos y en qué fueron, con las horas por tema | Hecha |
| Comidas | Con calorías y macros desde una hoja de cálculo (CSV) | Hecha |
| Guardados | Sesiones y comidas que completan el formulario | Hecha |
| Registros | Gráficos del día, la semana, el mes o el año contra objetivos propios | Hecha |
| Hábitos | Una lista propia, con meta de días por semana, hecho o no hecho | Hecha |
| Peso | Uno por día, con objetivo, ritmo por semana y su línea | Hecha |
| Tareas | Para hoy, la semana o sin fecha, con las atrasadas aparte | Hecha |
| Módulos | Prender o apagar cada parte desde los ajustes | Hecha |
| Respaldo | Descargar e importar todo en un archivo | Hecha |
| Texto libre y voz | Escribir o dictar una frase y que la app la entienda | Postergado |

## Stack

Se llamaba Registrador: el repo y la dirección conservan ese nombre por ahora.

HTML, CSS y JavaScript, sin dependencias. Tipos con JSDoc y `// @ts-check`.
Publicado con GitHub Pages.

## Pruebas

Con Node instalado (v24 o más nuevo), desde la carpeta del repo:

```bash
node --test
```

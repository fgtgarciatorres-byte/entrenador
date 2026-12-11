# Cancha · Asistente de entrenador

Piloto local para un club de baloncesto infantil. Se abre directamente con `index.html`; para probar el micrófono en Chrome o Edge es preferible servir la carpeta en `localhost`.

## Incluye

- Panel de inicio con recomendaciones según partido anterior y próximo rival.
- Registro de jugadores únicamente por dorsal.
- Notas locales por dorsal, sin nombres.
- Importación de resultados desde un CSV con columnas `fecha,rival,resultado,lectura`.
- Formación en siete microcapítulos sobre motivación, estrés, frustración, comunicación y familias.
- Voz mediante Web Speech API: reconocimiento y lectura de respuesta.
- Botón para abrir ChatGPT y copiar el contexto de la consulta. La sesión de ChatGPT permanece en la cuenta del usuario y no se almacenan credenciales.
- Carga de materiales del club en texto, Markdown o JSON desde Formación.
- Resumen automático de victorias, promedio anotado y diferencia media.
- Exportación e importación de una copia local en JSON.
- PWA instalable en móvil con `manifest.json` y `sw.js`.
- Logo oficial BSB integrado en la aplicación.
- Biblioteca validada con fichas de planificación, revisión, feedback, estrés, protección y calidad de datos.
- Registro de fuentes oficiales FIBA/WABC, OMS, APA, IOC y FCB con enlace, fecha y límites de reutilización.
- Informe de validación generado en `library/validation-report.json`.
- Vistas piloto de agente club asesor y agente club organizador, con datos agregados separados de las notas del entrenador.
- Borrador local de sesión para convertir experiencias en aprendizaje compartible tras revisión.

## Ejecutar

```powershell
cd .\entrenador
python -m http.server 4173
```

Abrir `http://localhost:4173`.

## Validación de calidad

Desde la raíz del repositorio:

```powershell
node tools/validate-cancha.mjs
```

El validador comprueba la estructura de la biblioteca, las fuentes, la identidad del equipo y del rival, la compatibilidad de competición, la integración en la interfaz, la caché PWA y la sintaxis de `app.js`. Solo un resultado `PASSED` permite integrar la biblioteca en la versión publicada.

El piloto no presenta todavía autenticación multiusuario ni permisos de servidor. Las vistas del club muestran el modelo de separación y permanecen sin indicadores compartidos hasta que un entrenador autorice una síntesis colectiva.

## Instalar en el teléfono

Publica esta carpeta en GitHub Pages. Desde Chrome o Edge en el teléfono, abre la URL publicada y elige `Instalar app` o `Añadir a pantalla de inicio`. La aplicación guarda los datos en el propio dispositivo.

## Límites del piloto

El análisis automático incluido es local y parte de los partidos que se carguen: no llama a una API de IA ni sincroniza un repositorio remoto del club. Para producción habría que añadir autenticación, permisos por entrenador, servidor, base de datos, repositorio de contenidos y una integración oficial con la API elegida. Las notas, estadísticas y materiales cargados se guardan en `localStorage` del navegador.

## Seguimiento de liga (primera versión)

En **Análisis → Seguimiento de liga**: próximo encuentro por fecha efectiva, resultados
de la última jornada con los seis partidos cerrados, última acta propia y
acumulado publicado por la FCB. Los aplazamientos no cuentan como derrotas ni se
les atribuye un marcador. Si falta un resultado, el panel no lo inventa.

Copia inicial: Canterbury School, Cadete Femenina Autonómica 2026/27,
Liga Regular A (grupo FCB 5250), consultada el 11/12/2026 en el
[calendario completo](https://gesdeportiva.fcbaloncesto.es/informe-calendario-6-5250/calendario)
y en el [parte oficial](https://gesdeportiva.fcbaloncesto.es/informe-resultados-6-5250-28438-28439/resultados-clasificacion-proxima).
Incluye 22 jornadas (132 partidos), 59 marcadores finales y la clasificación.
Los ID compuestos del JSON son identificadores internos del seguimiento.
No son identificadores federativos de equipos o encuentros.

- La aplicación lee `data/league.json` al abrir. No afirma consultar la FCB en directo.
- Para actualizar sin publicar código, exporta la copia colectiva, sustituye los
  resultados y la clasificación contrastados, fija `checkedOn` y `standings.asOf`,
  actualiza `closedRounds` solo con jornadas completas y reimporta el JSON.
  Se conserva la copia anterior si hay un error; una copia anterior al corte
  activo o de otra competición no sustituye la actual.
- No incluyas actas nominativas, dorsales, datos de salud ni notas individuales
  en las instantáneas de liga. El contexto externo se limita a cifras colectivas.
- Validador del seguimiento: `node --test tools/league.test.cjs`. Es distinto del
  validador histórico de biblioteca y PWA, que todavía no está certificado.

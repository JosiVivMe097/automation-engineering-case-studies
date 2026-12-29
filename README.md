# Josías Villa | Automation Engineering — Case Studies

Tres casos técnicos de automatización real desarrollados para flujos editoriales sobre Adobe. Este repositorio conserva **interfaces y extractos de código originales**, no motores de demostración inventados.

**[Explorador interactivo](https://josivivme097.github.io/automation-engineering-case-studies/)** · [Portafolio general](https://github.com/JosiVivMe097/automation-portfolio)

| Proyecto | Evidencia de código | Funcionalidad |
| --- | --- | --- |
| Revisor Editorial IA | [Fuente seleccionada](source/revisor/) · [extractos](excerpts/revisor/) | Beta Glasses: preparación, prevalidación, verificación factual, propuestas de redacción, corrección segura, asistente visual y Arcade |
| OasisPressTools | [Fuente seleccionada](source/press/) · [extractos](excerpts/press/) | Edición, asignaciones, imágenes, vínculos y exportación |
| Oasis Illustrator Tools | [Fuente seleccionada](source/illustrator/) · [extractos](excerpts/illustrator/) | Importación tabular, cuadros, CMYK, Canva e infografías |

## Leer la arquitectura

- Las interfaces proceden de los archivos HTML/CSS de las extensiones originales. Las previsualizaciones web incorporan los estilos e iconos originales y desactivan los scripts de producción. Los clics muestran código y conexiones; **no pretenden ejecutar Adobe**.
- Los extractos indican el archivo original y líneas de procedencia. Las funciones y lógica no se han reescrito. Las líneas que activaron un filtro preventivo están marcadas como omitidas. Los archivos completos seleccionados se conservan en `source/`; no constituyen paquetes instalables.
- Revisor: interfaz original de InCopy **Beta Glasses / BETA Release**, con los recursos y estilos del snapshot de continuidad; la versión estable anterior en InDesign se conserva en source como referencia histórica. Las tarjetas del explorador usan datos ficticios para mostrar estados de preparación, carga y resultados. OasisPressTools: snapshot CEP beta 9.2.4.3. Illustrator: snapshot beta 0.3.2. La presencia de una beta no implica que sea la versión de producción.
- No se incluyen credenciales, configuraciones de despliegue, datos de documentos, archivos de trabajo ni historial privado. Los proyectos de producción permanecen privados. Los extractos se publican con fines de revisión técnica; no se otorga una licencia de redistribución.

## Ejecutar la interfaz de lectura

Desde la raíz, sirve los archivos con `python -m http.server 8000` y abre el puerto 8000 en el navegador. No necesita credenciales ni conexiones a Adobe. Los archivos `index.html`, `app.js` y `catalog.js` son el explorador de portafolio, no el software de producción.

### Navegación y compatibilidad

Los paneles fueron desarrollados para CEP 5 (Adobe CC 2014); en navegadores modernos pueden existir diferencias visuales. El navegador permite elegir una función, recorrerla con Anterior/Siguiente y ver su traza técnica. OasisPressTools incluye 26 funciones enlazadas a fragmentos originales, entre ellas Links y B/N. Arcade es la excepción local: utiliza el controlador original de los minijuegos en Canvas, sin conexión con Adobe ni servicios externos.

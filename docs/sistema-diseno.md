# Sistema de diseño GTog Fresh

## Identidad aprobada
Nombre GTog; lema GET TOGETHER. Logo oficial `assets/gtog-logo-oficial.png` (1105 × 350, extraído byte a byte del recurso incrustado de v5). Usar proporción natural, sin recrear símbolo ni tipografía. Fondo blanco y padding de 4 px de la cabecera de referencia; ancho 155 px escritorio, 122 px móvil. No sustituir por iconos genéricos. No se incluye variante vectorial no aprobada.

| Token | Claro | Oscuro |
|---|---|---|
| Fondo | #F4F1FF | #101321 |
| Superficie | #FFFFFF | #1B2032 |
| Texto | #172037 | #F3F4FA |
| Texto secundario | #647087 | #A8B0C3 |
| Primario | #6554E8 | #A69AFF |
| Texto sobre primario | #FFFFFF | #101321 |
| Borde | #E6E3F0 | #35394B |
| Superficie suave | #E9E6FF | #292541 |
| Menta semántica | #087963 | #43D3B5 |
| Error | #B42318 | #FFB4AB |
| Fondo éxito | #DCF5ED | #173A36 |

Menta de marca #24B69B para acentos y barras; no usar como texto pequeño sobre blanco sin comprobar contraste. Inter, 400/500/600/700/800, fallback system-ui,sans-serif. Base 14 px; títulos h1 30 px escritorio/25 móvil, h2 20 px. En móvil inputs 16 px. El frontend aloja Inter con su licencia OFL para servir la fuente desde el mismo origen.

## Ritmo visual (v6 incluye ajuste v2)
- Contenedor principal 1050 px máximo, cabecera 1120 px; padding horizontal 24 escritorio / 14 móvil; tarjeta borde 1 px, radio 18, padding 22 escritorio /17 móvil; separación 16.
- Botones mínimo 44 px, radio 10, primario sólido, secundario neutro, peligro explícito; disabled y loading distinguibles; focus visible 2 px con offset.
- Etiquetas margin 16 arriba /7 abajo, line-height 1.45. Grupos de campos 16 px, títulos de sección margen inferior 14, secciones padding 24 vertical (20 móvil pequeño). Opciones filas con gap 10, margin vertical 10. No amontonar selector de tipo, fechas y opciones. Etiqueta asociada a input.
- Filas de campos en columnas a partir del espacio disponible; bajo 560 px apilar, gap 14. Sin anchuras rígidas que corten texto, wrap para nombres y enlaces.
- Tarjetas de eventos 3 columnas, 2 bajo 800 px, 1 bajo 720. Bajo 720 navegación inferior del anfitrión con safe-area y espacio reservado; no cubrir acciones. Public/guest sin nav privada. Resultados matriz por páginas de columnas: hasta 480→2; 720→3; 1000→5; más→10. No scroll horizontal de página.
- Tema: claro inicial incluso si SO oscuro; una luna de 44×44, contorno gris inactiva y rellena violeta activa; `aria-pressed`, nombre accesible, foco, una pulsación. Aplicar sin reconstruir vistas ni perder inputs; restaurar preferencia válida desde almacenamiento local, fallback claro si falla. No tema automático.

## Componentes a reutilizar
Shell host/public/auth, logo, luna, botones, tarjeta, etiqueta/field/error, selector modalidad/tipo, lista dinámica de opciones/candidatas, paso de creación y resumen, tarjeta evento, badges de estado con texto, indicadores, invitado/avatar, filtro y lista, matriz/alternativa por fecha, alerta, toast, confirmación, empty state, skeleton y error. Mantener colores/espacios en CSS variables compartidas, evitar CSS copiado por pantalla.

- Fecha y hora son campos independientes. Una hora opcional puede borrarse sin alterar su fecha. El fin queda vacío hasta que el anfitrión lo indique. La hora de fin solo está disponible al indicar fecha de fin. En tarjetas, detalle y resumen se muestra la precisión informada. «Horas antes» queda deshabilitada en fecha definida sin hora de inicio, con una explicación junto al selector. Las candidatas solo muestran fecha y hora de inicio opcional.
- El selector de plataformas usa una cuadrícula compacta de opciones de selección única con nombre visible, foco y estado seleccionado. `PlatformIdentity` muestra el icono neutro local de videollamada junto al nombre de cada plataforma en el selector, el resumen y el detalle. «Otra plataforma» permite indicar un nombre sin cambiar el enlace de reunión. Cuando se incorporen los logotipos autorizados, mantener sus proporciones, colores y contraste en ambos temas. [Fuentes e incorporación de recursos](seguimiento-implementacion.md#recursos-de-plataformas-pendientes).
- El resumen de publicación y el detalle comparten la cabecera con degradado y las tarjetas de `EventPreview` para horario, ubicación o conexión, respuestas, invitados e inscripción. Las tarjetas del evento se distribuyen en dos columnas en escritorio y se apilan en móvil. Las candidatas muestran la fecha civil, con día del mes, mes y día de la semana. La hora y el fin se muestran cuando existen. Los invitados guardados aparecen con iniciales y los contactos disponibles. La lista muestra cinco por defecto y permite expandirla.
- El detalle identifica el estado real con un distintivo de texto en la cabecera y ofrece las acciones de la ruta según el estado. En publicado muestra el enlace público devuelto por el servidor cuando existe. La vista previa conserva la acción de publicar separada de las acciones de edición.
- Gestión usa la vista de evento aprobada en Datos generales y secciones específicas para realizar cambios. Las acciones de cancelación, revocación, eliminación y cambio de ronda muestran una confirmación con sus consecuencias. La lista de invitados conserva iniciales y contactos. Las secciones y acciones saltan de línea en pantallas estrechas.
- El teléfono reutiliza un selector nativo de país y prefijo, con bandera, nombre y búsqueda, más un campo `tel`. Los dos controles se apilan en móvil. Las banderas se representan con caracteres Unicode.
- La ubicación presencial usa campos de texto para lugar, dirección e indicaciones, manteniendo el espaciado de formulario de v6.

## Accesibilidad propuesta como requisito de entrega
WCAG 2.2 AA como objetivo de pruebas (no se certifica el HTML). Contraste, navegación por teclado, foco al abrir/cerrar diálogo, nombres accesibles, aria-live para cambios relevantes, estados con texto no solo color, tabla con encabezados y alternativas, zoom 200%, reduced motion. El titular revisa manualmente 320/375/768/1280 px en Chrome y Edge. Las diferencias visuales respecto de v6 deben justificarse por accesibilidad o contrato y validarse con el usuario.

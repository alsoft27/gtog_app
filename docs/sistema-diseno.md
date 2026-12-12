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
- El último paso de creación, la confirmación de publicación y el alta de invitados en publicados integran un aviso informativo con el icono de correo cuando corresponde. Gestionar evento es la acción principal tras publicar. El seguimiento presenta «Sin envío registrado» con el estilo de estado neutro.
- La confirmación de publicación o alta añade un indicador temporal de correo. El resultado completo usa verde e iconos de correo y confirmación. El resultado parcial o sin confirmar mantiene el estilo informativo neutro y la navegación sigue disponible.
- El detalle identifica el estado real con un distintivo de texto en la cabecera y ofrece las acciones de la ruta según el estado. En publicado muestra el enlace público devuelto por el servidor cuando existe. La vista previa conserva la acción de publicar separada de las acciones de edición.
- Gestión usa la vista de evento aprobada en Datos generales y secciones específicas para realizar cambios. Las acciones de cancelación, revocación, eliminación y cambio de ronda muestran una confirmación con sus consecuencias. La lista de invitados conserva iniciales y contactos. Las secciones y acciones saltan de línea en pantallas estrechas.
- La papelera de Organizo y Gestión es una acción secundaria de 44 px con el color destructivo de GTog Fresh. El diálogo nativo destaca que la acción es irreversible, enfoca primero Cancelar y devuelve el foco al cerrar.
- Seguimiento presenta comparativas antes del listado de invitados. Las barras incluyen recuentos y porcentajes como texto. Los máximos de disponibilidad, incluidos los empates, llevan etiqueta visible además del color. Los contadores y filtros se adaptan a la anchura. Convocatoria distingue preparar el mensaje, abrir WhatsApp, declarar el envío y copiar el enlace individual.
- Convocatoria usa cuatro indicadores, búsqueda y filtros rápidos. Cada fila separa identidad y contactos, disponibilidad de los canales y estado real de la invitación. El texto explica los canales no disponibles. La selección es común a correo y WhatsApp y se conserva al cambiar de filtro. Las acciones permanecen accesibles al desplazar el listado con selección, dentro de su contenedor y por encima del contenido de la lista.
- Copiar desde convocatoria, seguimiento o gestión de la inscripción pública cambia el icono y el texto del botón durante tres segundos tras completar la copia. El aviso de éxito se anuncia mediante una región accesible. Si falla el portapapeles, se muestra el texto seleccionable para copia manual.
- El teléfono reutiliza un selector nativo de país y prefijo, con bandera, nombre y búsqueda, más un campo `tel`. Los dos controles se apilan en móvil. Las banderas se representan con caracteres Unicode.
- La ubicación presencial usa campos de texto para lugar, dirección e indicaciones, manteniendo el espaciado de formulario de v6.

### Patrón de listados de invitados

- Usar la fila de convocatoria como referencia para la tarjeta compacta de invitado. Mostrar el avatar con iniciales, el nombre en negrita y solo los contactos informados, con iconos y texto accesible. Permitir saltos de línea en nombres y contactos largos. Mantener borde, radio, separación y colores temáticos comunes.
- En escritorio, colocar identidad, información de contexto, estado de invitación y acciones en columnas cuando estén presentes. En móvil, apilar esos grupos en el mismo orden. La selección de convocatoria se mantiene junto a la identidad y sus acciones de envío siguen agrupadas en la barra de selección.
- En seguimiento, situar la comparativa antes del listado. Identificar la participación con una etiqueta de texto, separada del estado de invitación. Para fecha definida, mostrar la opción y el momento de respuesta cuando estén disponibles. Para fecha por definir, mostrar hasta dos candidatas elegidas al inicio y desplegar el resto con un control de teclado. Distinguir «Sin disponibilidad» de «Pendiente». Conservar la fecha civil y mostrar la hora cuando exista.
- En gestión y creación, presentar las acciones por fila que correspondan al contexto. Identificar los invitados pendientes de guardar y conservar los avisos por fila durante el alta. En detalle y resumen, mostrar los primeros cinco invitados guardados y ofrecer expansión sin añadir acciones de edición.
- Reutilizar el buscador con etiqueta visible donde ya exista búsqueda, junto con los filtros de la pantalla. Distinguir lista vacía, filtro sin coincidencias y carga. Los controles de expansión deben indicar el total y su estado accesible.

### Invitación e inscripción pública

El mapa conserva el marcador violeta y presenta el aviso de ubicación orientativa debajo de la imagen. La dirección y las indicaciones del anfitrión siguen visibles y «Cómo llegar» se reserva a las coordenadas válidas de la proyección del servidor.

La inscripción reúne evento, identidad y selección en una página, con una única acción principal. La cuenta activa aparece mediante su nombre y el correo opcional tiene una explicación breve. Invitación individual y Participo comparten las tarjetas, los controles de respuesta y la presentación del muro. La confirmación de un acuse usa la tarjeta de estado y ofrece acciones acordes a sus credenciales.

El aviso de inicio de sesión abre con el candado, el título y el estado de respuesta pendiente de registrar. La confirmación con correo y sin sesión abre con la tarjeta de confirmación y su icono verde, seguida por la tarjeta de activación en violeta suave con beneficios, aviso de spam y acceso secundario al reenvío. El foco pasa al título del nuevo estado. Ambos usan «Detalles del evento» al final, con fondo neutro, espaciado compacto y el acceso al mapa cuando corresponde.

Mis eventos usa dos pestañas de navegación con estado activo visible, «Organizo» y «Participo». Mantiene Crear evento en la cabecera. Participo emplea las tarjetas del dashboard y reutiliza sus filtros. Se conservan el logo oficial, Inter, los temas y las medidas táctiles.


El layout público muestra el logotipo y la luna. Una cabecera con degradado presenta título, descripción, modalidad, tipo y estado. Debajo se agrupan horario, lugar o plataforma y la acción principal de la visita. La dirección permanece disponible al abrir el mapa o si el proveedor falla. El mapa estático se centra en el marcador grande de color violeta principal (`#6554e8`) y conserva la atribución de Mapbox. Usa zoom 16 para una ubicación fiable y 15 para una aproximada. El mapa aproximado presenta el aviso accesible «Ubicación aproximada» y reserva «Cómo llegar» para ubicaciones fiables.

Las respuestas de fecha definida se muestran con casillas, etiqueta del anfitrión y área táctil de al menos 44 px. La consulta señala día, mes, año y hora disponible en tarjetas de selección múltiple. Presenta el recuento seleccionado y una elección explícita para ninguna fecha. La confirmación accesible y la respuesta guardada aparecen al completarse la escritura. Los resultados usan barras con texto y una matriz paginada, con alternativas por persona y por fecha.

El editor de candidatas comparte una etiqueta visible de fecha y el control desplegable «Añadir hora (opcional)». La fecha ocupa su propio campo y el selector de hora permanece plegado al crear una candidata sin hora. Una hora existente se muestra en el encabezado del desplegable. «Quitar hora» limpia el campo, pliega el control y devuelve el foco al encabezado. La medianoche explícita se muestra como hora.

Fecha definida usa el texto «Selecciona todas las opciones que correspondan» y un contador accesible. Al editar se precargan todas las opciones guardadas que sigan vigentes. En seguimiento, `EventGuestRow` presenta las etiquetas elegidas con expansión y `ResultComparison` usa barras independientes con los porcentajes del backend.

La edición de un publicado reutiliza los campos de creación en una sola pantalla. El diálogo «Cambiar planificación del evento» muestra el total de respuestas afectadas y explica el borrado y los datos que se conservan. Cancelar devuelve al formulario con los cambios introducidos. El detalle muestra la confirmación de guardado y consulta los datos vigentes.

El muro ocupa una sección compacta bajo los datos y acciones principales. Usa avatar con iniciales, etiqueta «Anfitrión», marca temporal y texto plano con saltos de línea. La publicación y el borrado muestran avisos accesibles. El borrado se confirma en diálogo y actualizar vuelve a la primera página. Los controles se adaptan a móvil y a ambos temas.

### Correos transaccionales

El backend mantiene las plantillas GTog Fresh validadas, con logo oficial, versión HTML y alternativa de texto plano. La aplicación Angular conserva su tema y tipografía locales. [Referencia de diseño y validación de los correos](backend-reference/correos-transaccionales.md).

## Accesibilidad propuesta como requisito de entrega
WCAG 2.2 AA como objetivo de pruebas (no se certifica el HTML). Contraste, navegación por teclado, foco al abrir/cerrar diálogo, nombres accesibles, aria-live para cambios relevantes, estados con texto no solo color, tabla con encabezados y alternativas, zoom 200%, reduced motion. El titular revisa manualmente 320/375/768/1280 px en Chrome y Edge. Las diferencias visuales respecto de v6 deben justificarse por accesibilidad o contrato y validarse con el usuario.

Los bordes de los campos activos y de las tarjetas de selección de plataforma usan el token `--field-border`. Su contraste con la superficie alcanza al menos 3:1 en claro y oscuro.

# Jenny Candia · sitio de tienda

Primera versión para Jenny Candia Quiroz, Directora Independiente Yanbal en Santa Cruz de la Sierra. Interfaz en español, adaptable a móviles y con precios de muestra en bolivianos.

## Funciones incluidas

- Inicio editorial con categorías, productos destacados y presentación de Jenny.
- Catálogo con búsqueda, filtro de categorías y páginas de producto.
- Bolsa persistente en el navegador, ajuste de cantidades y pedido resumido por WhatsApp.
- Reservas de clientas con código único, código de consultora y total calculado por la base de datos.
- Panel admin para asignar códigos, consultar quién atiende cada reserva y registrar confirmación de reserva y pago.
- Formulario de interés de nuevas consultoras, validado con Zod en servidor.
- API de postulaciones conectable a Supabase. Catálogo con lectura de productos/stock en Supabase y actualización de existencias mediante Realtime cuando está configurado.
- Esquema PostgreSQL para catálogo, stock, clientes, direcciones, pedidos, pagos, cupones, postulaciones, reseñas y ajustes; políticas RLS y 20 registros de demostración.
- Metadatos, robots y sitemap.

## Preparación

Requisitos: Node.js 20+ y un proyecto Supabase.

1. Copia .env.example como .env.local.
2. Configura NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_WHATSAPP_NUMBER, NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY. El número de WhatsApp debe tener formato internacional, solo dígitos.
3. Ejecuta en orden `supabase/schema.sql`, `supabase/c13_accounts.sql` y `supabase/c14_reservations.sql` desde el SQL Editor de Supabase. Revisa los registros de demostración antes de ofrecer productos.
4. Ejecuta npm install y npm run dev.

No expongas SUPABASE_SERVICE_ROLE_KEY al navegador ni la uses con prefijo NEXT_PUBLIC_.

## Despliegue gratuito

Este proyecto usa Next.js con Route Handlers para inscripciones, pedidos, administración e inventario. GitHub Pages solo sirve archivos estáticos: no ejecuta estos endpoints, y sus condiciones excluyen las tiendas orientadas a transacciones comerciales. No se debe publicar la tienda en GitHub Pages.

Para conservar las funciones de servidor, utiliza Netlify con su adaptador oficial de Next.js y conecta el repositorio de GitHub. El plan Free acepta proyectos comerciales y tiene un límite mensual de créditos; si se agotan, el sitio puede pausarse hasta el siguiente período. Revisa los límites vigentes de Netlify antes de publicar.

1. Mantén el repositorio de código privado y conecta solo ese repositorio desde Netlify.
2. Configura las variables del bloque siguiente en Netlify (Site configuration > Environment variables); no las guardes en GitHub.
3. En un proyecto Supabase de producción, ejecuta `supabase/schema.sql`, `supabase/c13_accounts.sql` y `supabase/c14_reservations.sql` en ese orden desde el SQL Editor.
4. Importa el repositorio como un proyecto Next.js en Netlify, despliega y comprueba el catálogo, inscripción, cuenta e inventario antes de compartir la URL.
5. Pon `NEXT_PUBLIC_SITE_URL` igual a la URL publicada. Para cambiar el sitio, actualiza y vuelve a desplegar el mismo repositorio.

Netlify detecta Next.js y configura su función de servidor durante la importación. Supabase es un servicio aparte: conserva su propio plan y límites.

## Pendiente antes de producción

Sin configuración de Supabase, el sitio muestra productos y stock de demostración. Con Supabase conectado, el catálogo lee productos y existencias de la base de datos y se actualiza al recibir cambios Realtime. Sustituye nombres, imágenes, precios y stock por el catálogo autorizado antes de publicar.

Las reservas quedan guardadas con código, consultora, datos de contacto y productos, y esperan confirmación de stock. La imagen de QR Mercantil Santa Cruz entregada por Jenny se muestra junto al total, pero contiene Bs 0,00 y no es un QR dinámico. La reserva no cambia ese QR ni confirma el pago. La administradora debe revisar el comprobante y marcar el pago desde el panel. El QR dinámico y la conciliación automática requieren documentación y acceso de comercio a la API de cobro del banco o una pasarela aprobada; no se deben alterar a mano los datos de un QR bancario.

El formulario guarda postulaciones si Supabase está configurado. Falta agregar notificaciones, panel administrativo, autenticación/roles, rate limiting y protección antispam. Confirma el aviso de privacidad y consentimiento con Jenny antes de publicar. Las postulaciones se consultan en la tabla consultant_applications.

## Siguiente etapa

Conectar una API de cobro autorizada, conciliación por webhook y reserva transaccional de inventario. El QR dinámico solo debe activarse con credenciales y especificación entregadas por el proveedor.


# Tribu Fit Club · Actualización 16

En teléfonos, las tarjetas presentan la disciplina y su ilustración lado a lado. La descripción se puede desplegar con «Ver detalles». Los horarios, la disponibilidad y la reserva siguen a la vista. Al recorrer las clases se retira la barra flotante. El acceso a los pases permanece en el encabezado.

El salto de Katia reserva espacio por encima de la figura. Se activa con toque, ratón, Enter o espacio. Se respeta la preferencia de movimiento reducido. El equipo utiliza la foto disponible de Katia y conserva iniciales para quienes todavía no tienen retrato.

El servidor publica /sitemap.xml y /robots.txt. Si conectas un dominio propio, configura PUBLIC_SITE_URL con la dirección completa, incluido https://. Sin esa variable usa el dominio de Railway, Render o la dirección actual de Tribu.

## Actualizar el proyecto existente

1. Descomprime el ZIP. Copia el contenido de tribu-fit-club a la raíz de tu proyecto existente. Conserva tu carpeta .git, las variables de entorno y server/.env.
2. Desde la raíz ejecuta npm ci y npm run build.
3. Sube los cambios a la rama conectada a Railway y comprueba que termine el despliegue. Mantén las variables actuales de producción. No actives VITE_DEMO.
4. Abre la página en el teléfono y recarga. Comprueba Jump, Ver detalles, Mis pases y /sitemap.xml.

Esta actualización no requiere migraciones, reiniciar la base de datos ni volver a ejecutar db:setup.

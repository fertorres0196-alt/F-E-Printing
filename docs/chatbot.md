# Chatbot del sitio

Ventana de chat flotante para la portada de F-E Printing. Responde preguntas frecuentes con información ya publicada en el sitio y canaliza a contacto todo lo que no está publicado (precios, tiempos de entrega, mínimos).

Funciona como sitio estático: no necesita servidor, base de datos ni claves de API.

## Archivos

| Archivo | Qué hace |
|---|---|
| `assets/js/chatbot-knowledge.js` | Base de conocimiento: intenciones, palabras clave y respuestas. **Es el único archivo que hay que tocar para cambiar textos.** |
| `assets/js/chatbot-engine.js` | Motor puro (sin DOM): normaliza el texto y elige la intención con mayor puntaje. |
| `assets/js/chatbot-widget.js` | Ventana: lanzador, panel, mensajes, respuestas sugeridas, teclado, móvil y conexión opcional a un backend. |
| `assets/css/chatbot.css` | Estilos con la paleta y tipografías del Quick Guide. |
| `tests/chatbot-engine.test.js` | Pruebas del motor y validación de la base de conocimiento. |

Los scripts se cargan en este orden al final de `index.html`: motor, base de conocimiento, ventana.

## Cómo editar respuestas

En `chatbot-knowledge.js`, cada intención tiene:

```js
{
  id: "contacto",
  priority: 2,                      // desempata cuando dos intenciones empatan
  keywords: ["correo*", "telefono*", "hablar con"],
  response: {
    blocks: [
      { type: "p", text: "Puedes contactarnos por estos medios:" },
      { type: "links", items: [{ label: "33 3190 6229", href: "tel:+523331906229" }] }
    ],
    quickReplies: ["Cotizar", "Servicios"]
  }
}
```

- Palabras clave sin acentos y en minúsculas. `etiqueta*` coincide por prefijo; `caja rigida` es una frase y cuenta doble.
- Los enlaces solo aceptan `mailto:`, `tel:`, `https://` o anclas internas (`#video`).
- Regla de contenido: no agregues precios, tiempos ni promesas que no estén aprobados y publicados.

Después de cualquier cambio, ejecuta las pruebas:

```bash
npm test   # o: node --test
```

Las pruebas fallan si un botón sugerido no lleva a ninguna intención, si hay ids duplicados o si un enlace usa un esquema no permitido.

## Conectar un asistente con IA (opcional)

La ventana puede pedir las respuestas a un servicio propio. Si el servicio falla o tarda más de `timeoutMs`, responde el motor local, así que el chat nunca se queda sin respuesta.

```html
<script>
  window.FEChatConfig = { endpoint: "https://tu-dominio.com/api/chat", timeoutMs: 12000 };
</script>
<!-- antes de chatbot-widget.js -->
```

Contrato del servicio:

- Petición `POST` JSON: `{ "message": "texto del usuario", "history": [{ "role": "user" | "assistant", "content": "..." }] }`
- Respuesta JSON: `{ "reply": "texto plano; párrafos separados por una línea en blanco" }`

La respuesta se muestra como texto plano (no se interpreta HTML).

**Seguridad:** nunca pongas una clave de API en el navegador. El servicio debe ser una función del lado del servidor (por ejemplo, Cloudflare Workers, Vercel o Netlify Functions) que guarde la clave como variable de entorno, limite la frecuencia de peticiones y restrinja el origen a `feprinting.mx`.

## Analítica

El documento emite eventos que se pueden enviar a Google Analytics u otra herramienta:

```js
document.addEventListener("fechat:message", (e) => {
  // e.detail = { intentId, matched, source: "local" | "remote" }
  // matched === false indica una pregunta sin respuesta: útil para ampliar la base.
});
```

También existen `fechat:open` y `fechat:close`. Cualquier elemento con el atributo `data-fe-chat-open` abre la ventana.

## Comportamiento y accesibilidad

- Escritorio: panel flotante de 390 × 620 px. Móvil (≤ 560 px): pantalla completa, con bloqueo del desplazamiento de la página.
- Teclado: `Enter` envía, `Esc` cierra y devuelve el foco al botón.
- Lectores de pantalla: historial con `role="log"` y `aria-live`, botones con nombre accesible.
- Movimiento reducido: sin animaciones ni pausa de escritura simulada.
- La conversación se conserva mientras la pestaña está abierta (`sessionStorage`) y se borra al cerrarla. No se guarda nada en un servidor.

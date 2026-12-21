/*
 * F-E Printing · Base de conocimiento del chatbot
 *
 * Todas las respuestas salen del contenido publicado en el sitio
 * (Quick Guide, video institucional y datos de contacto). No agregues
 * precios, tiempos de entrega ni promesas que no estén aprobados.
 *
 * Formato de una respuesta:
 *   blocks: [
 *     { type: "p", text: "...", title?: "..." },   // párrafo
 *     { type: "list", items: ["...", "..."] },     // lista
 *     { type: "links", items: [{ label, href }] }  // enlaces (mailto:, tel:, https:, #)
 *   ]
 *   quickReplies: ["Servicios", ...]                // botones sugeridos
 *
 * Palabras clave: se comparan sin acentos y en minúsculas.
 *   "etiqueta*"         → prefijo (etiqueta, etiquetas, etiquetado…)
 *   "caja rigida"       → frase (palabras consecutivas, cuenta doble)
 *   { k: "donde", w: .5 } → peso personalizado
 * Prioridad: desempata cuando dos intenciones obtienen el mismo puntaje.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.FEChatKnowledge = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var LINKS = {
    correo: { label: "fer.torres@feprinting.mx", href: "mailto:fer.torres@feprinting.mx" },
    cotizar: {
      label: "Enviar solicitud por correo",
      href: "mailto:fer.torres@feprinting.mx?subject=Solicitud%20de%20cotizaci%C3%B3n"
    },
    telefono: { label: "33 3190 6229", href: "tel:+523331906229" },
    sitio: { label: "feprinting.mx", href: "https://feprinting.mx" }
  };

  var MENU = ["Servicios", "Sectores", "Planta", "Cotizar", "Contacto"];
  var DESPUES_DE_LINEA = ["Cotizar", "Servicios", "Contacto"];

  var LINEAS = [
    {
      id: "empaque-plegadizo",
      nombre: "Empaque plegadizo",
      descripcion: "Fondo automático o semiautomático, tapa con lengüeta. Cartulina impresa, troquelada y pegada.",
      keywords: ["plegadiz*", "empaque plegadizo", "caja plegadiza", "cartulina*", "lengueta*", "fondo automatico"]
    },
    {
      id: "caja-rigida",
      nombre: "Caja rígida",
      descripcion: "Empaque premium forrado para lanzamientos, ediciones especiales y regalo.",
      keywords: ["rigid*", "caja rigida", "forrad*", "premium", "regalo*", "lanzamiento*", "edicion especial", "ediciones especiales"]
    },
    {
      id: "etiqueta-en-rollo",
      nombre: "Etiqueta en rollo",
      descripcion: "Autoadherible en impresión digital HP Indigo. Tirajes cortos y datos variables.",
      keywords: ["etiqueta*", "rollo*", "autoadherible*", "adherible*", "sticker*", "indigo", "datos variables", "tirajes cortos"]
    },
    {
      id: "corrugado",
      nombre: "Corrugado",
      descripcion: "Cajas regulares (RSC) y troqueladas, impresas en flexo u offset, para toda la cadena logística.",
      keywords: ["corrugado*", "rsc", "embalaje*", "logistica", "flexo*"]
    },
    {
      id: "microcorrugado",
      nombre: "Microcorrugado",
      descripcion: "Cajas de envío tipo mailer y exhibidores: resistencia de corrugado con impresión fina.",
      keywords: ["microcorrugado*", "micro corrugado", "mailer*", "exhibidor*", "caja de envio", "cajas de envio"]
    }
  ];

  var SECTORES = [
    { id: "farmaceutica", nombre: "Farmacéutica", keywords: ["farmac*", "medicament*", "laboratorio*"] },
    { id: "alimentos", nombre: "Alimentos", keywords: ["aliment*", "comida*"] },
    { id: "tequila", nombre: "Tequila y bebidas", keywords: ["tequil*", "bebida*", "licor*", "mezcal*"] },
    { id: "cosmetica", nombre: "Cosmética y belleza", keywords: ["cosmetic*", "belleza"] },
    { id: "automotriz", nombre: "Automotriz", keywords: ["automotri*", "autopart*"] },
    { id: "ferreteria", nombre: "Ferretería", keywords: ["ferreter*"] }
  ];

  var intents = [
    {
      id: "servicios",
      priority: 1,
      keywords: ["servicio*", "producto*", "linea*", "catalogo", "que hacen", "que ofrecen", "que manejan", "caja*", "empaque*", "impresion*"],
      response: {
        blocks: [
          { type: "p", text: "Manejamos cinco líneas de empaque e impresión:" },
          { type: "list", items: LINEAS.map(function (l) { return l.nombre; }) },
          { type: "p", text: "¿Sobre cuál quieres saber más?" }
        ],
        quickReplies: LINEAS.map(function (l) { return l.nombre; })
      }
    },
    {
      id: "sectores",
      priority: 2,
      keywords: ["sector*", "industria*", "giro*", "clientes", "atienden"],
      response: {
        blocks: [
          { type: "p", text: "Atendemos estas industrias, con empaque a la medida de cada sector:" },
          { type: "list", items: SECTORES.map(function (s) { return s.nombre; }) }
        ],
        quickReplies: ["Servicios", "Cotizar", "Contacto"]
      }
    },
    {
      id: "planta",
      priority: 2,
      keywords: ["planta", "maquinaria", "maquina*", "equipo*", "heidelberg", "speedmaster", "offset", "prensa*", "ctp", "preprensa", "troquel*", "tecnologia*", "digital"],
      response: {
        blocks: [
          { type: "p", text: "Nuestra planta está en Guadalajara, Jalisco. Trabajamos con dos tecnologías de impresión, offset y digital:" },
          {
            type: "list",
            items: [
              "Impresión offset: Heidelberg Speedmaster",
              "Preprensa CTP",
              "Impresión digital HP Indigo",
              "Flujo integrado en planta: CTP → Prensa → Troquel",
              "100% control de proceso"
            ]
          }
        ],
        quickReplies: ["Servicios", "Sectores", "Cotizar"]
      }
    },
    {
      id: "experiencia",
      priority: 2,
      keywords: ["experiencia", "anos", "trayectoria", "trazabilidad", "calidad", "quienes son", "quienes somos"],
      response: {
        blocks: [
          { type: "p", text: "F-E Printing es una imprenta mexicana de empaque e impresión de alto valor, con más de 20 años de oficio y 100% de trazabilidad." },
          { type: "p", text: "Convertimos retos técnicos en soluciones que cuidan el producto, la marca y el costo de nuestros clientes." }
        ],
        quickReplies: ["Servicios", "Planta", "Contacto"]
      }
    },
    {
      id: "ubicacion",
      priority: 2,
      keywords: ["ubicacion", "ubicados", "ubican", "direccion", "guadalajara", "jalisco", { k: "donde", w: 0.5 }],
      response: {
        blocks: [
          { type: "p", text: "Estamos en Guadalajara, Jalisco, México. Para más detalles, contáctanos:" },
          { type: "links", items: [LINKS.telefono, LINKS.correo] }
        ],
        quickReplies: ["Planta", "Servicios"]
      }
    },
    {
      id: "contacto",
      priority: 2,
      keywords: ["contacto", "contactar*", "correo*", "email", "mail", "telefono*", "llamar", "numero", "whatsapp", "asesor*", "hablar con"],
      response: {
        blocks: [
          { type: "p", text: "Puedes contactarnos por estos medios:" },
          { type: "links", items: [LINKS.correo, LINKS.telefono, LINKS.sitio] }
        ],
        quickReplies: ["Cotizar", "Servicios"]
      }
    },
    {
      id: "cotizar",
      priority: 4,
      keywords: ["cotiza*", "presupuesto*", "pedido*", "ordenar", "comprar"],
      response: {
        blocks: [
          { type: "p", text: "Para cotizar tu proyecto, escríbenos o llámanos y cuéntanos qué necesitas:" },
          { type: "links", items: [LINKS.cotizar, LINKS.telefono] }
        ],
        quickReplies: ["Servicios", "Sectores"]
      }
    },
    {
      id: "precios",
      priority: 5,
      keywords: ["precio*", "costo*", "cuest*", "cuanto cuest*", "cuanto sale*", "cuanto cobr*", "tarifa*"],
      response: {
        blocks: [
          { type: "p", text: "En este chat no manejo precios. Para cotizar tu proyecto, escríbenos o llámanos:" },
          { type: "links", items: [LINKS.cotizar, LINKS.telefono] }
        ],
        quickReplies: ["Servicios", "Contacto"]
      }
    },
    {
      id: "dato-no-disponible",
      priority: 5,
      keywords: ["tiempo de entrega", "tiempos de entrega", "entrega*", "tardan", "demora", "minimo*", "minima*", "muestra*"],
      response: {
        blocks: [
          { type: "p", text: "Ese dato no lo tengo en este chat. Nuestro equipo te lo confirma según tu proyecto:" },
          { type: "links", items: [LINKS.correo, LINKS.telefono] }
        ],
        quickReplies: ["Servicios", "Cotizar"]
      }
    },
    {
      id: "video",
      priority: 2,
      keywords: ["video*"],
      response: {
        blocks: [
          { type: "p", text: "Nuestro video institucional está en la portada del sitio." },
          { type: "links", items: [{ label: "Ver video", href: "#video" }] }
        ],
        quickReplies: ["Servicios", "Planta"]
      }
    },
    {
      id: "saludo",
      priority: 0,
      keywords: ["hola", "buen dia", "buenos dias", "buenas", "buenas tardes", "buenas noches", "que tal", "saludos"],
      response: {
        blocks: [{ type: "p", text: "¡Hola! ¿En qué te puedo ayudar?" }],
        quickReplies: MENU
      }
    },
    {
      id: "gracias",
      priority: 0,
      keywords: ["gracias", "muchas gracias", "excelente", "perfecto"],
      response: {
        blocks: [{ type: "p", text: "Con gusto. Si necesitas algo más, aquí estoy." }],
        quickReplies: MENU
      }
    },
    {
      id: "despedida",
      priority: 0,
      keywords: ["adios", "hasta luego", "bye", "nos vemos"],
      response: {
        blocks: [{ type: "p", text: "Gracias por visitar F-E Printing. Hasta pronto." }],
        quickReplies: []
      }
    }
  ];

  LINEAS.forEach(function (l) {
    intents.push({
      id: l.id,
      priority: 3,
      keywords: l.keywords,
      response: {
        blocks: [{ type: "p", title: l.nombre, text: l.descripcion }],
        quickReplies: DESPUES_DE_LINEA
      }
    });
  });

  SECTORES.forEach(function (s) {
    intents.push({
      id: "sector-" + s.id,
      priority: 3,
      keywords: s.keywords,
      response: {
        blocks: [{ type: "p", text: "Sí. " + s.nombre + " es una de las industrias que atendemos, con empaque a la medida de cada sector." }],
        quickReplies: ["Servicios", "Cotizar", "Contacto"]
      }
    });
  });

  return {
    version: 1,
    welcome: {
      blocks: [
        { type: "p", text: "Hola, soy el asistente virtual de F-E Printing." },
        { type: "p", text: "Te puedo dar información sobre nuestras líneas de empaque e impresión, la planta, las industrias que atendemos y cómo contactarnos." }
      ],
      quickReplies: MENU
    },
    fallback: {
      blocks: [
        { type: "p", text: "No tengo una respuesta para eso en este chat." },
        { type: "p", text: "Puedo ayudarte con nuestras líneas de producto, la planta, las industrias que atendemos o cómo contactarnos. También puedes escribirnos directamente:" },
        { type: "links", items: [LINKS.correo, LINKS.telefono] }
      ],
      quickReplies: MENU
    },
    intents: intents
  };
});

// Pruebas del motor y la base de conocimiento del chatbot.
// Ejecutar con: node --test
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../assets/js/chatbot-engine.js");
const kb = require("../assets/js/chatbot-knowledge.js");

const intentOf = (text) => engine.reply(text, kb).intentId;

test("normaliza acentos, mayúsculas y signos", () => {
  assert.equal(engine.normalize("¿Cuánto CUESTA la Caja Rígida?"), "cuanto cuesta la caja rigida");
  assert.equal(engine.normalize("  ñandú!!  "), "nandu");
  assert.equal(engine.normalize(null), "");
});

test("limita la longitud del texto procesado", () => {
  const largo = "a".repeat(engine.MAX_INPUT + 100);
  assert.equal(engine.normalize(largo).length, engine.MAX_INPUT);
});

test("texto vacío o sin coincidencias usa la respuesta de respaldo", () => {
  assert.equal(intentOf(""), "fallback");
  assert.equal(intentOf("   ?? "), "fallback");
  assert.equal(intentOf("¿quién ganó el partido?"), "fallback");
  assert.equal(engine.reply("xyz", kb).matched, false);
});

test("detecta cada línea de producto", () => {
  assert.equal(intentOf("Me interesa el empaque plegadizo"), "empaque-plegadizo");
  assert.equal(intentOf("¿hacen cajas rígidas para regalo?"), "caja-rigida");
  assert.equal(intentOf("Necesito etiquetas en rollo"), "etiqueta-en-rollo");
  assert.equal(intentOf("cajas de corrugado"), "corrugado");
  assert.equal(intentOf("micro corrugado para mi tienda"), "microcorrugado");
  assert.equal(intentOf("cajas de envío tipo mailer"), "microcorrugado");
});

test("microcorrugado no se confunde con corrugado", () => {
  assert.equal(intentOf("microcorrugado"), "microcorrugado");
  assert.equal(intentOf("corrugado"), "corrugado");
});

test("preguntas generales llevan al menú de servicios", () => {
  assert.equal(intentOf("¿Qué servicios tienen?"), "servicios");
  assert.equal(intentOf("busco cajas"), "servicios");
});

test("un sector específico gana sobre la pregunta general", () => {
  assert.equal(intentOf("¿Hacen empaque farmacéutico?"), "sector-farmaceutica");
  assert.equal(intentOf("Tengo una marca de tequila"), "sector-tequila");
  assert.equal(intentOf("¿Qué industrias atienden?"), "sectores");
});

test("precios y datos no publicados no se inventan", () => {
  assert.equal(intentOf("¿Cuánto cuestan las etiquetas?"), "precios");
  assert.equal(intentOf("¿Cuál es el tiempo de entrega?"), "dato-no-disponible");
  assert.equal(intentOf("pedido mínimo de corrugado"), "dato-no-disponible");
});

test("cotizar, contacto y ubicación", () => {
  assert.equal(intentOf("Quiero cotizar"), "cotizar");
  assert.equal(intentOf("Quiero una cotización de etiquetas"), "cotizar");
  assert.equal(intentOf("¿Cuál es su teléfono?"), "contacto");
  assert.equal(intentOf("¿Dónde están ubicados?"), "ubicacion");
});

test("el saludo cede ante una pregunta concreta", () => {
  assert.equal(intentOf("hola"), "saludo");
  assert.equal(intentOf("hola, quiero etiquetas"), "etiqueta-en-rollo");
});

test("todas las respuestas rápidas llevan a una intención conocida", () => {
  const respuestas = [kb.welcome, kb.fallback, ...kb.intents.map((i) => i.response)];
  const chips = new Set(respuestas.flatMap((r) => r.quickReplies || []));
  for (const chip of chips) {
    assert.notEqual(intentOf(chip), "fallback", `"${chip}" no tiene intención`);
  }
});

test("la base de conocimiento es válida y segura", () => {
  const ids = new Set();
  const respuestas = [kb.welcome, kb.fallback, ...kb.intents.map((i) => i.response)];
  for (const intent of kb.intents) {
    assert.ok(!ids.has(intent.id), `id duplicado: ${intent.id}`);
    ids.add(intent.id);
    assert.ok(intent.keywords.length > 0, `${intent.id} sin palabras clave`);
  }
  for (const r of respuestas) {
    assert.ok(Array.isArray(r.blocks) && r.blocks.length > 0);
    for (const b of r.blocks) {
      assert.ok(["p", "list", "links"].includes(b.type), `bloque desconocido: ${b.type}`);
      if (b.type === "links") {
        for (const link of b.items) {
          assert.match(link.href, /^(mailto:|tel:|https:\/\/|#)/, `enlace no permitido: ${link.href}`);
        }
      }
    }
  }
});

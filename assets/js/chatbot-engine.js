/*
 * F-E Printing · Motor de respuestas del chatbot
 *
 * Lógica pura y sin dependencias del DOM: recibe el texto del usuario y la
 * base de conocimiento, y devuelve la respuesta de la intención con mayor
 * puntaje. Se puede probar en Node (`node --test`) y usar en el
 * navegador como `window.FEChatEngine`.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.FEChatEngine = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var MAX_INPUT = 500;

  /** Minúsculas, sin acentos ni signos; espacios simples. */
  function normalize(text) {
    return String(text == null ? "" : text)
      .slice(0, MAX_INPUT)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function tokenize(text) {
    var n = normalize(text);
    return n ? n.split(" ") : [];
  }

  function tokenMatches(token, pattern) {
    if (pattern.charAt(pattern.length - 1) === "*") {
      return token.indexOf(pattern.slice(0, -1)) === 0;
    }
    return token === pattern;
  }

  /** Compila una palabra clave ("etiqueta*", "caja rigida" o { k, w }). */
  function compileKeyword(raw) {
    var k = typeof raw === "string" ? raw : raw.k;
    var isPrefix = /\*\s*$/.test(k);
    var parts = normalize(k).split(" ");
    if (isPrefix) parts[parts.length - 1] += "*";
    var isPhrase = parts.length > 1;
    var weight = typeof raw === "object" && typeof raw.w === "number" ? raw.w : (isPhrase ? 2 : 1);
    return { parts: parts, weight: weight };
  }

  function keywordMatches(tokens, kw) {
    var n = kw.parts.length;
    for (var i = 0; i + n <= tokens.length; i++) {
      var ok = true;
      for (var j = 0; j < n; j++) {
        if (!tokenMatches(tokens[i + j], kw.parts[j])) { ok = false; break; }
      }
      if (ok) return true;
    }
    return false;
  }

  /** Precompila las palabras clave una sola vez por base de conocimiento. */
  function compile(knowledge) {
    if (knowledge.__compiled) return knowledge.__compiled;
    var compiled = knowledge.intents.map(function (intent) {
      return {
        intent: intent,
        keywords: intent.keywords.map(compileKeyword)
      };
    });
    Object.defineProperty(knowledge, "__compiled", { value: compiled, enumerable: false });
    return compiled;
  }

  /** Puntaje de cada intención para un texto; útil para depurar. */
  function rank(text, knowledge) {
    var tokens = tokenize(text);
    if (!tokens.length) return [];
    return compile(knowledge)
      .map(function (c) {
        var score = 0;
        c.keywords.forEach(function (kw) {
          if (keywordMatches(tokens, kw)) score += kw.weight;
        });
        return { id: c.intent.id, score: score, priority: c.intent.priority || 0, intent: c.intent };
      })
      .filter(function (r) { return r.score > 0; })
      .sort(function (a, b) {
        return b.score - a.score || b.priority - a.priority;
      });
  }

  /**
   * Devuelve { intentId, response, matched }.
   * matched = false cuando se usó la respuesta de respaldo.
   */
  function reply(text, knowledge) {
    var ranking = rank(text, knowledge);
    if (!ranking.length) {
      return { intentId: "fallback", response: knowledge.fallback, matched: false };
    }
    var best = ranking[0];
    return { intentId: best.id, response: best.intent.response, matched: true };
  }

  return {
    normalize: normalize,
    tokenize: tokenize,
    rank: rank,
    reply: reply,
    MAX_INPUT: MAX_INPUT
  };
});

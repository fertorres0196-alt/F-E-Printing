/*
 * F-E Printing · Ventana de chat
 *
 * Depende de chatbot-engine.js y chatbot-knowledge.js (cárgalos antes).
 *
 * Configuración opcional, antes de cargar este archivo:
 *   window.FEChatConfig = {
 *     endpoint: "https://tu-backend/api/chat", // respuestas de un servicio propio (p. ej. IA)
 *     timeoutMs: 12000,                         // si falla o tarda, responde el motor local
 *     typingDelay: 550                          // pausa simulada antes de responder (ms)
 *   };
 *
 * Eventos: el documento recibe "fechat:open", "fechat:close" y
 * "fechat:message" (detail: { intentId, matched, source }) para analítica.
 * Cualquier elemento con [data-fe-chat-open] abre la ventana.
 */
(function () {
  "use strict";

  var engine = window.FEChatEngine;
  var kb = window.FEChatKnowledge;
  if (!engine || !kb || !document.body) return;

  var config = Object.assign(
    { endpoint: null, timeoutMs: 12000, typingDelay: 550, storageKey: "fe-chat:v1", maxHistory: 60 },
    window.FEChatConfig || {}
  );

  var SAFE_HREF = /^(mailto:|tel:|https:\/\/|#)/i;
  var mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var mqCoarse = window.matchMedia("(pointer: coarse)");
  var mqSmall = window.matchMedia("(max-width: 560px)");

  var ICONS = {
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4.5 5.5h15a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4.5 3.5v-3.5h-1a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Z"/><path d="M8 10.5h8M8 13.5h5"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    reset: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/></svg>',
    send: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12h15M13 6l6 6-6 6"/></svg>'
  };

  /* ---------- Utilidades DOM ---------- */
  function h(tag, props, children) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (key) {
      var value = props[key];
      if (value == null || value === false) return;
      if (key === "className") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key === "html") node.innerHTML = value; // solo constantes (íconos)
      else node.setAttribute(key, value === true ? "" : value);
    });
    (children || []).forEach(function (child) {
      if (child) node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    });
    return node;
  }

  function emit(name, detail) {
    try { document.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) { /* navegadores antiguos */ }
  }

  /* ---------- Persistencia (por pestaña) ---------- */
  var store = {
    load: function () {
      try { return JSON.parse(window.sessionStorage.getItem(config.storageKey)) || null; } catch (e) { return null; }
    },
    save: function (state) {
      try { window.sessionStorage.setItem(config.storageKey, JSON.stringify(state)); } catch (e) { /* modo privado o cuota llena */ }
    },
    clear: function () {
      try { window.sessionStorage.removeItem(config.storageKey); } catch (e) { /* sin acceso */ }
    }
  };

  function responseById(id) {
    if (id === "welcome") return kb.welcome;
    if (id === "fallback") return kb.fallback;
    for (var i = 0; i < kb.intents.length; i++) {
      if (kb.intents[i].id === id) return kb.intents[i].response;
    }
    return kb.fallback;
  }

  /* ---------- Estructura ---------- */
  var hasMonogram = !!document.getElementById("fe-monograma");
  var brandMark = hasMonogram
    ? h("span", { className: "fe-chat__mark", html: '<svg aria-hidden="true" focusable="false"><use href="#fe-monograma"></use></svg>' })
    : h("span", { className: "fe-chat__mark fe-chat__mark--text", text: "F-E" });

  var LABEL_CLOSED = "Pregúntanos";
  var LABEL_OPEN = "Cerrar chat";
  var launcherLabel = h("span", { className: "fe-chat__launcher-label", text: LABEL_CLOSED });
  var launcher = h("button", {
    type: "button",
    className: "fe-chat__launcher",
    "aria-expanded": "false",
    "aria-controls": "fe-chat-panel"
  }, [
    h("span", { className: "fe-chat__launcher-icon fe-chat__launcher-icon--chat", html: ICONS.chat }),
    h("span", { className: "fe-chat__launcher-icon fe-chat__launcher-icon--close", html: ICONS.close }),
    launcherLabel
  ]);

  var resetBtn = h("button", { type: "button", className: "fe-chat__icon-btn", "aria-label": "Reiniciar conversación", title: "Reiniciar conversación", html: ICONS.reset });
  var closeBtn = h("button", { type: "button", className: "fe-chat__icon-btn", "aria-label": "Cerrar chat", title: "Cerrar", html: ICONS.close });

  var log = h("div", {
    className: "fe-chat__log",
    role: "log",
    "aria-live": "polite",
    "aria-relevant": "additions",
    "aria-label": "Conversación",
    tabindex: "0"
  });
  var chips = h("div", { className: "fe-chat__chips", role: "group", "aria-label": "Respuestas sugeridas" });

  var input = h("input", {
    id: "fe-chat-input",
    className: "fe-chat__input",
    type: "text",
    autocomplete: "off",
    enterkeyhint: "send",
    maxlength: String(engine.MAX_INPUT),
    placeholder: "Escribe tu pregunta…"
  });
  var sendBtn = h("button", { type: "submit", className: "fe-chat__send", "aria-label": "Enviar mensaje", html: ICONS.send });
  var form = h("form", { className: "fe-chat__form", novalidate: true }, [
    h("label", { className: "fe-chat__sr", for: "fe-chat-input", text: "Escribe tu pregunta" }),
    input,
    sendBtn
  ]);

  var panel = h("section", {
    id: "fe-chat-panel",
    className: "fe-chat__panel",
    role: "dialog",
    "aria-modal": "false",
    "aria-labelledby": "fe-chat-title",
    hidden: true
  }, [
    h("header", { className: "fe-chat__header" }, [
      brandMark,
      h("div", { className: "fe-chat__heading" }, [
        h("h2", { id: "fe-chat-title", className: "fe-chat__title", text: "F-E Printing" }),
        h("p", { className: "fe-chat__subtitle", text: "Asistente virtual" })
      ]),
      resetBtn,
      closeBtn
    ]),
    log,
    chips,
    form,
    h("p", { className: "fe-chat__note", text: "Respuestas automáticas con información de feprinting.mx" })
  ]);

  var root = h("div", { className: "fe-chat", "data-state": "closed" }, [panel, launcher]);
  document.body.appendChild(root);

  /* ---------- Render de mensajes ---------- */
  function renderBlocks(container, blocks) {
    blocks.forEach(function (block) {
      if (block.type === "p") {
        var p = h("p");
        if (block.title) {
          p.appendChild(h("strong", { text: block.title }));
          p.appendChild(h("br"));
        }
        p.appendChild(document.createTextNode(block.text));
        container.appendChild(p);
      } else if (block.type === "list") {
        container.appendChild(h("ul", null, block.items.map(function (item) { return h("li", { text: item }); })));
      } else if (block.type === "links") {
        var list = h("ul", { className: "fe-chat__links" });
        block.items.forEach(function (link) {
          if (!SAFE_HREF.test(link.href)) return;
          var external = /^https:/i.test(link.href);
          list.appendChild(h("li", null, [
            h("a", {
              href: link.href,
              text: link.label,
              target: external ? "_blank" : null,
              rel: external ? "noopener" : null
            })
          ]));
        });
        container.appendChild(list);
      }
    });
  }

  function textToBlocks(text) {
    return String(text).split(/\n{2,}/).map(function (t) { return { type: "p", text: t.trim() }; })
      .filter(function (b) { return b.text; });
  }

  function addMessage(entry) {
    var isUser = entry.from === "user";
    var bubble = h("div", { className: "fe-chat__msg " + (isUser ? "fe-chat__msg--user" : "fe-chat__msg--bot") });
    bubble.appendChild(h("span", { className: "fe-chat__sr", text: isUser ? "Tú: " : "Asistente: " }));
    if (isUser) {
      bubble.appendChild(h("p", { text: entry.text }));
    } else {
      var response = entry.text != null ? { blocks: textToBlocks(entry.text) } : responseById(entry.intentId);
      renderBlocks(bubble, response.blocks);
    }
    log.appendChild(bubble);
    scrollToEnd();
    return bubble;
  }

  function setChips(list) {
    chips.textContent = "";
    (list || []).forEach(function (label) {
      chips.appendChild(h("button", { type: "button", className: "fe-chat__chip", text: label }));
    });
    chips.hidden = !chips.childNodes.length;
    scrollToEnd(); // las sugerencias reducen el alto del historial
  }

  function scrollToEnd() {
    log.scrollTop = log.scrollHeight;
  }

  var typingNode = null;
  function setTyping(on) {
    if (on && !typingNode) {
      typingNode = h("div", { className: "fe-chat__msg fe-chat__msg--bot fe-chat__typing", "aria-hidden": "true" }, [
        h("span"), h("span"), h("span")
      ]);
      log.appendChild(typingNode);
      scrollToEnd();
    } else if (!on && typingNode) {
      typingNode.remove();
      typingNode = null;
    }
    root.setAttribute("aria-busy", on ? "true" : "false");
    sendBtn.disabled = on;
  }

  /* ---------- Estado ---------- */
  var state = store.load() || { open: false, messages: [] };
  if (!Array.isArray(state.messages)) state.messages = [];

  function persist() {
    state.messages = state.messages.slice(-config.maxHistory);
    store.save(state);
  }

  function push(entry) {
    state.messages.push(entry);
    persist();
    addMessage(entry);
  }

  function lastQuickReplies() {
    for (var i = state.messages.length - 1; i >= 0; i--) {
      var m = state.messages[i];
      if (m.from === "bot") return m.text != null ? kb.welcome.quickReplies : (responseById(m.intentId).quickReplies || []);
    }
    return kb.welcome.quickReplies;
  }

  function greet() {
    push({ from: "bot", intentId: "welcome" });
    setChips(kb.welcome.quickReplies);
  }

  function restore() {
    log.textContent = "";
    if (!state.messages.length) { greet(); return; }
    state.messages.forEach(addMessage);
    setChips(lastQuickReplies());
  }

  /* ---------- Respuestas ---------- */
  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function askRemote(text) {
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, config.timeoutMs) : null;
    var history = state.messages.slice(-10).map(function (m) {
      return { role: m.from === "user" ? "user" : "assistant", content: m.text != null ? m.text : m.intentId };
    });
    return fetch(config.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, history: history }),
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!data || typeof data.reply !== "string" || !data.reply.trim()) throw new Error("Respuesta vacía");
        return data.reply;
      })
      .finally(function () { if (timer) clearTimeout(timer); });
  }

  var busy = false;
  function send(raw) {
    var text = String(raw || "").trim().slice(0, engine.MAX_INPUT);
    if (!text || busy) return;
    busy = true;
    push({ from: "user", text: text });
    setChips([]);
    setTyping(true);

    var delay = mqReduce.matches ? 0 : config.typingDelay;
    var local = engine.reply(text, kb);
    var answer = config.endpoint
      ? askRemote(text).then(
          function (reply) { return { entry: { from: "bot", text: reply }, meta: { intentId: null, matched: true, source: "remote" } }; },
          function () { return null; }
        )
      : Promise.resolve(null);

    Promise.all([answer, wait(delay)]).then(function (results) {
      var remote = results[0];
      var result = remote || {
        entry: { from: "bot", intentId: local.intentId },
        meta: { intentId: local.intentId, matched: local.matched, source: "local" }
      };
      setTyping(false);
      push(result.entry);
      setChips(result.entry.text != null ? kb.welcome.quickReplies : (local.response.quickReplies || []));
      emit("fechat:message", result.meta);
      busy = false;
      if (!mqCoarse.matches) input.focus();
    });
  }

  /* ---------- Abrir / cerrar ---------- */
  function isOpen() { return root.getAttribute("data-state") === "open"; }

  function open(options) {
    var focus = !(options && options.focus === false);
    if (isOpen()) return;
    panel.hidden = false;
    root.setAttribute("data-state", "open");
    launcher.setAttribute("aria-expanded", "true");
    launcherLabel.textContent = LABEL_OPEN;
    document.documentElement.classList.toggle("fe-chat-lock", mqSmall.matches);
    state.open = true;
    persist();
    if (!log.childNodes.length) restore();
    scrollToEnd();
    if (focus) (mqCoarse.matches ? closeBtn : input).focus();
    emit("fechat:open", {});
  }

  function close(returnFocus) {
    if (!isOpen()) return;
    panel.hidden = true;
    root.setAttribute("data-state", "closed");
    launcher.setAttribute("aria-expanded", "false");
    launcherLabel.textContent = LABEL_CLOSED;
    document.documentElement.classList.remove("fe-chat-lock");
    state.open = false;
    persist();
    if (returnFocus !== false) launcher.focus();
    emit("fechat:close", {});
  }

  function reset() {
    state.messages = [];
    persist();
    log.textContent = "";
    greet();
    input.value = "";
    input.focus();
  }

  /* ---------- Eventos ---------- */
  launcher.addEventListener("click", function () { isOpen() ? close() : open(); });
  closeBtn.addEventListener("click", function () { close(); });
  resetBtn.addEventListener("click", reset);

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var value = input.value;
    input.value = "";
    send(value);
  });

  chips.addEventListener("click", function (e) {
    var chip = e.target.closest(".fe-chat__chip");
    if (chip) send(chip.textContent);
  });

  panel.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { e.stopPropagation(); close(); }
  });

  // Enlaces internos (#video, etc.): cerrar en móvil para que se vea el destino.
  log.addEventListener("click", function (e) {
    var a = e.target.closest("a[href^='#']");
    if (a && mqSmall.matches) close(false);
  });

  document.addEventListener("click", function (e) {
    var trigger = e.target.closest("[data-fe-chat-open]");
    if (trigger) { e.preventDefault(); open(); }
  });

  function onMediaChange(mq, fn) {
    if (mq.addEventListener) mq.addEventListener("change", fn);
    else if (mq.addListener) mq.addListener(fn); // Safari < 14
  }
  onMediaChange(mqSmall, function (e) {
    document.documentElement.classList.toggle("fe-chat-lock", e.matches && isOpen());
  });

  // Reabrir si el visitante lo dejó abierto en esta pestaña (solo en pantallas
  // amplias, para no tapar la página en móvil) sin robar el foco.
  if (state.open && !mqSmall.matches) open({ focus: false });
})();

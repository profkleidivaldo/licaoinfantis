/* Modo professor: corrigir a tradução e adicionar vídeos do YouTube direto no app.
   - As correções ficam em data/infantil/_edicoes.json (o gerador automático NUNCA mexe nesse arquivo).
   - Cada texto é identificado pelo hash do original em inglês, então as correções sobrevivem se a lição for regenerada.
   - Alterações ficam primeiro neste aparelho (localStorage); "Publicar" envia para o GitHub e todos passam a ver. */
(function () {
  "use strict";
  const K_LOCAL = "kids-edicoes-v1", K_CFG = "kids-edicoes-cfg", K_PROF = "kids-prof";
  const ARQ = "data/infantil/_edicoes.json";
  const ler = (k, pad) => { try { return Object.assign(pad, JSON.parse(localStorage.getItem(k) || "{}")); } catch (e) { return pad; } };
  const grava = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  const ED = {
    remoto: { txt: {}, vid: {} },
    local: ler(K_LOCAL, { txt: {}, vid: {} }),
    cfg: ler(K_CFG, { repo: "", branch: "main", token: "" }),
    prof: sessionStorage.getItem(K_PROF) === "1",
    on: false,
    ctx: null,
    onChange: null            // o app define: função que redesenha a tela
  };
  ED.local.txt = ED.local.txt || {}; ED.local.vid = ED.local.vid || {};

  /* ---------- identificação estável de cada texto ---------- */
  function hash(s) { let h = 0x811c9dc5; s = String(s || "").trim(); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
  const base = () => ED.ctx ? `${ED.ctx.id}|${ED.ctx.n}|${ED.ctx.di}|` : "";
  const kTxt = b => base() + hash(b.e || b.x);
  const kTit = dia => base() + "t" + hash(dia.t_en || dia.t);
  const kVid = () => base() + "v";

  function efetivo(sec, k) { return (k in ED.local[sec]) ? ED.local[sec][k] : ED.remoto[sec][k]; }
  const pendentes = () => Object.keys(ED.local.txt).length + Object.keys(ED.local.vid).length;

  /* ---------- leitura (usada pelo app) ---------- */
  ED.get = b => { const v = efetivo("txt", kTxt(b)); return (typeof v === "string" && v.trim()) ? v : null; };
  ED.titulo = (dia, orig) => { const v = efetivo("txt", kTit(dia)); return (typeof v === "string" && v.trim()) ? v : orig; };

  ED.carrega = async function () {
    try { const r = await fetch(ARQ, { cache: "no-cache" }); if (r.ok) { const j = await r.json(); ED.remoto = { txt: j.txt || {}, vid: j.vid || {} }; } } catch (e) {}
  };

  /* ---------- UI ---------- */
  const css = document.createElement("style");
  css.textContent = `
  .ed-box{margin:0 0 1em}
  .ed-box textarea{width:100%;font:inherit;line-height:1.5;padding:10px 12px;border:2px dashed #E0562A;border-radius:14px;background:#fffaf5;color:var(--ink,#2b2a33);resize:none;overflow:hidden;display:block}
  .ed-box textarea:focus{outline:3px solid #ffb703;border-style:solid}
  .ed-box.mod textarea{border-color:#2FA86B;background:#f3fbf6}
  .ed-box small{display:block;margin-top:4px;font:700 .62em/1.35 Nunito,system-ui,sans-serif;color:#6b6a78}
  .ed-box .en{font-weight:400;font-style:italic}
  .ed-box .rs{border:0;background:none;color:#E0562A;font-weight:800;text-decoration:underline;padding:6px 0;cursor:pointer;font-size:.62em}
  .ed-tit{width:100%;font:inherit;font-family:"Caveat Brush",cursive;font-size:1.6rem;padding:6px 10px;border:2px dashed #E0562A;border-radius:12px;background:#fffaf5;margin:6px 0}
  .ed-vid{margin:1.2em 18px}
  .ed-vid h3{font-family:"Caveat Brush",cursive;font-weight:400;font-size:1.5rem;margin:0 0 .3em;color:var(--dia,#2F7BC9)}
  .ed-vid .yt{position:relative;aspect-ratio:16/9;border-radius:22px;overflow:hidden;background:#000;margin-bottom:6px}
  .ed-vid .yt iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
  .ed-vid .cap{display:flex;gap:10px;align-items:center;justify-content:space-between;font-weight:800;font-size:.85em;margin:0 0 1em}
  .ed-vid .cap a{color:#2E7BD6}
  .ed-vid button{min-height:44px;padding:4px 14px;border-radius:12px;border:2px solid #eadfce;background:#fff;font-weight:800}
  .ed-add{display:grid;gap:8px;padding:14px;border:2px dashed #E0562A;border-radius:18px;background:#fffaf5}
  .ed-add input{font:inherit;font-size:.9em;padding:10px 12px;border:2px solid #eadfce;border-radius:12px;width:100%}
  .ed-add .ok{background:#E0562A;border-color:#E0562A;color:#fff}
  .ed-bar{position:fixed;left:0;right:0;bottom:0;z-index:50;background:#3a2300;color:#fff;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));display:flex;gap:8px;align-items:center;flex-wrap:wrap;font:800 .8rem Nunito,system-ui,sans-serif;box-shadow:0 -4px 18px #0005}
  .ed-bar span{flex:1;min-width:140px}
  .ed-bar button{min-height:44px;padding:4px 14px;border-radius:999px;border:0;background:#ffb703;color:#3a2300;font-weight:900;cursor:pointer}
  .ed-bar button.alt{background:#fff3;color:#fff}
  .ed-bar button:disabled{opacity:.5}
  .ed-cfg{position:fixed;inset:0;z-index:70;background:#0008;display:flex;align-items:flex-end;justify-content:center}
  .ed-cfg .sc{background:#fffdf8;width:min(560px,100%);border-radius:24px 24px 0 0;padding:18px;display:grid;gap:10px;max-height:92%;overflow:auto;font:600 .85rem/1.4 Nunito,system-ui,sans-serif;color:#2b2a33}
  .ed-cfg h2{font-family:"Caveat Brush",cursive;font-weight:400;font-size:1.6rem;margin:0;color:#2E7BD6}
  .ed-cfg input{font:inherit;padding:10px 12px;border:2px solid #eadfce;border-radius:12px;width:100%}
  .ed-cfg label{font-weight:800;display:grid;gap:4px}
  .ed-cfg .row{display:flex;gap:8px;flex-wrap:wrap}
  .ed-cfg button{min-height:44px;padding:4px 16px;border-radius:999px;border:2px solid #eadfce;background:#fff;font-weight:800;cursor:pointer}
  .ed-cfg button.ok{background:#2E7BD6;border-color:#2E7BD6;color:#fff}
  .ed-cfg p{margin:0;color:#6b6a78}`;
  document.head.append(css);

  const h = (t, a, ...ch) => { const e = document.createElement(t); for (const k in (a || {})) { const v = a[k]; if (v == null || v === false) continue; if (k === "class") e.className = v; else if (k === "style") e.style.cssText = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v); } for (const c of ch.flat(3)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(c)); } return e; };
  const aviso = t => { const el = document.getElementById("toast"); if (!el) return; el.textContent = t; el.classList.add("show"); clearTimeout(aviso.t); aviso.t = setTimeout(() => el.classList.remove("show"), 2600); };
  const autoH = ta => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + 4 + "px"; };

  /* caixa de edição de um bloco de texto */
  ED.campo = function (b) {
    const k = kTxt(b), orig = b.x || b.e || "";
    const atual = efetivo("txt", k);
    const ta = h("textarea", { rows: 1, "aria-label": "Editar texto" }); ta.value = (typeof atual === "string" && atual) ? atual : orig;
    const box = h("div", { class: "ed-box" + (typeof atual === "string" && atual ? " mod" : "") });
    const rs = h("button", { class: "rs", type: "button", onclick: () => { ED.local.txt[k] = null; grava(K_LOCAL, ED.local); ta.value = orig; box.classList.remove("mod"); rs.hidden = true; autoH(ta); barra(); } }, "↩ voltar ao texto original");
    rs.hidden = !(typeof atual === "string" && atual);
    let t;
    ta.addEventListener("input", () => {
      autoH(ta); clearTimeout(t);
      t = setTimeout(() => {
        const v = ta.value;
        if (v.trim() === orig.trim() && !(k in ED.remoto.txt)) delete ED.local.txt[k];
        else ED.local.txt[k] = v;
        grava(K_LOCAL, ED.local); box.classList.toggle("mod", v.trim() !== orig.trim()); rs.hidden = v.trim() === orig.trim(); barra();
      }, 350);
    });
    box.append(ta, rs);
    setTimeout(() => autoH(ta), 0);
    return box;
  };

  ED.campoTitulo = function (dia, orig) {
    const k = kTit(dia); const ta = h("input", { class: "ed-tit", value: ED.titulo(dia, orig), "aria-label": "Editar título" });
    ta.addEventListener("input", () => { const v = ta.value; if (v.trim() === orig.trim()) delete ED.local.txt[k]; else ED.local.txt[k] = v; grava(K_LOCAL, ED.local); barra(); });
    return ta;
  };

  /* ---------- vídeos do YouTube ---------- */
  function ytId(s) { s = String(s || "").trim(); const m = /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/.exec(s) || /^([A-Za-z0-9_-]{11})$/.exec(s); return m ? m[1] : null; }
  const lista = () => { const v = efetivo("vid", kVid()); return Array.isArray(v) ? v : []; };
  function salvaLista(l) { ED.local.vid[kVid()] = l; grava(K_LOCAL, ED.local); barra(); if (ED.onChange) ED.onChange(); }

  ED.videos = function () {
    const l = lista();
    if (!l.length && !ED.on) return null;
    const box = h("section", { class: "ed-vid" });
    if (l.length || ED.on) box.append(h("h3", null, "🎬 Vídeos"));
    l.forEach((v, i) => {
      box.append(
        h("div", { class: "yt" }, h("iframe", { src: `https://www.youtube-nocookie.com/embed/${v.id}?rel=0&modestbranding=1&playsinline=1&iv_load_policy=3`, title: v.t || "Vídeo", loading: "lazy", allow: "accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen", allowfullscreen: true, referrerpolicy: "strict-origin-when-cross-origin" })),
        h("div", { class: "cap" }, h("span", null, v.t || ""),
          ED.on ? h("button", { type: "button", "aria-label": "Remover vídeo", onclick: () => { if (confirm("Remover este vídeo?")) salvaLista(l.filter((_, k) => k !== i)); } }, "🗑") : null));
    });
    if (ED.on) {
      const url = h("input", { placeholder: "Cole o link do YouTube", inputmode: "url", "aria-label": "Link do YouTube" });
      const tit = h("input", { placeholder: "Título (opcional)", "aria-label": "Título do vídeo" });
      box.append(h("div", { class: "ed-add" }, url, tit, h("button", { class: "ok", type: "button", onclick: () => {
        const id = ytId(url.value); if (!id) { aviso("Link do YouTube não reconhecido"); return; }
        salvaLista(l.concat([{ id, t: tit.value.trim() }]));
      } }, "➕ Adicionar vídeo")));
    }
    return box;
  };

  /* ---------- barra do professor ---------- */
  let barraEl = null;
  function barra() {
    document.body.style.paddingBottom = (ED.prof && ED.on) ? "80px" : "";
    if (!ED.prof || !ED.on) { if (barraEl) { barraEl.remove(); barraEl = null; } return; }
    const n = pendentes();
    if (!barraEl) { barraEl = h("div", { class: "ed-bar", role: "region", "aria-label": "Modo edição" }); document.body.append(barraEl); }
    const bp = h("button", { type: "button", disabled: !n, onclick: publica }, "☁️ Publicar");
    barraEl.replaceChildren(
      h("span", null, n ? `✏️ ${n} alteraç${n > 1 ? "ões" : "ão"} só neste aparelho` : "✏️ Modo edição"),
      bp,
      h("button", { class: "alt", type: "button", onclick: ajustes }, "⚙️"),
      h("button", { class: "alt", type: "button", onclick: () => ED.bloqueia() }, "Sair e bloquear 🔒"));
  }
  ED.barra = barra;

  ED.alterna = function (v) { ED.on = v != null ? v : !ED.on; barra(); if (ED.onChange) ED.onChange(); };
  const SENHA_HASH = "9f47acf486ece8a80d2d42f416a18b6bbe117e42aec3bb1614966b6ebefa2960";
  async function confere(t) {
    try { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)); return Array.from(new Uint8Array(d)).map(x => x.toString(16).padStart(2, "0")).join("") === SENHA_HASH; }
    catch (e) { return false; }
  }
  ED.bloqueia = function () { ED.prof = false; ED.on = false; try { sessionStorage.removeItem(K_PROF); } catch (e) {} barra(); if (ED.onChange && ED.ctx) ED.onChange(); };
  function pedeSenha() {
    const inp = h("input", { type: "password", inputmode: "numeric", placeholder: "Senha", autocomplete: "off", "aria-label": "Senha do professor" });
    const msg = h("p", { style: "color:#E0562A;min-height:1.2em" }, "");
    const fecha = () => ov.remove();
    const entra = async () => {
      if (await confere(inp.value)) { ED.prof = true; try { sessionStorage.setItem(K_PROF, "1"); } catch (e) {} fecha(); aviso("Modo professor liberado ✏️"); }
      else { msg.textContent = "Senha incorreta"; inp.value = ""; inp.focus(); }
    };
    inp.addEventListener("keydown", e => { if (e.key === "Enter") entra(); });
    const ov = h("div", { class: "ed-cfg", style: "align-items:center", onclick: e => { if (e.target === ov) fecha(); } }, h("div", { class: "sc", style: "border-radius:24px;width:min(360px,92%)" },
      h("h2", null, "🔒 Área do professor"), inp, msg,
      h("div", { class: "row" }, h("button", { class: "ok", type: "button", onclick: entra }, "Entrar"), h("button", { type: "button", onclick: fecha }, "Cancelar"))));
    document.body.append(ov); setTimeout(() => inp.focus(), 50);
  }
  ED.alternaProf = function () { if (ED.prof) { ED.bloqueia(); aviso("Modo professor bloqueado 🔒"); } else pedeSenha(); };

  /* ---------- publicar no GitHub ---------- */
  function repoAuto() { const m = /^([^.]+)\.github\.io$/.exec(location.hostname); const p = location.pathname.split("/")[1]; return m && p ? `${m[1]}/${p}` : ""; }
  const b64dec = s => decodeURIComponent(escape(atob(s.replace(/\n/g, ""))));
  const b64enc = s => btoa(unescape(encodeURIComponent(s)));

  async function publica() {
    if (!ED.cfg.token || !(ED.cfg.repo || repoAuto())) { ajustes(); aviso("Configure o repositório e o token primeiro"); return; }
    const repo = ED.cfg.repo || repoAuto(), br = ED.cfg.branch || "main";
    const api = `https://api.github.com/repos/${repo}/contents/${ARQ}`;
    const H = { Authorization: "Bearer " + ED.cfg.token, Accept: "application/vnd.github+json" };
    const btn = barraEl && barraEl.querySelector("button"); if (btn) { btn.disabled = true; btn.textContent = "Enviando…"; }
    try {
      let sha, atual = { txt: {}, vid: {} };
      const g = await fetch(`${api}?ref=${encodeURIComponent(br)}`, { headers: H, cache: "no-store" });
      if (g.ok) { const j = await g.json(); sha = j.sha; try { const o = JSON.parse(b64dec(j.content)); atual = { txt: o.txt || {}, vid: o.vid || {} }; } catch (e) {} }
      else if (g.status !== 404) throw new Error(g.status === 401 ? "Token inválido ou expirado" : "Erro " + g.status + " ao ler o repositório");
      const fim = { txt: Object.assign({}, atual.txt), vid: Object.assign({}, atual.vid) };
      for (const k in ED.local.txt) { if (ED.local.txt[k] == null) delete fim.txt[k]; else fim.txt[k] = ED.local.txt[k]; }
      for (const k in ED.local.vid) { if (!ED.local.vid[k].length) delete fim.vid[k]; else fim.vid[k] = ED.local.vid[k]; }
      const corpo = { message: "Correções de tradução e vídeos (editor do app)", content: b64enc(JSON.stringify({ v: 1, txt: fim.txt, vid: fim.vid }, null, 1)), branch: br };
      if (sha) corpo.sha = sha;
      const p = await fetch(api, { method: "PUT", headers: Object.assign({ "Content-Type": "application/json" }, H), body: JSON.stringify(corpo) });
      if (!p.ok) throw new Error(p.status === 403 || p.status === 404 ? "Sem permissão: o token precisa de Contents: Read and write neste repositório" : "Erro " + p.status + " ao salvar");
      ED.remoto = fim; ED.local = { txt: {}, vid: {} }; grava(K_LOCAL, ED.local);
      aviso("Publicado! Em ~1 minuto todos veem ✅");
    } catch (e) { aviso("Não deu: " + e.message); }
    barra();
  }

  function ajustes() {
    const repo = h("input", { value: ED.cfg.repo, placeholder: repoAuto() || "usuario/repositorio", autocapitalize: "off" });
    const br = h("input", { value: ED.cfg.branch, placeholder: "main", autocapitalize: "off" });
    const tk = h("input", { value: ED.cfg.token, type: "password", placeholder: "github_pat_…", autocomplete: "off" });
    const fecha = () => ov.remove();
    const ov = h("div", { class: "ed-cfg", onclick: e => { if (e.target === ov) fecha(); } }, h("div", { class: "sc" },
      h("h2", null, "⚙️ Publicar no GitHub"),
      h("p", null, "Crie um token em GitHub → Settings → Developer settings → Fine-grained tokens, só para este repositório, com permissão Contents: Read and write. Ele fica guardado apenas neste aparelho."),
      h("label", null, "Repositório", repo), h("label", null, "Branch", br), h("label", null, "Token", tk),
      h("div", { class: "row" },
        h("button", { class: "ok", type: "button", onclick: () => { ED.cfg = { repo: repo.value.trim(), branch: br.value.trim() || "main", token: tk.value.trim() }; grava(K_CFG, ED.cfg); fecha(); aviso("Salvo ✅"); } }, "Salvar"),
        h("button", { type: "button", onclick: baixa }, "⬇️ Baixar arquivo (sem token)"),
        h("button", { type: "button", onclick: fecha }, "Fechar")),
      h("p", null, "Sem token? Baixe o arquivo e envie como data/infantil/_edicoes.json no repositório.")));
    document.body.append(ov);
  }
  function baixa() {
    const fim = { txt: Object.assign({}, ED.remoto.txt), vid: Object.assign({}, ED.remoto.vid) };
    for (const k in ED.local.txt) { if (ED.local.txt[k] == null) delete fim.txt[k]; else fim.txt[k] = ED.local.txt[k]; }
    for (const k in ED.local.vid) { if (!ED.local.vid[k].length) delete fim.vid[k]; else fim.vid[k] = ED.local.vid[k]; }
    const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify({ v: 1, txt: fim.txt, vid: fim.vid }, null, 1)], { type: "application/json" })), download: "_edicoes.json" });
    document.body.append(a); a.click(); a.remove();
  }

  window.ED = ED;
})();

const u = exigirRol(["docente"]);
if (!u) throw new Error("sin sesión");
const AULAS = () => (u.salones || []).map((s) => ({ valor: `${s.grado}-${s.seccion}`, label: `${s.grado}° ${s.seccion}` }));
function salonActual() {
  const m = location.hash.match(/#\/salon\/(\d)-([A-H])/);
  if (!m) return null;
  const s = { grado: m[1], seccion: m[2] };
  const ok = (u.salones || []).some((x) => x.grado === s.grado && x.seccion === s.seccion);
  return ok ? s : null;
}
function nav() {
  const s = salonActual();
  const base = s ? `#/salon/${s.grado}-${s.seccion}` : "";
  const items = [
    { hash: "#/salones", label: "Mis aulas" },
    { hash: "#/recursos", label: "Recursos matemáticos" },
    { hash: IA_URL, label: "Asistente IA ↗", ext: true },
    ...(s ? [
      { hash: base, label: aulaCorta(`${s.grado}-${s.seccion}`) },
      { hash: `${base}/evaluaciones`, label: "Evaluaciones", alias: `${base}/evaluaciones` },
      { hash: `${base}/secciones`, label: "Secciones", alias: `${base}/secciones` },
      { hash: `${base}/libros`, label: "Libros" },
      { hash: `${base}/tareas`, label: "Tareas y trabajos" },
      { hash: `${base}/juegos`, label: "Juegos (enlaces)" },
      { hash: `${base}/mensajes`, label: "Mensajes" },
    ] : []),
    { hash: "#/perfil", label: "Perfil" },
  ];
  pintarChrome(items);
}
function render() {
  nav();
  const h = (location.hash || "#/salones").split("?")[0];
  if (h === "#/perfil") return perfil();
  if (h === "#/recursos" || h === "#/publicaciones") return panelPublicaciones(u, AULAS(), render);
  const s = salonActual();
  if (!s) return salones();
  if (h.endsWith("/tareas")) return tareasSalon(s);
  if (h.endsWith("/juegos")) return juegosSalon(s);
  if (h.endsWith("/evaluaciones") || h.endsWith("/preguntas") || h.endsWith("/bimestres") || h.endsWith("/revision")) return evaluaciones(s);
  if (h.endsWith("/secciones")) return secciones(s);
  if (h.endsWith("/libros") || h.endsWith("/biblioteca")) return libros(s);
  if (h.endsWith("/videos")) { location.hash = "#/recursos"; return; }
  if (h.endsWith("/mensajes")) return mensajes(s);
  return salonHome(s);
}
function salones() {
  document.getElementById("titulo").textContent = "Mis aulas";
  document.getElementById("ruta").textContent = "Clínica y Círculo Matemático · solo ves tus aulas";
  const tiles = (u.salones || []).map((s) => {
    const k = `${s.grado}-${s.seccion}`;
    const n = DB.alumnasDe(s.grado, s.seccion).length;
    const ev = DB.evaluacionesDeSalon(k).length;
    return `
      <article class="card salon-tile" data-g="${s.grado}" data-s="${s.seccion}">
        <span class="chip gold">${etiquetaGrado(s.grado)}</span>
        <h3>Aula ${aulaCorta(k)}</h3>
        <p class="muted">${n} alumnas · ${ev} evaluaciones</p>
      </article>`;
  }).join("");
  document.getElementById("vista").innerHTML = `<div class="grid cols-2 rise">${tiles || "<p>Administración aún no te asigna aulas.</p>"}</div>`;
  document.querySelectorAll(".salon-tile").forEach((el) => {
    el.onclick = () => { location.hash = `#/salon/${el.dataset.g}-${el.dataset.s}`; };
  });
}
function salonHome(s) {
  const key = `${s.grado}-${s.seccion}`;
  const base = `#/salon/${key}`;
  document.getElementById("titulo").textContent = `Aula ${aulaCorta(key)}`;
  document.getElementById("ruta").textContent = `${etiquetaGrado(s.grado)} · Sección ${s.seccion}`;
  const alumnas = DB.alumnasDe(s.grado, s.seccion);
  const evs = DB.evaluacionesDeSalon(key);
  const filas = alumnas.map((a) => ({ a, r: DB.resumenAlumna(a) }));
  const porCalificar = filas.reduce((n, { r }) => n + r.filas.filter((f) => f.entrega && f.nota === null).length, 0);
  const notas = filas.map(({ r }) => r.promedio).filter((x) => x !== null);
  const prom = notas.length ? Math.round((notas.reduce((x, y) => x + y, 0) / notas.length) * 10) / 10 : "—";
  document.getElementById("vista").innerHTML = `
    <div class="aula-hero rise">
      <p class="chip gold">Clínica y Círculo Matemático</p>
      <h2>Aula ${aulaCorta(key)}</h2>
      <p>${alumnas.length} alumnas. Desde aquí publicas las clases de cada semana, creas evaluaciones, calificas con tus observaciones y escribes a tus alumnas.</p>
    </div>
    <div class="grid cols-4" style="margin:14px 0">
      <article class="card stat"><h3>${alumnas.length}</h3><p class="muted">Alumnas</p></article>
      <article class="card stat"><h3>${evs.length}</h3><p class="muted">Evaluaciones</p></article>
      <article class="card stat"><h3>${porCalificar}</h3><p class="muted">Entregas por calificar</p></article>
      <article class="card stat"><h3>${prom}</h3><p class="muted">Promedio del aula</p></article>
    </div>
    <div class="grid cols-2">
      <a class="card" href="${base}/evaluaciones"><h3>📝 Evaluaciones</h3><p class="muted">Crear con archivos, ver entregas, calificar y dejar observaciones</p></a>
      <a class="card" href="${base}/secciones"><h3>📘 Secciones</h3><p class="muted">La clase de cada semana (12 por bimestre), para varias aulas a la vez</p></a>
      <a class="card" href="${base}/libros"><h3>📚 Libros</h3><p class="muted">Libros y lecturas del curso</p></a>
      <a class="card" href="#/recursos"><h3>🎬 Recursos matemáticos</h3><p class="muted">Videos, enlaces, juegos e información</p></a>
      <a class="card" href="${base}/tareas"><h3>📌 Tareas y trabajos</h3><p class="muted">Asignar tareas y ver lo que entregó cada alumna</p></a>
      <a class="card" href="${base}/mensajes"><h3>💬 Mensajes</h3><p class="muted">Avisos al grupo o a una alumna</p></a>
    </div>
    <div class="card" style="margin-top:14px;overflow:auto">
      <h3>Alumnas del aula</h3>
      <table><thead><tr><th>Alumna</th><th>Entregadas</th><th>Calificadas</th><th>Promedio</th></tr></thead>
      <tbody>${filas.map(({ a, r }) => `<tr><td><a href="${base}/evaluaciones?a=${a.id}"><strong>${escapeHtml(a.nombre)}</strong></a></td><td>${r.entregadas}/${r.total}</td><td>${r.calificadas}/${r.total}</td><td>${r.promedio ?? "—"}</td></tr>`).join("") || "<tr><td colspan='4'>Aún no hay alumnas en esta aula.</td></tr>"}</tbody></table>
    </div>`;
}
// ---------- EVALUACIONES: crear, ver entregas, calificar y observar ----------
function evaluaciones(s) {
  const key = `${s.grado}-${s.seccion}`;
  const base = `#/salon/${key}/evaluaciones`;
  const eId = qHash("e"), aId = qHash("a");
  if (eId) return revisarEvaluacion(s, eId, aId);
  if (aId) return evaluacionesDeAlumna(s, aId);
  document.getElementById("titulo").textContent = `Evaluaciones · ${aulaCorta(key)}`;
  const alumnas = DB.alumnasDe(s.grado, s.seccion);
  const lista = DB.evaluacionesDeSalon(key);
  document.getElementById("vista").innerHTML = `<div class="grid rise">
    <form class="card form" id="f-eval"><h3>Nueva evaluación</h3>
      <p class="muted">Sin límite de evaluaciones. Sube las hojas, fotos o documentos; la alumna los ve, entrega su trabajo y tú lo calificas aquí mismo.</p>
      <div class="grid cols-2"><div><label>Número</label><input name="numero" type="number" min="1" value="${DB.siguienteNumeroEval(key)}" required></div>
        <div><label>Fecha límite (opcional)</label><input name="limite" type="date"></div></div>
      <label>Título</label><input name="titulo" required placeholder="Ej. Evaluación 1: Ecuaciones">
      <label>Descripción / indicaciones</label><textarea name="texto"></textarea>
      <label>Archivos (fotos, PDF, Word, PowerPoint, hojas…; puedes elegir varios, hasta 2.4 MB cada uno)</label><input type="file" name="archivos" multiple>
      <div><label>Enlace (video de YouTube, Drive…, opcional)</label><input name="url" type="url" placeholder="https://"></div>
      ${selectorAulas(AULAS(), [key])}
      <button class="btn gold" type="submit">Publicar evaluación</button></form>
    <h3>Evaluaciones de este aula (${lista.length})</h3>
    ${lista.map((p) => {
      const r = DB.resumenEvaluacion(p, alumnas);
      return `<div class="grid">${tarjetaPub(p, false)}
        <div class="card"><div class="row"><span class="chip">Entregaron ${r.entregaron}/${r.alumnas}</span><span class="chip">Calificadas ${r.calificadas}</span><span class="chip">Promedio ${r.promedio ?? "—"}</span></div>
        <div class="row" style="margin-top:10px"><a class="btn gold sm" href="${base}?e=${p.id}">Revisar y calificar</a><button class="btn danger sm" data-delpub="${p.id}" type="button">Quitar</button></div></div></div>`;
    }).join("") || '<p class="muted">Aún no hay evaluaciones en este aula.</p>'}</div>`;
  const f = document.getElementById("f-eval");
  engancharSelectorAulas(f);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const btn = f.querySelector("button[type=submit]");
    btn.disabled = true;
    let archivos = [];
    try { archivos = await leerArchivos(fd.getAll("archivos")); } catch (err) { btn.disabled = false; return errorEn(f, err.message); }
    const r = DB.crearEvaluacion({ numero: fd.get("numero"), titulo: fd.get("titulo"), texto: fd.get("texto"), archivos, url: fd.get("url"), limite: fd.get("limite"), para: fd.getAll("para") });
    if (!r.ok) { btn.disabled = false; return errorEn(f, r.error); }
    render();
  };
  document.querySelectorAll("[data-delpub]").forEach((b) => {
    b.onclick = () => { if (confirm("¿Quitar esta evaluación y las entregas de las alumnas?")) { DB.quitarPublicacion(b.dataset.delpub); render(); } };
  });
}
function formCalificar(ev, a, cal) {
  return `<form class="form f-cal" data-e="${ev.id}" data-a="${a.id}">
    <div class="grid cols-2"><div><label>Nota (0 a 20)</label><input name="nota" type="number" min="0" max="20" step="0.5" value="${cal && cal.nota !== null && cal.nota !== undefined ? cal.nota : ""}"></div><div></div></div>
    <label>Observaciones para ${escapeHtml(a.nombre.split(" ")[0])}</label><textarea name="observacion" placeholder="Qué hizo bien, qué debe mejorar...">${escapeHtml(cal?.observacion || "")}</textarea>
    <button class="btn gold sm" type="submit">${cal ? "Actualizar calificación" : "Guardar calificación"}</button>
    ${cal ? `<span class="chip ok">Calificada · ${fmtFecha(cal.at)}</span>` : ""}</form>`;
}
function enlazarCalificar() {
  document.querySelectorAll(".f-cal").forEach((f) => {
    f.onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(f);
      DB.calificar(f.dataset.e, f.dataset.a, fd.get("nota"), fd.get("observacion"));
      render();
    };
  });
}
function bloqueEntrega(ent) {
  if (!ent) return '<p class="muted">Aún no entrega.</p>';
  return `<div><span class="chip ok">Entregó · ${fmtFecha(ent.at)}</span>${detalleEntrega(ent)}</div>`;
}
function revisarEvaluacion(s, eId, aId) {
  const key = `${s.grado}-${s.seccion}`;
  const base = `#/salon/${key}/evaluaciones`;
  const ev = DB.evaluacionesDeSalon(key).find((x) => x.id === eId);
  if (!ev) { location.hash = base; return; }
  document.getElementById("titulo").textContent = `Evaluación ${ev.numero || ""} · ${aulaCorta(key)}`;
  const alumnas = DB.alumnasDe(s.grado, s.seccion);
  const ents = new Map(DB.entregasDePub(ev.id).map((x) => [x.alumnaId, x]));
  const filas = alumnas.map((a) => {
    const cal = DB.calificacionDe(ev.id, a.id);
    const ent = ents.get(a.id);
    return `<tr><td><a href="${base}?e=${ev.id}&a=${a.id}"><strong>${escapeHtml(a.nombre)}</strong></a></td><td>${ent ? `<span class="chip ok">Entregó</span> ${fmtFecha(ent.at)}` : '<span class="chip warn">Pendiente</span>'}</td><td>${cal && cal.nota !== null && cal.nota !== undefined ? cal.nota : "—"}</td><td>${cal && cal.observacion ? "Sí" : "—"}</td></tr>`;
  }).join("");
  const alumna = aId && alumnas.find((x) => x.id === aId);
  const detalle = alumna ? `<div class="card"><h3>${escapeHtml(alumna.nombre)}</h3>${bloqueEntrega(ents.get(alumna.id))}<hr>${formCalificar(ev, alumna, DB.calificacionDe(ev.id, alumna.id))}</div>` : '<p class="muted">Elige una alumna de la tabla para ver su trabajo y calificarla.</p>';
  document.getElementById("vista").innerHTML = `<div class="grid rise">
    <div class="row"><a class="btn ghost sm" href="${base}">← Evaluaciones</a></div>
    ${tarjetaPub(ev, false)}
    <div class="card" style="overflow:auto"><table><thead><tr><th>Alumna</th><th>Entrega</th><th>Nota</th><th>Observación</th></tr></thead><tbody>${filas || "<tr><td colspan='4'>Sin alumnas</td></tr>"}</tbody></table></div>
    ${detalle}</div>`;
  enlazarCalificar();
}
function evaluacionesDeAlumna(s, aId) {
  const key = `${s.grado}-${s.seccion}`;
  const base = `#/salon/${key}/evaluaciones`;
  const a = DB.alumnasDe(s.grado, s.seccion).find((x) => x.id === aId);
  if (!a) { location.hash = base; return; }
  document.getElementById("titulo").textContent = a.nombre;
  const r = DB.resumenAlumna(a);
  document.getElementById("vista").innerHTML = `<div class="grid rise">
    <div class="row"><a class="btn ghost sm" href="#/salon/${key}">← Aula</a></div>
    <div class="grid cols-4"><article class="card stat"><h3>${r.entregadas}/${r.total}</h3><p class="muted">Entregadas</p></article><article class="card stat"><h3>${r.calificadas}/${r.total}</h3><p class="muted">Calificadas</p></article><article class="card stat"><h3>${r.promedio ?? "—"}</h3><p class="muted">Promedio</p></article></div>
    ${r.filas.map((f) => `<div class="card"><div class="row"><span class="chip gold">Evaluación ${f.evaluacion.numero || ""}</span>${estadoNota(f)}</div><h3>${escapeHtml(f.evaluacion.titulo)}</h3>${bloqueEntrega(f.entrega)}<hr>${formCalificar(f.evaluacion, a, f.calificacion)}</div>`).join("") || '<p class="muted">Aún no hay evaluaciones en este aula.</p>'}</div>`;
  enlazarCalificar();
}
// ---------- SECCIONES: la clase de cada semana, 12 por bimestre ----------
function secciones(s) {
  const key = `${s.grado}-${s.seccion}`;
  const base = `#/salon/${key}/secciones`;
  document.getElementById("titulo").textContent = `Secciones · ${aulaCorta(key)}`;
  const b = Math.min(4, Math.max(1, Number(qHash("b") || 1)));
  const delAula = (w) => DB.seccionesDe(u, b, w).filter((p) => [].concat(p.para).includes(key));
  let w = Number(qHash("w") || 0);
  if (!w) w = Array.from({ length: 12 }, (_, i) => i + 1).find((k) => delAula(k).length) || 1;
  const items = delAula(w);
  document.getElementById("vista").innerHTML = `<div class="grid rise">
    <div class="row">${[1, 2, 3, 4].map((n) => `<a class="btn ${n === b ? "gold" : "ghost"}" href="${base}?b=${n}">Bimestre ${n}</a>`).join("")}</div>
    ${rejillaSemanas((k) => delAula(k).length, (k) => `${base}?b=${b}&w=${k}`, w)}
    <form class="card form" id="f-sec"><h3>Publicar la clase de la semana</h3>
      <p class="muted">Una vez publicada, la ven las alumnas de las aulas que marques. Marca varias aulas o un grado completo para no publicar una por una.</p>
      <div class="grid cols-2"><div><label>Bimestre</label><select name="bimestre">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${n === b ? "selected" : ""}>Bimestre ${n}</option>`).join("")}</select></div>
        <div><label>Semana</label><select name="semana">${Array.from({ length: 12 }, (_, i) => i + 1).map((n) => `<option value="${n}" ${n === w ? "selected" : ""}>Semana ${n}</option>`).join("")}</select></div></div>
      <label>Título de la clase</label><input name="titulo" required placeholder="Ej. Ecuaciones de primer grado">
      <label>Descripción</label><textarea name="texto"></textarea>
      <label>Archivos (PowerPoint, PDF, Word, fotos de la pizarra…; varios a la vez, hasta 2.4 MB cada uno)</label><input type="file" name="archivos" multiple>
      <div><label>Enlace (video de la clase, Drive…, opcional)</label><input name="url" type="url" placeholder="https://"></div>
      ${selectorAulas(AULAS(), [key])}
      <button class="btn gold" type="submit">Publicar clase</button></form>
    <h3>Semana ${w} · Bimestre ${b} (${items.length})</h3>
    <div class="grid cols-2">${items.map((p) => tarjetaMaterial(p, p.autorId === u.id)).join("") || '<p class="muted">Aún no hay clases en esta semana.</p>'}</div></div>`;
  const f = document.getElementById("f-sec");
  engancharSelectorAulas(f);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const para = fd.getAll("para");
    if (!para.length) return errorEn(f, "Marca al menos un aula.");
    let archivos = [];
    try { archivos = await leerArchivos(fd.getAll("archivos")); } catch (err) { return errorEn(f, err.message); }
    const url = String(fd.get("url") || "").trim();
    const texto = String(fd.get("texto") || "").trim();
    if (!texto && !archivos.length && !url) return errorEn(f, "Agrega una descripción, un archivo o un enlace.");
    const r = DB.publicar({ tipo: "clase", bimestre: Number(fd.get("bimestre")), semana: Number(fd.get("semana")), para, titulo: fd.get("titulo"), texto, url, archivos, autorId: u.id });
    if (!r) return errorEn(f, "No se pudo guardar (revisa tus aulas o el espacio).");
    location.hash = `${base}?b=${fd.get("bimestre")}&w=${fd.get("semana")}`;
    render();
  };
  document.querySelectorAll("[data-delpub]").forEach((x) => {
    x.onclick = () => { if (confirm("¿Quitar esta clase de todas las aulas donde se publicó?")) { DB.quitarPublicacion(x.dataset.delpub); render(); } };
  });
}
// ---------- LIBROS ----------
function libros(s) {
  const key = `${s.grado}-${s.seccion}`;
  document.getElementById("titulo").textContent = `Libros · ${aulaCorta(key)}`;
  const lista = DB.librosDe(u).filter((p) => [].concat(p.para).includes(key));
  document.getElementById("vista").innerHTML = `<div class="grid rise">
    <form class="card form" id="f-lib"><h3>Subir un libro o lectura</h3>
      <label>Título</label><input name="titulo" required>
      <label>Descripción</label><textarea name="texto"></textarea>
      <label>Archivos (PDF, Word, fotos…, hasta 2.4 MB cada uno)</label><input type="file" name="archivos" multiple>
      <div><label>Enlace (Drive u otra página, opcional; para libros grandes)</label><input name="url" type="url" placeholder="https://"></div>
      ${selectorAulas(AULAS(), [key])}
      <button class="btn gold" type="submit">Publicar libro</button></form>
    <h3>Libros de este aula (${lista.length})</h3>
    <div class="grid cols-2">${lista.map((p) => tarjetaMaterial(p, p.autorId === u.id)).join("") || '<p class="muted">Aún no hay libros.</p>'}</div></div>`;
  const f = document.getElementById("f-lib");
  engancharSelectorAulas(f);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const para = fd.getAll("para");
    if (!para.length) return errorEn(f, "Marca al menos un aula.");
    let archivos = [];
    try { archivos = await leerArchivos(fd.getAll("archivos")); } catch (err) { return errorEn(f, err.message); }
    const url = String(fd.get("url") || "").trim(), texto = String(fd.get("texto") || "").trim();
    if (!texto && !archivos.length && !url) return errorEn(f, "Agrega una descripción, un archivo o un enlace.");
    const r = DB.publicar({ tipo: "libro", para, titulo: fd.get("titulo"), texto, url, archivos, autorId: u.id });
    if (!r) return errorEn(f, "No se pudo guardar (revisa tus aulas o el espacio).");
    render();
  };
  document.querySelectorAll("[data-delpub]").forEach((x) => {
    x.onclick = () => { if (confirm("¿Quitar este libro?")) { DB.quitarPublicacion(x.dataset.delpub); render(); } };
  });
}
function tareasSalon(s) {
  const key = `${s.grado}-${s.seccion}`;
  document.getElementById("titulo").textContent = "Tareas y trabajos · " + aulaCorta(key);
  const alumnas = DB.alumnasDe(s.grado, s.seccion);
  const tareas = DB.tareasDeSalon(key);
  const hoy = new Date().toISOString().slice(0, 10);
  const bloques = tareas.map((t) => {
    const porAlumna = new Map(DB.entregasDePub(t.id).map((e) => [e.alumnaId, e]));
    const hechas = alumnas.filter((a) => porAlumna.has(a.id)).length;
    const filas = alumnas.map((a) => {
      const e = porAlumna.get(a.id);
      return `<details class="pick-g"><summary><strong>${escapeHtml(a.nombre)}</strong> ${e ? `<span class="chip ok">Entregó · ${fmtFecha(e.at)}</span>` : `<span class="chip ${t.limite && t.limite < hoy ? "bad" : "warn"}">Pendiente</span>`}</summary>
        ${e ? detalleEntrega(e) : '<p class="muted">Aún no entrega.</p>'}
        <form class="form f-priv" data-a="${a.id}" data-t="${t.id}"><label>Mensaje privado para ${escapeHtml(a.nombre.split(" ")[0])}</label><textarea name="texto" required placeholder="Escribe tu comentario..."></textarea><button class="btn navy sm" type="submit">Enviar mensaje</button><p class="flash ok hidden">Mensaje enviado.</p></form></details>`;
    }).join("");
    return `<div class="grid">${tarjetaPub(t, t.autorId === u.id)}<div class="card"><h3 style="font-size:1rem">Entregas: ${hechas} de ${alumnas.length}</h3>${filas || '<p class="muted">Aún no hay alumnas en este salón.</p>'}</div></div>`;
  }).join("");
  document.getElementById("vista").innerHTML = `<div class="grid rise">
    <form class="card form" id="f-tarea"><h3>Asignar tarea o trabajo</h3>
      <p class="muted">Les llega a las alumnas de ${key.replace("-", "° ")} como mensaje y aparece en su sección "Tareas y trabajos".</p>
      <label>Título</label><input name="titulo" required>
      <label>Descripción / indicaciones</label><textarea name="texto"></textarea>
      <div class="grid cols-2"><div><label>Fecha límite</label><input name="limite" type="date"></div><div><label>Enlace (opcional)</label><input name="url" type="url" placeholder="https://"></div></div>
      <label>Foto o imagen (opcional)</label><input type="file" name="imagen" accept="image/*">
      <p id="err-tarea" class="flash bad hidden"></p>
      <button class="btn gold" type="submit">Asignar tarea</button></form>
    <h3>Tareas asignadas (${tareas.length})</h3>${bloques || '<p class="muted">Aún no asignas tareas a esta aula.</p>'}</div>`;
  document.getElementById("f-tarea").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const fi = fd.get("imagen");
    let imagen = "";
    if (fi && fi.size) { try { imagen = await leerImagen(fi); } catch (er) { imagen = ""; } }
    const r = DB.asignarTarea({ titulo: fd.get("titulo"), texto: fd.get("texto"), limite: fd.get("limite"), url: fd.get("url"), imagen, salon: key });
    if (!r.ok) {
      const err = document.getElementById("err-tarea");
      err.textContent = r.error;
      err.classList.remove("hidden");
      return;
    }
    render();
  };
  document.querySelectorAll(".f-priv").forEach((f) => {
    f.onsubmit = (e) => {
      e.preventDefault();
      const t = tareas.find((x) => x.id === f.dataset.t);
      const texto = String(new FormData(f).get("texto") || "").trim();
      if (!texto) return;
      DB.enviarMensaje({ de: u.id, para: f.dataset.a, texto: `Sobre la tarea "${t ? t.titulo : ""}": ${texto}` });
      f.reset();
      f.querySelector(".flash").classList.remove("hidden");
    };
  });
  document.querySelectorAll("[data-delpub]").forEach((b) => {
    b.onclick = () => { if (confirm("¿Quitar esta tarea y sus entregas?")) { DB.quitarPublicacion(b.dataset.delpub); render(); } };
  });
}
function juegosSalon(s) {
  const key = `${s.grado}-${s.seccion}`;
  const opciones = (u.salones || []).map((x) => ({ valor: `${x.grado}-${x.seccion}`, label: `${x.grado}° ${x.seccion}` }));
  panelJuegos(u, opciones, render, key, [key]);
}
function mensajes(s) {
  document.getElementById("titulo").textContent = "Mensajes del aula";
  const alumnas = DB.alumnasDe(s.grado, s.seccion);
  const destinos = [
    { valor: `grupo:${s.grado}-${s.seccion}`, label: `Todo el grupo ${s.grado}° ${s.seccion}` },
    ...alumnas.map((a) => ({ valor: a.id, label: `👩‍🎓 ${a.nombre}` })),
    { valor: "u_admin", label: "Administración" },
  ];
  document.getElementById("vista").innerHTML = cajaMensajes(u, destinos);
  engancharMensajes(u, destinos, render);
}
function perfil() {
  document.getElementById("titulo").textContent = "Perfil";
  const extra = `<div><label>Salones asignados</label><input value="${(u.salones || []).map((s) => s.grado + s.seccion).join(", ")}" disabled></div>`;
  document.getElementById("vista").innerHTML = vistaPerfil(u, extra);
  engancharPerfil(u);
}
addEventListener("hashchange", render);
render();

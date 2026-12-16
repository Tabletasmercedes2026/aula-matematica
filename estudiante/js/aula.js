const NAV = [
  { hash: "#/curso", label: "Información del curso" },
  { hash: "#/aula", label: "Mi aula" },
  { hash: "#/secciones", label: "Secciones" },
  { hash: "#/evaluaciones", label: "Evaluaciones", alias: "#/evaluaciones" },
  { hash: "#/notas", label: "Calificaciones" },
  { hash: "#/libros", label: "Libros" },
  { hash: "#/recursos", label: "Recursos matemáticos" },
  { hash: "#/juegos", label: "Juegos" },
  { hash: "#/mensajes", label: "Mensajes" },
  { hash: "#/perfil", label: "Perfil" },
  { hash: IA_URL, label: "Asistente IA ↗", ext: true },
  { hash: "proyectos.html", label: "Asignaciones →" },
  { hash: "inicio.html", label: "← Inicio" },
];
const u = exigirRol(["estudiante"]);
if (!u) throw new Error("sin sesión");
const miAula = () => `${u.grado}-${u.seccion}`;
function nav() {
  pintarChrome(NAV);
  document.getElementById("ruta").textContent = `${etiquetaGrado(u.grado)} · Sección ${u.seccion}`;
}
function render() {
  const alumna = DB.sesion();
  nav();
  const h = (location.hash || "#/curso").split("?")[0];
  if (h.startsWith("#/evaluaciones")) return evaluaciones(alumna, h.split("/")[2] || "");
  if (h === "#/notas") return notas(alumna);
  if (h === "#/mensajes") return mensajes(alumna);
  if (h === "#/juegos") return juegos();
  if (h === "#/perfil") return perfil(alumna);
  if (h === "#/aula") return aula(alumna);
  if (h === "#/secciones") return secciones(alumna);
  if (h === "#/libros") return libros(alumna);
  if (h === "#/recursos" || h === "#/publicaciones" || h === "#/videos") return recursos(alumna);
  if (h === "#/biblioteca") return libros(alumna);
  return curso(alumna);
}
function curso(alumna) {
  document.getElementById("titulo").textContent = "Información del curso";
  const doc = DB.docenteDelSalon(alumna.grado, alumna.seccion);
  const r = DB.resumenAlumna(alumna);
  const infos = DB.publicaciones(alumna).filter((p) => p.tipo === "info").slice(0, 3);
  document.getElementById("vista").innerHTML = `
    <section class="aula-hero rise"><p class="chip gold">Clínica y Círculo Matemático</p><h2>${etiquetaGrado(alumna.grado)} · Sección ${alumna.seccion}</h2>
      <p>Docente: ${doc ? escapeHtml(doc.nombre) : "por asignar"}. Cada semana encuentras la clase en Secciones, rindes tus Evaluaciones subiendo tu trabajo y recibes la nota con las observaciones de tu docente.</p></section>
    <div class="grid cols-4" style="margin:14px 0">
      <a class="card stat" href="#/evaluaciones"><h3>${r.total}</h3><p class="muted">Evaluaciones</p></a>
      <a class="card stat" href="#/notas"><h3>${r.entregadas}</h3><p class="muted">Entregadas</p></a>
      <a class="card stat" href="#/notas"><h3>${r.promedio ?? "—"}</h3><p class="muted">Promedio</p></a>
      <a class="card stat" href="#/secciones"><h3>${DB.seccionesDe(alumna).length}</h3><p class="muted">Clases publicadas</p></a>
    </div>
    <h3>Información</h3>
    <div class="grid cols-2">${infos.map((p) => tarjetaPub(p, false)).join("") || '<p class="muted">Aún no hay información publicada.</p>'}</div>`;
}
function aula(alumna) {
  document.getElementById("titulo").textContent = "Bienvenida, " + alumna.nombre.split(" ")[0];
  const doc = DB.docenteDelSalon(alumna.grado, alumna.seccion);
  const r = DB.resumenAlumna(alumna);
  const nMsg = DB.mensajesVisibles(alumna).length;
  const sig = r.filas.filter((f) => !f.entrega).slice(0, 3);
  document.getElementById("vista").innerHTML = `
    <section class="aula-hero rise">
      <p class="chip gold">Clínica y Círculo Matemático</p>
      <h2>Aula ${aulaCorta(miAula())}</h2>
      <p>${doc ? "Docente de matemática: " + escapeHtml(doc.nombre) + ". " : ""}Aquí está tu contenido: las clases de cada semana, tus evaluaciones, tus libros y tus mensajes. Todo lo que envíes lo ve tu docente.</p>
    </section>
    <div class="grid cols-4" style="margin:14px 0">
      <a class="card stat" href="#/notas"><h3>${r.calificadas}/${r.total}</h3><p class="muted">Evaluaciones calificadas</p></a>
      <a class="card stat" href="#/notas"><h3>${r.promedio ?? "—"}</h3><p class="muted">Promedio</p></a>
      <a class="card stat" href="#/secciones"><h3>${DB.seccionesDe(alumna).length}</h3><p class="muted">Clases publicadas</p></a>
      <a class="card stat" href="#/mensajes"><h3>${nMsg}</h3><p class="muted">Mensajes</p></a>
    </div>
    <div class="grid cols-2">
      <a class="card" href="#/secciones"><h3>📘 Secciones</h3><p class="muted">La clase de cada semana, 12 por bimestre</p></a>
      <a class="card" href="#/evaluaciones"><h3>📝 Evaluaciones</h3><p class="muted">${sig.length ? "Te falta entregar: " + sig.map((f) => "Evaluación " + (f.evaluacion.numero || "")).join(", ") : "Estás al día"}</p></a>
      <a class="card" href="#/libros"><h3>📚 Libros</h3><p class="muted">Libros y lecturas de tu docente</p></a>
      <a class="card" href="#/recursos"><h3>🎬 Recursos matemáticos</h3><p class="muted">Videos, enlaces e información</p></a>
    </div>`;
}
// ---------- SECCIONES: la clase de cada semana ----------
function secciones(alumna) {
  document.getElementById("titulo").textContent = "Secciones · clases por semana";
  const b = Math.min(4, Math.max(1, Number(qHash("b") || 1)));
  let w = Number(qHash("w") || 0);
  const delSem = (k) => DB.seccionesDe(alumna, b, k);
  if (!w) w = Array.from({ length: 12 }, (_, i) => i + 1).find((k) => delSem(k).length) || 1;
  const items = delSem(w);
  document.getElementById("vista").innerHTML = `<div class="grid rise">
    <div class="row">${[1, 2, 3, 4].map((n) => `<a class="btn ${n === b ? "gold" : "ghost"}" href="#/secciones?b=${n}">Bimestre ${n}</a>`).join("")}</div>
    ${rejillaSemanas((k) => delSem(k).length, (k) => `#/secciones?b=${b}&w=${k}`, w)}
    <h3>Semana ${w} · Bimestre ${b}</h3>
    <div class="grid cols-2">${items.map((p) => tarjetaMaterial(p, false)).join("") || '<p class="muted">Tu docente aún no publica la clase de esta semana.</p>'}</div></div>`;
}
function libros(alumna) {
  document.getElementById("titulo").textContent = "Libros";
  const l = DB.librosDe(alumna);
  document.getElementById("vista").innerHTML = `<div class="grid cols-2 rise">${l.map((p) => tarjetaMaterial(p, false)).join("") || '<p class="muted">Tu docente aún no publica libros.</p>'}</div>`;
}
function recursos(alumna) {
  document.getElementById("titulo").textContent = "Recursos matemáticos";
  const l = DB.publicaciones(alumna).filter((p) => !["tarea", "clase", "libro", "juego"].includes(p.tipo) && !p.evaluacion);
  const vids = DB.videosVisibles(alumna);
  document.getElementById("vista").innerHTML = `<div class="grid rise">
    ${l.length ? `<div class="grid cols-2">${l.map((p) => `<div class="grid">${tarjetaPub(p, false)}${bloqueComentarios(alumna, p)}</div>`).join("")}</div>` : ""}
    ${vids.length ? `<h3>Videos (${vids.length})</h3><div class="grid cols-2">${vids.map((v) => tarjetaVideo(v, false)).join("")}</div>` : ""}
    ${!l.length && !vids.length ? '<p class="muted">Tu docente aún no publica recursos matemáticos.</p>' : ""}</div>`;
  document.querySelectorAll("[data-url]").forEach((b) => { b.onclick = () => abrirVideo(b.dataset.url); });
}
// ---------- EVALUACIONES: ver, entregar y recibir nota con observaciones ----------
function evaluaciones(alumna, id) {
  const r = DB.resumenAlumna(alumna);
  if (id) {
    const f = r.filas.find((x) => x.evaluacion.id === id);
    if (f) return evaluacionDetalle(alumna, f);
    location.hash = "#/evaluaciones";
    return;
  }
  document.getElementById("titulo").textContent = "Evaluaciones";
  const hoy = new Date().toISOString().slice(0, 10);
  document.getElementById("vista").innerHTML = `<div class="grid cols-2 rise">${r.filas.map((f) => {
    const e = f.evaluacion;
    const vence = e.limite && !f.entrega && e.limite < hoy;
    return `<a class="card" href="#/evaluaciones/${e.id}"><div class="row"><span class="chip gold">Evaluación ${e.numero || ""}</span>${estadoNota(f)}${e.limite ? `<span class="chip ${vence ? "bad" : "warn"}">${vence ? "Venció " : "Entrega "}${escapeHtml(e.limite)}</span>` : ""}</div>
      <h3>${escapeHtml(e.titulo)}</h3><p class="muted">${escapeHtml(e.texto || "").slice(0, 110)}</p></a>`;
  }).join("") || '<p class="muted">Tu docente aún no publica evaluaciones.</p>'}</div>`;
}
function evaluacionDetalle(alumna, f) {
  const e = f.evaluacion;
  document.getElementById("titulo").textContent = `Evaluación ${e.numero || ""}`;
  const ent = f.entrega;
  document.getElementById("vista").innerHTML = `<div class="grid rise">
    <div class="row"><a class="btn ghost sm" href="#/evaluaciones">← Evaluaciones</a></div>
    ${tarjetaPub(e, false)}
    ${f.calificacion ? detalleCalificacion(f.calificacion) : ""}
    ${ent ? `<div class="card"><h3>Tu entrega</h3><span class="chip ok">Enviada · ${fmtFecha(ent.at)}</span>${detalleEntrega(ent)}</div>` : ""}
    <form class="card form" id="f-ent"><h3>${ent ? "Volver a enviar tu trabajo" : "Entregar tu trabajo"}</h3>
      <p class="muted">Sube la foto de tu hoja, tu documento o varios archivos a la vez (hasta 2.4 MB cada uno). Tu docente los revisa y te deja la nota y sus observaciones.</p>
      <label>Comentario o respuesta (opcional)</label><textarea name="texto"></textarea>
      <label>Archivos</label><input type="file" name="archivos" multiple>
      <div><label>Enlace (opcional)</label><input name="url" type="url" placeholder="https://"></div>
      <button class="btn gold" type="submit">${ent ? "Reenviar" : "Entregar"}</button></form></div>`;
  const form = document.getElementById("f-ent");
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const fd = new FormData(form);
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    let archivos = [];
    try { archivos = await leerArchivos(fd.getAll("archivos")); } catch (err) { btn.disabled = false; return errorEn(form, err.message); }
    const texto = String(fd.get("texto") || "").trim(), url = String(fd.get("url") || "").trim();
    if (!texto && !url && !archivos.length) { btn.disabled = false; return errorEn(form, "Agrega un comentario, un archivo o un enlace."); }
    if (url && !esUrl(url)) { btn.disabled = false; return errorEn(form, "El enlace debe empezar con http:// o https://"); }
    DB.entregar({ alumnaId: alumna.id, publicacionId: e.id, texto, url, archivos });
    render();
  };
}
function notas(alumna) {
  document.getElementById("titulo").textContent = "Libro de calificaciones";
  const r = DB.resumenAlumna(alumna);
  document.getElementById("vista").innerHTML = `<div class="grid rise">
    <div class="grid cols-4"><article class="card stat"><h3>${r.promedio ?? "—"}</h3><p class="muted">Promedio (sobre 20)</p></article><article class="card stat"><h3>${r.calificadas}/${r.total}</h3><p class="muted">Calificadas</p></article><article class="card stat"><h3>${r.entregadas}/${r.total}</h3><p class="muted">Entregadas</p></article></div>
    ${r.filas.map((f) => `<article class="card"><div class="row"><span class="chip gold">Evaluación ${f.evaluacion.numero || ""}</span>${estadoNota(f)}</div><h3>${escapeHtml(f.evaluacion.titulo)}</h3>
      ${f.calificacion && f.calificacion.observacion ? `<p><span class="muted">Observaciones de tu docente:</span> ${escapeHtml(f.calificacion.observacion)}</p>` : '<p class="muted">Sin observaciones todavía.</p>'}
      <a class="btn ghost sm" href="#/evaluaciones/${f.evaluacion.id}">Ver evaluación</a></article>`).join("") || '<p class="muted">Aún no hay evaluaciones.</p>'}</div>`;
}
function mensajes(alumna) {
  document.getElementById("titulo").textContent = "Mensajes";
  const doc = DB.docenteDelSalon(alumna.grado, alumna.seccion);
  const destinos = [
    { valor: "u_admin", label: "Administración" },
    ...(doc ? [{ valor: doc.id, label: "Docente · " + doc.nombre }] : []),
  ];
  document.getElementById("vista").innerHTML = cajaMensajes(alumna, destinos);
  engancharMensajes(alumna, destinos, render);
}
function juegos() {
  document.getElementById("titulo").textContent = "Juegos de matemática";
  const links = DB.juegosDe(u);
  const viejos = DB.publicaciones(u).filter((p) => p.tipo === "juego");
  document.getElementById("vista").innerHTML = `<div class="grid cols-2 rise">${links.map((j) => tarjetaJuego(j, false)).join("")}${viejos.map((p) => tarjetaPub(p, false)).join("")}${!links.length && !viejos.length ? '<p class="muted">Tu docente aún no agrega juegos.</p>' : ""}</div>`;
}
function perfil(alumna) {
  document.getElementById("titulo").textContent = "Perfil";
  document.getElementById("vista").innerHTML = vistaPerfil(alumna);
  engancharPerfil(alumna);
}
addEventListener("hashchange", render);
render();

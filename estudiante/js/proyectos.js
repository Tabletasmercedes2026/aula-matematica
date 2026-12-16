const u = exigirRol(["estudiante"]);
if (!u) throw new Error("sin sesión");
const $ = (id) => document.getElementById(id);
const pendientes = () => {
  const hechas = new Set(DB.entregasDe(u.id).map((e) => e.publicacionId));
  return DB.publicaciones(u).filter((p) => p.tipo === "tarea" && !p.evaluacion && !hechas.has(p.id));
};
function nav() {
  const n = pendientes().length;
  pintarChrome([
    { hash: "#/notificaciones", label: `Notificaciones ${n ? `<span class="chip warn">${n}</span>` : ""}` },
    { hash: "#/tareas", label: "Tareas y trabajos" },
    { hash: "#/areas", label: "Evaluaciones" },
    { hash: "#/entregas", label: "Mis entregas" },
    { hash: "#/publicaciones", label: "Recursos matemáticos" },
    { hash: "#/mensajes", label: "Mensajes" },
    { hash: "index.html", label: "Aula interactiva →" },
    { hash: "inicio.html", label: "← Inicio" },
  ]);
  $("ruta").textContent = `${etiquetaGrado(u.grado)} · Sección ${u.seccion} · Práctica`;
}
function render() {
  nav();
  const h = (location.hash || "#/notificaciones").split("?")[0];
  if (h === "#/tareas") return tareas();
  if (h === "#/areas") return areas();
  if (h === "#/entregas") return entregas();
  if (h === "#/publicaciones") return pubs();
  if (h === "#/mensajes") return mensajes();
  return notificaciones();
}
function notificaciones() {
  $("titulo").textContent = "Notificaciones";
  const hoy = new Date().toISOString().slice(0, 10);
  const p = pendientes();
  const nuevas = DB.publicaciones(u).filter((x) => x.tipo !== "tarea").slice(0, 4);
  $("vista").innerHTML = `<div class="grid rise">
    <section class="aula-hero"><p class="chip gold">Pendientes</p><h2>${p.length ? `Tienes ${p.length} tarea(s) por entregar` : "Estás al día"}</h2><p>Las tareas que dejan tus docentes aparecen aquí.</p></section>
    ${p.map((x) => `<a class="card" href="#/tareas"><span class="chip ${x.limite && x.limite < hoy ? "bad" : "warn"}">${x.limite ? (x.limite < hoy ? "Vencida " : "Entrega ") + escapeHtml(x.limite) : "Sin fecha"}</span><h3>${escapeHtml(x.titulo)}</h3><p class="muted">${escapeHtml(x.texto || "")}</p></a>`).join("")}
    ${nuevas.length ? "<h3>Publicaciones recientes</h3>" : ""}${nuevas.map((x) => tarjetaPub(x, false)).join("")}</div>`;
}
function tareas() {
  $("titulo").textContent = "Tareas y trabajos";
  const hechas = new Map(DB.entregasDe(u.id).map((e) => [e.publicacionId, e]));
  const l = DB.publicaciones(u).filter((p) => p.tipo === "tarea" && !p.evaluacion);
  $("vista").innerHTML = `<div class="grid rise">${l.map((p) => `<div class="grid">${tarjetaPub(p, false)}
    <form class="card form f-ent" data-pid="${p.id}">
      ${hechas.has(p.id) ? '<span class="chip ok">Entregado · puedes reenviar</span>' : ""}
      <label>Tu respuesta o comentario</label><textarea name="texto"></textarea>
      <div class="grid cols-2"><div><label>Enlace (opcional)</label><input name="url" type="url" placeholder="https://"></div>
      <div><label>Archivos (opcional, varios)</label><input type="file" name="archivos" multiple></div></div>
      <p class="flash bad hidden"></p><button class="btn gold" type="submit">${hechas.has(p.id) ? "Reenviar" : "Entregar"}</button></form></div>`).join("") || '<p class="muted">Tus docentes aún no dejan tareas.</p>'}</div>`;
  document.querySelectorAll(".f-ent").forEach((f) => {
    const err = (m) => { const e = f.querySelector(".flash"); e.textContent = m; e.classList.remove("hidden"); };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(f);
      let archivos = [];
      try { archivos = await leerArchivos(fd.getAll("archivos")); } catch (er) { return err(er.message); }
      const texto = String(fd.get("texto") || "").trim(), url = String(fd.get("url") || "").trim();
      if (!texto && !url && !archivos.length) return err("Agrega texto, enlace o archivo.");
      DB.entregar({ alumnaId: u.id, publicacionId: f.dataset.pid, texto, url, archivos });
      render();
    };
  });
}
function areas() {
  $("titulo").textContent = "Evaluaciones";
  const r = DB.resumenAlumna(u);
  if (!r.filas.length) { $("vista").innerHTML = `<div class="card rise"><p class="muted">Tu docente aún no publica evaluaciones. Cuando lo haga, aparecerán aquí.</p></div>`; return; }
  $("vista").innerHTML = `<div class="grid cols-2 rise">${r.filas.map((f) => `<article class="card"><div class="row"><span class="chip gold">Evaluación ${f.evaluacion.numero || ""}</span>${estadoNota(f)}</div><h3>${escapeHtml(f.evaluacion.titulo)}</h3>
    <a class="btn gold sm" href="index.html#/evaluaciones/${f.evaluacion.id}">${f.entrega ? "Ver" : "Entregar"}</a></article>`).join("")}</div>`;
}
function entregas() {
  $("titulo").textContent = "Mis entregas";
  const l = DB.entregasDe(u.id);
  $("vista").innerHTML = `<div class="grid cols-2 rise">${l.map((e) => tarjetaEntrega(e, false)).join("") || '<p class="muted">Aún no entregas trabajos.</p>'}</div>`;
}
function pubs() {
  $("titulo").textContent = "Recursos matemáticos";
  const l = DB.publicaciones(u).filter((p) => !p.evaluacion);
  $("vista").innerHTML = `<div class="grid cols-2 rise">${l.map((p) => tarjetaPub(p, false)).join("") || '<p class="muted">Sin publicaciones.</p>'}</div>`;
}
function mensajes() {
  $("titulo").textContent = "Mensajes";
  const doc = DB.docenteDelSalon(u.grado, u.seccion);
  const destinos = [{ valor: "u_admin", label: "Administración" }, ...(doc ? [{ valor: doc.id, label: "Docente · " + doc.nombre }] : [])];
  $("vista").innerHTML = cajaMensajes(u, destinos);
  engancharMensajes(u, destinos, render);
}
addEventListener("hashchange", render);
render();

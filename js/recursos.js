// Piezas compartidas por alumnas, docentes y administración:
// archivos adjuntos (varios, de cualquier tipo), selector de aulas y tarjetas de evaluaciones, secciones y libros.
const MAX_ARCHIVO = 2400000; // bytes por archivo (límite de la base de datos); para videos grandes se usa un enlace

function aulaCorta(k) { const [g, s] = String(k).split("-"); return `${g}.º ${s}`; }

function iconoArchivo(mime, nombre) {
  const m = String(mime || "").toLowerCase();
  const n = String(nombre || "").toLowerCase();
  if (m.startsWith("image/")) return "🖼️";
  if (m.startsWith("video/")) return "🎬";
  if (m.startsWith("audio/")) return "🎧";
  if (m.includes("pdf") || n.endsWith(".pdf")) return "📕";
  if (m.includes("presentation") || /\.(ppt|pptx|odp)$/.test(n)) return "📊";
  if (m.includes("sheet") || m.includes("excel") || /\.(xls|xlsx|csv|ods)$/.test(n)) return "📈";
  if (m.includes("word") || m.includes("document") || /\.(doc|docx|odt|rtf|txt)$/.test(n)) return "📝";
  if (m.includes("zip") || /\.(zip|rar|7z)$/.test(n)) return "🗜️";
  return "📎";
}

// Lee los archivos elegidos. Las fotos se reducen; los demás se guardan tal cual (hasta MAX_ARCHIVO).
async function leerArchivos(lista) {
  const out = [];
  for (const f of [...lista].filter((x) => x && x.size)) {
    if (f.type && f.type.startsWith("image/")) {
      out.push({ nombre: f.name, mime: "image/jpeg", data: await leerImagen(f) });
      continue;
    }
    if (f.size > MAX_ARCHIVO) throw new Error(`«${f.name}» pesa más de 2.4 MB. Para archivos grandes o videos, súbelo a Drive o YouTube y pega el enlace.`);
    const data = await new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(new Error("No se pudo leer «" + f.name + "».")); r.readAsDataURL(f); });
    out.push({ nombre: f.name, mime: f.type || "application/octet-stream", data });
  }
  return out;
}

// Muestra los archivos: las fotos se ven, el resto son botones de descarga con su icono
function archivosHtml(archivos) {
  const l = (archivos || []).filter((a) => a && a.data);
  if (!l.length) return "";
  const esImg = (a) => String(a.data).startsWith("data:image/");
  return `<div class="archivos">
    ${l.filter(esImg).map((a) => `<img class="preview" src="${a.data}" alt="${escapeHtml(a.nombre || "Foto")}">`).join("")}
    <div class="row" style="margin-top:6px">${l.filter((a) => !esImg(a)).map((a) => `<a class="btn ghost sm" href="${a.data}" download="${escapeHtml(a.nombre || "archivo")}">${iconoArchivo(a.mime, a.nombre)} ${escapeHtml(a.nombre || "archivo")}</a>`).join("")}</div>
  </div>`;
}
// Entregas antiguas guardaban un solo "archivo": se muestra igual
function archivosDeEntrega(e) {
  const l = [...(e.archivos || [])];
  if (e.archivo) l.push({ nombre: e.archivoNombre || "archivo", mime: String(e.archivo).slice(5, String(e.archivo).indexOf(";")), data: e.archivo });
  return l;
}

// Selector de aulas: publicar para varias aulas o grados a la vez, sin repetir el trabajo
function selectorAulas(opciones, marcados) {
  const grados = GRADOS.filter((g) => opciones.some((o) => o.valor.startsWith(g + "-")));
  return `<div class="sel-aulas"><label>Publicar en estas aulas (a tu cargo)</label>
    <div class="row" style="margin-bottom:10px">
      <button type="button" class="btn navy sm" data-sel="todas">Todas mis aulas</button>
      ${marcados.length === 1 ? `<button type="button" class="btn ghost sm" data-sel="esta" data-v="${marcados[0]}">Solo ${aulaCorta(marcados[0])}</button>` : ""}
      <button type="button" class="btn ghost sm" data-sel="ninguna">Ninguna</button>
    </div>
    ${grados.map((g) => `<div class="pick-g"><div class="row" style="justify-content:space-between"><strong>${etiquetaGrado(g)}</strong><button type="button" class="btn ghost sm" data-grado="${g}">Marcar / quitar grado</button></div>
      <div class="pick-s">${opciones.filter((o) => o.valor.startsWith(g + "-")).map((o) => `<label class="sec"><input type="checkbox" name="para" value="${o.valor}" ${marcados.includes(o.valor) ? "checked" : ""}> Sec. ${o.valor.split("-")[1]}</label>`).join("")}</div></div>`).join("")}
  </div>`;
}
function engancharSelectorAulas(form) {
  const cks = () => [...form.querySelectorAll('input[name="para"]')];
  form.querySelectorAll("[data-sel]").forEach((b) => {
    b.onclick = () => {
      if (b.dataset.sel === "todas") cks().forEach((c) => (c.checked = true));
      else if (b.dataset.sel === "ninguna") cks().forEach((c) => (c.checked = false));
      else cks().forEach((c) => (c.checked = c.value === b.dataset.v));
    };
  });
  form.querySelectorAll("[data-grado]").forEach((b) => {
    b.onclick = () => {
      const cs = cks().filter((c) => c.value.startsWith(b.dataset.grado + "-"));
      const todo = cs.every((c) => c.checked);
      cs.forEach((c) => (c.checked = !todo));
    };
  });
}
function errorEn(form, msg) {
  let e = form.querySelector(".flash.bad");
  if (!e) { e = document.createElement("p"); e.className = "flash bad"; form.appendChild(e); }
  e.textContent = msg;
  e.classList.remove("hidden");
}

// Tarjeta de una clase (sección de una semana) o de un libro
function tarjetaMaterial(p, borrable) {
  const sub = p.tipo === "clase" ? `<span class="chip">Bimestre ${p.bimestre || "—"} · Semana ${p.semana || "—"}</span>` : "";
  return `<article class="card"><div class="row"><span class="chip gold">${p.tipo === "libro" ? "📚 Libro" : "📘 Sección"}</span>${sub}<span class="chip">${etiquetaPara(p.para)}</span></div>
    <h3>${escapeHtml(p.titulo)}</h3>${p.texto ? `<p>${escapeHtml(p.texto)}</p>` : ""}
    ${String(p.imagen || "").startsWith("data:image/") ? `<img class="preview" src="${p.imagen}" alt="Imagen">` : ""}
    ${archivosHtml(p.archivos)}
    <div class="row">${esUrl(p.url) ? `<a class="btn navy sm" href="${escapeHtml(p.url)}" target="_blank" rel="noopener">Abrir enlace</a>` : ""}${borrable ? `<button class="btn danger sm" data-delpub="${p.id}">Quitar</button>` : ""}<small class="muted">${escapeHtml(nombreDe(p.autorId))} · ${fmtFecha(p.at)}</small></div></article>`;
}

// Rejilla de las 12 semanas de un bimestre
function rejillaSemanas(contar, hrefDe, semanaActual) {
  return `<div class="semanas">${Array.from({ length: 12 }, (_, i) => i + 1).map((w) => {
    const n = contar(w);
    return `<a class="semana ${w === semanaActual ? "activa" : ""} ${n ? "" : "vacia"}" href="${hrefDe(w)}"><span class="ico">${n ? "📘" : "📄"}</span><strong>Semana ${w}</strong><small>${n ? n + (n === 1 ? " material" : " materiales") : "Sin materiales"}</small></a>`;
  }).join("")}</div>`;
}
function qHash(k) { return decodeURIComponent((location.hash.match(new RegExp("[?&]" + k + "=([^&]+)")) || [])[1] || ""); }
function estadoNota(f) {
  if (f.nota !== null) return `<span class="chip ok">Nota ${f.nota} / 20</span>`;
  if (f.entrega) return `<span class="chip warn">Entregada · por calificar</span>`;
  return `<span class="chip">Pendiente</span>`;
}
function detalleCalificacion(cal) {
  if (!cal) return "";
  return `<div class="card nota-box"><p><strong>${cal.nota !== null && cal.nota !== undefined ? "Nota: " + cal.nota + " / 20" : "Sin nota todavía"}</strong></p>
    ${cal.observacion ? `<p><span class="muted">Observaciones de tu docente:</span> ${escapeHtml(cal.observacion)}</p>` : ""}
    <small class="muted">${escapeHtml(nombreDe(cal.docenteId))} · ${fmtFecha(cal.at)}</small></div>`;
}

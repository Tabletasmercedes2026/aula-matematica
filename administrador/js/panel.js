const u = exigirRol(["admin", "director", "subdirector"]);
if (!u) throw new Error("sin sesión");
const RO = DB.esSoloLectura(u);
let aviso = "";
function salonesActivos(db) {
  const k = new Set();
  db.usuarios.filter((x) => x.rol === "estudiante").forEach((a) => k.add(salonKey(a.grado, a.seccion)));
  db.usuarios.filter((x) => x.rol === "docente").forEach((d) => (d.salones || []).forEach((s) => k.add(salonKey(s.grado, s.seccion))));
  return [...k].sort();
}
function todosLosSalones() {
  return GRADOS.flatMap((g) => SECCIONES.map((s) => `${g}-${s}`));
}
function nav() {
  pintarChrome([
    { hash: "#/inicio", label: "Inicio" },
    { hash: "#/usuarios", label: "Registros" },
    { hash: "#/vision", label: "Proceso global" },
    { hash: "#/publicaciones", label: "Recursos matemáticos" },
    { hash: "#/juegos", label: "Juegos (enlaces)" },
    { hash: "#/contenido", label: "Gestionar contenido" },
    { hash: "#/mensajes", label: "Mensajes" },
    { hash: "#/perfil", label: "Perfil" },
  ]);
}
function render() {
  nav();
  const h = (location.hash || "#/inicio").split("?")[0];
  if (h === "#/usuarios") return usuarios();
  if (h === "#/vision") return vision();
  if (h === "#/publicaciones") return panelPublicaciones(u, [{ valor: "todos", label: "Todas las aulas" }, ...todosLosSalones().map((k) => ({ valor: k, label: "Aula " + k.replace("-", "° ") }))], render);
  if (h === "#/juegos") return panelJuegos(u, [{ valor: "todos", label: "Todas las aulas" }, ...todosLosSalones().map((k) => ({ valor: k, label: "Aula " + k.replace("-", "° ") }))], render, null, []);
  if (h === "#/contenido") return contenido();
  if (h === "#/editar") return editarUsuario();
  if (h === "#/mensajes") return mensajes();
  if (h === "#/perfil") return perfil();
  return inicio();
}
function inicio() {
  document.getElementById("titulo").textContent = RO ? "Solo visualización" : "Panel de control";
  const db = DB.load();
  const est = db.usuarios.filter((x) => x.rol === "estudiante").length;
  const doc = db.usuarios.filter((x) => x.rol === "docente").length;
  document.getElementById("vista").innerHTML = `
    ${RO ? `<div class="readonly-banner">Cuenta de ${escapeHtml(etiquetaRol(u.rol))}: puedes verlo todo, sin crear ni editar.</div>` : ""}
    <div class="aula-hero rise">
      <p class="chip gold">Escuela Nuestra Señora de las Mercedes</p>
      <h2>Clínica y Círculo Matemático</h2>
      <p>Desde aquí se registran cuentas, se mira el proceso de cada aula y se escribe a docentes o grupos.</p>
    </div>
    <div class="grid cols-4">
      <article class="card stat"><h3>${est}</h3><p class="muted">Alumnas</p></article>
      <article class="card stat"><h3>${doc}</h3><p class="muted">Docentes</p></article>
      <article class="card stat"><h3>${db.publicaciones.filter((p) => p.evaluacion).length}</h3><p class="muted">Evaluaciones</p></article>
      <article class="card stat"><h3>${db.mensajes.length}</h3><p class="muted">Mensajes</p></article>
    </div>`;
}
// ---------- Subir Excel ----------
const PARTICULAS = ["de", "del", "la", "las", "los", "y", "e"];
function normCab(t) { return normBusca(t).replace(/[^a-z0-9 ]/g, "").trim(); }
function tituloNombre(t) {
  return t.toLowerCase().split(" ").map((w, i) => (i > 0 && PARTICULAS.includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
}
function limpiarNombre(t) {
  let n = String(t || "").replace(/\s+/g, " ").trim();
  if (n.includes(",")) { const [ap, no] = n.split(",", 2).map((x) => x.trim()); n = (no + " " + ap).trim(); }
  if (n && n === n.toUpperCase()) n = tituloNombre(n);
  return n;
}
function rolDeTexto(t) {
  const r = normBusca(t);
  if (/^admin/.test(r)) return "admin";
  if (/^subdirector/.test(r)) return "subdirector";
  if (/^director/.test(r)) return "director";
  if (/^(docente|profesor)/.test(r)) return "docente";
  return r;
}
async function leerExcel(file, tipo) {
  if (typeof XLSX === "undefined") throw new Error("No cargó el lector de Excel. Revisa tu internet y recarga la página.");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const m = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "" });
  const h = m.findIndex((r) => r.some((c) => /^dni/.test(normCab(c))));
  if (h < 0) throw new Error("No encontré la columna DNI. Revisa que la primera fila tenga los títulos.");
  const cab = m[h].map(normCab);
  const col = (re) => cab.findIndex((c) => re.test(c));
  const iDni = col(/^dni/);
  const iNom = col(/^(nombre completo|apellidos y nombres|nombres y apellidos|nombre)$/);
  const iAp = col(/^apellidos?$/);
  const iNo = col(/^nombres?$/);
  const iGr = col(/^grado/);
  const iSe = col(/^secci/);
  const iRol = col(/^(rol|cargo)/);
  if (iNom < 0 && (iAp < 0 || iNo < 0)) throw new Error("No encontré la columna del nombre (ponle el título «Nombre completo»).");
  if (tipo === "alumnas" && (iGr < 0 || iSe < 0)) throw new Error("En el Excel de alumnas faltan las columnas Grado y Sección.");
  if (tipo === "personal" && iRol < 0) throw new Error("En el Excel del personal falta la columna Rol.");
  const filas = [];
  m.slice(h + 1).forEach((r, k) => {
    const nombreCrudo = iNom >= 0 ? r[iNom] : (String(r[iNo]).trim() + " " + String(r[iAp]).trim());
    let dni = String(r[iDni] || "").replace(/\D/g, "");
    if (!dni && !String(nombreCrudo).trim()) return; // fila vacía
    if (dni.length >= 6 && dni.length < 8) dni = dni.padStart(8, "0"); // Excel quita los ceros de la izquierda
    const f = { fila: h + k + 2, dni, nombre: iNom >= 0 ? limpiarNombre(nombreCrudo) : tituloNombre(String(nombreCrudo).replace(/\s+/g, " ").trim()) };
    if (tipo === "alumnas") {
      f.grado = (String(r[iGr]).match(/[1-5]/) || [""])[0];
      const t = String(r[iSe]).trim().toUpperCase();
      f.seccion = /^[A-H]$/.test(t) ? t : (t.match(/\b([A-H])\b/) || ["", ""])[1];
    } else {
      f.rol = rolDeTexto(r[iRol]);
    }
    filas.push(f);
  });
  if (!filas.length) throw new Error("El Excel no tiene filas con datos.");
  return filas;
}
let xlPendiente = null;
function engancharExcel() {
  const prev = document.getElementById("xl-prev");
  const desact = document.getElementById("xl-desact");
  const mostrarError = (t) => { prev.innerHTML = `<p class="flash bad" style="margin-top:12px">${escapeHtml(t)}</p>`; xlPendiente = null; };
  const elegir = async (input, tipo) => {
    const file = input.files[0];
    if (!file) return;
    prev.innerHTML = `<p class="muted" style="margin-top:12px">Leyendo el Excel…</p>`;
    let filas;
    try { filas = await leerExcel(file, tipo); } catch (e) { return mostrarError(e.message); }
    const r = await DB.importarExcel(tipo, filas, true, tipo === "alumnas" && desact.checked);
    if (!r || !r.ok) return mostrarError((r && r.error) || "No se pudo revisar el Excel.");
    xlPendiente = { tipo, filas, desactivar: tipo === "alumnas" && desact.checked };
    const errs = (r.errores || []).slice(0, 10).map((x) => `<tr><td>${escapeHtml(x.fila)}</td><td>${escapeHtml(x.dni)}</td><td>${escapeHtml(x.motivo)}</td></tr>`).join("");
    prev.innerHTML = `<div style="margin-top:14px">
      <h4 style="margin:0 0 6px">Vista previa (todavía no se guardó nada)</h4>
      <p><strong>${r.nuevos}</strong> nuevas · <strong>${r.actualizados}</strong> con cambios · <strong>${r.iguales}</strong> sin cambios${xlPendiente.desactivar ? ` · <strong>${r.desactivados}</strong> pasarán a inactivas` : ""} · <strong>${r.total_errores}</strong> con problemas</p>
      ${r.total_errores ? `<p class="muted">Las filas con problemas no se guardan. Primeras ${Math.min(10, r.total_errores)}:</p>
        <table><thead><tr><th>Fila</th><th>DNI</th><th>Problema</th></tr></thead><tbody>${errs}</tbody></table>` : ""}
      <div class="row" style="margin-top:10px">
        <button class="btn gold" id="xl-ok" type="button">Confirmar y guardar</button>
        <button class="btn ghost" id="xl-no" type="button">Cancelar</button>
      </div></div>`;
    document.getElementById("xl-no").onclick = () => { xlPendiente = null; input.value = ""; prev.innerHTML = ""; };
    document.getElementById("xl-ok").onclick = async () => {
      const b = document.getElementById("xl-ok");
      b.disabled = true; b.textContent = "Guardando…";
      const g = await DB.importarExcel(xlPendiente.tipo, xlPendiente.filas, false, xlPendiente.desactivar);
      if (!g || !g.ok) { b.disabled = false; b.textContent = "Confirmar y guardar"; return mostrarError((g && g.error) || "No se pudo guardar."); }
      await DB.refrescarUsuarios();
      aviso = `Excel guardado: ${g.nuevos} nuevas, ${g.actualizados} actualizadas, ${g.iguales} sin cambios` + (g.desactivados ? `, ${g.desactivados} pasadas a inactivas` : "") + (g.total_errores ? `, ${g.total_errores} con problemas (no se guardaron)` : "") + ".";
      render();
    };
  };
  document.getElementById("xl-alumnas").onchange = (e) => elegir(e.target, "alumnas");
  document.getElementById("xl-personal").onchange = (e) => elegir(e.target, "personal");
}
function usuarios() {
  document.getElementById("titulo").textContent = "Nuevos registros";
  const lista = DB.load().usuarios;
  const msg = aviso;
  aviso = "";
  document.getElementById("vista").innerHTML = `
    ${msg ? `<p class="flash ok">${escapeHtml(msg)}</p>` : ""}
    ${RO ? `<div class="readonly-banner">No puedes registrar ni eliminar.</div>` : ""}
    ${RO ? "" : `
    <div class="card rise" id="card-excel">
      <h3>Actualizar desde Excel</h3>
      <p class="muted">Sube el Excel y los datos se actualizan para todos. Si el DNI ya existe se actualiza; si es nuevo se agrega. Nadie pierde su avance.</p>
      <div class="grid cols-2">
        <div><label>Excel de alumnas (columnas: DNI, Nombre, Grado, Sección)</label><input type="file" id="xl-alumnas" accept=".xlsx,.xls,.csv"></div>
        <div><label>Excel del personal (columnas: DNI, Nombre, Rol)</label><input type="file" id="xl-personal" accept=".xlsx,.xls,.csv"></div>
      </div>
      <label class="chip" style="margin:10px 0 0;width:fit-content"><input type="checkbox" id="xl-desact"> Pasar a inactivas las alumnas que ya no estén en el Excel</label>
      <div id="xl-prev"></div>
    </div>
    <form class="card form rise" id="f-u">
      <div class="grid cols-2">
        <div><label>DNI (usuario de ingreso)</label><input name="login" required></div>
        <div><label>Nombre completo</label><input name="nombre" required></div>
        <div>
          <label>Rol</label>
          <select name="rol" id="rol">
            <option value="docente">Docente</option>
            <option value="estudiante">Alumna</option>
            <option value="director">Director</option>
            <option value="subdirector">Subdirector(a)</option>
            <option value="admin">Administrador</option>
          </select>
        </div>
        <div id="campos-est" class="grid cols-2" style="grid-column:1/-1">
          <div><label>Grado</label><select name="grado">${GRADOS.map((g) => `<option value="${g}">${etiquetaGrado(g)}</option>`).join("")}</select></div>
          <div><label>Sección</label><select name="seccion">${SECCIONES.map((s) => `<option>${s}</option>`).join("")}</select></div>
        </div>
        <div id="campos-doc" class="hidden" style="grid-column:1/-1">
          <label>Salones (marca los que le corresponden)</label>
          <div class="row" id="salones"></div>
        </div>
      </div>
      <p id="erru" class="flash bad hidden"></p>
      <button class="btn gold" type="submit">Registrar</button>
    </form>`}
    <div class="card" style="overflow:auto">
      <input type="search" id="q-reg" placeholder="Buscar por nombre, apellido, DNI, grado (ej. 3B) o rol…" autocomplete="off">
      <p class="muted" id="n-reg" style="margin:6px 0 10px">Mostrando ${lista.length} registros</p>
      <table>
        <thead><tr><th>DNI</th><th>Nombre</th><th>Rol</th><th>Salón</th><th></th></tr></thead>
        <tbody>
          ${lista.map((x) => `
            <tr class="fila-reg" data-q="${escapeHtml(normBusca(x.login + " " + x.nombre + " " + etiquetaRol(x.rol) + " " + (x.rol === "estudiante" ? x.grado + x.seccion : (x.salones || []).map((z) => z.grado + z.seccion).join(" "))))}">
              <td>${escapeHtml(x.login)}</td>
              <td>${escapeHtml(x.nombre)}</td>
              <td><span class="chip ${x.estado === "activo" ? "gold" : "bad"}">${escapeHtml(etiquetaRol(x.rol))}${x.estado === "activo" ? "" : " · inactiva"}</span></td>
              <td>${x.rol === "estudiante" ? x.grado + x.seccion : (x.salones || []).map((s) => s.grado + s.seccion).join(", ")}</td>
              <td>${RO ? "" : `<div class="row"><button class="btn ghost sm" data-edit="${x.id}">Editar</button>${x.id === u.id ? "" : `<button class="btn ghost sm" data-est="${x.id}">${x.estado === "activo" ? "Desactivar" : "Activar"}</button><button class="btn danger sm" data-del="${x.id}">Eliminar</button>`}</div>`}</td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
  const qr = document.getElementById("q-reg");
  qr.oninput = () => {
    let n = 0;
    document.querySelectorAll(".fila-reg").forEach((tr) => { const ok = coincideBusca(tr.dataset.q, qr.value); tr.style.display = ok ? "" : "none"; if (ok) n++; });
    document.getElementById("n-reg").textContent = n ? "Mostrando " + n + " de " + lista.length + " registros" : "No se encontró a nadie.";
  };
  if (RO) return;
  engancharExcel();
  const wrap = document.getElementById("salones");
  wrap.innerHTML = GRADOS.map((g) => `<div style="width:100%"><strong class="muted">${etiquetaGrado(g)}</strong><div class="row" style="margin-top:6px">${SECCIONES.map((s) => `<label class="chip" style="margin:0"><input type="checkbox" name="salon" value="${g}-${s}"> ${s}</label>`).join("")}</div></div>`).join("");
  const rol = document.getElementById("rol");
  const sync = () => {
    document.getElementById("campos-est").classList.toggle("hidden", rol.value !== "estudiante");
    document.getElementById("campos-doc").classList.toggle("hidden", rol.value !== "docente");
  };
  rol.onchange = sync;
  sync();
  document.getElementById("f-u").onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const rolV = fd.get("rol");
    const payload = { login: String(fd.get("login")).trim(), nombre: fd.get("nombre"), rol: rolV };
    if (rolV === "estudiante") {
      payload.grado = fd.get("grado");
      payload.seccion = fd.get("seccion");
      payload.correo = ""; payload.fechaNacimiento = ""; payload.telefono = ""; payload.direccion = ""; payload.apoderada = ""; payload.telApoderada = "";
    }
    if (rolV === "docente") {
      payload.salones = [...document.querySelectorAll("[name=salon]:checked")].map((c) => {
        const [grado, seccion] = c.value.split("-");
        return { grado, seccion };
      });
    }
    const r = DB.crearUsuario(payload);
    if (!r.ok) {
      const err = document.getElementById("erru");
      err.textContent = r.error;
      err.classList.remove("hidden");
      return;
    }
    aviso = "Registro creado: " + payload.nombre + " (" + etiquetaRol(rolV) + ").";
    render();
  };
  document.querySelectorAll("[data-edit]").forEach((b) => { b.onclick = () => { location.hash = "#/editar?u=" + b.dataset.edit; }; });
  document.querySelectorAll("[data-est]").forEach((b) => {
    b.onclick = () => {
      const x = DB.usuario(b.dataset.est);
      DB.actualizarUsuario(x.id, { estado: x.estado === "activo" ? "inactivo" : "activo" });
      render();
    };
  });
  document.querySelectorAll("[data-del]").forEach((b) => {
    b.onclick = () => {
      if (confirm("¿Eliminar este registro? Solo administración puede hacerlo.")) {
        DB.eliminarUsuario(b.dataset.del);
        render();
      }
    };
  });
}
function vision() {
  if (qHash("a")) return visionAlumna(qHash("a"));
  document.getElementById("titulo").textContent = "Proceso de todas las aulas";
  const db = DB.load();
  const bloques = salonesActivos(db).map((k) => {
    const [g, sec] = k.split("-");
    const doc = DB.docenteDelSalon(g, sec);
    const alumnas = DB.alumnasDe(g, sec);
    const evs = DB.evaluacionesDeSalon(k);
    const filas = alumnas.map((a) => ({ a, r: DB.resumenAlumna(a) }));
    const proms = filas.map(({ r }) => r.promedio).filter((x) => x !== null);
    const prom = proms.length ? Math.round((proms.reduce((x, y) => x + y, 0) / proms.length) * 10) / 10 : "—";
    const clases = DB.load().publicaciones.filter((p) => p.tipo === "clase" && [].concat(p.para).includes(k)).length;
    return `<article class="card" style="overflow:auto">
      <div class="row" style="justify-content:space-between"><h3>Aula ${aulaCorta(k)} · ${etiquetaGrado(g)}</h3><span class="chip gold">${doc ? escapeHtml(doc.nombre) : "Sin docente"}</span></div>
      <div class="row" style="margin:8px 0"><span class="chip">${evs.length} evaluaciones</span><span class="chip">${clases} clases publicadas</span><span class="chip">Promedio del aula ${prom}</span></div>
      <table><thead><tr><th>Alumna (ver detalle)</th><th>Entregadas</th><th>Calificadas</th><th>Promedio</th></tr></thead><tbody>${filas.map(({ a, r }) => `<tr><td><a href="#/vision?a=${a.id}"><strong>${escapeHtml(a.nombre)}</strong></a></td><td>${r.entregadas}/${r.total}</td><td>${r.calificadas}/${r.total}</td><td>${r.promedio ?? "—"}</td></tr>`).join("") || "<tr><td colspan='4'>Sin alumnas</td></tr>"}</tbody></table>
    </article>`;
  }).join("");
  document.getElementById("vista").innerHTML = `<div class="grid rise">${bloques || "<p class='muted'>Aún no hay aulas con alumnas o docentes.</p>"}</div>`;
}
function visionAlumna(aid) {
  const a = DB.usuario(aid);
  if (!a || a.rol !== "estudiante") { location.hash = "#/vision"; return; }
  document.getElementById("titulo").textContent = a.nombre;
  document.getElementById("ruta").textContent = `${etiquetaGrado(a.grado)} · Sección ${a.seccion}`;
  const r = DB.resumenAlumna(a);
  const ents = DB.entregasDe(a.id).filter((e) => !r.filas.some((f) => f.evaluacion.id === e.publicacionId));
  document.getElementById("vista").innerHTML = `<div class="grid rise">
    <div class="row"><a class="btn ghost sm" href="#/vision">← Volver al proceso global</a></div>
    <div class="grid cols-4">
      <article class="card stat"><h3>${r.promedio ?? "—"}</h3><p class="muted">Promedio (sobre 20)</p></article>
      <article class="card stat"><h3>${r.entregadas}/${r.total}</h3><p class="muted">Evaluaciones entregadas</p></article>
      <article class="card stat"><h3>${r.calificadas}/${r.total}</h3><p class="muted">Calificadas</p></article>
    </div>
    <h3>Evaluaciones</h3>
    ${r.filas.map((f) => `<article class="card"><div class="row"><span class="chip gold">Evaluación ${f.evaluacion.numero || ""}</span>${estadoNota(f)}</div><h3>${escapeHtml(f.evaluacion.titulo)}</h3>
      ${f.entrega ? `<span class="chip ok">Entregó · ${fmtFecha(f.entrega.at)}</span>${detalleEntrega(f.entrega)}` : '<p class="muted">Aún no entrega.</p>'}
      ${f.calificacion && f.calificacion.observacion ? `<p><span class="muted">Observaciones del docente:</span> ${escapeHtml(f.calificacion.observacion)}</p>` : ""}</article>`).join("") || "<p class='muted'>Su aula aún no tiene evaluaciones.</p>"}
    <h3>Otros trabajos entregados (${ents.length})</h3>${ents.map((e) => tarjetaEntrega(e, false)).join("") || "<p class='muted'>Sin otras entregas.</p>"}
  </div>`;
  extraAlumna(a);
}
function editarUsuario() {
  const id = (location.hash.match(/[?&]u=([^&]+)/) || [])[1];
  const x = id && DB.usuario(id);
  if (!x || RO) { location.hash = "#/usuarios"; return; }
  document.getElementById("titulo").textContent = "Editar: " + x.nombre;
  const est = x.rol === "estudiante", doc = x.rol === "docente";
  const mis = (x.salones || []).map((s) => `${s.grado}-${s.seccion}`);
  const campo = (n, l, t = "text") => `<div><label>${l}</label><input name="${n}" type="${t}" value="${escapeHtml(x[n] || "")}"></div>`;
  document.getElementById("vista").innerHTML = `<form class="card form rise" id="f-edit">
    <div class="grid cols-2">
      <div><label>Nombre completo</label><input name="nombre" value="${escapeHtml(x.nombre || "")}" required></div>
      ${campo("correo", "Correo", "email")}
      ${est ? `
      <div><label>Grado</label><select name="grado">${GRADOS.map((g) => `<option value="${g}" ${g === x.grado ? "selected" : ""}>${etiquetaGrado(g)}</option>`).join("")}</select></div>
      <div><label>Sección</label><select name="seccion">${SECCIONES.map((c) => `<option ${c === x.seccion ? "selected" : ""}>${c}</option>`).join("")}</select></div>
      ${campo("fechaNacimiento", "Cumpleaños", "date")}${campo("telefono", "Teléfono")}${campo("direccion", "Dirección")}${campo("apoderada", "Nombre de la apoderada")}${campo("telApoderada", "Teléfono de la apoderada")}` : ""}
    </div>
    ${doc ? `<label>Salones a su cargo</label>${GRADOS.map((g) => `<div style="margin-top:6px"><strong class="muted">${etiquetaGrado(g)}</strong><div class="row" style="margin-top:6px">${SECCIONES.map((c) => `<label class="chip" style="margin:0"><input type="checkbox" name="salon" value="${g}-${c}" ${mis.includes(g + "-" + c) ? "checked" : ""}> ${c}</label>`).join("")}</div></div>`).join("")}` : ""}
    <div class="row" style="margin-top:12px"><button class="btn gold" type="submit">Guardar cambios</button><a class="btn ghost" href="#/usuarios">Cancelar</a></div></form>`;
  document.getElementById("f-edit").onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const campos = {};
    ["nombre", "correo", "grado", "seccion", "fechaNacimiento", "telefono", "direccion", "apoderada", "telApoderada"].forEach((k) => { if (fd.has(k)) campos[k] = fd.get(k); });
    if (doc) campos.salones = fd.getAll("salon").map((v) => { const [grado, seccion] = v.split("-"); return { grado, seccion }; });
    DB.actualizarUsuario(x.id, campos);
    aviso = "Datos de " + (campos.nombre || x.nombre) + " actualizados.";
    location.hash = "#/usuarios";
  };
}
function etiquetaDestino(p) {
  return p === "grupo:todos" ? "Todos los usuarios" : p.startsWith("grupo:") ? "Grupo " + p.slice(6).replace("-", "° ") : nombreDe(p);
}
function extraAlumna(a) {
  const db = DB.load();
  const key = `${a.grado}-${a.seccion}`;
  const tareas = DB.tareasDeSalon(key);
  const msgs = db.mensajes.filter((m) => m.de === a.id || m.para === a.id).sort((x, y) => y.at.localeCompare(x.at));
  const ents = new Map(DB.entregasDe(a.id).map((e) => [e.publicacionId, e]));
  const fila = (l, v) => `<p><span class="muted">${l}:</span> ${escapeHtml(v || "—")}</p>`;
  const html = `
    <h3>Datos de la alumna</h3>
    <div class="card">${fila("ID", a.login)}${fila("Correo", a.correo)}${fila("Cumpleaños", a.fechaNacimiento)}${fila("Teléfono", a.telefono)}${fila("Dirección", a.direccion)}${fila("Apoderada", a.apoderada)}${fila("Tel. apoderada", a.telApoderada)}${fila("Estado", a.estado)}
      ${RO ? "" : `<div class="row"><a class="btn navy sm" href="#/editar?u=${a.id}">Editar datos</a><button class="btn danger sm" id="al-del" type="button">Eliminar alumna</button></div>`}</div>
    <h3>Tareas de su aula (${tareas.length})</h3>
    ${tareas.map((t) => { const e = ents.get(t.id); return `<div class="card"><div class="row" style="justify-content:space-between"><strong>${escapeHtml(t.titulo)}</strong>${e ? '<span class="chip ok">Entregó</span>' : '<span class="chip warn">Pendiente</span>'}</div>${e ? detalleEntrega(e) + `<small class="muted">${fmtFecha(e.at)}</small>${RO ? "" : ` <button class="btn danger sm" data-delent="${e.id}" type="button">Quitar entrega</button>`}` : ""}</div>`; }).join("") || "<p class='muted'>Sin tareas.</p>"}
    <h3>Mensajes con ella (${msgs.length})</h3>
    ${RO ? "" : `<form class="card form" id="f-al-msg"><label>Mensaje privado para ${escapeHtml(a.nombre)}</label><textarea name="texto" required></textarea><button class="btn gold sm" type="submit">Enviar</button></form>`}
    ${msgs.map((m) => `<div class="msg"><strong>${escapeHtml(nombreDe(m.de))}</strong> <span class="muted">→ ${escapeHtml(etiquetaDestino(m.para))}</span><div>${escapeHtml(m.texto)}</div><small class="muted">${fmtFecha(m.at)}</small>${RO ? "" : ` <button class="btn danger sm" data-delmsg="${m.id}" type="button">Quitar</button>`}</div>`).join("") || "<p class='muted'>Sin mensajes.</p>"}`;
  document.querySelector("#vista .grid").insertAdjacentHTML("beforeend", html);
  if (RO) return;
  document.getElementById("al-del").onclick = () => {
    if (confirm("¿Eliminar a " + a.nombre + " y todo su avance? No se puede deshacer.")) { DB.eliminarUsuario(a.id); location.hash = "#/vision"; }
  };
  document.getElementById("f-al-msg").onsubmit = (e) => {
    e.preventDefault();
    const t = String(new FormData(e.target).get("texto") || "").trim();
    if (t) { DB.enviarMensaje({ de: u.id, para: a.id, texto: t }); render(); }
  };
  document.querySelectorAll("[data-delent]").forEach((b) => { b.onclick = () => { if (confirm("¿Quitar esta entrega?")) { DB.quitarEntrega(b.dataset.delent); render(); } }; });
  document.querySelectorAll("[data-delmsg]").forEach((b) => { b.onclick = () => { if (confirm("¿Quitar este mensaje?")) { DB.eliminarMensaje(b.dataset.delmsg); render(); } }; });
}
function contenido() {
  document.getElementById("titulo").textContent = "Gestionar contenido";
  const t = (location.hash.match(/[?&]t=(\w+)/) || [])[1] || "tareas";
  const db = DB.load();
  const tabs = [["tareas", "Recursos y tareas"], ["secciones", "Secciones y libros"], ["evaluaciones", "Evaluaciones"], ["videos", "Videos"], ["entregas", "Entregas"], ["mensajes", "Mensajes"]];
  let cuerpo = "";
  if (t === "secciones") {
    cuerpo = db.publicaciones.filter((p) => p.tipo === "clase" || p.tipo === "libro").map((p) => tarjetaMaterial(p, !RO)).join("") || "<p class='muted'>No hay secciones ni libros.</p>";
  } else if (t === "evaluaciones") {
    cuerpo = db.publicaciones.filter((p) => p.evaluacion).sort((x, y) => (x.numero || 0) - (y.numero || 0)).map((p) => `<div class="grid">${tarjetaPub(p, !RO)}<p class="muted">Entregas recibidas: ${db.entregas.filter((e) => e.publicacionId === p.id).length}</p></div>`).join("") || "<p class='muted'>No hay evaluaciones.</p>";
  } else if (t === "tareas") {
    cuerpo = db.publicaciones.filter((p) => p.tipo !== "clase" && p.tipo !== "libro" && !p.evaluacion).map((p) => `<div class="grid">${tarjetaPub(p, !RO)}${p.tipo === "tarea" ? `<p class="muted">Entregas recibidas: ${db.entregas.filter((e) => e.publicacionId === p.id).length}</p>` : ""}</div>`).join("") || "<p class='muted'>No hay publicaciones.</p>";
  } else if (t === "videos") {
    cuerpo = db.videos.map((v) => `<article class="card"><span class="chip">${escapeHtml(salonKey(v.grado, v.seccion).replace("-", "° "))}</span><h3>${escapeHtml(v.titulo)}</h3><p class="muted">${escapeHtml(v.url)}</p>${RO ? "" : `<button class="btn danger sm" data-delvid="${v.id}" type="button">Quitar</button>`}</article>`).join("") || "<p class='muted'>No hay videos.</p>";
  } else if (t === "entregas") {
    cuerpo = db.entregas.map((e) => `<div class="grid">${tarjetaEntrega(e, true)}${RO ? "" : `<button class="btn danger sm" data-delent="${e.id}" type="button">Quitar entrega</button>`}</div>`).join("") || "<p class='muted'>No hay entregas.</p>";
  } else {
    cuerpo = [...db.mensajes].sort((x, y) => y.at.localeCompare(x.at)).map((m) => `<div class="msg"><strong>${escapeHtml(nombreDe(m.de))}</strong> <span class="muted">→ ${escapeHtml(etiquetaDestino(m.para))}</span><div>${escapeHtml(m.texto)}</div><small class="muted">${fmtFecha(m.at)}</small>${RO ? "" : ` <button class="btn danger sm" data-delmsg="${m.id}" type="button">Quitar</button>`}</div>`).join("") || "<p class='muted'>No hay mensajes.</p>";
  }
  document.getElementById("vista").innerHTML = `<div class="grid rise">
    <div class="row">${tabs.map(([k, l]) => `<a class="btn sm ${k === t ? "gold" : "ghost"}" href="#/contenido?t=${k}">${l}</a>`).join("")}</div>${cuerpo}</div>`;
  document.querySelectorAll("[data-delpub]").forEach((b) => { b.onclick = () => { if (confirm("¿Quitar esta publicación?")) { DB.quitarPublicacion(b.dataset.delpub); render(); } }; });
  document.querySelectorAll("[data-delvid]").forEach((b) => { b.onclick = () => { if (confirm("¿Quitar este video?")) { DB.quitarVideo(b.dataset.delvid); render(); } }; });
  document.querySelectorAll("[data-delent]").forEach((b) => { b.onclick = () => { if (confirm("¿Quitar esta entrega?")) { DB.quitarEntrega(b.dataset.delent); render(); } }; });
  document.querySelectorAll("[data-delmsg]").forEach((b) => { b.onclick = () => { if (confirm("¿Quitar este mensaje?")) { DB.eliminarMensaje(b.dataset.delmsg); render(); } }; });
}
function mensajes() {
  document.getElementById("titulo").textContent = "Mensajes";
  document.getElementById("vista").innerHTML = cajaMensajesAdmin(u);
  engancharMensajesAdmin(u, render);
}
function perfil() {
  document.getElementById("titulo").textContent = "Perfil";
  document.getElementById("vista").innerHTML = vistaPerfil(u);
  engancharPerfil(u);
}
addEventListener("hashchange", render);
render();
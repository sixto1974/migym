"use strict";
(function () {
const D = window.DATA;
const CLAVE = "migym:v1";
const LUGARES = { "Gimnasio": null, "Casa · sin material": 0, "Casa · con goma elástica": 1, "Casa · con goma y mancuernas": 2 };
const MATERIALES = { "Sin material": "Casa · sin material", "Con goma": "Casa · con goma elástica", "Goma y pesas": "Casa · con goma y mancuernas" };
const AREAS_INICIO = [["Abdominales", "Core", "Crunches"], ["Espalda", "Espalda", "Wide-Grip_Lat_Pulldown"],
  ["Bíceps", "Bíceps", "Dumbbell_Bicep_Curl"], ["Pecho", "Pecho", "Dumbbell_Bench_Press"],
  ["Tríceps", "Tríceps", "Triceps_Pushdown"], ["Piernas", "Pierna", "Leg_Press"]];
const AREAS_EJ = [["Pecho", "Pecho"], ["Espalda", "Espalda"], ["Piernas", "Pierna"], ["Glúteos", "Glúteo"], ["Hombros", "Hombro"],
  ["Bíceps", "Bíceps"], ["Tríceps", "Tríceps"], ["Abdominales", "Core"], ["Cardio", "Cardio"], ["Rehab", "Rehab"]];
const ZONAS = Object.keys(D.EJERCICIOS).filter((g) => g.startsWith("Rehab")).map((g) => g.replace("Rehab · ", ""));
const MAPA = {};
Object.values(D.EJERCICIOS).forEach((l) => l.forEach(([n, i]) => { MAPA[n] = i; }));
const MOVILIDAD = new Set(D.MOVILIDAD), ISOM = new Set(D.ISOMETRICOS), ESTIR = new Set(D.ESTIRAMIENTOS);

/* ---------------------------------------------------------------- utilidades */
const $ = (s, r) => (r || document).querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const foto = (id, n) => "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/" + encodeURIComponent(id) + "/" + n + ".jpg";
const img = (id, n, extra) => id ? '<img loading="lazy" decoding="async" alt="" src="' + foto(id, n || 0) + '" onerror="this.style.visibility=\'hidden\'"' + (extra || "") + ">" : "";
const p2 = (n) => String(n).padStart(2, "0");
const isoDe = (d) => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
const hoyISO = () => isoDe(new Date());
const DIAS_NOMBRE = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const fechaES = (iso) => iso.split("-").reverse().join("/");
const fechaCorta = (iso) => { const [y, m, d] = iso.split("-"); return d + "/" + m + "/" + y.slice(2); };
const diasEntre = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
const sumarDias = (iso, n) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10);
const signo = (v, d) => (v >= 0 ? "+" : "") + v.toFixed(d);
const g = (v) => String(+(+v).toFixed(2)).replace(".", ",");
const dec = (s) => String(s).replace(/(\d)\.(\d)/g, "$1,$2");
const muestra = (arr, n) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
function num(texto, etiqueta, min, max) {
  const v = parseFloat(String(texto).replace(",", "."));
  if (!isFinite(v)) throw new Error(etiqueta + ": escribe un número.");
  if (v < min || v > max) throw new Error(etiqueta + ": debe estar entre " + min + " y " + max + ".");
  return v;
}
let temporizador;
function aviso(msg) {
  const a = $("#aviso"); a.textContent = msg; a.classList.remove("con-btn"); a.classList.add("ver");
  clearTimeout(temporizador); temporizador = setTimeout(() => a.classList.remove("ver"), 2600);
}

/* ---------------------------------------------------------------- estado */
const porDefecto = () => ({ rutina: [], lugar: "Gimnasio", pref: { modo: "Gimnasio", material: "Sin material", dias: 3, sonido: true, descGuiado: true, tema: "auto" }, sesiones: [], medidas: {}, entreno: null, ultimaCopia: null, avisoCopia: null, creado: hoyISO(),
  progreso: {}, peso: { registros: [], objetivo: null }, dieta: { sexo: "Hombre", edad: "", altura: "", peso: "" }, videos: {} });
function cargar() {
  try { const t = localStorage.getItem(CLAVE); if (t) { const o = JSON.parse(t); return Object.assign(porDefecto(), o, { pref: Object.assign(porDefecto().pref, o.pref || {}) }); } } catch (e) { /* vacío */ }
  return porDefecto();
}
let S = cargar();
function aplicarTema() {
  const t = S.pref.tema || "auto", r = document.documentElement;
  if (t === "auto") r.removeAttribute("data-tema"); else r.setAttribute("data-tema", t);
  const oscuro = t === "oscuro" || (t === "auto" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", oscuro ? "#141211" : "#E0694F");
}
aplicarTema();
if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener("change", aplicarTema);
function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch (e) { aviso("No se pudo guardar en este navegador."); } }
const U = { tab: "planes", dia: 0, area: "Pecho", busca: "", completo: false, zona: ZONAS[0], sheet: null, items: [], dietaRes: "", cal: null, medida: "Cintura", undo: null, instalar: null, temp: null, audio: null, pushed: false, ignorar: false, resumen: null };

/* ---------------------------------------------------------------- ejercicios y rutinas */
function nuevo(nombre, grupo, minutos, imgId) {
  imgId = imgId || MAPA[nombre] || ""; minutos = minutos || 20;
  const b = { nombre, grupo, img: imgId };
  if (grupo.startsWith("Casa · ")) {
    const gr = grupo.slice(7);
    if (gr === "Cardio") return imgId === "Trail_Running_Walking" ? { ...b, series: "1", reps: minutos + " min", descanso: "-" } : { ...b, series: "8", reps: "30 s", descanso: "30 s" };
    if (gr === "Core") return { ...b, series: "3", reps: nombre.startsWith("Plancha") ? "30-45 s" : "15-20", descanso: "45 s" };
    return { ...b, series: "3", reps: "12-20", descanso: "45 s" };
  }
  if (grupo.startsWith("Rehab")) {
    if (ISOM.has(imgId)) return { ...b, series: "3", reps: "10 s", descanso: "20 s" };
    if (MOVILIDAD.has(imgId)) return { ...b, series: "2", reps: "10 repeticiones", descanso: "15 s" };
    if (ESTIR.has(imgId)) return { ...b, series: "2", reps: "30 s", descanso: "15 s" };
    return { ...b, series: "2", reps: "12-15 lentas", descanso: "30 s" };
  }
  if (grupo === "Cardio") return { ...b, series: "1", reps: minutos + " min", descanso: "-" };
  if (grupo === "Core") return { ...b, series: "3", reps: nombre === "Plancha" ? "30-45 s" : "15-20", descanso: "45 s" };
  if (grupo === "Pierna" || grupo === "Glúteo") return { ...b, series: "3", reps: "10-12", descanso: "75 s" };
  return { ...b, series: "3", reps: "12-15", descanso: "60 s" };
}
function candidatos(grupo, nv) {
  if (nv == null) return D.EJERCICIOS[grupo];
  return D.EJERCICIOS["Casa · " + grupo].filter(([, i]) => (D.NIVEL_CASA[i] || 0) <= nv);
}
function generar(dias, nv) {
  const minutos = dias <= 3 ? 20 : 15, pref = nv == null ? "" : "Casa · ", rut = [];
  for (const [nombreDia, bloques] of D.PLANES[String(dias)]) {
    const ejs = [];
    for (const [grupo, n] of bloques) {
      const op = candidatos(grupo, nv);
      muestra(op, Math.min(n, op.length)).forEach(([nom, im]) => ejs.push(nuevo(nom, pref + grupo, minutos, im)));
    }
    const [nom, im] = muestra(candidatos("Cardio", nv), 1)[0];
    ejs.push(nuevo(nom, pref + "Cardio", minutos, im));
    rut.push({ dia: nombreDia, ejercicios: ejs });
  }
  return rut;
}
function conservarPropios() {
  const p = S.rutina.filter((d) => d.propio);
  if (!p.length) return true;
  return confirm("Tienes días propios (" + p.map((d) => d.dia).join(", ") + "). ¿Quieres mantenerlos junto al plan nuevo?\n\nAceptar = mantenerlos\nCancelar = borrarlos");
}
const lugarElegido = () => (S.pref.modo === "Gimnasio" ? "Gimnasio" : MATERIALES[S.pref.material]);
function nuevaRutina(conservarPropios) {
  const extras = S.rutina.filter((d) => d.dia.startsWith("Rehab") || (conservarPropios !== false && d.propio));
  S.lugar = lugarElegido();
  S.rutina = generar(S.pref.dias, LUGARES[S.lugar]).concat(extras);
  U.dia = 0; guardar();
}
function itemsArea() {
  const base = U.area, casa = S.pref.modo === "Hogar" && base !== "Rehab";
  const clave = base === "Rehab" ? "Rehab · " + U.zona : (casa ? "Casa · " : "") + base;
  let items = (D.EJERCICIOS[clave] || []).slice();
  if (U.completo) {
    const conocidos = new Set(items.map((x) => x[1]));
    for (const [id, n, m, c, e] of D.CATALOGO) {
      if (conocidos.has(id)) continue;
      let ok;
      if (base === "Cardio") ok = casa ? (c === "cardio" || c === "plyometrics") && e === "body only" : c === "cardio";
      else if (base === "Rehab") ok = c === "stretching";
      else ok = (D.MUSCULOS[base] || []).includes(m) && (!casa || D.EQUIPO_CASA.includes(e));
      if (ok) items.push([n, id]);
    }
  }
  const t = U.busca.trim().toLowerCase();
  if (t) items = items.filter((x) => x[0].toLowerCase().includes(t));
  return { clave, items };
}

/* ---------------------------------------------------------------- progreso y peso corporal */
const unoRM = (kg, reps) => (reps > 1 ? kg * (1 + reps / 30) : kg);
const regsDe = (nombre) => (S.progreso[nombre] || []).slice().sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
function ultimoTexto(nombre) {
  const rs = regsDe(nombre);
  if (!rs.length) return "—";
  const f = rs[rs.length - 1].fecha, dia = rs.filter((r) => r.fecha === f);
  const n = dia.reduce((a, r) => a + r.series, 0), maxKg = Math.max(...dia.map((r) => r.kg));
  if (n === 1) { const r = dia[0]; return r.kg > 0 ? g(r.kg) + " kg × " + r.reps : r.reps + " reps"; }
  return maxKg > 0 ? n + " series · hasta " + g(maxKg) + " kg" : n + " series · " + dia.reduce((a, r) => a + r.reps * r.series, 0) + " reps";
}
function descansoDe(nombre) {
  for (const d of S.rutina) { const e = d.ejercicios.find((x) => x.nombre === nombre); if (e) return e.descanso; }
  return "60 s";
}
function objetivoDe(nombre) {
  for (const d of S.rutina) { const e = d.ejercicios.find((x) => x.nombre === nombre); if (e) return e.series + " × " + e.reps; }
  return "";
}
function ejPorNombre(nombre) {
  for (const d of S.rutina) { const e = d.ejercicios.find((x) => x.nombre === nombre); if (e) return e; }
  return null;
}
function esRecord(nombre, kg, reps) {
  const prev = regsDe(nombre).filter((r) => r.kg > 0);
  if (!prev.length || !(kg > 0)) return false;
  return unoRM(kg, reps) > Math.max(...prev.map((r) => unoRM(r.kg, r.reps))) + 0.01;
}
function sugerencia(e) {
  if (!e) return null;
  const rs = regsDe(e.nombre); if (!rs.length) return null;
  const f = rs[rs.length - 1].fecha, dia = rs.filter((r) => r.fecha === f && r.kg > 0); if (!dia.length) return null;
  const m = String(e.reps).match(/^\s*(\d+)\s*-\s*(\d+)\s*$|^\s*(\d+)\s*$/); if (!m) return null;
  const tope = +(m[2] || m[3]), total = parseInt(e.series, 10) || 3;
  const hechas = dia.reduce((a, r) => a + r.series, 0), kg = Math.max(...dia.map((r) => r.kg));
  if (hechas < total || !dia.every((r) => r.reps >= tope)) return null;
  const inc = kg >= 40 ? 5 : kg >= 10 ? 2.5 : 1;
  return { kg: kg + inc, texto: "Completaste " + total + " series con " + g(kg) + " kg y " + tope + " o más repeticiones. Prueba con " + g(kg + inc) + " kg." };
}
const cajaSug = (sg, boton) => sg ? '<p class="sugerencia">💡 ' + esc(dec(sg.texto)) + (boton ? ' <button class="btn peq suave" data-a="usar-sug" data-v="' + sg.kg + '">Usar ' + g(sg.kg) + " kg</button>" : "") + "</p>" : "";
function svgGrafica(pts) {
  if (!pts.length) return '<div class="graf-vacia">Aún no hay datos</div>';
  const W = 320, H = 150, iz = 38, de = 12, ar = 12, ab = 24;
  const xs = pts.map((p) => Date.parse(p.f) / 86400000), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const m = (y1 - y0) * 0.15 || 1, lo = y0 - m, hi = y1 + m;
  const X = (x) => iz + (x1 !== x0 ? (x - x0) / (x1 - x0) : 0.5) * (W - iz - de);
  const Y = (y) => H - ab - ((y - lo) / (hi - lo)) * (H - ab - ar);
  const linea = pts.length > 1 ? '<polyline fill="none" stroke="#E0694F" stroke-width="2.5" stroke-linejoin="round" points="' + pts.map((p, i) => X(xs[i]).toFixed(1) + "," + Y(p.y).toFixed(1)).join(" ") + '"/>' : "";
  const puntos = pts.map((p, i) => '<circle cx="' + X(xs[i]).toFixed(1) + '" cy="' + Y(p.y).toFixed(1) + '" r="3.8" fill="#E0694F"/>').join("");
  const guias = [...new Set([y0, y1])].map((v) => '<line x1="' + iz + '" x2="' + (W - de) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="guia"/><text x="' + (iz - 5) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end" font-size="10">' + +v.toFixed(1) + "</text>").join("");
  const fechas = '<text x="' + iz + '" y="' + (H - 6) + '" font-size="10">' + fechaCorta(pts[0].f) + "</text>" +
    (pts.length > 1 ? '<text x="' + (W - de) + '" y="' + (H - 6) + '" text-anchor="end" font-size="10">' + fechaCorta(pts[pts.length - 1].f) + "</text>" : "");
  return '<svg class="graf" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Gráfica de progreso"><line x1="' + iz + '" x2="' + iz + '" y1="' + ar + '" y2="' + (H - ab) + '" class="eje"/><line x1="' + iz + '" x2="' + (W - de) + '" y1="' + (H - ab) + '" y2="' + (H - ab) + '" class="eje"/>' + guias + linea + puntos + fechas + "</svg>";
}
function resumenPeso() {
  const regs = S.peso.registros.slice().sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  if (!regs.length) return ["Todavía no has anotado ningún peso."];
  const ini = regs[0], act = regs[regs.length - 1], L = [];
  L.push("Peso actual: " + g(act.kg) + " kg (" + fechaES(act.fecha) + ") · Primer registro: " + g(ini.kg) + " kg · Cambio total: " + signo(act.kg - ini.kg, 1) + " kg");
  const dias = diasEntre(ini.fecha, act.fecha);
  if (dias >= 7) L.push("Ritmo medio: " + signo((act.kg - ini.kg) / (dias / 7), 2) + " kg por semana");
  if (S.peso.objetivo) {
    const falta = act.kg - S.peso.objetivo;
    L.push("Objetivo: " + g(S.peso.objetivo) + " kg · " + (Math.abs(falta) < 0.05 ? "¡Objetivo alcanzado!" : "Te faltan " + Math.abs(falta).toFixed(1) + " kg para llegar" + (falta > 0 ? " (a bajar)." : " (a subir).")));
  }
  const rec = regs.filter((r) => r.fecha >= sumarDias(act.fecha, -28));
  if (rec.length >= 2) {
    const d = diasEntre(rec[0].fecha, rec[rec.length - 1].fecha);
    if (d >= 7 && (rec[rec.length - 1].kg - rec[0].kg) / (d / 7) < -1.0)
      L.push("⚠ Estás perdiendo más de 1 kg por semana. Es demasiado rápido: come algo más y, si sigue así, consúltalo con tu médico.");
  }
  return L;
}
const ultimoPeso = () => { const r = S.peso.registros.slice().sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).pop(); return r ? r.kg : null; };

/* ---------------------------------------------------------------- dieta */
function calcularDieta(sexo, edad, altura, peso, dias) {
  if (!(edad >= 18 && edad <= 80)) throw new Error("Esta función es solo para adultos de 18 a 80 años.");
  if (!(altura >= 120 && altura <= 220 && peso >= 35 && peso <= 250)) throw new Error("Revisa la altura (cm) y el peso (kg): parecen incorrectos.");
  const imc = peso / Math.pow(altura / 100, 2);
  if (imc < 18.5) throw new Error("Con tu altura y peso no es recomendable perder más peso. Si quieres mejorar tu alimentación, consulta con un dietista.");
  const bmr = 10 * peso + 6.25 * altura - 5 * edad + (sexo === "Hombre" ? 5 : -161);
  const mant = bmr * D.FACTOR_ACTIVIDAD[String(dias)];
  const deficit = Math.min(mant * 0.2, 750), minimo = sexo === "Hombre" ? 1500 : 1200;
  const obj = Math.min(Math.max(mant - deficit, minimo), mant);
  const prot = Math.min(1.8 * peso, (0.35 * obj) / 4), gras = (0.27 * obj) / 9, carb = (obj - prot * 4 - gras * 9) / 4;
  return { imc, mant, obj, prot, gras, carb, perdida: ((mant - obj) * 7) / 7700 };
}
function cantidad(nombre, gr, unidad) {
  if (unidad) return [nombre, Math.max(1, Math.round(gr / unidad)) + " ud"];
  const v = gr >= 50 ? Math.round(gr / 5) * 5 : Math.round(gr);
  return nombre.includes("(ml)") ? [nombre.replace(" (ml)", ""), v + " ml"] : [nombre, v + " g"];
}
function menuSemana(kcal) {
  const previo = {}, dias = [];
  for (const dia of D.DIAS_SEMANA) {
    const comidas = [];
    for (const [comida, parte] of D.REPARTO) {
      const ops = D.COMIDAS[comida];
      const libres = ops.map((_, i) => i).filter((i) => i !== previo[comida]);
      const idx = libres[Math.floor(Math.random() * libres.length)]; previo[comida] = idx;
      const kc = kcal * parte;
      comidas.push({ comida, kcal: Math.round(kc / 10) * 10, platos: ops[idx].map(([al, k100, share, un]) => cantidad(al, ((kc * share) / k100) * 100, un).join(" ")) });
    }
    dias.push({ dia, comidas });
  }
  return dias;
}
const redond10 = (v) => Math.round(v / 10) * 10;

/* ---------------------------------------------------------------- hoy toca, semana y entrenamiento guiado */
const inicioSemana = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoDe(d); };
const diasConEjercicios = () => S.rutina.map((d, i) => [d, i]).filter(([d]) => !d.dia.startsWith("Rehab") && d.ejercicios.length);
function diaSugerido() {
  const lista = diasConEjercicios(); if (!lista.length) return null;
  const hoy = new Date().getDay(), asignado = lista.find(([d]) => d.semana === hoy);
  if (asignado) return { i: asignado[1], motivo: "asignado" };
  if (lista.some(([d]) => d.semana != null)) return null;
  const ult = S.sesiones[S.sesiones.length - 1];
  if (ult) { const k = lista.findIndex(([d]) => d.dia === ult.dia); if (k >= 0) return { i: lista[(k + 1) % lista.length][1], motivo: "siguiente" }; }
  return { i: lista[0][1], motivo: "primero" };
}
function proximoDiaAsignado() {
  const hoy = new Date().getDay();
  for (let k = 1; k <= 7; k++) { const sem = (hoy + k) % 7, d = S.rutina.find((x) => x.semana === sem && !x.dia.startsWith("Rehab") && x.ejercicios.length); if (d) return { dia: d.dia, sem }; }
  return null;
}
function minutosDia(d) {
  let t = 0;
  d.ejercicios.forEach((e) => { const n = parseInt(e.series, 10) || 3; t += /min/.test(e.reps) ? (parseInt(e.reps, 10) || 15) * 60 : n * (45 + segDescanso(e.descanso)) + 30; });
  return Math.max(5, Math.round(t / 60 / 5) * 5);
}
function cardHoy() {
  const lista = diasConEjercicios(); if (!lista.length) return "";
  if (S.entreno && S.rutina[S.entreno.d]) return '<section class="tarjeta hoy"><small>ENTRENAMIENTO EN CURSO</small><h3>' + esc(S.rutina[S.entreno.d].dia) + '</h3><button class="btn ancho" data-a="entreno-abrir">▶ Continuar entrenamiento</button></section>';
  const sug = diaSugerido();
  if (sug) { const d = S.rutina[sug.i]; return '<section class="tarjeta hoy"><small>' + (sug.motivo === "asignado" ? "HOY TOCA" : "SIGUIENTE ENTRENAMIENTO") + "</small><h3>" + esc(d.dia) + '</h3><p class="nota" style="margin:0 0 12px">' + d.ejercicios.length + " ejercicios · unos " + minutosDia(d) + ' min</p><div class="rejilla2"><button class="btn" data-a="entreno-ini" data-v="' + sug.i + '">▶ Empezar</button><button class="btn suave" data-a="ver-dia" data-v="' + sug.i + '">Ver día</button></div></section>'; }
  const prox = proximoDiaAsignado();
  return '<section class="tarjeta hoy"><small>HOY</small><h3>Hoy descansas 😴</h3>' + (prox ? '<p class="nota" style="margin:0">Próximo entrenamiento: <b>' + esc(prox.dia) + "</b> (" + DIAS_NOMBRE[prox.sem] + ").</p>" : "") + "</section>";
}
function avisoCopia() {
  const hay = Object.keys(S.progreso).length || S.peso.registros.length || S.sesiones.length;
  if (!hay) return "";
  const dias = diasEntre(S.ultimaCopia || S.creado || hoyISO(), hoyISO());
  if (dias < (S.ultimaCopia ? 30 : 14)) return "";
  if (S.avisoCopia && diasEntre(S.avisoCopia, hoyISO()) < 7) return "";
  return '<section class="tarjeta aviso-copia"><b>💾 Guarda una copia de seguridad</b><p class="nota" style="margin:6px 0 12px">Tus datos solo están en este móvil' + (S.ultimaCopia ? " y hace " + Math.round(dias) + " días que no haces copia" : "") + ". Si lo pierdes o borras los datos del navegador, no se podrían recuperar.</p><div class=\"rejilla2\"><button class=\"btn\" data-a=\"exportar\">Guardar copia ahora</button><button class=\"btn suave\" data-a=\"aviso-copia-luego\">Más tarde</button></div></section>";
}
function resumenSemana() {
  const ini = inicioSemana(), hoy = hoyISO(), dias = new Set(); let series = 0, vol = 0;
  for (const n in S.progreso) for (const r of S.progreso[n]) if (r.fecha >= ini && r.fecha <= hoy) { dias.add(r.fecha); series += r.series; vol += r.kg * r.reps * r.series; }
  const ult = S.sesiones.slice(-5).reverse();
  return '<section class="tarjeta"><h3>Esta semana</h3><div class="stats"><div><b>' + dias.size + "</b><span>" + (dias.size === 1 ? "día entrenado" : "días entrenados") + "</span></div><div><b>" + series + "</b><span>" + (series === 1 ? "serie" : "series") + "</span></div><div><b>" + Math.round(vol).toLocaleString("es-ES") + "</b><span>kg de volumen</span></div></div>" +
    (ult.length ? '<h3 style="margin:16px 0 4px;font-size:15px">Últimos entrenamientos</h3>' + ult.map((x) => '<div class="hist-f"><span><b>' + fechaES(x.fecha) + " · " + esc(x.dia) + "</b><br><small>" + x.min + " min · " + x.series + " series · " + x.volumen.toLocaleString("es-ES") + " kg</small></span></div>").join("") : '<p class="nota" style="margin:12px 0 0">Aquí aparecerán tus entrenamientos completados con el modo guiado.</p>') + "</section>";
}
let wakeEn = null;
function pedirWakeEn() { try { if (navigator.wakeLock && !wakeEn) navigator.wakeLock.request("screen").then((w) => { wakeEn = w; w.addEventListener("release", () => { wakeEn = null; }); }).catch(() => {}); } catch (e) { /* nada */ } }
function soltarWakeEn() { try { if (wakeEn) { wakeEn.release(); wakeEn = null; } } catch (e) { /* nada */ } }
const esSimple = (e) => e.grupo.includes("Cardio") || e.grupo.startsWith("Rehab") || /\bs\b|min/.test(e.reps);
function hechasHoy(e) {
  const en = S.entreno;
  return esSimple(e) ? (en.cuenta[e.nombre] || 0) : (S.progreso[e.nombre] || []).filter((r) => r.fecha === en.fecha).reduce((a, r) => a + r.series, 0);
}
function entrenoValido() { const en = S.entreno; return !!(en && S.rutina[en.d] && S.rutina[en.d].ejercicios.length); }
function finalizarEntreno() {
  const en = S.entreno; if (!en) return;
  const dia = S.rutina[en.d]; pararTemp(); soltarWakeEn();
  const res = { fecha: en.fecha, dia: dia ? dia.dia : "Entrenamiento", min: Math.max(1, Math.round((Date.now() - en.inicio) / 60000)), series: en.series, volumen: Math.round(en.volumen), ejercicios: new Set(en.hechos).size, records: en.prs || 0, total: dia ? dia.ejercicios.length : 0 };
  S.entreno = null;
  if (res.series > 0 || res.ejercicios > 0) { S.sesiones.push(res); if (S.sesiones.length > 300) S.sesiones.shift(); U.resumen = res; U.sheet = { tipo: "resumen" }; guardar(); renderSheet(); }
  else { guardar(); cerrarSheet(); aviso("Entrenamiento cancelado: no se guardó nada."); }
  renderMain();
}

/* ---------------------------------------------------------------- calendario y medidas */
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MEDIDAS = ["Cintura", "Cadera", "Pecho", "Brazo", "Muslo"];
function fechasActivas() {
  const f = new Set();
  for (const n in S.progreso) S.progreso[n].forEach((r) => f.add(r.fecha));
  S.sesiones.forEach((x) => f.add(x.fecha));
  return f;
}
function racha() {
  const act = fechasActivas(); if (!act.size) return 0;
  const tiene = (lun) => { for (let k = 0; k < 7; k++) if (act.has(sumarDias(lun, k))) return true; return false; };
  let lun = inicioSemana(), n = 0;
  if (!tiene(lun)) lun = sumarDias(lun, -7);
  while (tiene(lun)) { n++; lun = sumarDias(lun, -7); }
  return n;
}
function vistaCalendario() {
  const hoy = new Date(); if (!U.cal) U.cal = { y: hoy.getFullYear(), m: hoy.getMonth() };
  const { y, m } = U.cal, act = fechasActivas(), desfase = (new Date(y, m, 1).getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate(), hoyS = hoyISO(), r = racha();
  let celdas = "";
  for (let i = 0; i < desfase; i++) celdas += "<span></span>";
  for (let d = 1; d <= nd; d++) { const f = y + "-" + p2(m + 1) + "-" + p2(d); celdas += '<button class="dia-cal' + (act.has(f) ? " act" : "") + (f === hoyS ? " hoy" : "") + '" data-a="cal-dia" data-v="' + f + '">' + d + "</button>"; }
  return '<section class="tarjeta"><div class="fila entre"><h3 style="margin:0">Calendario</h3>' + (r ? '<span class="racha">🔥 ' + r + (r === 1 ? " semana seguida" : " semanas seguidas") + "</span>" : "") + '</div><div class="fila entre" style="margin:10px 0"><button class="btn peq suave" data-a="cal-mes" data-v="-1" aria-label="Mes anterior">‹</button><b>' + MESES[m] + " " + y + '</b><button class="btn peq suave" data-a="cal-mes" data-v="1" aria-label="Mes siguiente">›</button></div><div class="cal">' + ["L", "M", "X", "J", "V", "S", "D"].map((x) => "<i>" + x + "</i>").join("") + celdas + '</div><p class="nota" style="margin:10px 0 0">Los días en coral son los que entrenaste. Toca uno para ver qué hiciste.</p></section>';
}
function vistaMedidas() {
  const m = U.medida || "Cintura", rs = (S.medidas[m] || []).slice().sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  let resumen = "Todavía no has anotado esta medida.";
  if (rs.length) { const a = rs[rs.length - 1], i = rs[0]; resumen = "Última: " + g(a.cm) + " cm (" + fechaES(a.fecha) + ")" + (rs.length > 1 ? " · Cambio total: " + dec(signo(a.cm - i.cm, 1)) + " cm" : ""); }
  return '<section class="tarjeta"><h3>Medidas del cuerpo</h3>' + chips("medida-chip", MEDIDAS.map((x) => [x, x]), m) + svgGrafica(rs.map((r) => ({ f: r.fecha, y: r.cm }))) +
    '<p class="nota" style="margin:10px 0">' + esc(resumen) + '</p><div class="campos"><div><label class="c">Fecha</label><input type="date" id="m-fecha" value="' + hoyISO() + '"></div><div><label class="c">' + m + ' (cm)</label><input type="text" inputmode="decimal" id="m-cm" value="' + (rs.length ? g(rs[rs.length - 1].cm) : "") + '"></div></div><button class="btn ancho" data-a="anadir-medida">📏 Añadir medida</button>' +
    (rs.length ? '<div class="hist">' + rs.slice().reverse().slice(0, 5).map((r) => '<div class="hist-f"><span>' + fechaES(r.fecha) + "</span><b>" + g(r.cm) + ' cm</b><button class="x" data-a="borrar-medida" data-v="' + S.medidas[m].indexOf(r) + '" aria-label="Borrar">✕</button></div>').join("") + "</div>" : "") + "</section>";
}
function hojaDia() {
  const f = U.sheet.fecha, ej = [];
  for (const n of Object.keys(S.progreso).sort()) { const rs = S.progreso[n].filter((r) => r.fecha === f); if (rs.length) ej.push([n, rs]); }
  const ses = S.sesiones.filter((x) => x.fecha === f), fd = new Date(f + "T12:00:00"), pesoDia = S.peso.registros.filter((r) => r.fecha === f);
  return cab(DIAS_NOMBRE[fd.getDay()] + " " + fd.getDate() + " de " + MESES[fd.getMonth()]) +
    ses.map((x) => '<div class="tarjeta" style="padding:12px"><b>' + esc(x.dia) + '</b><br><span class="nota">' + x.min + " min · " + x.series + " series · " + x.volumen.toLocaleString("es-ES") + " kg" + (x.records ? " · 🏆 " + x.records : "") + "</span></div>").join("") +
    ej.map(([n, rs]) => { let k = 0; return '<div class="tarjeta" style="padding:12px"><b>' + esc(n) + "</b><br>" + rs.map((r) => { const t = r.series === 1 ? "Serie " + (++k) : "Series " + (k + 1) + "-" + (k += r.series); return '<span class="nota">' + t + " · " + (r.kg > 0 ? g(r.kg) + " kg × " + r.reps : r.reps + " reps") + "</span>"; }).join("<br>") + "</div>"; }).join("") +
    (ej.length || ses.length ? "" : '<p class="nota">Ese día no hay entrenamientos registrados.</p>') +
    (pesoDia.length ? '<p class="nota">⚖ Peso corporal: <b>' + pesoDia.map((r) => g(r.kg) + " kg").join(", ") + "</b></p>" : "");
}
function avisoDeshacer(msg, snap) {
  U.undo = snap; const a = $("#aviso");
  a.innerHTML = esc(msg) + ' <button data-a="deshacer">Deshacer</button>'; a.classList.add("ver", "con-btn");
  clearTimeout(temporizador); temporizador = setTimeout(() => { a.classList.remove("ver", "con-btn"); U.undo = null; }, 7000);
}

/* ---------------------------------------------------------------- vistas */
const ICONOS = {
  planes: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  rutina: '<path d="M6 7v10M3.5 9.5v5M18 7v10M20.5 9.5v5M6 12h12"/>',
  ejercicios: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  registro: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
  mas: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/>' };
const NAV = [["planes", "Planes"], ["rutina", "Mi rutina"], ["ejercicios", "Ejercicios"], ["registro", "Registro"], ["mas", "Más"]];
const seg = (accion, ops, valor, clase) => '<div class="seg ' + (clase || "") + '">' + ops.map((o) => '<button data-a="' + accion + '" data-v="' + esc(o) + '" class="' + (String(o) === String(valor) ? "on" : "") + '">' + esc(o) + "</button>").join("") + "</div>";
const chips = (accion, ops, valor) => '<div class="chips">' + ops.map(([t, v]) => '<button class="chip ' + (v === valor ? "on" : "") + '" data-a="' + accion + '" data-v="' + esc(v) + '">' + esc(t) + "</button>").join("") + "</div>";

function tarjetaPlan(etq, titulo, sub, id, modo) {
  return '<div class="plan"><div class="t"><span class="etq">' + etq + "</span><b>" + titulo + '</b><span class="tag">' + sub + '</span><button class="btn" data-a="plan" data-v="' + modo + '">Iniciar el Plan</button></div>' + img(id, 0) + "</div>";
}
function vistaPlanes() {
  const p = S.pref;
  return '<h1 class="tit">Mi Gym<small>Fitness y musculación a tu medida</small></h1>' + cardHoy() + avisoCopia() +
    '<section class="coral"><h2 class="grande">Ganar músculo<br>y perder peso</h2>' + seg("modo", ["Hogar", "Gimnasio"], p.modo) +
    '<p class="lbl">Días de entrenamiento por semana</p>' + seg("dias", [2, 3, 4, 5], p.dias) +
    (p.modo === "Hogar" ? '<p class="lbl">Material que tienes en casa</p>' + seg("material", Object.keys(MATERIALES), p.material, "peq") : "") +
    '<button class="btn blanco enorme" data-a="vamos">Vamos</button><button class="enlace" data-a="ir" data-v="rutina">Ver mi plan actual →</button></section>' +
    '<section class="tarjeta"><h3>✏️ Crea tu propio plan</h3><p class="nota" style="margin:0 0 12px">Empieza en blanco: tú eliges cuántos días, cómo se llaman y qué ejercicios hace cada uno.</p><button class="btn ancho" data-a="hoja" data-v="plan">Crear mi plan desde cero</button></section>' +
    '<section class="coral"><h2 class="grande">Gimnasio<br>o Hogar</h2>' +
    tarjetaPlan("GIMNASIO", "Plan para<br>Gimnasio", "Mejores ejercicios", "Dumbbell_Bench_Press", "Gimnasio") +
    tarjetaPlan("HOGAR", "Plan para<br>el hogar", "Sin equipo", "Pushups", "Hogar") + "</section>" +
    '<section class="coral"><h2 class="grande">Área de enfoque</h2><div class="areas">' +
    AREAS_INICIO.map(([t, b, id]) => '<button class="area" data-a="area" data-v="' + b + '">' + img(id, 0) + "<span>" + t + "</span></button>").join("") + "</div></section>";
}
function textoDia(d) { return d.propio || d.dia.startsWith("Rehab") ? d.dia : d.dia.split("·")[0].trim(); }
function vistaRutina() {
  if (!S.rutina.length) return '<h1 class="tit">Mi plan</h1><div class="vacio">Todavía no tienes ningún plan.<br>Ve a «Planes» y pulsa «Vamos», o crea el tuyo desde cero.<br><button class="btn" data-a="ir" data-v="planes">Ir a Planes</button><br><button class="btn suave" data-a="hoja" data-v="plan" style="margin-top:10px">✏️ Crear mi plan desde cero</button></div>';
  if (U.dia >= S.rutina.length) U.dia = 0;
  const dia = S.rutina[U.dia], rehab = dia.dia.startsWith("Rehab");
  const auto = S.rutina.filter((d) => !d.propio && !d.dia.startsWith("Rehab")).length, entreno = S.rutina.filter((d) => !d.dia.startsWith("Rehab")).length;
  const activo = S.entreno && S.rutina[S.entreno.d];
  return '<h1 class="tit">Mi plan<small>' + esc(auto ? S.lugar : "Plan propio") + " · " + entreno + " días por semana</small></h1>" +
    '<div class="fila" style="margin-bottom:12px">' + (auto ? '<button class="btn peq" data-a="regenerar">↻ Regenerar</button>' : "") + '<button class="btn peq suave" data-a="nuevo-dia">＋ Nuevo día</button><button class="btn peq osc" data-a="compartir">Compartir</button></div>' +
    chips("dia", S.rutina.map((d, i) => [textoDia(d), String(i)]), String(U.dia)) +
    '<div class="fila entre" style="margin-bottom:8px"><h3 style="margin:0">' + esc(dia.dia) + '</h3><span class="fila" style="gap:6px"><button class="btn peq suave" data-a="renombrar-dia">✎</button><button class="btn peq suave" data-a="duplicar-dia">⧉ Duplicar</button><button class="btn peq peligro" data-a="quitar-dia">🗑</button></span></div>' +
    '<div class="fila" style="margin-bottom:12px;flex-wrap:nowrap"><label class="nota" style="white-space:nowrap">📅 Día de la semana</label><select data-i="semana" style="flex:1"><option value="">Sin asignar</option>' + [1, 2, 3, 4, 5, 6, 0].map((k) => '<option value="' + k + '"' + (dia.semana === k ? " selected" : "") + ">" + DIAS_NOMBRE[k] + "</option>").join("") + "</select></div>" +
    (activo ? '<button class="btn ancho" data-a="entreno-abrir" style="margin-bottom:12px">▶ Continuar entrenamiento (' + esc(activo.dia) + ")</button>" : (dia.ejercicios.length ? '<button class="btn ancho osc" data-a="entreno-ini" data-v="' + U.dia + '" style="margin-bottom:12px">▶ Empezar entrenamiento</button>' : "")) +
    (rehab ? '<p class="aviso-rehab">' + esc(D.AVISO_REHAB) + "</p>" : "") +
    (dia.ejercicios.length ? "" : '<div class="vacio" style="padding:22px 10px">Este día está vacío.<br>Pulsa «＋ Añadir ejercicio» para empezar.</div>') +
    dia.ejercicios.map((e, i) => '<button class="ej" data-a="ejercicio" data-v="' + i + '">' + (e.img ? img(e.img, 0) : '<div class="ph">💪</div>') + '<div class="t"><b>' + esc(e.nombre) + "</b><span>" + esc(e.series) + " × " + esc(e.reps) + " · descanso " + esc(e.descanso) + "</span><small>" + esc(e.grupo) + " · Último: " + esc(ultimoTexto(e.nombre)) + "</small>" + (e.nota ? '<small class="nota-ej">📝 ' + esc(e.nota) + "</small>" : "") + '</div><span class="fl">›</span></button>').join("") +
    '<button class="btn ancho" data-a="picker-anadir" style="margin-top:6px">＋ Añadir ejercicio</button>' +
    '<button class="fab" data-a="temp-abrir" aria-label="Temporizador de descanso">⏱</button>';
}
function listaHTML(accion) {
  const r = itemsArea(); U.items = r.items; U.clave = r.clave;
  if (!r.items.length) return '<p class="nota">No hay ejercicios con ese nombre.</p>';
  return r.items.map(([n, id], i) => '<button class="ej" data-a="' + accion + '" data-v="' + i + '">' + img(id, 0) + '<div class="t"><b>' + esc(n) + "</b></div><span class=\"fl\">›</span></button>").join("");
}
function filtrosArea(accionModo) {
  return seg(accionModo, ["Hogar", "Gimnasio"], S.pref.modo, "claro") + '<div style="height:10px"></div>' + chips("area-chip", AREAS_EJ.map(([t, b]) => [t, b]), U.area) +
    (U.area === "Rehab" ? '<label class="c">Zona del cuerpo</label><select data-i="zona" style="margin-bottom:8px">' + ZONAS.map((z) => '<option ' + (z === U.zona ? "selected" : "") + ">" + z + "</option>").join("") + '</select><p class="aviso-rehab">' + esc(D.AVISO_REHAB) + "</p>" : "") +
    '<input type="text" class="busca" data-i="busca" placeholder="Buscar ejercicio" value="' + esc(U.busca) + '" autocomplete="off">' +
    '<label class="nota" style="display:block;margin:0 0 10px"><input type="checkbox" data-i="completo" ' + (U.completo ? "checked" : "") + "> Incluir catálogo completo (nombres en inglés)</label>";
}
function vistaEjercicios() {
  return '<h1 class="tit">Ejercicios</h1>' + filtrosArea("modo") + '<div id="lista" data-acc="detalle">' + listaHTML("detalle") + "</div>";
}
function vistaRegistro() {
  const regs = S.peso.registros.slice().sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const L = resumenPeso();
  const ult = ultimoPeso();
  const nombres = Object.keys(S.progreso).filter((k) => S.progreso[k].length).sort();
  return '<h1 class="tit">Registro<small>Tu progreso en un vistazo</small></h1>' + resumenSemana() + vistaCalendario() +
    '<section class="tarjeta"><h3>Peso corporal</h3>' + svgGrafica(regs.map((r) => ({ f: r.fecha, y: r.kg }))) +
    '<div class="res nota" style="margin:10px 0">' + L.map((l) => (l.startsWith("⚠") ? '<div class="alerta">' + esc(dec(l)) + "</div>" : esc(dec(l)))).join("\n") + "</div>" +
    '<div class="campos"><div><label class="c">Fecha</label><input type="date" id="p-fecha" value="' + hoyISO() + '"></div><div><label class="c">Peso (kg)</label><input type="text" inputmode="decimal" id="p-kg" value="' + (ult ? g(ult) : "") + '"></div></div>' +
    '<button class="btn ancho" data-a="anadir-peso">⚖ Añadir peso</button>' +
    '<div class="campos" style="margin-top:14px"><div><label class="c">Mi peso objetivo (kg)</label><input type="text" inputmode="decimal" id="p-obj" value="' + (S.peso.objetivo ? g(S.peso.objetivo) : "") + '"></div><div style="align-self:end"><button class="btn suave ancho" data-a="guardar-objetivo">Guardar objetivo</button></div></div>' +
    '<p class="nota">Consejo: pésate como máximo una vez por semana, a la misma hora y en las mismas condiciones.</p>' +
    (regs.length ? '<div class="hist">' + regs.slice().reverse().slice(0, 8).map((r) => '<div class="hist-f"><span>' + fechaES(r.fecha) + "</span><b>" + g(r.kg) + ' kg</b><button class="x" data-a="borrar-peso" data-v="' + S.peso.registros.indexOf(r) + '" aria-label="Borrar">✕</button></div>').join("") + "</div>" : "") + "</section>" +
    vistaMedidas() + '<section class="tarjeta"><h3>Pesos levantados</h3>' + (nombres.length ? nombres.map((n) => {
      const rs = regsDe(n), mejor = rs.slice().sort((a, b) => b.kg - a.kg || b.reps - a.reps)[0];
      const marca = mejor.kg > 0 ? g(mejor.kg) + " kg × " + mejor.reps : mejor.reps * mejor.series + " reps";
      return '<button class="ej" data-a="registro-de" data-v="' + esc(n) + '"><div class="t"><b>' + esc(n) + "</b><span>Mejor marca: " + esc(marca) + "</span><small>Último: " + esc(ultimoTexto(n)) + '</small></div><span class="fl">›</span></button>';
    }).join("") : '<p class="nota">Todavía no hay registros. Abre un ejercicio de «Mi rutina» y pulsa «Registrar peso levantado».</p>') + "</section>";
}
function vistaMas() {
  const instalada = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  return '<h1 class="tit">Más<small>Dieta, rehabilitación y tus datos</small></h1>' +
    '<button class="opcion" data-a="hoja" data-v="dieta"><span class="ic">🥗</span><span>Mi dieta para perder peso<small>Calorías y menú semanal según tu edad, altura y peso</small></span></button>' +
    '<button class="opcion" data-a="hoja" data-v="rehab"><span class="ic">🩹</span><span>Día de rehabilitación<small>Movilidad, estiramientos y fortalecimiento suave por zona</small></span></button>' +
    '<button class="opcion" data-a="exportar"><span class="ic">💾</span><span>Guardar copia de seguridad<small>Descarga un archivo con todos tus datos</small></span></button>' +
    '<button class="opcion" data-a="exportar-csv"><span class="ic">📊</span><span>Exportar registros a Excel<small>Archivo CSV con todas tus series y tu peso corporal</small></span></button>' +
    '<button class="opcion" data-a="importar"><span class="ic">📂</span><span>Recuperar copia de seguridad<small>Importa los datos de otro móvil u ordenador</small></span></button>' +
    '<button class="opcion" data-a="hoja" data-v="instalar"><span class="ic">📲</span><span>' + (instalada ? "App instalada ✓" : "Instalar en este móvil") + "<small>" + (instalada ? "Ya la estás usando como app" : "Añádela a tu pantalla de inicio") + "</small></span></button>" +
    '<div class="tarjeta" style="padding:14px"><b>🌙 Apariencia</b><div style="height:8px"></div>' + seg("tema", ["Automático", "Claro", "Oscuro"], { auto: "Automático", claro: "Claro", oscuro: "Oscuro" }[S.pref.tema || "auto"], "claro") + '<p class="nota" style="margin:8px 0 0">«Automático» sigue el modo de tu móvil.</p></div>' +
    '<button class="opcion" data-a="sonido"><span class="ic">🔔</span><span>Sonido y vibración del temporizador<small>' + (S.pref.sonido === false ? "Desactivado" : "Activado") + " · toca para cambiar</small></span></button>" +
    '<button class="opcion" data-a="borrar-todo"><span class="ic">🗑</span><span>Borrar todos mis datos<small>Elimina rutinas, pesos y registros de este móvil</small></span></button>' +
    '<p class="pie">Tus datos se guardan solo en este dispositivo. Las fotos de los ejercicios proceden de Free Exercise DB y se descargan a tu móvil para tu uso personal. La dieta y la rehabilitación son orientativas: consulta con tu médico, dietista o fisioterapeuta.<br><br>Mi Gym · versión 6</p>';
}

/* ---------------------------------------------------------------- hojas (ventanas inferiores) */
const cab = (titulo, volver) => '<div class="hoja-cab">' + (volver ? '<button class="volver" data-a="volver">‹ Volver</button>' : "") + "<h2>" + esc(titulo) + '</h2><button class="cerrar" data-a="cerrar" aria-label="Cerrar">✕</button></div>';
const fotos2 = (id) => id ? '<div class="fotos">' + img(id, 0) + img(id, 1) + '</div><p class="fotos-pie">Izquierda: posición inicial · Derecha: posición final</p>' : "";
function ejActual() { const s = U.sheet; return S.rutina[s.d] && S.rutina[s.d].ejercicios[s.i]; }
function segDescanso(txt) {
  const m = String(txt).match(/(\d+)\s*(min|m\b|s)?/i);
  if (!m) return 60;
  let v = +m[1]; if (m[2] && /^m/i.test(m[2])) v *= 60;
  return v > 0 ? Math.min(v, 900) : 60;
}
function hojaEjercicio() {
  const e = ejActual(); if (!e) return "";
  const s = U.sheet, otros = S.rutina.map((d, i) => [d, i]).filter(([, i]) => i !== s.d);
  return cab(e.nombre) + fotos2(e.img) +
    '<div class="campos"><div><label class="c">Series</label><input type="text" data-i="campo" data-c="series" value="' + esc(e.series) + '"></div><div><label class="c">Repeticiones</label><input type="text" data-i="campo" data-c="reps" value="' + esc(e.reps) + '"></div><div><label class="c">Descanso</label><input type="text" data-i="campo" data-c="descanso" value="' + esc(e.descanso) + '"></div></div>' +
    '<label class="c">Notas</label><input type="text" data-i="campo" data-c="nota" maxlength="80" placeholder="Ej.: asiento en 4, agarre ancho" value="' + esc(e.nota || "") + '" style="margin-bottom:10px"><p class="nota" style="margin:0 0 12px">Último peso: <b>' + esc(ultimoTexto(e.nombre)) + "</b></p>" + cajaSug(sugerencia(e), false) +
    '<button class="btn osc ancho" data-a="temp-ej" style="margin-bottom:8px">⏱ Empezar descanso (' + segDescanso(e.descanso) + ' s)</button>' +
    '<button class="btn ancho" data-a="registro-sheet" style="margin-bottom:8px">📝 Registrar peso levantado</button>' +
    '<div class="rejilla2"><button class="btn suave" data-a="video">▶ Ver vídeo</button><button class="btn suave" data-a="mi-video">Guardar mi vídeo</button><button class="btn suave" data-a="azar">🎲 Cambiar al azar</button><button class="btn suave" data-a="picker-sustituir">⇄ Sustituir</button><button class="btn suave" data-a="subir">↑ Subir</button><button class="btn suave" data-a="bajar">↓ Bajar</button></div>' +
    (otros.length ? '<label class="c" style="margin-top:14px">Pasar a otro día</label><select id="mover-dia" style="margin-bottom:8px">' + otros.map(([d, i]) => '<option value="' + i + '">' + esc(d.dia) + "</option>").join("") + '</select><div class="rejilla2"><button class="btn" data-a="copiar">⧉ Copiar<br><small style="font-weight:500">se queda aquí también</small></button><button class="btn suave" data-a="mover">➜ Mover<br><small style="font-weight:500;color:var(--gris)">sale de este día</small></button></div>' : "") +
    '<button class="btn peligro ancho" data-a="quitar" style="margin-top:12px">✖ Quitar del día</button>';
}
function hojaDetalle() {
  const s = U.sheet;
  return cab(s.nombre) + fotos2(s.id) +
    '<button class="btn ancho" data-a="anadir-detalle" style="margin-bottom:8px">＋ Añadir a mi rutina</button><div class="rejilla2"><button class="btn osc" data-a="video">▶ Ver vídeo</button><button class="btn suave" data-a="registro-sheet">📝 Registrar peso</button></div>';
}
function hojaPicker() {
  const s = U.sheet;
  return cab(s.modo === "sustituir" ? "Sustituir por otro" : "Añadir ejercicio") +
    '<div class="tarjeta" style="padding:12px"><label class="c">¿No está tu ejercicio? Escríbelo tú</label><div class="fila" style="flex-wrap:nowrap"><input type="text" id="propio" maxlength="60" placeholder="Ej.: Press de banca con barra" autocomplete="off"><button class="btn peq" data-a="pick-propio">Añadir</button></div></div>' +
    filtrosArea("modo") + '<div id="lista" data-acc="pick">' + listaHTML("pick") + "</div>";
}
function hojaPlan() {
  const s = U.sheet, n = s.n || 3, nombres = s.nombres || [];
  return cab("Crear mi plan desde cero") + '<p class="nota">Empiezas con días vacíos y añades tú los ejercicios que quieras. Puedes ponerle nombre a cada día (por ejemplo «Pecho y tríceps»).</p>' +
    '<label class="c">¿Cuántos días a la semana?</label>' + seg("plan-n", [1, 2, 3, 4, 5, 6, 7], n, "claro") + '<div style="height:14px"></div>' +
    Array.from({ length: n }, (_, i) => '<label class="c">Nombre del día ' + (i + 1) + '</label><input type="text" data-i="nombre-dia" maxlength="30" value="' + esc(nombres[i] || "Día " + (i + 1)) + '" style="margin-bottom:8px">').join("") +
    '<button class="btn ancho" data-a="crear-plan" style="margin-top:8px">Crear plan vacío</button>' + (S.rutina.length ? '<p class="nota" style="margin-top:10px">Esto sustituirá tu plan actual.</p>' : "");
}
function hojaTemp() {
  return cab("Temporizador de descanso") + '<p class="nota">Elige cuánto vas a descansar. Al terminar suena un aviso y vibra el móvil (puedes cambiarlo en «Más»).</p>' +
    '<div class="fila" style="margin-bottom:14px">' + [[30, "30 s"], [45, "45 s"], [60, "1 min"], [75, "1:15"], [90, "1:30"], [120, "2 min"], [180, "3 min"]].map(([v, t]) => '<button class="chip" data-a="temp-ini" data-v="' + v + '">' + t + "</button>").join("") + "</div>" +
    '<label class="c">O escribe los segundos</label><div class="fila" style="flex-wrap:nowrap"><input type="number" inputmode="numeric" id="temp-seg" min="5" max="900" placeholder="Ej.: 100"><button class="btn peq" data-a="temp-custom">Iniciar</button></div>';
}
function nombreSheet() { const s = U.sheet; return s.tipo === "ejercicio" ? (ejActual() || {}).nombre : s.nombre; }
function hojaRegistro() {
  const s = U.sheet, nombre = s.nombre, rs = regsDe(nombre), fecha = s.fecha || hoyISO();
  const hoyRs = rs.filter((r) => r.fecha === fecha), hechas = hoyRs.reduce((a, r) => a + r.series, 0);
  const ref = hoyRs.length ? hoyRs[hoyRs.length - 1] : rs[rs.length - 1], pre = s.pre || {};
  const kgIni = pre.kg !== undefined ? pre.kg : (ref ? g(ref.kg) : ""), repsIni = pre.reps !== undefined ? pre.reps : (ref ? ref.reps : "");
  let resumen = "Todavía no hay registros de este ejercicio.", grafica = svgGrafica([]);
  if (rs.length) {
    const mejor = rs.slice().sort((a, b) => b.kg - a.kg || b.reps - a.reps)[0];
    if (mejor.kg > 0) {
      const rm = rs.slice().sort((a, b) => unoRM(b.kg, b.reps) - unoRM(a.kg, a.reps))[0];
      resumen = "Mejor serie: " + g(mejor.kg) + " kg × " + mejor.reps + " (" + fechaES(mejor.fecha) + ") · Fuerza máxima estimada (1RM): " + unoRM(rm.kg, rm.reps).toFixed(1) + " kg";
      const por = {}; rs.forEach((r) => { por[r.fecha] = Math.max(por[r.fecha] || 0, r.kg); });
      grafica = svgGrafica(Object.keys(por).sort().map((f) => ({ f, y: por[f] })));
    } else {
      resumen = "Ejercicio con tu peso corporal: se muestran las repeticiones totales de cada día.";
      const por = {}; rs.forEach((r) => { por[r.fecha] = (por[r.fecha] || 0) + r.reps * r.series; });
      grafica = svgGrafica(Object.keys(por).sort().map((f) => ({ f, y: por[f] })));
    }
  }
  const obj = objetivoDe(nombre), prs = new Set();
  { let mejor = null; rs.forEach((r) => { if (r.kg > 0) { const v = unoRM(r.kg, r.reps); if (mejor !== null && v > mejor + 0.01) prs.add(r); mejor = mejor === null ? v : Math.max(mejor, v); } }); }
  const hist = [...new Set(rs.map((r) => r.fecha))].sort().reverse().map((f) => {
    const dia = rs.filter((r) => r.fecha === f); let n = 0;
    const vol = dia.reduce((a, r) => a + r.kg * r.reps * r.series, 0);
    return '<div class="hist-fecha">' + fechaES(f) + (vol > 0 ? " · volumen " + dec(g(vol)) + " kg" : "") + "</div>" + dia.map((r) => {
      const etq = r.series === 1 ? "Serie " + (n + 1) : "Series " + (n + 1) + "-" + (n + r.series); n += r.series;
      const peso = r.kg > 0 ? g(r.kg) + " kg" : "peso corporal";
      return '<div class="hist-f"><span><b>' + etq + "</b>" + (prs.has(r) ? " 🏆" : "") + " · " + peso + " × " + r.reps + (r.series > 1 ? " (cada serie)" : "") + (r.kg > 0 ? "<br><small>1RM " + dec(unoRM(r.kg, r.reps).toFixed(1)) + " kg</small>" : "") + '</span><button class="x" data-a="borrar-registro" data-v="' + S.progreso[nombre].indexOf(r) + '" aria-label="Borrar">✕</button></div>';
    }).join("");
  }).join("");
  return cab("Pesos · " + nombre, !!s.volver) +
    '<p class="nota">Anota cada serie por separado, con su peso y sus repeticiones. Si el ejercicio es con tu peso corporal, pon 0 kg.' + (obj ? " Objetivo de este ejercicio: <b>" + esc(obj) + "</b>." : "") + "</p>" + cajaSug(sugerencia(ejPorNombre(nombre)), true) +
    '<div class="campos"><div style="grid-column:1/-1"><label class="c">Fecha</label><input type="date" id="f-fecha" data-i="fecha" value="' + fecha + '"></div><div><label class="c">Peso (kg)</label><input type="text" inputmode="decimal" id="f-kg" value="' + esc(kgIni) + '"></div><div><label class="c">Repeticiones</label><input type="number" inputmode="numeric" id="f-reps" value="' + esc(repsIni) + '"></div></div>' +
    '<button class="btn ancho" data-a="guardar-registro">✓ Guardar serie ' + (hechas + 1) + "</button>" +
    '<label class="nota" style="display:block;margin:10px 0"><input type="checkbox" data-i="descauto" ' + (S.pref.descAuto ? "checked" : "") + "> Empezar el descanso al guardar cada serie</label>" +
    (hechas ? '<p class="nota" style="margin:0 0 8px"><b>Hoy llevas ' + hechas + " serie" + (hechas > 1 ? "s" : "") + "</b> de este ejercicio.</p>" : "") +
    '<p class="nota" style="margin:12px 0 8px">' + esc(dec(resumen)) + "</p>" + grafica + (rs.length ? '<div class="hist">' + hist + "</div>" : "");
}
function hojaDieta() {
  const d = S.dieta, base = d.peso || (ultimoPeso() ? g(ultimoPeso()) : "");
  return cab("Mi dieta para perder peso") +
    '<p class="nota">Orientación general para adultos sanos; no sustituye a un médico o dietista. Consulta con un profesional si tienes alguna enfermedad, tomas medicación, estás embarazada o has tenido problemas con la comida.</p>' +
    '<div class="campos"><div><label class="c">Sexo</label><select id="d-sexo"><option ' + (d.sexo === "Hombre" ? "selected" : "") + ">Hombre</option><option " + (d.sexo === "Mujer" ? "selected" : "") + ">Mujer</option></select></div>" +
    '<div><label class="c">Edad</label><input type="number" inputmode="numeric" id="d-edad" value="' + esc(d.edad) + '"></div><div><label class="c">Altura (cm)</label><input type="text" inputmode="decimal" id="d-altura" value="' + esc(d.altura) + '"></div><div><label class="c">Peso (kg)</label><input type="text" inputmode="decimal" id="d-peso" value="' + esc(base) + '"></div></div>' +
    '<button class="btn ancho" data-a="crear-dieta">Crear dieta</button><div id="dieta-res" style="margin-top:14px">' + U.dietaRes + "</div>";
}
function hojaEntreno() {
  if (!entrenoValido()) { S.entreno = null; guardar(); return cab("Entrenamiento") + "<p>No hay ningún entrenamiento en curso.</p>"; }
  const en = S.entreno, dia = S.rutina[en.d], n = dia.ejercicios.length;
  if (en.i >= n) en.i = n - 1; if (en.i < 0) en.i = 0;
  const e = dia.ejercicios[en.i], total = parseInt(e.series, 10) || 3, hechas = hechasHoy(e), simple = esSimple(e);
  const hoyRs = (S.progreso[e.nombre] || []).filter((r) => r.fecha === en.fecha), ref = hoyRs.length ? hoyRs[hoyRs.length - 1] : regsDe(e.nombre).pop(), pre = en.pre || {};
  const kgIni = pre.kg !== undefined ? pre.kg : (ref ? g(ref.kg) : ""), repsIni = pre.reps !== undefined ? pre.reps : (ref ? ref.reps : "");
  const extra = hechas >= total, ultimo = en.i === n - 1;
  return cab(dia.dia) + '<div class="prog"><i style="width:' + Math.round((100 * en.i) / n) + '%"></i></div><p class="nota" style="margin:6px 0 4px">Ejercicio ' + (en.i + 1) + " de " + n + "</p>" +
    '<h2 class="ej-tit">' + esc(e.nombre) + "</h2>" + fotos2(e.img) +
    '<p class="objetivo">' + total + " series × " + esc(e.reps) + " · descanso " + esc(e.descanso) + "</p>" + (e.nota ? '<p class="nota">📝 ' + esc(e.nota) + "</p>" : "") +
    '<div class="serie-box"><b>' + (extra ? "Serie extra " + (hechas + 1) : "Serie " + (hechas + 1) + " de " + total) + "</b>" +
    (simple ? '<button class="btn ancho" data-a="entreno-simple" style="margin-top:10px">✓ ' + (e.grupo.includes("Cardio") && /min/.test(e.reps) ? "Hecho" : "Serie hecha") + "</button>"
      : '<p class="nota" style="margin:4px 0 0">Última vez: <b>' + esc(ultimoTexto(e.nombre)) + '</b></p>' + cajaSug(sugerencia(e), true) + '<div class="campos"><div><label class="c">Peso (kg)</label><input type="text" inputmode="decimal" id="en-kg" value="' + esc(kgIni) + '"></div><div><label class="c">Repeticiones</label><input type="number" inputmode="numeric" id="en-reps" value="' + esc(repsIni) + '"></div></div><button class="btn ancho" data-a="entreno-serie">✓ Serie hecha</button>') + "</div>" +
    (!simple && hoyRs.length ? '<p class="nota" style="margin:10px 0 0">Hechas hoy: <b>' + hoyRs.map((r) => (r.kg > 0 ? g(r.kg) + "×" + r.reps : r.reps + " reps")).join(" · ") + "</b></p>" : "") +
    '<label class="nota" style="display:block;margin:12px 0"><input type="checkbox" data-i="descguiado" ' + (S.pref.descGuiado !== false ? "checked" : "") + "> Empezar el descanso al terminar cada serie</label>" +
    '<div class="rejilla2"><button class="btn suave" data-a="entreno-ant" ' + (en.i === 0 ? "disabled" : "") + '>‹ Anterior</button>' + (ultimo ? '<button class="btn suave" disabled>Siguiente ›</button>' : '<button class="btn suave" data-a="entreno-sig">Siguiente ›</button>') + "</div>" +
    '<button class="btn ' + (ultimo && extra ? "" : "peligro ") + 'ancho" data-a="entreno-fin" style="margin-top:10px">' + (ultimo && extra ? "🏁 Terminar entrenamiento" : "Terminar entrenamiento") + "</button>";
}
function hojaResumen() {
  const r = U.resumen; if (!r) return cab("Entrenamiento") + "<p>Listo.</p>";
  return cab("¡Entrenamiento completado!") + '<p class="nota" style="font-size:15px">' + esc(r.dia) + " · " + fechaES(r.fecha) + '</p><div class="stats grande-s"><div><b>' + r.min + "</b><span>" + (r.min === 1 ? "minuto" : "minutos") + "</span></div><div><b>" + r.series + "</b><span>" + (r.series === 1 ? "serie" : "series") + "</span></div><div><b>" + r.volumen.toLocaleString("es-ES") + "</b><span>kg de volumen</span></div></div>" +
    (r.records ? '<p style="text-align:center;font-size:16px;margin:10px 0 0">🏆 <b>' + r.records + (r.records === 1 ? " récord personal nuevo" : " récords personales nuevos") + "</b></p>" : "") + '<p style="text-align:center;font-size:16px;margin:14px 0">Has completado <b>' + r.ejercicios + " de " + r.total + "</b> ejercicios. ¡Buen trabajo! 💪</p>" +
    '<button class="btn ancho" data-a="cerrar">Cerrar</button><button class="btn suave ancho" data-a="ir" data-v="registro" style="margin-top:8px">Ver mi progreso</button>';
}
function hojaRehab() {
  return cab("Día de rehabilitación") + '<p class="aviso-rehab">' + esc(D.AVISO_REHAB) + '</p><label class="c">¿Qué zona quieres trabajar?</label><select id="r-zona" style="margin-bottom:14px">' + ZONAS.map((z) => "<option>" + z + "</option>").join("") + '</select><button class="btn ancho" data-a="crear-rehab">Crear día</button>';
}
function hojaInstalar() {
  const instalada = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  return cab("Instalar en este móvil") + (instalada ? "<p>¡Ya estás usando Mi Gym como aplicación!</p>" :
    (U.instalar ? '<button class="btn ancho" data-a="instalar-ya" style="margin-bottom:14px">📲 Instalar ahora</button>' : "") +
    "<p><b>Android (Chrome):</b> abre el menú ⋮ y pulsa «Instalar aplicación» o «Añadir a pantalla de inicio».</p><p><b>iPhone (Safari):</b> pulsa el botón Compartir (el cuadrado con la flecha) y elige «Añadir a pantalla de inicio».</p><p class=\"nota\">Una vez instalada, se abre como cualquier app y funciona sin conexión (las fotos que ya hayas visto también).</p>");
}
function renderSheet() {
  const el = $("#sheet"), s = U.sheet;
  if (s && !U.pushed) { try { history.pushState({ migym: 1 }, ""); U.pushed = true; } catch (e) { /* nada */ } }
  document.body.classList.toggle("con-sheet", !!s);
  if (!s) { el.hidden = true; el.innerHTML = ""; document.body.style.overflow = ""; return; }
  const f = { ejercicio: hojaEjercicio, detalle: hojaDetalle, picker: hojaPicker, registro: hojaRegistro, dieta: hojaDieta, rehab: hojaRehab, instalar: hojaInstalar, plan: hojaPlan, temp: hojaTemp, entreno: hojaEntreno, resumen: hojaResumen, dia: hojaDia }[s.tipo];
  const scroll = el.firstElementChild ? el.firstElementChild.scrollTop : 0;
  el.innerHTML = '<div class="hoja" role="dialog" aria-modal="true">' + f() + "</div>";
  el.hidden = false; document.body.style.overflow = "hidden";
  if (el.firstElementChild && s._mantener) el.firstElementChild.scrollTop = scroll;
}
function cerrarSheet() {
  if (U.pushed) { U.pushed = false; U.ignorar = true; try { history.back(); } catch (e) { U.ignorar = false; } }
  U.sheet = null; renderSheet();
}
window.addEventListener("popstate", () => {
  if (U.ignorar) { U.ignorar = false; return; }
  if (U.sheet) { U.pushed = false; U.sheet = null; renderSheet(); }
});

/* ---------------------------------------------------------------- pintar */
function renderNav() {
  $("#nav").innerHTML = NAV.map(([k, t]) => '<button data-a="ir" data-v="' + k + '" class="' + (U.tab === k ? "on" : "") + '" aria-label="' + t + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONOS[k] + "</svg>" + t + "</button>").join("");
}
function renderMain() {
  const v = { planes: vistaPlanes, rutina: vistaRutina, ejercicios: vistaEjercicios, registro: vistaRegistro, mas: vistaMas }[U.tab];
  $("#vista").innerHTML = v();
  renderNav();
}
function render() { renderMain(); renderSheet(); }
function ir(tab) { U.tab = tab; if (U.sheet) cerrarSheet(); renderMain(); window.scrollTo(0, 0); }

/* ---------------------------------------------------------------- acciones */
function aTexto() {
  const L = ["MI RUTINA DE GIMNASIO", "========================================", ""];
  S.rutina.forEach((d) => { L.push(d.dia.toUpperCase(), "----------------------------------------"); d.ejercicios.forEach((e) => L.push("  " + e.nombre + " (" + e.grupo + "): " + e.series + " x " + e.reps + " · descanso " + e.descanso)); L.push(""); });
  return L.join("\n");
}
function abrirVideo(nombre) {
  const url = S.videos[nombre] || "https://www.youtube.com/results?search_query=" + encodeURIComponent("cómo hacer " + nombre + " técnica correcta");
  window.open(url, "_blank", "noopener");
}
function nombreVideo() { const s = U.sheet; return s.tipo === "ejercicio" ? (ejActual() || {}).nombre : s.nombre; }
function volverAlPlan() { ir("rutina"); }
function nivelCambio() { const n = LUGARES[S.lugar]; return n == null ? 2 : n; }
function descargar(nombre, texto, tipo) {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo })), a = document.createElement("a");
  a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
/* ---------------------------------------------------------------- temporizador de descanso */
let intervalo = null, wake = null;
const mmss = (s) => p2(Math.floor(s / 60)) + ":" + p2(s % 60);
function pitar() {
  if (S.pref.sonido === false) return;
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    U.audio = U.audio || new A(); const a = U.audio; if (a.state === "suspended") a.resume();
    [0, 0.35, 0.7].forEach((t, i) => {
      const o = a.createOscillator(), gn = a.createGain(), t0 = a.currentTime + t;
      o.type = "sine"; o.frequency.value = i === 2 ? 1175 : 880; o.connect(gn); gn.connect(a.destination);
      gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(0.4, t0 + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
      o.start(t0); o.stop(t0 + 0.3);
    });
  } catch (e) { /* sin audio */ }
}
function vibrar() { if (S.pref.sonido !== false && navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 800]); }
function liberarWake() { try { if (wake) { wake.release(); wake = null; } } catch (e) { /* nada */ } }
function pintarTemp(resta) {
  const el = $("#temp"), t = U.temp;
  if (!t) { el.hidden = true; el.innerHTML = ""; el.dataset.est = ""; el.className = ""; document.body.classList.remove("con-temp"); return; }
  const est = t.hecho ? "fin" : "run";
  if (el.dataset.est !== est) {
    el.dataset.est = est; el.hidden = false; el.className = est; document.body.classList.add("con-temp");
    el.innerHTML = est === "run"
      ? '<div class="temp-in"><div class="temp-t"><small>Descanso' + (t.nombre ? " · " + esc(t.nombre) : "") + '</small><b id="temp-n">00:00</b></div><div class="temp-b"><button data-a="temp-menos">−15</button><button data-a="temp-mas">+15</button><button data-a="temp-parar">Saltar</button></div></div><div class="temp-barra"><i id="temp-p"></i></div>'
      : '<div class="temp-in"><div class="temp-t"><b>¡Descanso terminado!</b><small>A por la siguiente serie 💪</small></div><div class="temp-b"><button data-a="temp-otra">Repetir</button><button data-a="temp-parar">Cerrar</button></div></div>';
  }
  if (est === "run") {
    $("#temp-n").textContent = mmss(resta);
    $("#temp-p").style.width = Math.max(0, Math.min(100, 100 * (1 - resta / t.total))) + "%";
  }
}
function tick() {
  const t = U.temp; if (!t) return;
  const resta = Math.ceil((t.fin - Date.now()) / 1000);
  if (resta <= 0 && !t.hecho) { t.hecho = true; clearInterval(intervalo); intervalo = null; liberarWake(); pitar(); vibrar(); }
  pintarTemp(Math.max(0, resta));
}
function iniciarTemp(seg, nombre) {
  clearInterval(intervalo); liberarWake();
  seg = Math.max(5, Math.min(900, Math.round(seg)));
  try { const A = window.AudioContext || window.webkitAudioContext; if (A) { U.audio = U.audio || new A(); if (U.audio.state === "suspended") U.audio.resume(); } } catch (e) { /* nada */ }
  U.temp = { fin: Date.now() + seg * 1000, total: seg, nombre: nombre || "", hecho: false };
  try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then((w) => { wake = w; }).catch(() => {}); } catch (e) { /* nada */ }
  document.getElementById("temp").dataset.est = "";
  intervalo = setInterval(tick, 250); tick();
}
function pararTemp() { clearInterval(intervalo); intervalo = null; liberarWake(); U.temp = null; pintarTemp(); }
document.addEventListener("visibilitychange", () => { if (!document.hidden) { tick(); if (S.entreno) pedirWakeEn(); if (U.temp && !U.temp.hecho && !wake && navigator.wakeLock) navigator.wakeLock.request("screen").then((w) => { wake = w; }).catch(() => {}); } });

function avanzarEntreno(e, pr) {
  const en = S.entreno, total = parseInt(e.series, 10) || 3, hechas = hechasHoy(e);
  if (!en.hechos.includes(e.nombre) && hechas >= total) en.hechos.push(e.nombre);
  guardar(); renderMain();
  if (S.pref.descGuiado !== false) iniciarTemp(segDescanso(e.descanso), e.nombre);
  if (hechas === total) {
    aviso((pr ? "🏆 ¡Récord personal! " : "") + "✓ Ejercicio completado: " + e.nombre);
    if (en.i < S.rutina[en.d].ejercicios.length - 1) { en.i++; en.pre = null; guardar(); }
  } else aviso((pr ? "🏆 ¡Récord personal! " : "") + "Serie " + hechas + " guardada");
  renderSheet();
}
const ACC = {
  ir: (v) => ir(v),
  modo: (v) => { S.pref.modo = v; guardar(); U.sheet && U.sheet.tipo === "picker" ? renderSheet() : renderMain(); },
  dias: (v) => { S.pref.dias = +v; guardar(); renderMain(); },
  material: (v) => { S.pref.material = v; guardar(); renderMain(); },
  vamos: () => { nuevaRutina(conservarPropios()); ir("rutina"); },
  plan: (v) => { S.pref.modo = v; guardar(); nuevaRutina(conservarPropios()); ir("rutina"); },
  area: (v) => { U.area = v; U.busca = ""; U.tab = "ejercicios"; renderMain(); window.scrollTo(0, 0); renderNav(); },
  "area-chip": (v) => { U.area = v; U.busca = ""; U.sheet && U.sheet.tipo === "picker" ? renderSheet() : renderMain(); },
  dia: (v) => { U.dia = +v; renderMain(); },
  regenerar: () => { if (!S.rutina.length || confirm("¿Generar días nuevos? Se sustituirán los días creados automáticamente; tus días propios y de rehabilitación se conservan.")) { nuevaRutina(); renderMain(); aviso("Plan nuevo creado"); } },
  compartir: async () => { const t = aTexto(); try { if (navigator.share) await navigator.share({ title: "Mi rutina", text: t }); else { await navigator.clipboard.writeText(t); aviso("Plan copiado al portapapeles"); } } catch (e) { /* cancelado */ } },
  "quitar-dia": () => { const d = S.rutina[U.dia]; if (!d) return; const snap = JSON.stringify(S); S.rutina.splice(U.dia, 1); U.dia = Math.max(0, U.dia - 1); guardar(); renderMain(); avisoDeshacer("«" + d.dia + "» quitado", snap); },
  "renombrar-dia": () => { const d = S.rutina[U.dia]; const n = prompt("Nombre del día:", d.dia); if (n && n.trim()) { d.dia = n.trim().slice(0, 30); d.propio = true; guardar(); renderMain(); } },
  "nuevo-dia": () => { const n = prompt("Nombre del nuevo día:", "Día " + (S.rutina.filter((d) => !d.dia.startsWith("Rehab")).length + 1)); if (!n || !n.trim()) return; S.rutina.push({ dia: n.trim().slice(0, 30), ejercicios: [], propio: true }); U.dia = S.rutina.length - 1; guardar(); renderMain(); },
  "plan-n": (v) => { const nombres = [...document.querySelectorAll('[data-i="nombre-dia"]')].map((x) => x.value); U.sheet = { tipo: "plan", n: +v, nombres }; renderSheet(); },
  "crear-plan": () => {
    const n = U.sheet.n || 3, campos = [...document.querySelectorAll('[data-i="nombre-dia"]')].map((x) => x.value.trim());
    if (S.rutina.length && !confirm("Esto sustituirá tu plan actual (también tus días de rehabilitación). ¿Continuar?")) return;
    S.rutina = Array.from({ length: n }, (_, i) => ({ dia: (campos[i] || "Día " + (i + 1)).slice(0, 30), ejercicios: [], propio: true }));
    S.lugar = "Plan propio"; U.dia = 0; guardar(); ir("rutina"); aviso("Plan creado: añade tus ejercicios");
  },
  "pick-propio": () => {
    const t = $("#propio").value.trim();
    if (!t) return aviso("Escribe el nombre del ejercicio.");
    const s = U.sheet, dia = S.rutina[s.d]; if (!dia) return;
    if (s.modo === "sustituir") Object.assign(dia.ejercicios[s.i], { nombre: t, grupo: "Propio", img: "" }); else dia.ejercicios.push(nuevo(t, "Propio", 20, ""));
    guardar(); aviso("«" + t + "» añadido"); cerrarSheet(); renderMain();
  },
  subir: () => { const s = U.sheet, a = S.rutina[s.d].ejercicios; if (s.i > 0) { [a[s.i - 1], a[s.i]] = [a[s.i], a[s.i - 1]]; s.i--; guardar(); renderSheet(); renderMain(); } },
  bajar: () => { const s = U.sheet, a = S.rutina[s.d].ejercicios; if (s.i < a.length - 1) { [a[s.i + 1], a[s.i]] = [a[s.i], a[s.i + 1]]; s.i++; guardar(); renderSheet(); renderMain(); } },
  copiar: () => {
    const s = U.sheet, dest = +$("#mover-dia").value, e = S.rutina[s.d].ejercicios[s.i], destino = S.rutina[dest];
    const repetido = destino.ejercicios.some((x) => x.nombre === e.nombre);
    destino.ejercicios.push(JSON.parse(JSON.stringify(e))); guardar(); renderMain();
    aviso("Copiado a «" + destino.dia + "»" + (repetido ? " (ya había uno igual)" : "") + ". También sigue aquí.");
  },
  mover: () => { const s = U.sheet, dest = +$("#mover-dia").value, [e] = S.rutina[s.d].ejercicios.splice(s.i, 1); S.rutina[dest].ejercicios.push(e); guardar(); aviso("Movido a " + S.rutina[dest].dia); cerrarSheet(); renderMain(); },
  "temp-abrir": () => { U.sheet = { tipo: "temp" }; renderSheet(); },
  "temp-ej": () => { const e = ejActual(); cerrarSheet(); iniciarTemp(segDescanso(e.descanso), e.nombre); },
  "temp-ini": (v) => { cerrarSheet(); iniciarTemp(+v); },
  "temp-custom": () => { const v = parseInt($("#temp-seg").value, 10); if (!(v >= 5 && v <= 900)) return aviso("Escribe entre 5 y 900 segundos."); cerrarSheet(); iniciarTemp(v); },
  "temp-mas": () => { if (U.temp && !U.temp.hecho) { U.temp.fin += 15000; U.temp.total += 15; tick(); } },
  "temp-menos": () => { if (U.temp && !U.temp.hecho) { U.temp.fin -= 15000; U.temp.total = Math.max(5, U.temp.total - 15); tick(); } },
  "temp-otra": () => { if (U.temp) iniciarTemp(U.temp.total, U.temp.nombre); },
  "temp-parar": () => pararTemp(),
  tema: (v) => { S.pref.tema = { "Automático": "auto", "Claro": "claro", "Oscuro": "oscuro" }[v]; guardar(); aplicarTema(); renderMain(); },
  "usar-sug": (v) => { const el = $("#en-kg") || $("#f-kg"); if (el) el.value = g(+v); },
  "cal-mes": (v) => { U.cal.m += +v; if (U.cal.m < 0) { U.cal.m = 11; U.cal.y--; } if (U.cal.m > 11) { U.cal.m = 0; U.cal.y++; } renderMain(); },
  "cal-dia": (v) => { U.sheet = { tipo: "dia", fecha: v }; renderSheet(); },
  "medida-chip": (v) => { U.medida = v; renderMain(); },
  "anadir-medida": () => {
    try {
      const m = U.medida || "Cintura", f = $("#m-fecha").value || hoyISO(), cm = num($("#m-cm").value, m, 10, 250);
      if (f > sumarDias(hoyISO(), 1)) throw new Error("La fecha no puede ser futura.");
      (S.medidas[m] = S.medidas[m] || []).push({ fecha: f, cm }); guardar(); renderMain(); aviso("Medida anotada");
    } catch (e) { aviso(e.message); }
  },
  "borrar-medida": (v) => { const snap = JSON.stringify(S), m = U.medida || "Cintura"; S.medidas[m].splice(+v, 1); guardar(); renderMain(); avisoDeshacer("Medida borrada", snap); },
  deshacer: () => {
    if (!U.undo) return;
    try { S = Object.assign(porDefecto(), JSON.parse(U.undo)); } catch (e) { return; }
    U.undo = null; const a = $("#aviso"); a.classList.remove("ver", "con-btn");
    guardar(); aplicarTema(); render(); aviso("Cambio deshecho");
  },
  sonido: () => { S.pref.sonido = S.pref.sonido === false; guardar(); renderMain(); aviso(S.pref.sonido ? "Sonido y vibración activados" : "Sonido y vibración desactivados"); if (S.pref.sonido) { pitar(); vibrar(); } },
  ejercicio: (v) => { U.sheet = { tipo: "ejercicio", d: U.dia, i: +v }; renderSheet(); },
  "picker-anadir": () => { U.busca = ""; U.completo = false; U.sheet = { tipo: "picker", modo: "anadir", d: U.dia }; renderSheet(); },
  "picker-sustituir": () => { const s = U.sheet; U.busca = ""; U.completo = false; U.sheet = { tipo: "picker", modo: "sustituir", d: s.d, i: s.i }; renderSheet(); },
  pick: (v) => {
    const [nombre, id] = U.items[+v], s = U.sheet, dia = S.rutina[s.d];
    if (!dia) return;
    if (s.modo === "sustituir") { Object.assign(dia.ejercicios[s.i], { nombre, grupo: U.clave, img: id }); aviso("Ejercicio cambiado"); }
    else { dia.ejercicios.push(nuevo(nombre, U.clave, 20, id)); aviso("«" + nombre + "» añadido"); }
    guardar(); cerrarSheet(); renderMain();
  },
  detalle: (v) => { const [nombre, id] = U.items[+v]; U.sheet = { tipo: "detalle", nombre, id, grupo: U.clave }; renderSheet(); },
  "anadir-detalle": () => {
    if (!S.rutina.length) return aviso("Primero crea un plan en «Planes».");
    const s = U.sheet, dia = S.rutina[Math.min(U.dia, S.rutina.length - 1)];
    dia.ejercicios.push(nuevo(s.nombre, s.grupo, 20, s.id)); guardar(); aviso("Añadido a " + dia.dia); cerrarSheet();
  },
  azar: () => {
    const s = U.sheet, e = ejActual(), dia = S.rutina[s.d], usados = new Set(dia.ejercicios.map((x) => x.nombre)), lim = nivelCambio();
    const op = (D.EJERCICIOS[e.grupo] || []).filter(([n, i]) => !usados.has(n) && (!e.grupo.startsWith("Casa") || (D.NIVEL_CASA[i] || 0) <= lim));
    if (!op.length) return aviso("No quedan más ejercicios de este grupo.");
    const [n, i] = op[Math.floor(Math.random() * op.length)]; e.nombre = n; e.img = i; guardar(); renderSheet(); renderMain();
  },
  quitar: () => { const snap = JSON.stringify(S), s = U.sheet; S.rutina[s.d].ejercicios.splice(s.i, 1); guardar(); cerrarSheet(); renderMain(); avisoDeshacer("Ejercicio quitado", snap); },
  video: () => abrirVideo(nombreVideo()),
  "mi-video": () => {
    const nombre = nombreVideo(), url = prompt("Pega el enlace del vídeo de\n" + nombre + ":");
    if (!url) return;
    if (!/^https?:\/\//i.test(url.trim())) return aviso("El enlace debe empezar por http:// o https://");
    S.videos[nombre] = url.trim(); guardar(); aviso("Guardado: «Ver vídeo» abrirá ese enlace");
  },
  "registro-sheet": () => { const s = U.sheet; U.sheet = { tipo: "registro", nombre: nombreSheet(), volver: s }; renderSheet(); },
  "registro-de": (v) => { U.sheet = { tipo: "registro", nombre: v }; renderSheet(); },
  volver: () => { U.sheet = U.sheet.volver; renderSheet(); },
  "guardar-registro": () => {
    try {
      const sh = U.sheet, f = $("#f-fecha").value || hoyISO(), kgT = $("#f-kg").value, repsT = $("#f-reps").value;
      const kg = num(kgT, "Peso", 0, 500), reps = Math.round(num(repsT, "Repeticiones", 1, 200));
      if (f > sumarDias(hoyISO(), 1)) throw new Error("La fecha no puede ser futura.");
      const n = sh.nombre, pr = esRecord(n, kg, reps); (S.progreso[n] = S.progreso[n] || []).push({ fecha: f, kg, reps, series: 1 });
      const hechas = S.progreso[n].filter((r) => r.fecha === f).reduce((a, r) => a + r.series, 0);
      sh.fecha = f; sh.pre = { kg: kgT, reps: repsT };
      guardar(); aviso((pr ? "🏆 ¡Récord personal! " : "") + "Serie " + hechas + " guardada"); renderSheet(); renderMain();
      if (S.pref.descAuto) iniciarTemp(segDescanso(descansoDe(n)), n);
    } catch (e) { aviso(e.message); }
  },
  "borrar-registro": (v) => { const snap = JSON.stringify(S), n = U.sheet.nombre; S.progreso[n].splice(+v, 1); if (!S.progreso[n].length) delete S.progreso[n]; guardar(); renderSheet(); renderMain(); avisoDeshacer("Serie borrada", snap); },
  "anadir-peso": () => {
    try {
      const f = $("#p-fecha").value || hoyISO(), kg = num($("#p-kg").value, "Peso", 30, 300);
      if (f > sumarDias(hoyISO(), 1)) throw new Error("La fecha no puede ser futura.");
      S.peso.registros.push({ fecha: f, kg }); guardar(); renderMain(); aviso("Peso anotado");
    } catch (e) { aviso(e.message); }
  },
  "guardar-objetivo": () => {
    const t = $("#p-obj").value.trim();
    try { S.peso.objetivo = t ? num(t, "Objetivo", 40, 300) : null; guardar(); renderMain(); aviso("Objetivo guardado"); } catch (e) { aviso(e.message); }
  },
  "borrar-peso": (v) => { const snap = JSON.stringify(S); S.peso.registros.splice(+v, 1); guardar(); renderMain(); avisoDeshacer("Peso borrado", snap); },
  hoja: (v) => { if (v === "dieta") U.dietaRes = ""; U.sheet = v === "plan" ? { tipo: "plan", n: 3, nombres: [] } : { tipo: v }; renderSheet(); },
  "crear-dieta": () => {
    const sexo = $("#d-sexo").value;
    try {
      const edad = Math.round(num($("#d-edad").value, "Edad", 1, 120)), altura = num($("#d-altura").value, "Altura", 1, 300), peso = num($("#d-peso").value, "Peso", 1, 400);
      S.dieta = { sexo, edad: String(edad), altura: g(altura), peso: g(peso) }; guardar();
      const r = calcularDieta(sexo, edad, altura, peso, S.pref.dias), menu = menuSemana(r.obj);
      const aviso2 = (r.imc >= 35 ? "Con tu IMC conviene que un médico supervise el plan antes de empezar.\n" : "") + (r.perdida === 0 ? "Tus calorías de mantenimiento ya son bajas: este plan no añade déficit.\n" : "");
      U.dietaRes = '<div class="tarjeta res">' + esc(dec("TU PLAN (entrenando " + S.pref.dias + " días por semana)\nIMC: " + r.imc.toFixed(1) + "\nCalorías para mantener tu peso: ~" + redond10(r.mant) + " kcal/día\nCalorías objetivo para perder peso: ~" + redond10(r.obj) + " kcal/día\nReparto aproximado: proteína " + Math.round(r.prot) + " g · grasas " + Math.round(r.gras) + " g · hidratos " + Math.round(r.carb) + " g\nPérdida estimada: ~" + r.perdida.toFixed(2) + " kg por semana (ritmo saludable: 0,25-0,75 kg).")) +
        (aviso2 ? '<div class="alerta">' + esc(aviso2.trim()) + "</div>" : "") + '<p class="nota">Bebe 2 litros de agua al día y pésate como mucho una vez por semana. Ajusta las cantidades si en 3-4 semanas no notas cambios.</p></div>' +
        "<h3>Menú semanal</h3>" + menu.map((d, k) => "<details" + (k === 0 ? " open" : "") + "><summary>" + d.dia + "</summary>" + d.comidas.map((c) => "<p><b>" + c.comida + "</b> (~" + c.kcal + " kcal)<br>" + esc(c.platos.join(", ")) + "</p>").join("") + "</details>").join("");
      renderSheet();
    } catch (e) { S.dieta.sexo = sexo; aviso(e.message); }
  },
  "crear-rehab": () => {
    const zona = $("#r-zona").value, grupo = "Rehab · " + zona;
    S.rutina.push({ dia: grupo, ejercicios: D.EJERCICIOS[grupo].slice(0, 7).map(([n, i]) => nuevo(n, grupo, 20, i)) });
    U.dia = S.rutina.length - 1; guardar(); ir("rutina"); aviso("Día de rehabilitación creado");
  },
  exportar: () => { S.ultimaCopia = hoyISO(); S.avisoCopia = null; guardar(); descargar("migym-copia-" + hoyISO() + ".json", JSON.stringify(S, null, 2), "application/json"); aviso("Copia de seguridad descargada"); renderMain(); },
  importar: () => $("#importar").click(),
  "borrar-todo": () => { if (confirm("¿Borrar TODOS tus datos de este móvil? Esta acción no se puede deshacer.")) { S = porDefecto(); guardar(); U.dia = 0; render(); aviso("Datos borrados"); } },
  "instalar-ya": async () => { if (U.instalar) { U.instalar.prompt(); await U.instalar.userChoice; U.instalar = null; cerrarSheet(); } },
  "ver-dia": (v) => { U.dia = +v; ir("rutina"); },
  "duplicar-dia": () => {
    const d = S.rutina[U.dia], copia = JSON.parse(JSON.stringify(d)); copia.dia = (d.propio ? d.dia : d.dia.split("·")[0].trim()).slice(0, 20) + " (copia)"; copia.propio = true; delete copia.semana;
    S.rutina.splice(U.dia + 1, 0, copia); U.dia++; guardar(); renderMain(); aviso("Día duplicado");
  },
  "entreno-ini": (v) => {
    if (S.entreno && S.rutina[S.entreno.d] && +v !== S.entreno.d && !confirm("Ya hay un entrenamiento en curso. ¿Empezar uno nuevo? El anterior se descartará.")) return;
    S.entreno = { d: +v, i: 0, inicio: Date.now(), fecha: hoyISO(), series: 0, volumen: 0, hechos: [], cuenta: {}, pre: null };
    guardar(); pedirWakeEn(); U.sheet = { tipo: "entreno" }; renderSheet();
  },
  "entreno-abrir": () => { pedirWakeEn(); U.sheet = { tipo: "entreno" }; renderSheet(); },
  "entreno-serie": () => {
    try {
      const en = S.entreno, e = S.rutina[en.d].ejercicios[en.i], kgT = $("#en-kg").value, repsT = $("#en-reps").value;
      const kg = num(kgT, "Peso", 0, 500), reps = Math.round(num(repsT, "Repeticiones", 1, 200));
      const pr = esRecord(e.nombre, kg, reps); (S.progreso[e.nombre] = S.progreso[e.nombre] || []).push({ fecha: en.fecha, kg, reps, series: 1 });
      if (pr) en.prs = (en.prs || 0) + 1;
      en.series++; en.volumen += kg * reps; en.pre = { kg: kgT, reps: repsT }; avanzarEntreno(e, pr);
    } catch (err) { aviso(err.message); }
  },
  "entreno-simple": () => { const en = S.entreno, e = S.rutina[en.d].ejercicios[en.i]; en.cuenta[e.nombre] = (en.cuenta[e.nombre] || 0) + 1; en.series++; avanzarEntreno(e); },
  "entreno-sig": () => { S.entreno.i = Math.min(S.rutina[S.entreno.d].ejercicios.length - 1, S.entreno.i + 1); S.entreno.pre = null; guardar(); renderSheet(); },
  "entreno-ant": () => { S.entreno.i = Math.max(0, S.entreno.i - 1); S.entreno.pre = null; guardar(); renderSheet(); },
  "entreno-fin": () => { const en = S.entreno; if (en && en.series === 0 && !confirm("Todavía no has hecho ninguna serie. ¿Cancelar el entrenamiento?")) return; if (en && en.series > 0 && !confirm("¿Terminar el entrenamiento y guardar el resumen?")) return; finalizarEntreno(); },
  "aviso-copia-luego": () => { S.avisoCopia = hoyISO(); guardar(); renderMain(); },
  "exportar-csv": () => {
    const f = [["Tipo", "Fecha", "Ejercicio", "Serie", "Peso (kg)", "Repeticiones"]], c = (v) => String(v).replace(".", ",");
    Object.keys(S.progreso).sort().forEach((n) => { const cont = {}; regsDe(n).forEach((r) => { for (let k = 0; k < r.series; k++) { cont[r.fecha] = (cont[r.fecha] || 0) + 1; f.push(["Serie", fechaES(r.fecha), n, cont[r.fecha], c(r.kg), r.reps]); } }); });
    S.peso.registros.slice().sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).forEach((r) => f.push(["Peso corporal", fechaES(r.fecha), "", "", c(r.kg), ""]));
    Object.keys(S.medidas).forEach((m) => S.medidas[m].forEach((r) => f.push(["Medida", fechaES(r.fecha), m, "", c(r.cm), "cm"])));
    S.sesiones.forEach((x) => f.push(["Entrenamiento", fechaES(x.fecha), x.dia, "", c(x.volumen), x.min + " min"]));
    descargar("migym-registros-" + hoyISO() + ".csv", "\ufeff" + f.map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(";")).join("\r\n"), "text/csv;charset=utf-8");
    aviso("Archivo para Excel descargado");
  },
  cerrar: () => cerrarSheet(),
};
document.addEventListener("click", (e) => {
  const sheet = $("#sheet");
  if (e.target === sheet) return cerrarSheet();
  const el = e.target.closest("[data-a]");
  if (!el || !ACC[el.dataset.a]) return;
  ACC[el.dataset.a](el.dataset.v, el);
});
function refrescarLista() { const l = $("#lista"); if (l) l.innerHTML = listaHTML(l.dataset.acc); }
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.i === "busca") { U.busca = t.value; refrescarLista(); }
});
document.addEventListener("change", (e) => {
  const t = e.target, i = t.dataset.i;
  if (i === "campo") { const ej = ejActual(); if (ej) { const c = t.dataset.c; ej[c] = c === "nota" ? t.value.trim() : (t.value.trim() || ej[c]); guardar(); renderMain(); } }
  else if (i === "semana") { const d = S.rutina[U.dia]; if (t.value === "") delete d.semana; else d.semana = +t.value; guardar(); renderMain(); }
  else if (i === "descguiado") { S.pref.descGuiado = t.checked; guardar(); }
  else if (i === "fecha") { const sh = U.sheet; sh.pre = { kg: $("#f-kg").value, reps: $("#f-reps").value }; sh.fecha = t.value || hoyISO(); renderSheet(); }
  else if (i === "descauto") { S.pref.descAuto = t.checked; guardar(); }
  else if (i === "zona") { U.zona = t.value; refrescarLista(); }
  else if (i === "completo") { U.completo = t.checked; refrescarLista(); }
  else if (t.id === "importar" && t.files[0]) {
    const lector = new FileReader();
    lector.onload = () => {
      try {
        const o = JSON.parse(lector.result);
        if (!o || typeof o !== "object" || !Array.isArray(o.rutina)) throw new Error("x");
        if (!confirm("Esto reemplazará los datos de este móvil por los de la copia. ¿Continuar?")) return;
        S = Object.assign(porDefecto(), o, { pref: Object.assign(porDefecto().pref, o.pref || {}) }); guardar(); U.dia = 0; render(); aviso("Datos importados");
      } catch (err) { aviso("Ese archivo no es una copia de seguridad válida."); }
      t.value = "";
    };
    lector.readAsText(t.files[0]);
  }
});
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); U.instalar = e; });

/* ---------------------------------------------------------------- arranque */
render();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ("serviceWorker" in navigator) {
  const teniaSW = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (teniaSW) aviso("Nueva versión instalada: cierra y vuelve a abrir Mi Gym."); });
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
window.__migym = { get S() { return S; }, U, segDescanso, generar, calcularDieta, menuSemana, nuevo };
})();

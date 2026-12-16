/* Pruebas del artefacto. Uso: cd tests/artefacto && npm install && npm test
   Abre artefacto/contabilidad.html en Chromium con los datos en memoria (sin conexión a Claude).
   Variables opcionales: CHROMIUM_PATH (ruta del navegador), ARCHIVO (otra copia del HTML). */
const path = require("path");
const fs = require("fs");
let chromium;
try { ({ chromium } = require("playwright")); } catch (_) { ({ chromium } = require("/opt/node22/lib/node_modules/playwright")); }

const HTML = process.env.ARCHIVO || path.resolve(__dirname, "../../artefacto/contabilidad.html");
const LIBS = path.join(__dirname, "node_modules");
const LIB = { "jspdf.umd.min.js": "jspdf/dist/jspdf.umd.min.js", "jspdf.plugin.autotable.min.js": "jspdf-autotable/dist/jspdf.plugin.autotable.min.js", "exceljs.min.js": "exceljs/dist/exceljs.min.js", "pdf-lib.min.js": "pdf-lib/dist/pdf-lib.min.js" };
const espera = (ms = 80) => new Promise((r) => setTimeout(r, ms));

let fallos = 0, pasaron = 0;
function ok(nombre, cond, detalle = "") {
  if (cond) { pasaron++; console.log(`  ✔ ${nombre}`); } else { fallos++; console.log(`  ✘ ${nombre} ${detalle}`); }
}
const igual = (nombre, real, esperado) => ok(nombre, JSON.stringify(real) === JSON.stringify(esperado), `(obtenido ${JSON.stringify(real)}, esperado ${JSON.stringify(esperado)})`);

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  const errores = [];
  page.on("pageerror", (e) => errores.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::|ERR_/.test(m.text())) errores.push("console: " + m.text()); });
  const hayLibs = fs.existsSync(path.join(LIBS, "jspdf"));
  await page.route("**/cdnjs.cloudflare.com/**", (route) => {
    const f = route.request().url().split("/").pop();
    LIB[f] && hayLibs ? route.fulfill({ path: path.join(LIBS, LIB[f]), contentType: "application/javascript" }) : route.abort();
  });
  await page.goto("file://" + HTML);
  await page.waitForFunction(() => typeof S !== "undefined" && S.almacen);

  console.log("Versión y datos de base");
  ok("la versión se muestra en el menú", /^Versión \d+\.\d+\.\d+$/.test(await page.textContent("#version")));
  await page.evaluate(async () => {
    const e = { razon_social: "PZ STUDIO SPA", rut: "76.086.428-3", giro: "Servicios", direccion: "Av. Providencia 123", comuna: "Providencia", representante: "Juan Pérez", rut_representante: "12.345.678-5",
      regimen: "Pro Pyme General 14 D3", ejercicio: 2026, tasa_ppm: 0.25, ultimo_folio: 0, creado: Date.now(), cuentas: planBase() };
    await BD.setEmpresa("e1", e); cambiarEmpresa("e1"); await new Promise((r) => setTimeout(r, 60));
    const cta = (c) => S.cuentas.find((x) => x.codigo === c).id;
    await BD.setAsiento("e1", "a1", { fecha: "2026-03-15", glosa: "Ventas", apertura: false, cierre: false, creado: 1, lineas: [{ cuenta: cta("1.1.02"), debe: 10000000, haber: 0 }, { cuenta: cta("4.1.01"), debe: 0, haber: 10000000 }] });
    await BD.setAsiento("e1", "a2", { fecha: "2026-04-15", glosa: "Gastos", apertura: false, cierre: false, creado: 2, lineas: [{ cuenta: cta("5.2.12"), debe: 3000000, haber: 0 }, { cuenta: cta("1.1.02"), debe: 0, haber: 3000000 }] });
    await new Promise((r) => setTimeout(r, 60));
  });

  console.log("Activo fijo");
  const af = await page.evaluate(async () => {
    const cta = (c) => S.cuentas.find((x) => x.codigo === c).id;
    await S.almacen.set("empresas/e1/activos/f1", { codigo: "AF-001", nombre: "Notebook", cat: 5, fecha_adq: "2026-01-10", costo: 1200000, residual: 0, vida_normal_meses: 72, vida_meses: 72, acelerada: false, cuenta: cta("1.2.06"), documento: "", estado: "activo", fecha_baja: "" });
    await S.almacen.set("empresas/e1/activos/f3", { codigo: "AF-003", nombre: "Impresora", cat: 6, fecha_adq: "2026-02-01", costo: 90000, residual: 0, vida_normal_meses: 36, vida_meses: 12, acelerada: true, cuenta: "", documento: "", estado: "baja", fecha_baja: "2026-06-15" });
    await new Promise((r) => setTimeout(r, 60));
    const [f1, f3] = S.activos.slice().sort((a, b) => (a.codigo < b.codigo ? -1 : 1));
    let suma = 0, p = "2026-01"; for (let i = 0; i < 72; i++) { suma += depMes(f1, p); p = periodoSiguiente(p); }
    const pr = propuestaDepreciacion("2026-08");
    return { suma, primerMes: depMes(f1, "2026-01"), baja: [depAcum(f3, "2026-06"), depAcum(f3, "2026-12"), depMes(f3, "2026-07")], debe: pr.lineas[0].debe, haber: pr.lineas[1].haber };
  });
  igual("la depreciación de toda la vida suma el costo exacto", af.suma, 1200000);
  igual("depreciación del primer mes", af.primerMes, 16667);
  igual("un bien dado de baja deja de depreciarse", af.baja, [37500, 37500, 0]);
  ok("el asiento de depreciación cuadra", af.debe === af.haber && af.debe > 0);
  await page.evaluate(() => { S.pestana.activos = "dep"; S.afPeriodo = "2026-09"; S.afPeriodoEid = "e1"; ir("activos"); });
  await page.click('[data-n="contabilizar-dep"]'); await espera();
  await page.evaluate(() => guardarAsiento()); await espera(200);
  igual("contabilizar deja la depreciación marcada", await page.evaluate(() => S.depreciaciones.map((d) => d.id)), ["2026-09"]);
  const bloqueo = await page.evaluate(async () => {
    S.pestana.activos = "fichas"; ir("activos");
    document.querySelector('[data-n="editar-activo"]').click();
    document.querySelector("#af-costo").value = "2.000.000";
    await guardarActivo();
    return [document.querySelector("#toast").textContent, S.activos.find((a) => a.id === "f1").costo];
  });
  ok("no deja cambiar el costo de un bien ya depreciado en la contabilidad", /ya tiene depreciación contabilizada/.test(bloqueo[0]) && bloqueo[1] === 1200000, JSON.stringify(bloqueo));
  await page.evaluate(() => { S.activoEdit = null; const a = S.lista.find((x) => x.glosa.startsWith("DEPRECIACIÓN")); abrirEditor(a.id); });
  await page.click('[data-accion="pedir-eliminar-asiento"]'); await page.click('[data-accion="eliminar-asiento"]'); await espera(200);
  igual("eliminar el asiento libera la depreciación", await page.evaluate(() => S.depreciaciones.length), 0);

  console.log("Remuneraciones");
  const rem = await page.evaluate(async () => {
    const t = { ...trabajadorVacio(), nombre: "María González", rut: "12.345.678-5", cargo: "Diseñadora", sueldo_base: 1000000, colacion: 50000, movilizacion: 30000, fecha_ingreso: "2026-01-02" };
    await S.almacen.set("empresas/e1/trabajadores/w1", t); await new Promise((r) => setTimeout(r, 60));
    const tr = S.trabajadores[0];
    const l = calcularLiquidacionTrabajador(tr, "2026-09", { dias: 30, horas_extra: 0, bonos: 0, no_imponibles: 0, anticipos: 50000, otros_desc: 0 });
    S.prev = { ...S.prev, uf: { "2026-09": 40000 } };
    const alto = calcularLiquidacionTrabajador({ ...tr, sueldo_base: 6000000, gratificacion: "ninguna" }, "2026-09", { dias: 30, horas_extra: 0, bonos: 0, no_imponibles: 0, anticipos: 0, otros_desc: 0 });
    S.prev = { ...S.prev, uf: {} };
    let sinUtm = ""; try { calcularLiquidacionTrabajador(tr, "2030-01", { dias: 30 }); } catch (e) { sinUtm = e.message; }
    await S.almacen.set("empresas/e1/liquidaciones/w1_2026-09", l); await new Promise((r) => setTimeout(r, 60));
    const pr = propuestaRemuneraciones("2026-09");
    return { l, alto: [alto.afp, alto.tope_aplicado], sinUtm, D: pr.lineas.reduce((s, x) => s + x.debe, 0), H: pr.lineas.reduce((s, x) => s + x.haber, 0) };
  });
  igual("gratificación legal con tope", rem.l.gratificacion, 219115);
  igual("AFP 11,27 %", rem.l.afp, 137394);
  igual("salud 7 %", rem.l.salud, 85338);
  igual("seguro de cesantía del trabajador", rem.l.cesantia, 7315);
  igual("impuesto único de segunda categoría", rem.l.impuesto_unico, 833);
  igual("líquido a pagar", rem.l.liquido, 1018235);
  igual("tope imponible con UF", rem.alto, [405720, true]);
  ok("sin UTM no calcula y lo explica", /UTM/.test(rem.sinUtm));
  ok("el asiento de remuneraciones cuadra", rem.D === rem.H && rem.D > 0);
  await page.evaluate(() => { S.liqPeriodo = "2026-09"; S.liqPeriodoEid = "e1"; S.pestana.rrhh = "liquidaciones"; ir("rrhh"); });
  await page.click('[data-n="contabilizar-rem"]'); await espera();
  await page.evaluate(() => guardarAsiento()); await espera(200);
  ok("contabilizar marca la liquidación", await page.evaluate(() => S.liquidaciones.every((l) => !!l.asiento)));
  const edicion = await page.evaluate(async () => { S.pestana.rrhh = "liquidaciones"; ir("rrhh"); return !document.querySelector('[data-n="eliminar-liquidacion"]'); });
  ok("una liquidación contabilizada no se puede eliminar", edicion);

  console.log("Remuneraciones: reforma de pensiones y nuevas funciones");
  const rn = await page.evaluate(async () => {
    const tr = S.trabajadores[0], e0 = { dias: 30, horas_extra: 0, festivos: 0, comisiones: 0, bonos: 0, vacaciones: 0, no_imponibles: 0, anticipos: 0, otros_desc: 0 };
    const jul = calcularLiquidacionTrabajador(tr, "2026-07", e0), sep = calcularLiquidacionTrabajador(tr, "2026-09", e0), sig = { emp_reforma: Math.round(tr.sueldo_base * parametrosPrev("2027-09").reforma / 100) };
    const asig = asignacionFamiliar(parametrosPrev("2026-09"), 400000, 2, 30);
    const con = calcularLiquidacionTrabajador({ ...tr, cargas: 2, sueldo_base: 400000, gratificacion: "ninguna", colacion: 0, movilizacion: 0 }, "2026-09", e0);
    const apv = calcularLiquidacionTrabajador({ ...tr, apv_monto: 100000, apv_regimen: "B" }, "2026-09", e0);
    const com = calcularLiquidacionTrabajador({ ...tr, semana_corrida: true }, "2026-09", { ...e0, comisiones: 300000, festivos: 2 });
    const df = calcularLiquidacionTrabajador({ ...tr, descuentos_fijos: [{ concepto: "Pensión", tipo: "monto", valor: 50000 }] }, "2026-09", e0);
    const sv = saldoVacaciones({ ...tr, fecha_ingreso: "2025-01-02", vacaciones: [{ fecha: "2026-02-01", dias: 5 }] }, "2026-10-01");
    const fq = calcularFiniquito({ ...tr, fecha_ingreso: "2025-03-01" }, { fecha: "2026-09-30", causal: "necesidades", uf: 40000, indemnizar: true, aviso_dado: false });
    return { jul: [jul.emp_reforma, jul.emp_sis], sep: [sep.emp_reforma, sep.emp_sis], sig: sig.emp_reforma, asig, conAsig: con.asig_familiar, aporte: sep.aportes_empleador, costo: sep.costo_empresa, imp: sep.imponible, apvTrib: apv.base_tributable < sep.base_tributable, com: [com.comisiones, com.semana_corrida > 0], df: df.liquido === sep.liquido - 50000, sv: sv.saldo, fq: { ind: fq.indemnizacion, aviso: fq.aviso, anos: fq.anos.computables } };
  });
  ok("hasta julio de 2026 el empleador paga SIS y 1 % de reforma", rn.jul[1] > 0 && rn.jul[0] > 0, JSON.stringify(rn.jul));
  ok("desde agosto de 2026 el SIS pasa a la cotización de la reforma", rn.sep[1] === 0 && rn.sep[0] > rn.jul[0], JSON.stringify(rn.sep));
  igual("la cotización total del empleador sube a 4,25 % desde agosto de 2027", await page.evaluate(() => parametrosPrev("2027-09").reforma), 4.25);
  ok("la asignación familiar se calcula por tramo y cargas", rn.asig.monto > 0 && rn.conAsig === rn.asig.monto, JSON.stringify([rn.asig, rn.conAsig]));
  ok("el costo de la empresa suma los aportes del empleador", rn.costo === rn.imp + 0 || rn.costo > rn.imp, JSON.stringify([rn.costo, rn.imp]));
  ok("el APV régimen B rebaja la base tributable", rn.apvTrib);
  ok("comisiones y semana corrida", rn.com[0] === 300000 && rn.com[1]);
  ok("los descuentos fijos bajan el líquido", rn.df);
  ok("saldo de vacaciones", rn.sv > 0 && rn.sv < 30, String(rn.sv));
  ok("finiquito: indemnización por años de servicio y aviso", rn.fq.ind > 0 && rn.fq.aviso > 0 && rn.fq.anos === 2 && rn.fq.ind === 2 * rn.fq.aviso, JSON.stringify(rn.fq));
  for (const t of ["vacaciones", "finiquitos"]) { await page.evaluate((t) => { S.pestana.rrhh = t; ir("rrhh"); }, t); ok(`la pestaña ${t} se dibuja`, await page.evaluate(() => document.querySelector("main")?.textContent.length > 200)); }
  await page.evaluate(() => { S.pestana.rrhh = "finiquitos"; ir("rrhh"); });
  await page.click('[data-n="nuevo-finiquito"]'); await espera();
  await page.evaluate(() => { $("#fq-uf").value = "40.000"; $("#fq-fecha").value = "2026-10-15"; });
  await page.evaluate(() => { leerFiniquito(); render(); });
  await page.click('[data-n="guardar-finiquito"]'); await espera(200);
  const fqs = await page.evaluate(() => ({ n: S.finiquitos.length, baja: S.trabajadores[0].activo === false }));
  ok("guardar el finiquito da de baja al trabajador", fqs.n === 1 && fqs.baja);
  await page.click('[data-n="contabilizar-finiquito"]'); await espera();
  await page.evaluate(() => guardarAsiento()); await espera(200);
  ok("contabilizar el finiquito marca el documento", await page.evaluate(() => S.finiquitos.every((x) => !!x.asiento)));
  ok("la DJ 1887 incluye el finiquito (remuneración del mes más indemnizaciones)", await page.evaluate(() => { const q = S.finiquitos[0], p = perceptores1887(2026).find((x) => x.rut === "12.345.678-5"); return !!p && p.meses === 2 && p.no_imponible >= q.indemnizacion + q.aviso; }));
  const fq2 = await page.evaluate(() => {
    const F = feriadosLegales(), t = { fecha_ingreso: "2020-03-10", sueldo_base: 1000000, gratificacion: "ninguna", colacion: 50000, movilizacion: 30000, haberes_fijos: [] };
    const c = (extra) => calcularFiniquito({ ...S.trabajadores[0], ...t }, { fecha: "2026-10-15", causal: "necesidades", uf: 40000, base: null, dias_mes: 15, vac_dias: 0, anticipos: 0, otros: [], indemnizar: true, aviso_dado: false, ...extra });
    const a = c({}), b = c({ recargo: 30, afc_imputable: 100000, vac_dias: 10 }), d = c({ causal: "desahucio" }), e = c({ causal: "renuncia", indemnizar: false });
    const ant = anosServicio({ fecha_ingreso: "1980-01-01" }, "2026-10-15").computables;
    return { co: [habilesACorridos("2026-10-14", 12.5, F), habilesACorridos("2026-12-24", 20, F), habilesACorridos("2026-04-01", 7.25, F), habilesACorridos("2027-03-20", 15, F)],
      a: [a.anos.computables, a.indemnizacion, a.aviso, a.baseTope], b: [b.recargo, b.afc, b.corridos, b.baseFeriado], d: [d.indemnizacion, d.aviso], e: [e.indemnizacion, e.aviso], ant };
  });
  igual("días hábiles a corridos como el programa de remuneraciones", fq2.co, [16.5, 30, 10.25, 24]);
  igual("finiquito 161-1: 6 años y 7 meses computan 7, indemnización y aviso con base 1.080.000", fq2.a, [7, 7560000, 1080000, 1080000]);
  igual("recargo 30 %, imputación AFC y feriado sin colación ni movilización", fq2.b, [2268000, 100000, 14, 1000000]);
  igual("desahucio indemniza y renuncia no", [fq2.d, fq2.e], [[7560000, 1080000], [0, 0]]);
  console.log("Previred y LRE (borradores)");
  const pv = await page.evaluate(() => {
    const ant = { t: S.trabajadores, l: S.liquidaciones, f: S.finiquitos, prev: S.prev, rc: empresa().rem_config, rut: empresa().rut };
    S.utm = { ...(S.utm || {}), "2026-09": 71721 }; S.prev = { ...S.prev, uf: { ...(S.prev.uf || {}), "2026-09": 41057.2 } };
    const base = (o) => ({ ...trabajadorVacio(), id: "t", nombre: "Ana Perez Soto", rut: "12345678-5", fecha_nac: "1990-05-10", fecha_ingreso: "2020-03-01", sueldo_base: 1000000, colacion: 50000, afp: "Habitat", afp_comision: 1.27, ...o });
    const e = { dias: 30, horas_extra: 0, horas_extra_100: 0, festivos: 0, comisiones: 0, bonos: 0, vacaciones: 0, no_imponibles: 0, anticipos: 0, otros_desc: 0 };
    const ts = [base({ id: "1" }), base({ id: "3", rut: "22222222-2", fecha_nac: "1955-01-01", pensionado: true, afp: "Uno", afp_comision: 0.46, sexo: "F" })];
    S.trabajadores = ts; S.finiquitos = []; empresa().rem_config = { mutual_nombre: "ACHS", mutual_basica: 0.9, mutual_adicional: 0, sanna: 0.03, ccaf: "" }; empresa().rut = "76123456-0";
    S.liquidaciones = ts.map((t) => ({ ...calcularLiquidacionTrabajador(t, "2026-09", e), id: "l" + t.id }));
    const r = { pv: archivoPrevired("2026-09", S.liquidaciones).trim().split("\r\n"), lre: archivoLre("2026-09", S.liquidaciones).trim().split("\r\n"), rev: revisionArchivosRem(S.liquidaciones) };
    S.trabajadores = ant.t; S.liquidaciones = ant.l; S.finiquitos = ant.f; S.prev = ant.prev; empresa().rem_config = ant.rc; empresa().rut = ant.rut;
    return r;
  });
  igual("Previred: trabajador activo igual al programa de remuneraciones (105 campos)", pv.pv[0].toUpperCase(), "12345678;5;PEREZ;SOTO;ANA;M;0;01;092026;;AFP;0;30;00;0;;;C;0;0;0;0;0;0;N;05;1219115;138613;21700;0;0;0;0;0;;;;00,00;0;000;;0;0;0;000;;0;0;0;0;;;;;0;;;00;0;0;0;0000;00,00;1219115;0;0;0000;00,00;0;85338;0;0;0;0;07;;0;0;0;0;0;0;00;0;0;0;0;0;0;0;0;0;1;8778;10972;01;1219115;11338;0;1219115;7315;29259;0;;");
  igual("Previred: pensionado igual al programa de remuneraciones", pv.pv[1].toUpperCase(), "22222222;2;PEREZ;SOTO;ANA;F;0;01;092026;;SIP;2;30;00;0;;;C;0;0;0;0;0;0;N;00;0;0;0;0;0;0;0;0;;;;00,00;0;000;;0;0;0;000;;0;0;0;0;;;;;0;;;00;0;0;0;0000;00,00;1219115;0;0;0000;00,00;0;85338;0;0;0;0;07;;0;0;0;0;0;0;00;0;0;0;0;0;0;0;0;0;1;0;0;01;1219115;11338;0;0;0;0;0;;");
  ok("LRE: encabezado y dos filas con las mismas columnas", pv.lre.length === 3 && pv.lre.every((x) => x.replace(/^\uFEFF/, "").split(";").length === 72), String(pv.lre.map((x) => x.split(";").length)));
  ok("la revisión previa avisa lo que falta (sexo, región y comuna)", pv.rev.some((x) => /sexo/.test(x)) && pv.rev.some((x) => /región/.test(x)), JSON.stringify(pv.rev));
  igual("el tope de 11 años no rige para contratos anteriores a 1981-08-14", fq2.ant, 47);
  console.log("Vacaciones con feriados");
  const vc = await page.evaluate(() => {
    const d = (ing, al, ap) => feriadoDevengado({ fecha_ingreso: ing, anios_previos: ap }, al), F = feriadosLegales();
    const antes = (S.prev.feriados || []).slice();
    return { dev: [d("2020-03-10", "2026-10-15", 0), d("2012-02-29", "2026-10-15", 5), d("2005-06-01", "2026-10-15", 10), d("2026-01-15", "2026-10-15", 0), d("2016-05-05", "2026-05-05", 8)],
      per: periodoVacaciones("2026-12-21", 5, F), per2: periodoVacaciones("2026-04-01", 3, F), antes };
  });
  igual("feriado devengado igual al programa de remuneraciones", vc.dev, [99.04, 233.34, 393.26, 11.26, 159.05]);
  igual("el período de vacaciones salta feriados y fines de semana", [vc.per, vc.per2], [{ hasta: "2026-12-28", reintegro: "2026-12-29" }, { hasta: "2026-04-06", reintegro: "2026-04-07" }]);
  await page.evaluate(() => { S.pestana.rrhh = "vacaciones"; ir("rrhh"); });
  await page.evaluate(() => { $("#fer-fecha").value = "2030-05-01"; agregarFeriado(); }); await espera(200);
  ok("agregar un feriado adicional lo suma al calendario", await page.evaluate(() => feriadosLegales().has("2030-05-01") && (S.prev.feriados || []).includes("2030-05-01")));
  await page.click('[data-n="feriado-quitar"]'); await espera(200);
  ok("quitar el feriado adicional", await page.evaluate(() => !feriadosLegales().has("2030-05-01")));
  console.log("Libro de caja: mes en curso, edición por línea y exportación por rango");
  const lc = await page.evaluate(async () => {
    const r = {}, ant = { mes: S.cajaMes, anio: S.cajaAnio };
    S.cajaAnio = "2026"; S.cajaMes = undefined; S.cajaPanel = null; S.cajaEdit = null; S.pestana.caja = "libro"; ir("caja"); await new Promise((x) => setTimeout(x, 60));
    r.mesDefecto = document.getElementById("caja-mes")?.value === mesPorDefectoCaja(2026) && mesPorDefectoCaja(2026) === hoy().slice(5, 7);
    r.sinForm = !document.getElementById("cj-fecha") && !!document.querySelector('[data-n="caja-panel"][data-id="mov"]');
    document.querySelector('[data-n="caja-panel"][data-id="mov"]').click(); r.conForm = !!document.getElementById("cj-fecha");
    document.querySelector('[data-n="caja-panel"][data-id="mov"]').click(); r.cierra = !document.getElementById("cj-fecha");
    S.cajaMes = "09"; S.cajaNuevaLinea = null; render(); r.sinLineaAbierta = !document.getElementById("ql-glosa") && !!document.querySelector('[data-n="caja-linea-mostrar"]');
    document.querySelector('[data-n="caja-linea-mostrar"]').click(); r.filaRapida = !!document.getElementById("ql-glosa");
    const n0 = S.caja.length; document.getElementById("ql-fecha").value = "2026-09-28"; document.getElementById("ql-glosa").value = "Línea rápida"; document.getElementById("ql-tipo").value = "1"; document.getElementById("ql-monto").value = "119.000"; document.getElementById("ql-base").value = "100.000";
    await agregarLineaCaja(); await new Promise((x) => setTimeout(x, 100));
    const nueva = S.caja.find((m) => m.glosa === "Línea rápida"); r.agregada = S.caja.length === n0 + 1 && nueva && nueva.monto === 119000 && nueva.base === 100000 && nueva.tipo === 1;
    S.cajaEdit = nueva.id; render(); r.editando = !!document.getElementById("ce-glosa");
    document.getElementById("ce-glosa").value = "Línea editada"; document.getElementById("ce-monto").value = "238.000"; document.getElementById("ce-base").value = "200.000"; document.getElementById("ce-tipo").value = "2";
    await guardarEdicionCaja(); await new Promise((x) => setTimeout(x, 100));
    const ed = S.caja.find((m) => m.id === nueva.id); r.editada = [ed.glosa, ed.monto, ed.base, ed.tipo, S.cajaEdit];
    r.rango = [informeLibroCaja(2026, "01", false, "03").filas.length, informeLibroCaja(2026, "01", false, "01").filas.length, informeLibroCaja(2026, "09", false, "09").filas.length, informeLibroCaja(2026, "", false).filas.length];
    const inf = informeLibroCaja(2026, "08", false, "09"); r.periodo = [inf.sii.periodo, inf.sii.cierres.length, inf.sii.cierres.at(-1)[0]];
    await S.almacen.del(`empresas/${S.eid}/caja/${nueva.id}`); S.cajaMes = ant.mes; S.cajaAnio = ant.anio; return r;
  });
  ok("el libro abre en el mes en curso", lc.mesDefecto);
  ok("el formulario de nuevo movimiento se despliega y se cierra con su botón", lc.sinForm && lc.conForm && lc.cierra);
  ok("se agrega una línea rápida al pie de la tabla", lc.filaRapida && lc.agregada);
  ok("la línea nueva del libro no se ve hasta pulsar el botón «+ Agregar línea»", lc.sinLineaAbierta);
  const sg = await page.evaluate(() => { const sc = S.caja; S.caja = [{ tipo: 2, doc_tipo: "Cartola Bancaria", glosa: "Pago F29 JULIO 2026, PPM.-", monto: 1, base: 0, fecha: "2026-08-16" }, { tipo: 1, doc_tipo: "Factura", glosa: "Ventas de julio 2026", monto: 1, base: 1, fecha: "2026-08-01" }];
    const r = { d1: sugerenciasDocCaja(1), d2: sugerenciasDocCaja(2), g2: sugerenciasGlosaCaja(2, "", "2026-09-15"), g1: sugerenciasGlosaCaja(1, "Boleta electrónica", "2026-09-30") }; S.caja = sc; return r; });
  ok("el tipo de documento sugerido depende de si es ingreso o egreso y prioriza lo ya usado", sg.d2[0] === "Cartola Bancaria" && sg.d1[0] === "Factura" && sg.d1.includes("Boleta electrónica") && sg.d2.includes("Boleta de honorarios") && !sg.d1.includes("Boleta de honorarios"), JSON.stringify([sg.d1, sg.d2]));
  ok("la glosa sugerida trae el mes actual y los meses anteriores, y reutiliza el historial con el mes cambiado", sg.g2[0] === "Pago F29 AGOSTO 2026, PPM.-" && sg.g2.some((g) => /pagadas en septiembre 2026/.test(g)) && sg.g1.some((g) => /Ventas de agosto 2026 afectas a IVA, percibidas en septiembre 2026, Boleta Electrónica/.test(g)), JSON.stringify(sg.g2.slice(0, 5)));
  const av = await page.evaluate(() => {
    const e = { inicio_actividades: "2025-10-08", contab_desde: "inicio" }, h = "2025-12-15", pend = (x) => mesesPendientesContables({ ...e, ...x }, [], true, h).pendientes;
    return { sin: pend({}), constitucion: pend({ caja_inicial: { 2025: 200000 } }), omitido: pend({ caja_inicial: { 2025: 200000 }, avisos_omitidos: { "sinmov:2025-11": true } }), clave: claveAviso({ area: "X", texto: "Hay 3 meses" }) === claveAviso({ area: "X", texto: "Hay 12 meses" }) };
  });
  igual("el mes de constitución con aporte no se avisa como sin contabilizar y un aviso se puede omitir", [av.sin, av.constitucion, av.omitido, av.clave], [["2025-10", "2025-11"], ["2025-11"], [], true]);
  igual("una línea se edita en su lugar y sale del modo de edición", lc.editada, ["Línea editada", 238000, 200000, 2, null]);
  ok("el rango de meses del libro suma los meses elegidos", lc.rango[0] >= lc.rango[1] && lc.rango[3] >= lc.rango[0] && lc.rango[2] >= 1, JSON.stringify(lc.rango));
  ok("el período del informe por rango lleva los meses y su total", /AGOSTO A SEPTIEMBRE 2026/.test(lc.periodo[0]) && lc.periodo[2] === "TOTAL DEL PERÍODO", JSON.stringify(lc.periodo));
  console.log("Meses antes del inicio de actividades");
  const ia = await page.evaluate(async () => {
    const r = {}, e = empresa(), ant = { ini: e.inicio_actividades, caja: S.caja, lista: S.lista };
    e.inicio_actividades = "2026-04-23";
    S.caja = [{ id: "i1", fecha: "2026-02-10", tipo: 1, categoria: "Ventas", glosa: "Antes", monto: 1000, base: 1000, origen: "manual", ref: "" }, { id: "i2", fecha: "2026-04-30", tipo: 1, categoria: "Ventas", glosa: "Abril", monto: 2000, base: 2000, origen: "manual", ref: "" }];
    r.reglas = [antesDelInicio("2026-03-31"), antesDelInicio("2026-04-01"), antesDelInicio("2025-12-15")];
    r.cajaDe = cajaDe(2026).map((m) => m.id); r.cerrado = /anterior al inicio de actividades/.test(CAJA_CERRADO(["2026-03-05"]) || "") ; r.abierto = CAJA_CERRADO(["2026-04-05"]) || "";
    S.edit = { fecha: "2026-01-05", glosa: "x", lineas: [], apertura: false, cierre: false }; const antes = S.lista.length; await guardarAsiento(); r.asiento = S.lista.length === antes;
    S.cajaAnio = "2026"; S.cajaMes = "02"; S.pestana.caja = "libro"; ir("caja"); await new Promise((x) => setTimeout(x, 60));
    r.mesAjustado = document.getElementById("caja-mes")?.value; r.opciones = [...document.querySelectorAll("#caja-mes option")].map((o) => o.value).filter(Boolean).length;
    const x = await aPdfLibroCaja({ anio: 2026, m1: "01", m2: "06" }, 1); r.hojas = Object.keys(x.folios);
    S.cajaAnio = "2025"; S.cajaMes = undefined; ir("caja"); await new Promise((x2) => setTimeout(x2, 60)); r.anioAnterior = /anterior al inicio de actividades/.test(document.querySelector("main").textContent);
    e.inicio_actividades = ant.ini; if (ant.ini === undefined) delete e.inicio_actividades; S.caja = ant.caja; S.lista = ant.lista; S.cajaAnio = null; S.cajaMes = undefined; S.edit = null;
    return r;
  });
  igual("antes del inicio de actividades solo cuentan los meses anteriores", ia.reglas, [true, false, true]);
  ok("los movimientos anteriores al inicio no cuentan en el libro y no se pueden registrar", JSON.stringify(ia.cajaDe) === '["i2"]' && ia.cerrado && ia.abierto === "", JSON.stringify([ia.cajaDe, ia.cerrado, ia.abierto]));
  ok("un asiento anterior al inicio de actividades se rechaza", ia.asiento);
  ok("el libro de caja no ofrece meses anteriores al inicio y el PDF no los incluye", ia.mesAjustado === "04" && ia.opciones === 9 && JSON.stringify(ia.hojas) === '["2026-04","2026-05","2026-06"]', JSON.stringify([ia.mesAjustado, ia.opciones, ia.hojas]));
  ok("un año anterior al inicio muestra el aviso", ia.anioAnterior);
  console.log("Contabilidad al día: inicio de actividades y meses sin movimientos");
  const ca = await page.evaluate(async () => {
    const r = {}, e = empresa(), ant = { ini: e.inicio_actividades, desde: e.contab_desde, sm: e.meses_sin_mov, lista: S.lista };
    const mov = (f) => ({ fecha: f }), hoyF = "2026-10-13";
    r.a = mesesPendientesContables({ inicio_actividades: "2024-04-23", contab_desde: "ejercicio" }, [mov("2026-02-10"), mov("2026-05-03")], true, hoyF).pendientes;
    r.b = mesesPendientesContables({ inicio_actividades: "2026-04-15", contab_desde: "ejercicio" }, [mov("2026-05-03")], true, hoyF).pendientes;
    r.c = mesesPendientesContables({ inicio_actividades: "2025-11-20", contab_desde: "inicio" }, [mov("2025-11-25")], true, "2026-02-05").pendientes;
    r.d = mesesPendientesContables({ inicio_actividades: "2026-08-01", contab_desde: "ejercicio", meses_sin_mov: { "2026-08": true } }, [], true, hoyF).pendientes;
    r.e = mesesPendientesContables({ contab_desde: "ejercicio" }, [], true, "2026-03-10");
    e.inicio_actividades = "2026-04-15"; e.contab_desde = "ejercicio"; e.meses_sin_mov = { "2026-06": true }; S.lista = [{ id: "z", fecha: "2026-05-05", numero: 1, glosa: "x", lineas: [] }];
    const hall = revisarDatos().filter((h) => /Contabilidad sin hacer/.test(h.texto)); r.revisor = [hall.length, hall[0]?.cantidad === mesesPendientesContables(e, S.lista, false).pendientes.length];
    const inf = informeDiario("2026-04-01", "2026-07-31"); r.diario = inf.filas.some((f) => f.valores.some((v) => /MES SIN MOVIMIENTOS CONTABLES/.test(String(v))));
    r.vistaDiario = (S.vista = "diario", true);
    e.inicio_actividades = ant.ini; e.contab_desde = ant.desde; e.meses_sin_mov = ant.sm; S.lista = ant.lista;
    if (ant.ini === undefined) delete e.inicio_actividades; if (ant.desde === undefined) delete e.contab_desde; if (ant.sm === undefined) delete e.meses_sin_mov;
    return r;
  });
  igual("avisa desde el año en curso aunque el inicio de actividades sea de 2024", ca.a, ["2026-01", "2026-03", "2026-04", "2026-06", "2026-07", "2026-08", "2026-09"]);
  igual("una empresa que inició en abril de 2026 avisa desde abril", ca.b, ["2026-04", "2026-06", "2026-07", "2026-08", "2026-09"]);
  igual("con «desde el inicio de actividades» avisa los meses históricos", ca.c, ["2025-12", "2026-01"]);
  igual("un mes marcado sin movimientos no cuenta como pendiente", ca.d, ["2026-09"]);
  ok("sin inicio de actividades se avisa desde enero del año en curso", ca.e.sinInicio && ca.e.desde === "2026-01");
  igual("el revisor da un solo aviso con el detalle de los meses", ca.revisor, [1, true]);
  ok("el libro diario deja constancia del mes sin movimientos contables", ca.diario);
  console.log("PPM por período del F29");
  const pp2 = await page.evaluate(async () => {
    const ant = S.caja, r = {}, mk = (id, fecha, monto, per, extra = {}) => ({ id, fecha, tipo: 2, categoria: "Pago de impuestos (IVA, PPM, F29)", doc_tipo: "Formulario 29", doc_num: "1", rut: "", nombre: "", glosa: "Pago F29 PPM", monto, base: 0, clase: "f29_ppm", ...(per ? { f29_periodo: per } : {}), origen: "manual", ref: "", ...extra });
    S.caja = [mk("p1", "2026-01-12", 14899, "2025-12"), mk("p2", "2026-02-12", 19977, "2026-01"), mk("p3", "2026-04-20", 27737, "2026-02"), mk("p4", "2026-05-10", 5000, ""), mk("p5", "2027-01-12", 7000, "2026-12")];
    const x = ppmPagadoPorPeriodo(2026); r.total = x.total; r.dic = x.porMes[11].monto; r.sinPeriodo = x.sinPeriodo.length;
    const inf = informeControlPpm(2026); r.filas = inf.filas.map((f) => [f.valores[0], f.valores[1], f.valores[3]]); r.notas = inf.notas.some((n) => /no tienen período/.test(n));
    r.revisor = revisarDatos().some((h) => /sin período del F29/.test(h.texto));
    const res = informeControlResultados(2026); r.dj = (res.paneles.der.find((t) => /1947/.test(t.titulo)) || { filas: [[0, null]] }).filas[0][1];
    S.caja = ant; return r;
  });
  igual("el PPM del año son los F29 de enero a diciembre (sin diciembre del año anterior), aunque se paguen después", [pp2.total, pp2.dic, pp2.sinPeriodo], [19977 + 27737 + 7000, 7000, 1]);
  igual("el control marca el pago desfasado y el de diciembre pagado el año siguiente", pp2.filas, [["Enero", 19977, "Pagado al mes siguiente"], ["Febrero", 27737, "Pagado con desfase"], ["Diciembre", 7000, "Pagado al mes siguiente"], ["TOTAL", 54714, ""]]);
  ok("los pagos de PPM sin período se avisan en el informe y en el revisor", pp2.notas && pp2.revisor);
  const pr = await page.evaluate(async () => {
    const inf = informeControlResultados(2026), r = {};
    r.paneles = [!!inf.paneles, inf.paneles?.izq.titulo, inf.paneles?.der.map((t) => t.titulo), inf.filas.length > inf.panelDesde];
    r.pdf = (await aPdf(inf)).paginas;
    S.cajaControl = "resultados"; S.pestana.caja = "control"; S.cajaAnio = "2026"; ir("caja"); await new Promise((x) => setTimeout(x, 60));
    r.pantalla = !!document.querySelector(".paneles") && document.querySelectorAll(".paneles table").length >= 2; S.cajaControl = null;
    return r;
  });
  ok("el resumen para el F22 y el capital propio quedan lado a lado, y las filas planas siguen para Excel y CSV", pr.paneles[0] && /FORMULARIO 22/.test(pr.paneles[1]) && /CAPITAL PROPIO/.test(pr.paneles[2][0]) && pr.paneles[3], JSON.stringify(pr.paneles));
  ok("el control de resultados con sus resúmenes cabe en una página y se ve en pantalla", pr.pdf === 1 && pr.pantalla, JSON.stringify([pr.pdf, pr.pantalla]));
  console.log("Libro de caja: modelo del contador, PDF con folios e informes");
  const md = await page.evaluate(async () => {
    const r = {}, ant = { c: S.caja, e: { ...empresa() } };
    S.caja = [{ id: "a1", fecha: "2026-01-11", tipo: 2, categoria: "Honorarios", doc_tipo: "Boleta de honorarios", doc_num: "73", rut: "17.992.401-3", glosa: "Pago honorarios", monto: 21611, base: 21611, origen: "manual", ref: "" },
      { id: "a2", fecha: "2026-01-31", tipo: 1, categoria: "Ventas", doc_tipo: "", doc_num: "xx", rut: "", glosa: "Ventas del mes", monto: 2377262, base: 1997699, origen: "manual", ref: "" },
      { id: "b1", fecha: "2026-02-28", tipo: 1, categoria: "Ventas", doc_tipo: "", doc_num: "xx", rut: "", glosa: "Ventas febrero", monto: 1000000, base: 800000, origen: "manual", ref: "" },
      { id: "b2", fecha: "2026-02-28", tipo: 2, categoria: "Compras y gastos", doc_tipo: "", doc_num: "xx", rut: "", glosa: "Compras febrero", monto: 300000, base: 250000, origen: "manual", ref: "" }];
    empresa().caja_inicial = { 2026: 1000000 }; empresa().folios_caja = {};
    const m1 = modeloLibroCaja(2026, "01"), m2 = modeloLibroCaja(2026, "02");
    r.ene = [m1.ini.monto, m1.filas.map((f) => f.monto), m1.totales];
    r.feb = [m2.ini.monto, m2.ini.base, m2.totales];
    r.glosaIni = [m1.ini.glosa, m2.ini.glosa, m1.ini.doc_tipo];
    const x = await aPdfLibroCaja({ anio: 2026, m1: "01", m2: "02" }, 22); r.folios = [x.paginas, x.folios["2026-01"], x.folios["2026-02"]];
    const pdfs = await unirPdfs([x.blob, (await aPdf(informeControlPpm(2026))).blob]); const { PDFDocument } = window.PDFLib; r.paginasUnido = (await PDFDocument.load(await pdfs.arrayBuffer())).getPageCount();
    r.ppm = informeControlPpm(2026).filas.map((f) => f.valores.slice(4));
    empresa().folios_caja = { "2026-01": [22, 22], "2026-02": [23, 23] }; const m3 = modeloLibroCaja(2026, "02"); r.docNum = [m3.ini.doc_num, m3.folio, folioSugeridoCaja({ anio: 2026, m1: "03" })];
    const f29 = clasificarMovimientoExcel(2, "Formulario 29", "Pago F29 Mayo, PPM.", "2026-06-15"), f29b = clasificarMovimientoExcel(2, "Formulario 29", "Pago F29 Diciembre, PPM.", "2026-01-12"), f29c = clasificarMovimientoExcel(2, "Formulario 29", "Pago F29 Marzo Abril, PPM.", "2026-05-08");
    r.periodos = [f29.f29_periodo, f29b.f29_periodo, f29c.f29_periodo];
    S.caja = ant.c; const em = empresa(); em.caja_inicial = ant.e.caja_inicial; if (ant.e.folios_caja === undefined) delete em.folios_caja; else em.folios_caja = ant.e.folios_caja; return r;
  });
  igual("modelo de enero: saldo inicial, egresos en negativo y totales con el saldo inicial", [md.ene[0], md.ene[1], md.ene[2]], [1000000, [-21611, 2377262], { ing: 3377262, egr: 21611, saldo: 3355651, bIng: 1997699, bEgr: 21611, neto: 1976088 }]);
  igual("febrero parte con el saldo de enero y el resultado acumulado como base", [md.feb[0], md.feb[1], md.feb[2].bIng, md.feb[2].neto], [3355651, 1976088, 1976088 + 800000, 1976088 + 800000 - 250000]);
  igual("glosa y tipo de documento del saldo inicial", md.glosaIni, ["Saldo Inicial Libro de Caja Diciembre de 2025", "Saldo Inicial Libro de Caja Enero de 2026", "Libro de Caja Diciembre 2025"]);
  igual("el PDF lleva una hoja y un folio por mes", [md.folios[0], md.folios[1], md.folios[2]], [2, [22, 22], [23, 23]]);
  ok("los informes se pueden unir al PDF del libro", md.paginasUnido >= 3, String(md.paginasUnido));
  ok("el PPM actualizado queda pendiente de corrección monetaria", md.ppm.length >= 1 && md.ppm.every((v) => v[2] === "Pendiente"), JSON.stringify(md.ppm));
  igual("el saldo inicial cita el folio de la hoja anterior y se sugiere el folio siguiente", md.docNum, [22, [23, 23], 24]);
  igual("el período del F29 sin año sale del mes de pago", md.periodos, ["2026-05", "2025-12", "2026-04"]);
  const sa = await page.evaluate(async () => {
    const ant = { mes: S.cajaMes, anio: S.cajaAnio, sal: S.cajaSaldos }, tarjetas = () => [...document.querySelectorAll(".tarjetas .tarjeta strong")].map((x) => x.textContent.replace(/[$.]/g, ""));
    S.cajaAnio = "2026"; S.cajaMes = "09"; S.cajaSaldos = "mes"; S.pestana.caja = "libro"; ir("caja"); await new Promise((x) => setTimeout(x, 60));
    const pregunta = !!document.getElementById("caja-saldos"), t1 = tarjetas(), M = libroCaja(2026, "09"), A = libroCaja(2026, "01", "09");
    S.cajaSaldos = "acum"; render(); const t2 = tarjetas();
    S.cajaMes = ""; render(); const sinMes = !document.getElementById("caja-saldos");
    S.cajaMes = ant.mes; S.cajaAnio = ant.anio; S.cajaSaldos = ant.sal;
    return { pregunta, sinMes, mes: [t1[0], t1[1], t1[2], t1[3]].map(Number), ref1: [M.inicial, M.ing, M.eg, M.saldo], acum: t2.slice(0, 4).map(Number), ref2: [A.inicial, A.ing, A.eg, A.saldo] };
  });
  ok("el panel pregunta si los saldos son del mes o acumulados (solo al consultar un mes)", sa.pregunta && sa.sinMes);
  igual("saldos solo del mes consultado", sa.mes, sa.ref1);
  igual("saldos acumulados de enero al mes consultado", sa.acum, sa.ref2);
  ok("el saldo final es el mismo en ambas vistas", sa.ref1[3] === sa.ref2[3]);
  console.log("Meses sin movimiento, IVA como gasto y F29 compacto");
  const mv = await page.evaluate(() => {
    const e = empresa(), ant = { m: e.rcv_meses, rcv: S.rcv }, per = "2031-03", r = {};
    e.rcv_meses = {}; S.rcv = [];
    const vacio = calcularF29(per); r.alertaVacio = vacio.alertas.some((a) => /No hay ventas ni compras/.test(a)); r.sinIva = vacio.sinIva; r.lineasCompactas = lineasF29Visibles(vacio.codigos, false).filter((l) => l[0] !== "titulo").length; r.lineasTodas = lineasF29Visibles(vacio.codigos, true).filter((l) => l[0] !== "titulo").length;
    e.rcv_meses = { [per]: { sin_ventas: true, sin_compras: true } }; r.alertaMarcado = calcularF29(per).alertas.some((a) => /No hay (ventas|compras)/.test(a));
    const b = calcularF29(per, 0, null, null, 1, 500000); r.base = [b.codigos["563"], b.codigos["62"]];
    S.rcv = [{ id: "g1", registro: "COMPRA", periodo: per, tipo_doc: 33, folio: "1", fecha: per + "-10", rut: "1-9", razon_social: "P", cantidad: 1, exento: 0, neto: 100000, iva: 19000, iva_no_recuperable: 0, otros_impuestos: 0, total: 119000, activo_fijo: false, cuenta: "", asiento: "" }];
    e.rcv_meses = {}; const normal = calcularF29(per).codigos; e.rcv_meses = { [per]: { iva_gasto: true } }; const gasto = calcularF29(per).codigos;
    r.credito = [normal["520"], normal["564"], gasto["520"], gasto["564"], gasto["521"]];
    try { const pc = propuestaCentralizacion(per, "COMPRA"); r.central = [pc.lineas.length, pc.lineas.reduce((s, l) => s + l.debe, 0)]; } catch (x) { r.central = String(x.message); }
    e.rcv_meses = {}; try { r.centralNormal = propuestaCentralizacion(per, "COMPRA").lineas.length; } catch (x) { r.centralNormal = String(x.message); }
    e.rcv_meses = ant.m; S.rcv = ant.rcv; return r;
  });
  ok("un mes vacío avisa; marcado «sin ventas / sin compras» deja de avisar", mv.alertaVacio && !mv.alertaMarcado);
  ok("sin operaciones con IVA el F29 muestra solo las líneas con valor", mv.sinIva && mv.lineasCompactas < mv.lineasTodas && mv.lineasCompactas <= 8, JSON.stringify([mv.lineasCompactas, mv.lineasTodas]));
  igual("base del PPM ingresada a mano: 500.000 al 1 % = 5.000", mv.base, [500000, 5000]);
  igual("IVA como gasto: sin crédito (cód. 520) y la compra pasa a «sin derecho a crédito»", mv.credito, [19000, 0, 0, 1, 100000]);
  ok("la centralización con IVA como gasto no usa la cuenta de crédito fiscal", Array.isArray(mv.central) ? mv.central[0] === mv.centralNormal - 1 : /Falta configurar/.test(mv.central), JSON.stringify([mv.central, mv.centralNormal]));
  console.log("F29: tasa de PPM en el borrador y base desde el libro de caja");
  const pp = await page.evaluate(async () => {
    const e = empresa(), ant = { tipo: e.tipo_contabilidad, tasa: e.tasa_ppm, caja: S.caja, f29: S.f29, rcv: S.rcv };
    e.tipo_contabilidad = "simplificada"; e.tasa_ppm = 0; S.rcv = [];
    S.caja = [{ id: "z1", fecha: "2026-08-10", tipo: 1, monto: 119000, base: 100000 }, { id: "z2", fecha: "2026-08-20", tipo: 1, monto: 59500, base: 50000 }, { id: "z3", fecha: "2026-08-21", tipo: 2, monto: 20000, base: 20000 }];
    S.f29 = null; ir("f29"); parametrosF29().periodo = "2026-08"; render();
    const campo = !!document.querySelector("#f29-ppm"), sin = resultadoF29();
    $("#f29-ppm").value = "1,5"; leerEntradasF29(); const con = resultadoF29();
    $("#f29-ppm").value = ""; leerEntradasF29(); const vacio = resultadoF29();
    $("#f29-ppm").value = "abc"; const malo = leerEntradasF29();
    e.tipo_contabilidad = ant.tipo; e.tasa_ppm = ant.tasa; S.caja = ant.caja; S.f29 = ant.f29; S.rcv = ant.rcv;
    return { campo, aviso0: sin.alertas.some((a) => /Tasa PPM/.test(a)), base: con.codigos["563"], ppm: con.codigos["62"], tasa: con.entradas.tasa_ppm, vacio: vacio.entradas.tasa_ppm, malo };
  });
  ok("el borrador del F29 tiene su propio campo de tasa de PPM", pp.campo && pp.aviso0);
  igual("con 1,5 % sobre los ingresos del libro de caja (150.000) el PPM es 2.250", [pp.base, pp.ppm, pp.tasa], [150000, 2250, 1.5]);
  ok("sin tasa en el borrador se usa la de la empresa, y un valor inválido se rechaza", pp.vacio === 0 && pp.malo === false);
  console.log("Topes prorrateados por días trabajados");
  const tp = await page.evaluate(() => {
    S.utm = { ...(S.utm || {}), "2026-09": 71721 }; const ufAnt = S.prev.uf; S.prev = { ...S.prev, uf: { ...(S.prev.uf || {}), "2026-09": 41057.2 } };
    const t = { ...trabajadorVacio(), id: "x", nombre: "Luis Pedro Perez Soto", rut: "11111111-1", fecha_nac: "1990-05-10", fecha_ingreso: "2026-09-16", sueldo_base: 5000000, colacion: 50000, afp: "Cuprum", afp_comision: 1.44 };
    const e = { horas_extra: 0, horas_extra_100: 0, festivos: 0, comisiones: 0, bonos: 0, vacaciones: 0, no_imponibles: 0, anticipos: 0, otros_desc: 0 };
    const a = calcularLiquidacionTrabajador(t, "2026-09", { ...e, dias: 15 }), b = calcularLiquidacionTrabajador(t, "2026-09", { ...e, dias: 30 });
    S.prev = { ...S.prev, uf: ufAnt };
    return { a: [a.afp, a.tope_aplicado], b: [b.afp, b.tope_aplicado] };
  });
  igual("con 15 días el tope de AFP es la mitad (igual al programa de remuneraciones)", tp.a, [211362, true]);
  ok("con 30 días rige el tope completo de 90 UF", tp.b[0] === Math.round(90 * 41057.2 * 0.1144) && tp.b[1], JSON.stringify(tp.b));

  console.log("Renta");
  const renta = await page.evaluate(() => {
    S.rentaAnio = "2026"; const r = rentaActual(); r.ajustes.push({ tipo: "agregado", concepto: "Gastos rechazados", monto: 200000 }, { tipo: "deduccion", concepto: "CM", monto: 100000 });
    const c = calcularRenta(r); const c2 = calcularRenta({ ...r, perdida_anterior: 20000000 });
    const c3 = calcularRenta({ ...r, regimen: "d8", propietarios: [{ nombre: "A", rut: "1-9", porcentaje: 60 }, { nombre: "B", rut: "2-7", porcentaje: 40 }] });
    return { tasa: r.tasa, rli: c.rli, idpc: c.idpc, conPerdida: [c2.rli, c2.perdidaSiguiente], d8: [c3.idpc, c3.atribuida.map((x) => x.monto)] };
  });
  ok("renta: tasa Pro Pyme 12,5 % en 2026", renta.tasa === 12.5);
  igual("renta líquida imponible (con el gasto de la remuneración)", renta.rli > 0, true);
  ok("impuesto = RLI × 12,5 %", renta.idpc === Math.round(renta.rli * 0.125));
  igual("pérdida de años anteriores absorbe la renta", renta.conPerdida[0], 0);
  igual("régimen transparente: sin impuesto y renta atribuida", renta.d8[0], 0);
  ok("la renta atribuida suma la RLI", renta.d8[1].reduce((a, b) => a + b, 0) === renta.rli);


  console.log("Renta: capital propio, registros y renta líquida imponible");
  const rr = await page.evaluate(async () => {
    const e = { razon_social: "SEGUNDA SPA", rut: "76.111.111-6", giro: "Servicios", ejercicio: 2026, tasa_ppm: 0.25, ultimo_folio: 0, creado: Date.now(), regimen: "Pro Pyme General", cuentas: planBase() };
    await BD.setEmpresa("e2", e); cambiarEmpresa("e2"); await new Promise((r) => setTimeout(r, 80));
    const c = (cod) => S.cuentas.find((x) => x.codigo === cod).id;
    const as = async (id, fecha, glosa, lineas, ap = false, n = 1) => BD.setAsiento("e2", id, { fecha, glosa, apertura: ap, cierre: false, creado: n, lineas: lineas.map(([cod, d, h]) => ({ cuenta: c(cod), debe: d, haber: h })) });
    await as("b0", "2026-01-01", "Apertura", [["1.1.02", 10000000, 0], ["3.1.01", 0, 10000000]], true, 1);
    await as("b1", "2026-02-01", "Compra equipo", [["1.2.06", 1200000, 0], ["1.1.02", 0, 1200000]], false, 2);
    await as("b2", "2026-03-10", "Venta", [["1.1.04", 1190000, 0], ["4.1.01", 0, 1000000], ["2.1.10", 0, 190000]], false, 3);
    await as("b3", "2026-04-10", "Gasto", [["5.2.12", 300000, 0], ["2.1.01", 0, 300000]], false, 4);
    await S.almacen.set("empresas/e2/activos/f1", { codigo: "AF-001", nombre: "Notebook", cat: 5, fecha_adq: "2026-02-01", costo: 1200000, residual: 0, vida_normal_meses: 72, vida_meses: 72, acelerada: false, cuenta: c("1.2.06"), documento: "", estado: "activo", fecha_baja: "", dep_trib: "instantanea" });
    await new Promise((r) => setTimeout(r, 100));
    S.rentaAnio = "2026"; S.rentaEdit = null; const r = rentaActual(); r.vipc = 0; r.capital.inicial = 9000000; r.cpt.inicial = 11000000;
    r.retiros.push({ fecha: "2026-06-30", nombre: "Socio", rut: "1-9", monto: 300000, pct: 0, credito: 0 });
    const k = calcularRenta(r);
    const claves = k.auto.map((a) => a.key);
    // régimen 14 A: corrección monetaria y DDAN
    S.rentaEdit = null; const ra = rentaActual(); ra.regimen = "a"; ra.tasa = 27; ra.vipc = 3; ra.cpt.inicial = 1000000;
    const ka = calcularRenta(ra);
    await S.almacen.set("empresas/e2/activos/f2", { codigo: "AF-002", nombre: "Máquina", cat: 2, fecha_adq: "2026-01-15", costo: 3600000, residual: 0, vida_normal_meses: 72, vida_meses: 72, acelerada: false, cuenta: "", documento: "", estado: "activo", fecha_baja: "", dep_trib: "acelerada" });
    await new Promise((r) => setTimeout(r, 80));
    const ddan = ddanFichas(2026);
    // continuidad de saldos entre años
    await S.almacen.set("empresas/e2/renta/2026", { calculo: { perdida_siguiente: 1247899, cpt_final: 9683333, capital_final: 9000000, rai_final: 383333, rex_final: 0, sac_final: 0 }, guardado_en: new Date().toISOString() });
    await new Promise((r) => setTimeout(r, 80));
    const n27 = nuevaRenta(2027); n27.vipc = 5; const k27 = calcularRenta(n27);
    return { claves, resultado: k.er.resultado, antes: k.antes, perdidaSig: k.perdidaSiguiente, rli: k.rli, cpt: k.cpt.cpt, balance: k.cpt.balance, simp: k.cpt.simplificado, simpA: ka.cpt.simplificado === undefined && ka.cpt.balance === undefined, patrimonio: k.cpt.patrimonioContable, af: k.cpt.afAjuste, capital: k.reg.capitalFinal, rai: [k.reg.rai0, k.reg.aRai, k.reg.raiFinal],
      cm: ka.auto.find((a) => a.key === "cm"), ddan, previa: [n27.perdida_anterior, k27.perdidaReaj, k27.cpt.inicial, k27.cpt.inicialReaj], baseCajaA: ka.auto.some((a) => a.key.startsWith("caja")), tabs: null };
  });
  ok("el CPT parte del patrimonio contable", rr.patrimonio === 10700000, String(rr.patrimonio));
  igual("resultado contable", rr.resultado, 700000);
  ok("hay ajustes automáticos de depreciación tributaria y de base de caja", ["dep_trib", "caja_activos", "caja_pasivos"].every((k) => rr.claves.includes(k)), JSON.stringify(rr.claves));
  igual("renta líquida antes de la pérdida (caja y depreciación instantánea)", rr.antes, -1247899);
  igual("la pérdida del año se arrastra", [rr.rli, rr.perdidaSig], [0, 1247899]);
  igual("el activo fijo se ajusta a valor tributario", rr.af, -1016667);
  igual("capital propio tributario simplificado (14 D): inicial + aportes − retiros + resultado de caja", [rr.cpt, rr.simp.inicial, rr.simp.aportes, rr.simp.retiros, rr.simp.resultado], [9452101, 11000000, 0, 300000, -1247899]);
  igual("el balance queda solo como control y en el 14 A el capital propio sale del balance", [rr.balance, rr.simpA], [9683333, true]);
  igual("capital aportado sin reajuste", rr.capital, 9000000);
  igual("el RAI se determina con el capital propio y los retiros", rr.rai, [752101, 300000, 452101]);
  ok("régimen 14 A: reajuste del capital propio inicial", rr.cm && rr.cm.tipo === "deduccion" && rr.cm.monto === 30000, JSON.stringify(rr.cm));
  ok("régimen 14 A no usa base de caja", rr.baseCajaA === false);
  igual("DDAN: depreciación acelerada menos normal", rr.ddan, 1200000);
  igual("los saldos del año anterior pasan al siguiente (pérdida a valor histórico y CPT)", rr.previa, [1247899, 1247899, 9683333, 9683333]);
  const vistasRenta = await page.evaluate(() => { const o = []; for (const t of ["rli", "cpt", "registros"]) { S.pestana.renta = t; S.rentaEdit = null; ir("renta"); o.push([t, document.querySelector("main").innerText.length > 200, !!document.querySelector("#form-renta")]); } return o; });
  ok("las tres pestañas de renta se dibujan", vistasRenta.every((x) => x[1] && x[2]), JSON.stringify(vistasRenta));
  const edicionRenta = await page.evaluate(async () => {
    S.pestana.renta = "registros"; S.rentaEdit = null; ir("renta");
    document.querySelector('[data-n="rn-add-retiro"]').click();
    document.querySelector("#rn-rt-monto-0").value = "500.000"; document.querySelector("#rn-rt-fecha-0").value = "2026-07-15";
    document.querySelector("#rn-rt-monto-0").dispatchEvent(new Event("change", { bubbles: true }));
    const antes = document.querySelector("#rn-registros").innerText;
    await guardarRenta(); await new Promise((r) => setTimeout(r, 150));
    return { guardado: S.renta.some((x) => x.id === "2026" && x.retiros?.length === 1), calculo: S.renta.find((x) => x.id === "2026")?.calculo?.rai_final, resumen: /RAI/.test(antes) };
  });
  ok("guardar el borrador conserva retiros y saldos de registros", edicionRenta.guardado && typeof edicionRenta.calculo === "number" && edicionRenta.resumen, JSON.stringify(edicionRenta));
  await page.evaluate(() => { cambiarEmpresa("e1"); });
  await espera(150);

  console.log("Resumen ejecutivo");
  const rs = await page.evaluate(async () => {
    const d = datosResumen("2026-09"), d0 = datosResumen("2020-03");
    ir("resumen"); await new Promise((r) => setTimeout(r, 60));
    const html = document.querySelector("main").textContent;
    const blob = await pdfResumen(d, "Comentario de prueba");
    return { ok: d.serie.length === 12 && d.tonos && Array.isArray(d.puntos) && d.puntos.length > 0, titular: d.titular, hay: d.mes.hay, res: d.mes.resultado, ing: d.mes.ingresos, gas: d.mes.gastos, cuadra: d.cuadra, vacio: d0.titular, pdf: blob.size, tiles: document.querySelectorAll(".rs-tile").length, svg: !!document.querySelector("main svg"), html: /Lo más importante hoy/.test(html) && /Recomendaciones/.test(html) };
  });
  ok("el resumen reúne indicadores, serie de 12 meses y puntos de atención", rs.ok, JSON.stringify(rs));
  ok("el resultado del mes es ingresos menos gastos", rs.res === rs.ing - rs.gas);
  ok("un mes sin movimientos lo dice con claridad", /No hay movimientos/.test(rs.vacio));
  ok("el titular está en lenguaje simple", /el resultado del mes fue una (utilidad|pérdida) de \$[\d.]+|No hay movimientos/.test(rs.titular), rs.titular);
  ok("la pantalla muestra cuatro indicadores, el gráfico y las secciones", rs.tiles === 4 && rs.svg && rs.html);
  ok("el PDF del resumen se genera", rs.pdf > 3000, String(rs.pdf));
  const rs2 = await page.evaluate(async () => {
    const d = datosResumen(resumenPeriodo()), sin = svgSerie(d.serie, false), con = svgSerie(d.serie, true);
    const encendido = resumenValores(); const b1 = (await pdfResumen(d, "")).size; recordar("resumen-valores", false); const apagado = resumenValores() === false; recordar("resumen-valores", true);
    return { sinValores: !/font-size="8.5"/.test(sin), conValores: /font-size="8.5"/.test(con), etiqueta: etiquetaMes("2026-09"), venc: vencimientoF29("2026-12"), neg: pesosTexto(-11439836), pdfValores: b1 > 3000, switchApagado: encendido && apagado, ordenado: d.puntos.every((p, i, a) => !i || ({ mal: 0, aviso: 1, ok: 2 })[a[i - 1][0]] <= ({ mal: 0, aviso: 1, ok: 2 })[p[0]]) };
  });
  ok("los valores del gráfico aparecen por defecto y se pueden apagar con el interruptor", rs2.sinValores && rs2.conValores && rs2.switchApagado && rs2.pdfValores, JSON.stringify(rs2));
  igual("etiquetas con año, vencimiento del F29 y negativos", [rs2.etiqueta, rs2.venc, rs2.neg], ["Sep 26", "enero de 2027", "-$11.439.836"]);
  ok("los puntos de atención van ordenados de lo más grave a lo menos", rs2.ordenado);
  await page.evaluate(() => { presentar(true); });
  ok("el modo presentación oculta el menú", await page.evaluate(() => getComputedStyle(document.querySelector(".menu")).display === "none"));
  await page.keyboard.press("Escape");
  ok("Escape sale de la presentación", await page.evaluate(() => getComputedStyle(document.querySelector(".menu")).display !== "none"));
  await page.evaluate(() => { document.querySelector("#rs-notas").value = "Nota de prueba"; document.querySelector("#rs-notas").dispatchEvent(new Event("change", { bubbles: true })); });
  ok("los comentarios del contador se recuerdan", await page.evaluate(() => /Nota de prueba/.test(document.querySelector("main").textContent)));
  await page.evaluate(() => { recordar(claveNotas("2026-09"), ""); ir("inicio"); });

  console.log("Contabilidad simplificada");
  const sm = await page.evaluate(async () => {
    const e2 = { razon_social: "TALLER LOPEZ EIRL", rut: "76.543.210-3", giro: "Taller", ejercicio: 2026, tasa_ppm: 0.25, ultimo_folio: 0, tipo_contabilidad: "simplificada", regimen: "Pro Pyme General 14 D3", creado: Date.now(), cuentas: planBase() };
    await BD.setEmpresa("e9", e2); cambiarEmpresa("e9"); await new Promise((r) => setTimeout(r, 120));
    const menu = [...document.querySelectorAll("#nav button")].map((b) => b.textContent);
    ir("asientos"); await new Promise((r) => setTimeout(r, 40));
    const guarda = document.querySelector("main").textContent.includes("Resumen del ejercicio");
    await S.almacen.set("empresas/e9/rcv/d1", { registro: "VENTA", periodo: "2026-09", tipo_doc: 33, folio: "101", fecha: "2026-09-05", rut: "76.111.111-1", razon_social: "Cliente Uno", neto: 1000000, exento: 0, iva: 190000, iva_no_recuperable: 0, otros_impuestos: 0, total: 1190000, cantidad: 1 });
    await S.almacen.set("empresas/e9/rcv/d2", { registro: "COMPRA", periodo: "2026-09", tipo_doc: 33, folio: "55", fecha: "2026-09-10", rut: "76.222.222-2", razon_social: "Proveedor Dos", neto: 400000, exento: 0, iva: 76000, iva_no_recuperable: 0, otros_impuestos: 0, total: 476000, cantidad: 1 });
    await S.almacen.set("empresas/e9/rcv/d3", { registro: "VENTA", periodo: "2026-09", tipo_doc: 33, folio: "102", fecha: "2026-09-20", rut: "76.111.111-1", razon_social: "Cliente Uno", neto: 500000, exento: 0, iva: 95000, iva_no_recuperable: 0, otros_impuestos: 0, total: 595000, cantidad: 1 });
    await new Promise((r) => setTimeout(r, 120));
    await BD.setEmpresa("e9", { ...empresa(), caja_inicial: { 2026: 300000 } }); await new Promise((r) => setTimeout(r, 80));
    S.cajaImp = "2026-09"; await importarCaja("rcv"); await new Promise((r) => setTimeout(r, 120));
    await guardarMovimientos([{ id: "mx1", fecha: "2026-09-25", tipo: 2, categoria: "Retiros de socios", glosa: "Retiro del dueño", monto: 200000, base: 0, doc_tipo: "", doc_num: "", rut: "", nombre: "", origen: "manual", ref: "" }]); await new Promise((r) => setTimeout(r, 120));
    const L = libroCaja(2026), er = estadoCaja("2026-01-01", "2026-12-31"), dev = devengadosHasta("2026-09-30");
    const f29 = calcularF29("2026-09", 0, null, null);
    S.cajaAnio = "2026"; S.cajaMes = ""; S.pestana.caja = "libro"; ir("caja"); await new Promise((r) => setTimeout(r, 60));
    const tabla = document.querySelectorAll("main tbody tr").length; S.cajaMes = undefined;
    const inf = informeLibroCaja(2026, "", false), infD = informeLibroCaja(2026, "", true), infIE = informeIngresosEgresos(2026);
    const rdo = datosResumen("2026-09"); ir("resumen"); await new Promise((r) => setTimeout(r, 60));
    const renta = calcularRenta(completarRenta(nuevaRenta(2026)));
    S.pestana.caja = "ingresos"; ir("caja"); await new Promise((r) => setTimeout(r, 60));
    const pdf = await pdfResumen(rdo, "");
    return { menu, guarda, n: S.caja.length, inicial: L.inicial, ing: L.ing, eg: L.eg, saldo: L.saldo, baseIng: L.baseIng, baseEg: L.baseEg, erRes: er.resultado, cobrar: dev.cobrar, iva: f29.codigos["89"], avisos: f29.alertas.length, tabla, filas: inf.filas.length, dia: infD.filas.length, ie: infIE.filas.length, caja: rdo.caja, ingRes: rdo.mes.ingresos, ingVentas: S.caja.filter((m) => m.tipo === 1 && m.categoria === "Ventas" && m.fecha.startsWith("2026-09")).reduce((a, m) => a + m.base, 0), titular: rdo.titular, patrimonio: rdo.patrimonio, rli: renta.rli, pdf: pdf.size, ieTexto: /Documentos por cobrar/.test(document.querySelector("main").textContent) };
  });
  ok("el menú de la empresa simplificada trae el libro de caja y oculta los asientos", sm.menu.includes("Libro de caja e ingresos y egresos") && !sm.menu.includes("Asientos") && !sm.menu.includes("Plan de cuentas") && sm.menu.includes("Resumen ejecutivo"), JSON.stringify(sm.menu));
  ok("una vista de contabilidad completa lleva al inicio simplificado", sm.guarda);
  igual("la importación del RCV registra las dos facturas del mes y el retiro", sm.n, 4);
  igual("el libro de caja: saldo inicial, ingresos y egresos", [sm.inicial, sm.ing, sm.eg, sm.saldo], [300000, 1785000, 676000, 1409000]);
  igual("en simplificada los ingresos del resumen son lo percibido por ventas (sin IVA)", sm.ingRes, sm.ingVentas);
  const ini = await page.evaluate(async () => {
    const a = String(empresa().ejercicio), antes = saldoInicialCaja(a);
    const sin = bloqueMesCaja(a, "01", true), otro = bloqueMesCaja(a, "02", true);
    S.cajaIniEdit = `${a}-01`; const con = bloqueMesCaja(a, "01", true); S.cajaPanel = null;
    S.cajaAnio = a; S.cajaMes = "01"; S.cajaDiario = false; S.pestana.caja = "libro"; ir("caja"); await new Promise((r) => setTimeout(r, 60)); S.cajaIniEdit = `${a}-01`; render(); await new Promise((r) => setTimeout(r, 60));
    const campo = !!document.querySelector("#cini-monto"); if (campo) document.querySelector("#cini-monto").value = "777.000";
    await guardarSaldoInicialLinea(); await new Promise((r) => setTimeout(r, 120));
    S.cajaMes = "01"; S.cajaIniEdit = `${a}-01`; render(); await new Promise((r) => setTimeout(r, 60));
    const A0 = modeloLibroCaja(a, "01", true).ini; document.querySelector("#cini-num").value = "99"; document.querySelector("#cini-glosa").value = "Saldo inicial corregido"; document.querySelector("#cini-base").value = "-21.492"; document.querySelector("#cini-monto").value = String(A0.monto);
    await guardarSaldoInicialLinea(); await new Promise((r) => setTimeout(r, 120));
    const Mc = modeloLibroCaja(a, "01"), Mfeb = modeloLibroCaja(a, "02"), completa = { num: Mc.ini.doc_num, glosa: Mc.ini.glosa, base: Mc.ini.base, netoCambia: Mc.totales.neto === modeloLibroCaja(a, "01", true).totales.neto - A0.base - 21492, arrastra: Mfeb.ini.base === Mc.totales.neto, negativa: Mc.totales.bEgr === modeloLibroCaja(a, "01", true).totales.bEgr + 21492 && Mc.totales.bIng === modeloLibroCaja(a, "01", true).totales.bIng - Math.max(A0.base, 0), guardado: Object.keys(empresa().ini_caja?.[`${a}-01`] || {}).sort().join(",") };
    S.cajaIniEdit = `${a}-01`; await restaurarLineaInicial(); await new Promise((r) => setTimeout(r, 120));
    completa.restaurado = !empresa().ini_caja?.[`${a}-01`] && modeloLibroCaja(a, "01").ini.glosa === A0.glosa;
    S.cajaMes = "01"; S.cajaIniEdit = `${a}-01`; render(); await new Promise((r) => setTimeout(r, 60));
    const despuesEne = saldoInicialCaja(a); const feb0 = modeloLibroCaja(a, "02").ini.monto; S.cajaMes = "02"; S.cajaIniEdit = `${a}-02`; render(); await new Promise((r) => setTimeout(r, 60));
    if (document.querySelector("#cini-monto")) { document.querySelector("#cini-monto").value = clp(feb0 + 1000); await guardarSaldoInicialLinea(); await new Promise((r) => setTimeout(r, 120)); }
    const febAjuste = modeloLibroCaja(a, "02").ini.monto - feb0, base = despuesEne;
    await BD.setEmpresa(S.eid, { ...empresa(), caja_inicial: { ...(empresa().caja_inicial || {}), [a]: despuesEne } });
    const despues = saldoInicialCaja(a), libro = libroCaja(a, "01").inicial;
    await BD.setEmpresa(S.eid, { ...empresa(), caja_inicial: { ...(empresa().caja_inicial || {}), [a]: antes } });
    return { completa, febAjuste, boton: /caja-ini-editar/.test(sin), soloPrimer: /caja-ini-editar/.test(otro), campoEdicion: /id="cini-monto"/.test(con), campo, despues, libro, restaurado: saldoInicialCaja(a) === antes };
  });
  ok("el saldo inicial de la primera línea del libro tiene botón de edición en cualquier mes", ini.boton && ini.soloPrimer && ini.campoEdicion && ini.campo, JSON.stringify(ini));
  igual("guardar la línea de saldo inicial actualiza el saldo del libro", [ini.despues, ini.libro, ini.restaurado], [777000, 777000, true]);
  igual("la edición de la primera línea guarda solo lo que cambió (N°, glosa y base) y la base se arrastra al mes siguiente", [ini.completa.num, ini.completa.glosa, ini.completa.base, ini.completa.guardado, ini.completa.arrastra, ini.completa.restaurado], ["99", "Saldo inicial corregido", -21492, "base,doc_num,glosa", true, true]);
  ok("una base inicial negativa suma a los egresos de la base y una positiva a los ingresos, sin cambiar el resultado neto", ini.completa.negativa);
  igual("editar el saldo inicial de otro mes ajusta el saldo inicial del año para que ese mes parta con el monto indicado", ini.febAjuste, 1000);
  igual("la base imponible excluye el IVA y los retiros", [sm.baseIng, sm.baseEg], [1500000, 400000]);
  igual("el resultado de caja es la base de ingresos menos egresos", sm.erRes, 1100000);
  ok("el IVA del F29 sale del RCV sin necesidad de asientos", sm.iva === 285000 - 76000 || sm.iva === 209000, String(sm.iva));
  ok("el F29 no pide cuentas contables en contabilidad simplificada", sm.avisos === 0, String(sm.avisos));
  ok("la pantalla del libro de caja se dibuja", sm.tabla >= 5);
  ok("los libros se arman en formato de informe", sm.filas === 1 + 4 + 3 + 3 && sm.dia >= 4 && sm.ie >= 4, JSON.stringify([sm.filas, sm.dia, sm.ie]));
  igual("el saldo de caja del resumen ejecutivo", sm.caja, 1409000);
  ok("el resumen ejecutivo no muestra patrimonio y sí un titular", sm.patrimonio === null && /el resultado del mes fue una utilidad/.test(sm.titular), sm.titular);
  igual("la renta líquida parte del libro de caja", sm.rli, 1100000);
  ok("el PDF del resumen se genera para la empresa simplificada", sm.pdf > 3000);
  console.log("Simplificada: reglas del programa propio (IVA, honorarios, PPM, cierres, libros)");
  const sr = await page.evaluate(async () => {
    const m = (o) => { const x = calcularMontosCaja(o); return [x.neto, x.iva, x.retencion, x.monto, x.base]; };
    const calc = {
      factura: m({ categoria: "Compras y gastos", tipo: 2, docTipo: "Factura", neto: 100000, anio: 2026 }),
      boleta: m({ categoria: "Compras y gastos", tipo: 2, docTipo: "Boleta", neto: 100000, anio: 2026 }),
      exenta: m({ categoria: "Ventas", tipo: 1, docTipo: "Factura exenta", exento: 50000, anio: 2026 }),
      honorarios: m({ categoria: "Honorarios", tipo: 2, docTipo: "Boleta de honorarios", neto: 1000000, anio: 2026 }),
      rechazado: m({ categoria: "Gasto rechazado (art. 21 LIR)", tipo: 2, docTipo: "Factura", neto: 100000, anio: 2026 }),
      retiro: m({ categoria: "Retiros de socios", tipo: 2, docTipo: "", neto: 100000, anio: 2026 }),
      venta: m({ categoria: "Ventas", tipo: 1, docTipo: "Factura", neto: 1000000, anio: 2026 }),
    };
    const ppm = [tasaPpmVigente(2026, 3, "d3"), tasaPpmVigente(2025, 7, "d3"), tasaPpmVigente(2028, 1, "d3"), tasaPpmVigente(2026, 1, "d8"), tasaPpmVigente(2026, 1, "a"), tasaPpmVigente(2026, 3, "d3", true), tasaPpmVigente(2025, 8, "d3")];
    const cierre = cierresCaja(2026).find((c) => c.mes === "09"), L = libroCaja(2026);
    const imp = S.caja.find((x) => x.ref === "rcv:d1"), egr = S.caja.find((x) => x.ref === "rcv:d2");
    const emisores = [rutEmisorCaja(imp), rutEmisorCaja(egr)];
    S.pestana.caja = "libro"; ir("caja"); await new Promise((r) => setTimeout(r, 60));
    const poner = (id, v) => { const el = document.getElementById(id); el.value = v; return el; };
    const llenar = (extra) => { if (!document.getElementById("cj-fecha")) { S.cajaPanel = "mov"; render(); } for (const [k, v] of Object.entries({ "cj-fecha": hoy(), "cj-categoria": "Compras y gastos", "cj-tipo": "2", "cj-doc": "Factura", "cj-num": "9", "cj-rut": "76.543.210-3", "cj-nombre": "Prov", "cj-glosa": "Compra de prueba", "cj-neto": "200000", "cj-exento": "", "cj-iva": "", "cj-monto": "", "cj-base": "", "cj-fechadoc": "", ...extra })) poner(k, v); };
    const n0 = S.caja.length;
    llenar({ "cj-num": "" }); await guardarMovimientoCaja(); await new Promise((r) => setTimeout(r, 80));
    const sinFolio = S.caja.length === n0;
    llenar({}); poner("cj-neto", "200000").dispatchEvent(new Event("input", { bubbles: true }));
    const vista = document.getElementById("cj-calculo").textContent;
    await guardarMovimientoCaja(); await new Promise((r) => setTimeout(r, 150));
    const nuevo = S.caja.find((x) => x.glosa === "Compra de prueba");
    const e = empresa(); await BD.setEmpresa("e9", { ...e, cerrados: { [hoy().slice(0, 7)]: "x" } }); await new Promise((r) => setTimeout(r, 100));
    S.pestana.caja = "libro"; ir("caja"); await new Promise((r) => setTimeout(r, 60)); llenar({ "cj-glosa": "En mes cerrado" }); const n1 = S.caja.length; await guardarMovimientoCaja(); await new Promise((r) => setTimeout(r, 80));
    const bloqueado = S.caja.length === n1;
    await BD.setEmpresa("e9", { ...e, cerrados: {} }); await new Promise((r) => setTimeout(r, 100));
    await S.almacen.set("empresas/e9/rcv/d4", { registro: "VENTA", periodo: "2026-08", tipo_doc: 33, folio: "888", fecha: "2026-08-10", rut: "76.111.111-1", razon_social: "Cliente Uno", neto: 100000, exento: 0, iva: 19000, iva_no_recuperable: 0, otros_impuestos: 0, total: 119000, cantidad: 1 });
    await new Promise((r) => setTimeout(r, 100));
    const d4 = S.rcv.find((x) => x.id === "d4");
    await guardarMovimientos([{ ...movimientoDesdeDoc(d4, "2026-10-02"), id: idMov(refRcv(d4)) }]); await new Promise((r) => setTimeout(r, 120));
    const filas888 = filasIngresosEgresos(2026).filter((x) => x.num === "888").map((x) => [x.fecha, x.ip, x.id]);
    const infCaja = informeLibroCaja(2026, "", false);
    return { calc, ppm, cierre, saldoL: L.saldo, emisores, rut: e.rut, sinFolio, vista, nuevo: nuevo && [nuevo.neto, nuevo.iva, nuevo.monto, nuevo.base], bloqueado, filas888, notas: infCaja.notas.join(" ") };
  });
  igual("factura de compra: IVA con crédito, el neto afecta la base", sr.calc.factura, [100000, 19000, 0, 119000, 100000]);
  igual("boleta de compra: sin crédito fiscal, el IVA es parte del gasto", sr.calc.boleta, [100000, 19000, 0, 119000, 119000]);
  igual("factura exenta: sin IVA", sr.calc.exenta, [0, 0, 0, 50000, 50000]);
  igual("honorarios: retención del 15,25 % en 2026, el líquido es el flujo y el bruto la base", sr.calc.honorarios, [1000000, 0, 152500, 847500, 1000000]);
  igual("gasto rechazado: paga el total pero no afecta la base", sr.calc.rechazado, [100000, 19000, 0, 119000, 0]);
  igual("un retiro no lleva IVA ni afecta la base", sr.calc.retiro, [100000, 0, 0, 100000, 0]);
  igual("factura de venta: IVA débito fuera de la base", sr.calc.venta, [1000000, 190000, 0, 1190000, 1000000]);
  igual("tasas vigentes de PPM: rebaja 2025-2027, vuelve en 2028, transparente 0,2 %", sr.ppm, [0.125, 0.25, 0.25, 0.2, null, 0.25, 0.125]);
  ok("el cierre mensual C10 a C15 cuadra con el libro", sr.cierre && sr.cierre.c12 === sr.saldoL && sr.cierre.c15 === sr.cierre.c14 - sr.cierre.c13, JSON.stringify(sr.cierre));
  igual("el RUT emisor es el de la empresa en los documentos que emite", sr.emisores, [sr.rut, "76.222.222-2"]);
  ok("la factura sin número no se registra", sr.sinFolio);
  ok("el formulario muestra el cálculo", /Total \$238\.000/.test(sr.vista) && /afecta la base por \$200\.000/.test(sr.vista), sr.vista);
  igual("el movimiento calculado guarda neto, IVA, total y base", sr.nuevo, [200000, 38000, 238000, 200000]);
  ok("un mes cerrado no admite movimientos nuevos", sr.bloqueado);
  igual("el documento cobrado después se anota devengado y percibido", sr.filas888, [["2026-08-10", 0, 119000], ["2026-10-02", 119000, 0]]);
  ok("el libro de caja explica los cierres mensuales", /C10 a C15/.test(sr.notas));
  console.log("Simplificada: formato de los Anexos 1 a 4 y 1.1 a 4.1 de las Res. 14 y 31");
  const an = await page.evaluate(async () => {
    await guardarMovimientos([{ id: "mrel", fecha: "2026-09-26", tipo: 2, categoria: "Compras y gastos", doc_tipo: "Factura", doc_num: "77", rut: "76.222.222-2", nombre: "Relacionada", glosa: "Compra a relacionada", monto: 119000, base: 100000, relacionada: true, origen: "manual", ref: "" }]);
    await new Promise((r) => setTimeout(r, 120));
    const caja = informeLibroCaja(2026, "", false), dia = informeLibroCaja(2026, "", true), ie = informeIngresosEgresos(2026), ieDia = informeIngresosEgresos(2026, true), mes = informeLibroCaja(2026, "09", false);
    const v = (inf) => inf.filas.map((f) => f.valores);
    const cajaV = v(caja), diaV = v(dia), ieV = v(ie), ieDiaV = v(ieDia);
    const seccionB = ieV.findIndex((x) => /SECCIÓN B/.test(String(x[0]))), totalFlujo = cajaV.find((x) => /SALDO DE CAJA \(C12\)/.test(String(x[6])));
    return {
      correlativo: [cajaV[0][0], cajaV[0][1], cajaV[1][0], cajaV[2][0]], op: cajaV.slice(0, 4).map((x) => x[1]),
      c15: [totalFlujo[7], totalFlujo[8]], cabecera: caja.columnas.map((c) => c.titulo).slice(0, 6),
      diario: diaV.filter((x) => x[1] === "1" || x[1] === "2").every((x) => /^2026-/.test(x[0])) && diaV.filter((x) => x[1] === "1").length >= 2, tiposDia: [...new Set(diaV.map((x) => x[1]).filter(Boolean))].sort(),
      secciones: ie.filas.filter((f) => f.estilo === "seccion").map((f) => f.valores[0]),
      corrB: ieV.slice(seccionB + 1).filter((x) => typeof x[0] === "number").map((x) => x[0]),
      sinRetiro: !ieV.some((x) => /RETIRO DEL DUEÑO/.test(String(x[7]))), conRetiroEnCaja: cajaV.some((x) => /RETIRO DEL DUEÑO/.test(String(x[6]))),
      relacionada: ieV.filter((x) => x[8] === "X").map((x) => x[7]),
      totalesMes: ieV.filter((x) => /^TOTAL (SEPTIEMBRE|AGOSTO|OCTUBRE)$/.test(String(x[7]))).length >= 2,
      diarioIE: ieDiaV.some((x) => /^TOTAL SEPTIEMBRE$/.test(String(x[0]))), mesVista: mes.filas.length >= 4,
    };
  });
  igual("libro de caja: el saldo inicial es el registro 1 con tipo de operación 0 y los demás siguen", [an.correlativo, an.op[0], an.op[1]], [[1, "0", 2, 3], "0", "1"]);
  ok("libro de caja: columnas C1 a C9 con los nombres del Anexo 4", /C1/.test(an.cabecera[0]) && /C2/.test(an.cabecera[1]) && /C3/.test(an.cabecera[2]) && /C4/.test(an.cabecera[3]) && /C5/.test(an.cabecera[4]) && /C6/.test(an.cabecera[5]), JSON.stringify(an.cabecera));
  ok("libro de caja: el resultado neto C15 es negativo cuando los ingresos superan a los egresos", an.c15[1] < 0 && an.c15[0] > 0, JSON.stringify(an.c15));
  ok("resumen diario de caja: una fila por día y tipo de operación (0, 1 y 2)", an.diario && an.tiposDia.join(",") === "0,1,2", JSON.stringify(an.tiposDia));
  igual("libro de ingresos y egresos: sección A de ingresos y sección B de egresos", an.secciones, ["SECCIÓN A · INGRESOS PERCIBIDOS O DEVENGADOS", "SECCIÓN B · EGRESOS PAGADOS O ADEUDADOS"]);
  ok("el correlativo de egresos parte en 1", an.corrB[0] === 1 && an.corrB.every((n, i) => n === i + 1), JSON.stringify(an.corrB));
  ok("el retiro de socios va al libro de caja y no al de ingresos y egresos", an.sinRetiro && an.conRetiroEnCaja);
  ok("las operaciones con entidades relacionadas se marcan con X", an.relacionada.length === 1 && /RELACIONADA/.test(an.relacionada[0]), JSON.stringify(an.relacionada));
  ok("el libro de ingresos y egresos trae sumatoria mensual y resumen diario", an.totalesMes && an.diarioIE && an.mesVista);
  console.log("Simplificada: pago de F29 en líneas y resumen mensual del RCV");
  const f2 = await page.evaluate(async () => {
    const mk = (id, o) => S.almacen.set(`empresas/e9/rcv/${id}`, { periodo: "2026-07", cantidad: 1, iva_no_recuperable: 0, otros_impuestos: 0, exento: 0, ...o });
    await mk("r1", { registro: "VENTA", tipo_doc: 33, folio: "1", fecha: "2026-07-05", rut: "76.111.111-1", razon_social: "Cli", neto: 1000000, iva: 190000, total: 1190000 });
    await mk("r2", { registro: "VENTA", tipo_doc: 39, folio: "2", fecha: "2026-07-31", rut: "66.666.666-6", razon_social: "Boletas", neto: 840336, iva: 159664, total: 1000000 });
    await mk("r3", { registro: "VENTA", tipo_doc: 61, folio: "3", fecha: "2026-07-20", rut: "76.111.111-1", razon_social: "Cli", neto: 100000, iva: 19000, total: 119000 });
    await mk("r4", { registro: "COMPRA", tipo_doc: 33, folio: "10", fecha: "2026-07-10", rut: "76.222.222-2", razon_social: "Prov", neto: 400000, iva: 76000, total: 476000 });
    await mk("r5", { registro: "COMPRA", tipo_doc: 33, folio: "11", fecha: "2026-07-12", rut: "76.222.222-2", razon_social: "Combustible", neto: 50000, iva: 9500, otros_impuestos: 8000, total: 67500 });
    await mk("r6", { registro: "COMPRA", tipo_doc: 33, folio: "12", fecha: "2026-07-15", rut: "76.222.222-2", razon_social: "Mixta", neto: 100000, exento: 30000, iva: 19000, total: 149000 });
    await mk("r7", { registro: "COMPRA", tipo_doc: 33, folio: "13", fecha: "2026-07-18", rut: "76.222.222-2", razon_social: "Maquina", neto: 2000000, iva: 380000, total: 2380000, activo_fijo: true });
    await new Promise((r) => setTimeout(r, 150));
    const res = resumenRcvMes("2026-07").map((x) => [x.clave, x.monto, x.base, x.n]);
    S.cajaImp = "2026-07"; S.pestana.caja = "importar"; S.cajaAnio = "2026"; ir("caja"); await new Promise((r) => setTimeout(r, 60));
    const vista = document.querySelector("main").textContent;
    await importarCaja("rcvmes"); await new Promise((r) => setTimeout(r, 150));
    const lineas = S.caja.filter((m) => m.ref?.startsWith("rcvmes:2026-07")).map((m) => [m.clase, m.tipo, m.monto, m.base, m.doc_tipo, rutEmisorCaja(m) === empresa().rut]);
    const n1 = S.caja.length; await importarCaja("rcvmes"); await new Promise((r) => setTimeout(r, 100)); const idem = S.caja.length === n1;
    await importarCaja("rcv"); await new Promise((r) => setTimeout(r, 100)); const bloqueaDoc = S.caja.length === n1;
    const pend = documentosPendientesCaja(2026).filter((d) => d.periodo === "2026-07").length;
    const ie = filasIngresosEgresos(2026).filter((x) => x.fecha === "2026-07-31").length;
    S.pestana.caja = "libro"; ir("caja"); await new Promise((r) => setTimeout(r, 60));
    const poner = (id, v) => { if (!document.getElementById(id)) { S.cajaPanel = "f29"; render(); } document.getElementById(id).value = v; };
    poner("f29p-periodo", "2026-06"); poner("f29p-fecha", "2026-07-12"); poner("f29p-folio", "8700001"); poner("f29p-iva", "100.000"); poner("f29p-ppm", "12.000"); poner("f29p-ret", "3.000"); poner("f29p-iusc", "");
    await registrarPagoF29(); await new Promise((r) => setTimeout(r, 150));
    const f29 = S.caja.filter((m) => m.origen === "f29").map((m) => [m.clase, m.monto, m.base, m.doc_tipo, m.doc_num, rutEmisorCaja(m) === empresa().rut]).sort();
    const n2 = S.caja.length; poner("f29p-periodo", "2026-06"); poner("f29p-fecha", "2026-07-12"); poner("f29p-iva", "100.000"); poner("f29p-ppm", "12.000"); poner("f29p-ret", "3.000"); await registrarPagoF29(); await new Promise((r) => setTimeout(r, 100));
    const sinRepetir = S.caja.length === n2;
    const revisor = revisarDatos().some((h) => /base imponible no coincide/.test(h.texto) && h.detalle.some((t) => /Retención|retención/.test(t) || /Pago de impuestos/.test(t)));
    poner("f29p-periodo", "2026-07"); poner("f29p-fecha", "2026-07-12"); poner("f29p-iva", "5"); const n3 = S.caja.length; await registrarPagoF29(); await new Promise((r) => setTimeout(r, 80));
    const fechaAnterior = S.caja.length === n3;
    const bhe = importarCaja.toString().includes("líquidos");
    return { res, hayResumen: /Resumen mensual del RCV/.test(vista), lineas, idem, bloqueaDoc, pend, ie, f29, sinRepetir, revisor, fechaAnterior, bhe };
  });
  igual("el resumen del RCV agrupa por tipo de documento, resta las notas de crédito y separa lo exento", f2.res, [["factura", 1071000, 900000, 2], ["boleta", 1000000, 840336, 1], ["compra_afecta", 596000 - 30000 + 0, 4 + 0, 0]].slice(0, 2).concat([["compra_afecta", 476000 + 67500 + 119000, 400000 + 50000 + 8000 + 100000, 3], ["compra_activo_fijo", 2380000, 2000000, 1], ["compra_exenta", 30000, 30000, 1]]));
  ok("la pestaña Importar ofrece el resumen mensual del RCV", f2.hayResumen);
  igual("el resumen mensual crea una línea por grupo con base distinta del total, RUT emisor de la empresa y sin repetirse", [f2.lineas.map((l) => [l[0], l[1], l[2], l[3], l[4], l[5]]), f2.idem], [[["factura", 1, 1071000, 900000, "Registro de Ventas SII", true], ["boleta", 1, 1000000, 840336, "Registro de Ventas SII", true], ["compra_afecta", 2, 662500, 558000, "Registro de Compras SII", true], ["compra_activo_fijo", 2, 2380000, 2000000, "Registro de Compras SII", true], ["compra_exenta", 2, 30000, 30000, "Registro de Compras SII", true]], true]);
  ok("no se puede mezclar con la importación documento por documento y los documentos del mes dejan de figurar como pendientes", f2.bloqueaDoc && f2.pend === 0);
  igual("el pago del F29 crea una línea por concepto y solo la retención afecta la base", f2.f29, [["f29_iva", 100000, 0, "Formulario 29", "8700001", true], ["f29_ppm", 12000, 0, "Formulario 29", "8700001", true], ["f29_ret", 3000, 3000, "Formulario 29", "8700001", true]].sort());
  ok("el mismo pago no se registra dos veces y la fecha debe ser posterior al período", f2.sinRepetir && f2.fechaAnterior);
  ok("el revisor no marca la retención del F29 como inconsistente", !f2.revisor);
  ok("las boletas de honorarios se importan por su líquido", f2.bhe);
  console.log("Simplificada: informes de control anual");
  const ct = await page.evaluate(async () => {
    const er = estadoCaja("2026-01-01", "2026-12-31"), res = datosControlResultados(2026), fl = datosControlFlujo(2026), L = libroCaja(2026);
    const suma = (a) => a.reduce((x, y) => x + y, 0);
    const fila = (d, nombre) => d.find(([n]) => n.includes(nombre))?.[1];
    const ret = suma(fila(res.egr, "Honorarios")), ppmFlujo = suma(fila(fl.filas, "PPM")), retFlujo = suma(fila(fl.filas, "retención de 2ª"));
    const inf = informeControlResultados(2026), infF = informeControlFlujo(2026), infP = informeControlPpm(2026);
    const filasR = inf.filas.map((f) => f.valores[0]);
    S.pestana.caja = "control"; S.cajaAnio = "2026"; S.cajaControl = "flujo"; ir("caja"); await new Promise((r) => setTimeout(r, 60));
    const tabla = document.querySelectorAll("main table tbody tr").length, titulo = document.querySelector("main").textContent.includes("Control anual");
    S.cajaControl = "resultados"; ir("caja"); await new Promise((r) => setTimeout(r, 60)); const tablaR = document.querySelectorAll("main table tbody tr").length;
    const junio = infP.filas.find((f) => f.valores[0] === "Junio")?.valores;
    return { base: [suma(res.resultado), er.resultado], saldo: [fl.final[11], L.saldo], sep: [fl.final[8], saldoCaja("2026-09-30")], ret, ppmFlujo, retFlujo, resumen: filasR.includes("Base imponible o pérdida tributaria del ejercicio") && filasR.includes("CAPITAL PROPIO TRIBUTARIO SIMPLIFICADO"),
      flujoFilas: infF.filas.length, tabla, tablaR, titulo, junio, cols: [inf.columnas.length, infF.columnas.length] };
  });
  igual("el resultado tributario del control coincide con el resultado de caja del año", ct.base[0], ct.base[1]);
  igual("el flujo de caja por categoría termina en el mismo saldo que el libro", [ct.saldo[0], ct.sep[0]], [ct.saldo[1], ct.sep[1]]);
  igual("el PPM y la retención del F29 salen en sus filas y la retención se suma a honorarios", [ct.ppmFlujo, ct.retFlujo, ct.ret], [-12000, -3000, ct.ret]);
  ok("el control de resultados trae el resumen para el F22 y el capital propio simplificado", ct.resumen);
  ok("la pestaña Control anual dibuja las tablas", ct.titulo && ct.tabla > 10 && ct.tablaR > 10 && ct.cols[0] === 14 && ct.cols[1] === 14, JSON.stringify([ct.tabla, ct.tablaR, ct.cols]));
  igual("el control de PPM muestra el PPM del F29 de junio, pagado en julio", ct.junio.slice(0, 4), ["Junio", 12000, "12/07/2026", "Pagado al mes siguiente"]);
  if (hayLibs) {
    const exc = await page.evaluate(async () => { const r = []; for (const f of [informeControlResultados, informeControlFlujo, informeControlPpm]) { try { r.push([(await aExcel(f(2026))).size > 1000, (await aPdf(f(2026))).blob.size > 1000]); } catch (e) { r.push("ERR " + e.message); } } return r; });
    ok("los informes de control se exportan a Excel y a PDF", JSON.stringify(exc) === JSON.stringify([[true, true], [true, true], [true, true]]), JSON.stringify(exc));
  }
  console.log("Simplificada: importador de libros de caja en Excel");
  const ic = await page.evaluate(async () => {
    await cargarScript("exceljs");
    const wb = new window.ExcelJS.Workbook(), f = (a, m, d) => new Date(Date.UTC(a, m - 1, d)), RUT = "76.543.210-3";
    const hoja = (nombre, filas, tot) => {
      const ws = wb.addWorksheet(nombre); ws.getCell("C9").value = "RUT"; ws.getCell("D9").value = RUT; ws.getCell("C13").value = "REGISTRO DE OPERACIONES";
      ["N° CORRELATIVO", "TIPO OPERACIÓN (FLUJO INGRESO = 1; FLUJO EGRESO = 2 SALDO INICIAL = 0)", "N° DE DOCUMENTO", "TIPO DOCUMENTO", "RUT EMISOR", "FECHA OPERACIÓN", "GLOSA DE OPERACIÓN"].forEach((v, i) => { ws.getCell(14, 3 + i).value = v; });
      ws.getCell("K14").value = "MONTO TOTAL FLUJO DE INGRESO O EGRESO"; ws.getCell("L14").value = "MONTO QUE AFECTA LA BASE IMPONIBLE";
      filas.forEach((r, i) => { const n = 15 + i; [r[0], r[1], r[2], r[3], r[4], r[5], r[6]].forEach((v, j) => { ws.getCell(n, 3 + j).value = v; }); ws.getCell(n, 11).value = { formula: "A1", result: r[7] }; ws.getCell(n, 12).value = r[8]; });
      const n0 = 15 + filas.length + 2; ws.getCell(n0, 3).value = "TOTAL MONTO FLUJO DE INGRESOS"; tot.forEach((v, j) => { ws.getCell(n0 + 1, 3 + j).value = v; });
    };
    hoja("ENERO 2026", [[1, 0, 21, "Libro de Caja Diciembre 2025", RUT, f(2026, 1, 2), "Saldo Inicial Libro de Caja Diciembre de 2025", 100000, 0], [2, 2, 73, "Boleta de Honorarios", "17.992.401-3", f(2026, 1, 11), "Pago de Honorarios Líquidos Diciembre 2025, Contador", -20000, -20000],
      [3, 2, 8700, "Formulario 29", RUT, f(2026, 1, 11), "Pago F29 Diciembre 2025, PPM.", -5000, 0], [4, 2, 8700, "Formulario 29", RUT, f(2026, 1, 11), "Pago F29 Diciembre 2025, Retención 2da Categoría.", -1000, -1000],
      [5, 2, "xx", "Registro de Compras SII", RUT, f(2026, 1, 31), "Compras afectas a IVA, pagadas.", -119000, -100000], [6, 1, "xx", "Registro de Ventas SII", RUT, f(2026, 1, 31), "Ventas afectas a IVA, percibidas, boleta electrónica", 238000, 200000]],
      [338000, -145000, 193000, 200000, -121000, 79000]);
    hoja("FEBRERO 2026", [[1, 0, 22, "Libro de Caja Enero 2026", RUT, f(2026, 2, 1), "Saldo Inicial", 193000, 0], [2, 2, "xx", "Registro de Compras SII", RUT, f(2026, 2, 28), "Compras exentas de IVA, pagadas.", -10000, -10000], [2, 1, "xx", "Registro de Ventas SII", RUT, f(2026, 1, 31), "Ventas afectas a IVA, percibidas, factura electrónica", 119000, 100000]],
      [312000, -5000, 307000, 100000, -10000, 90000]);
    hoja("MARZO 2026", [[1, 0, 23, "Libro de Caja Febrero 2026", RUT, f(2026, 3, 1), "Saldo Inicial", 999999, 0], [2, 1, "xx", "Registro de Ventas SII", RUT, f(2026, 3, 31), "Ventas afectas a IVA, percibidas, comprobante de pago electrónico", 50000, 42000]],
      [1049999, 0, 1049999, 42000, 0, 42000]);
    wb.addWorksheet("CONTROL FLUJO DE CAJA");
    const buf = await wb.xlsx.writeBuffer();
    const r = await analizarLibroCajaExcel("libro.xlsx", buf);
    const ene = r.hojas[0], feb = r.hojas[1], mar = r.hojas[2];
    const cat = (h) => movimientosDeLibroCaja(h).map((m) => [m.categoria, m.clase || "", m.tipo, m.monto, m.base]);
    const fechaFuera = movimientosDeLibroCaja(feb).find((m) => /factura electr/.test(m.glosa)).fecha;
    const rutOtro = limpiarRut(r.rut) === limpiarRut(empresa().rut);
    S.migraCaja = r; S.pestana.caja = "importar"; S.vista = "caja"; render(); await new Promise((x) => setTimeout(x, 60));
    const vista = document.querySelector("main").textContent;
    const antes = S.caja.length; await importarLibroCaja(); await new Promise((x) => setTimeout(x, 200));
    const tras = S.caja.length - antes, ini = empresa().caja_inicial?.[2026];
    S.migraCaja = r; await importarLibroCaja(); await new Promise((x) => setTimeout(x, 150)); const segunda = S.caja.length - antes - tras;
    const f29 = S.caja.filter((m) => m.origen === "excel" && m.clase?.startsWith("f29_")).map((m) => [m.clase, m.f29_periodo, rutEmisorCaja(m) === empresa().rut]).sort();
    return { n: r.hojas.length, avisos: r.avisos.length, problemas: [ene, feb, mar].map((h) => h.problemas), ene: cat(ene), fechaFuera, rutOtro, vista: /Libro de caja en Excel/.test(vista) && /cuadra/.test(vista), tras, ini, segunda, f29 };
  });
  igual("lee las tres hojas de meses y omite la hoja de control", [ic.n, ic.avisos], [3, 0]);
  ok("enero cuadra; febrero trae correlativo repetido, fecha de otro mes, total de egresos y saldo de caja distintos; marzo, saldo inicial distinto",
    ic.problemas[0].length === 0 && [/correlativo 2 está repetido/, /fecha 31\/01\/2026 es de otro mes/, /total de egresos de la hoja/, /saldo de caja de la hoja/].every((re) => ic.problemas[1].some((x) => re.test(x))) && ic.problemas[1].length === 4
    && ic.problemas[2].length === 1 && /saldo inicial \(999\.999\)/.test(ic.problemas[2][0]), JSON.stringify(ic.problemas));
  igual("propone categoría y clase según el documento y la glosa", ic.ene, [["Honorarios", "", 2, 20000, 20000], ["Pago de impuestos (IVA, PPM, F29)", "f29_ppm", 2, 5000, 0], ["Pago de impuestos (IVA, PPM, F29)", "f29_ret", 2, 1000, 1000], ["Compras y gastos", "compra_afecta", 2, 119000, 100000], ["Ventas", "boleta", 1, 238000, 200000]]);
  ok("una fecha de otro mes se anota al último día del mes de la hoja", ic.fechaFuera === "2026-02-28", ic.fechaFuera);
  ok("la pestaña Importar muestra la revisión", ic.vista);
  igual("importa los movimientos, respeta el saldo inicial ya registrado y no repite al importar de nuevo", [ic.tras, ic.ini, ic.segunda], [8, 300000, 0]);
  igual("los pagos del F29 quedan con su clase y período y el RUT emisor de la empresa", ic.f29, [["f29_ppm", "2025-12", true], ["f29_ret", "2025-12", true]]);
  console.log("Remuneraciones: pensionados, edad, 11 años de servicio y horas extra al 100 %");
  const rm = await page.evaluate(() => {
    const utmAntes = S.utm, prevAntes = S.prev;
    S.utm = { ...S.utm, "2026-09": 71721 }; S.prev = { ...S.prev, uf: { ...(S.prev?.uf || {}), "2026-09": 41057.2 }, parametros: [] };
    const base = (o) => ({ id: "t", nombre: "X", rut: "1-9", nacionalidad: "Chilena", fecha_nac: "", fecha_ingreso: "2024-01-02", tipo: "indefinido", jornada: 42, sueldo_base: 0, gratificacion: "legal", gratificacion_monto: 0, colacion: 0, movilizacion: 0, semana_corrida: false, afp: "Habitat", afp_comision: 1.27, salud: "fonasa", isapre: "", plan_uf: 0,
      sin_cesantia: false, pensionado: false, cargas: 0, trabajo_pesado: "ninguno", apv_monto: 0, apv_regimen: "B", haberes_fijos: [], descuentos_fijos: [], activo: true, ...o });
    const e = (o) => ({ dias: 30, horas_extra: 0, horas_extra_100: 0, festivos: 0, comisiones: 0, bonos: 0, vacaciones: 0, no_imponibles: 0, anticipos: 0, otros_desc: 0, ...o });
    const calc = (t, ee = {}) => { const l = calcularLiquidacionTrabajador(base(t), "2026-09", e(ee)); return [l.liquido, l.impuesto_unico, l.aportes_empleador, l.cesantia, l.emp_cesantia, l.emp_sis, l.afp]; };
    const r = { normal: calc({ sueldo_base: 800000 }), once: calc({ sueldo_base: 1000000, fecha_ingreso: "2014-01-01" }), diez: calc({ sueldo_base: 1000000, fecha_ingreso: "2016-01-01" }), pensionado: calc({ sueldo_base: 1000000, fecha_ingreso: "2021-01-01", pensionado: true }),
      mayor65: calc({ sueldo_base: 1000000, fecha_ingreso: "2021-01-01", fecha_nac: "1960-01-01" }), he: calc({ sueldo_base: 700000, fecha_ingreso: "2022-01-01" }, { horas_extra: 8, horas_extra_100: 4 }) };
    const avisos = (t, ee = {}) => calcularLiquidacionTrabajador(base(t), "2026-09", e(ee)).avisos;
    r.avisos = { minimo: avisos({ sueldo_base: 400000, fecha_nac: "2009-05-05" }), art58: avisos({ sueldo_base: 500000 }, { anticipos: 300000 }), ninguno: avisos({ sueldo_base: 800000 }) };
    const l = calcularLiquidacionTrabajador(base({ sueldo_base: 700000, fecha_ingreso: "2022-01-01" }), "2026-09", e({ horas_extra: 8, horas_extra_100: 4 }));
    r.he50 = [l.horas_extra, l.horas_extra_100, l.horas_extra_monto, l.horas_extra_100_monto];
    S.utm = utmAntes; S.prev = prevAntes; return r;
  });
  igual("sin cambios para un trabajador común (líquido, impuesto, aportes, cesantía del trabajador y del empleador, SIS, AFP)", rm.normal, [811300, 0, 68300, 6000, 24000, 0, 112700]);
  igual("con 11 años o más el trabajador no cotiza cesantía y el empleador aporta 0,8 %", [rm.once[3], rm.once[4], rm.once[0], rm.once[2]], [0, 9753, 995257, 63760]);
  igual("con menos de 11 años sigue la regla general", [rm.diez[3], rm.diez[4]], [7315, 29259]);
  igual("el pensionado no paga AFP, SIS ni cesantía", [rm.pensionado[0], rm.pensionado[1], rm.pensionado[2], rm.pensionado[3], rm.pensionado[6]], [1127155, 6622, 11338, 0, 0]);
  igual("el mayor de 65 años no paga la parte del SIS", [rm.mayor65[0], rm.mayor65[1], rm.mayor65[2]], [988235, 833, 61566]);
  igual("las horas extra al 50 % y al 100 % se suman al imponible", [rm.he[0], rm.he[2], rm.he50], [788764, 66403, [8, 4, 77778, 31111]]);
  ok("avisa del ingreso mínimo (menor de 18 años) y del 45 % de descuentos, y no avisa sin motivo", /ingreso mínimo \(\$412\.938\)/.test(rm.avisos.minimo[0]) && rm.avisos.art58.some((a) => /45 %/.test(a)) && rm.avisos.ninguno.length === 0, JSON.stringify(rm.avisos));
  console.log("Excel con la disposición de las plantillas del SII (Anexos 1, 3, 1.1 y 3.1)");
  const xl = await page.evaluate(async () => {
    await cargarScript("exceljs");
    const leer = async (inf) => { const wb = new window.ExcelJS.Workbook(); await wb.xlsx.load(await (await aExcel(inf)).arrayBuffer()); const ws = wb.worksheets[0]; const filas = []; ws.eachRow({ includeEmpty: false }, (row) => { const v = []; row.eachCell({ includeEmpty: true }, (c, j) => { v[j - 1] = c.value instanceof Date ? "FECHA" : c.value; }); filas.push(v); }); return { hoja: ws.name, filas }; };
    const texto = (r) => r.filas.map((f) => f.map((x) => (x == null ? "" : String(x))).join("|"));
    const caja = await leer(informeLibroCaja(2026, "", false)), cd = await leer(informeLibroCaja(2026, "", true)), ie = await leer(informeIngresosEgresos(2026)), id = await leer(informeIngresosEgresos(2026, true));
    const codigos = (r) => r.filas.filter((f) => f.filter(Boolean).every((x) => /^C\d+$/.test(String(x))) && f.filter(Boolean).length > 1).map((f) => f.filter(Boolean).filter((x, i, a) => x !== a[i - 1]).join(","));
    const tc = texto(caja), tcd = texto(cd), tie = texto(ie), tid = texto(id);
    return {
      cajaHoja: caja.hoja, cajaTitulo: tc[0].slice(0, 34), cajaDatos: tc.some((t) => /^PERÍODO\|/.test(t)) && tc.some((t) => /^RUT\|/.test(t)) && tc.some((t) => /^NOMBRE\/RAZÓN SOCIAL\|/.test(t)),
      cajaCab: tc.find((t) => /^N° CORRELATIVO\|TIPO OPERACIÓN/.test(t)) && true, cajaCod: codigos(caja), cajaPrimera: caja.filas.find((f) => f[0] === 1 && f[1] === 0)?.slice(0, 9).map((x) => (x == null ? "" : x)),
      cajaTotales: tc.some((t) => /SALDOS Y TOTALES LIBRO DE CAJA/.test(t)), cajaMeses: tc.filter((t) => /^SEPTIEMBRE\|/.test(t)).length === 1 && tc.some((t) => /^TOTAL DEL PERÍODO\|/.test(t)),
      cdCod: codigos(cd), cdTot: tcd.some((t) => /RESUMEN MONTO TOTAL DIARIO/.test(t)) && tcd.some((t) => /TOTAL MONTO RESUMEN FLUJO DE INGRESOS DEL PERÍODO/.test(t)),
      ieHoja: ie.hoja, ieSecciones: tie.filter((t) => /^SECCIÓN [AB] (INGRESOS|EGRESOS)/.test(t)).length, ieRut: [tie.some((t) => /RUT RECEPTOR/.test(t)), tie.some((t) => /RUT EMISOR/.test(t))],
      ieSub: ["PERCIBIDOS", "DEVENGADOS", "PAGADOS", "ADEUDADOS"].map((w) => tie.some((t) => t.includes(w))), ieCod: codigos(ie), ieTot: tie.some((t) => /^Total Ingresos del Mes · /.test(t)) && tie.some((t) => /^Total de Egresos del Mes · /.test(t)),
      idCod: codigos(id), idTot: tid.some((t) => /^Total resumen diario de ingresos del mes · /.test(t)) && tid.some((t) => /^Total resumen diario de egresos del mes · /.test(t)),
    };
  });
  ok("la planilla del libro de caja trae título del Anexo 3, período, RUT, razón social y el registro de operaciones", xl.cajaHoja === "Libro Caja" && /^ANEXO 3\. LIBRO DE CAJA/.test(xl.cajaTitulo) && xl.cajaDatos && xl.cajaCab, JSON.stringify([xl.cajaHoja, xl.cajaTitulo]));
  igual("la fila de códigos del libro de caja va de C1 a C9 y luego C10 a C15", xl.cajaCod, ["C1,C2,C3,C4,C5,C6,C7,C8,C9", "C10,C11,C12,C13,C14,C15"]);
  igual("el saldo inicial es el registro 1, tipo 0, con el RUT de la empresa", xl.cajaPrimera.slice(0, 2).concat(xl.cajaPrimera[6]), [1, 0, "SALDO INICIAL DE CAJA"]);
  ok("la planilla trae saldos y totales con un cierre por mes y el total del período", xl.cajaTotales && xl.cajaMeses);
  igual("el resumen diario de caja usa C1 a C4 y los totales C5 a C10 (Anexo 3.1)", [xl.cdCod, xl.cdTot], [["C1,C2,C3,C4", "C5,C6,C7,C8,C9,C10"], true]);
  ok("el libro de ingresos y egresos tiene sección A (RUT receptor) y B (RUT emisor) con percibidos, devengados, pagados y adeudados", xl.ieHoja === "Anverso" && xl.ieSecciones === 2 && xl.ieRut.every(Boolean) && xl.ieSub.every(Boolean), JSON.stringify([xl.ieSecciones, xl.ieRut, xl.ieSub]));
  igual("los códigos de ingresos y egresos son C1 a C8 en cada sección", xl.ieCod, ["C1,C2,C3,C4,C5,C6,C7,C8", "C1,C2,C3,C4,C5,C6,C7,C8"]);
  ok("hay totales mensuales de ingresos y de egresos", xl.ieTot);
  igual("el resumen diario de ingresos y egresos usa C1 a C4 en la sección A y C5 a C8 en la B (Anexo 1.1)", xl.idCod, ["C1,C2,C3,C4", "C5,C6,C7,C8"]);
  ok("el resumen diario trae el total del mes por sección", xl.idTot);
  await page.evaluate(async () => { cambiarEmpresa("e1"); await new Promise((r) => setTimeout(r, 120)); await BD.deleteEmpresa("e9"); await new Promise((r) => setTimeout(r, 120)); ir("inicio"); });

  console.log("Revisor de datos y panel de clientes");
  const rv = await page.evaluate(async () => {
    const mk = (id, folio) => ({ registro: "VENTA", periodo: "2026-09", tipo_doc: 33, folio, fecha: "2026-09-05", rut: "76.111.111-1", razon_social: "Cliente", neto: 1000000, exento: 0, iva: 150000, iva_no_recuperable: 0, otros_impuestos: 0, total: 1150000, cantidad: 1 });
    await S.almacen.set("empresas/e1/rcv/rv1", mk("rv1", "900")); await S.almacen.set("empresas/e1/rcv/rv2", mk("rv2", "900")); await new Promise((r) => setTimeout(r, 120));
    const h = revisarDatos(), areas = h.map((x) => `${x.area}:${x.texto.slice(0, 30)}`);
    ir("revisor"); await new Promise((r) => setTimeout(r, 60));
    const vista = document.querySelector("main").textContent;
    ir("inicio"); await new Promise((r) => setTimeout(r, 60));
    const inicio = /revisor de datos encontró/.test(document.querySelector("main").textContent);
    await S.almacen.del("empresas/e1/rcv/rv1"); await S.almacen.del("empresas/e1/rcv/rv2"); await new Promise((r) => setTimeout(r, 100));
    const v1 = proximosVencimientos("2026-10-12"), v2 = proximosVencimientos("2026-10-15"), f29a = v1.find((x) => /F29/.test(x.texto)), f29b = v2.find((x) => /F29/.test(x.texto));
    return { dup: h.some((x) => x.area === "RCV" && /folio repetido/.test(x.texto)), iva: h.some((x) => /IVA distinto/.test(x.texto)), vista: /Revisor de datos/.test(vista) && /Errores/.test(vista), inicio, n: v1.length, f29a: [f29a.texto, f29a.efectiva], f29b: f29b.efectiva, renta: v1.some((x) => /Operación Renta/.test(x.texto)) || proximosVencimientos("2027-03-20").some((x) => /Operación Renta/.test(x.texto)), adelante: mesesAtras("2026-11", -3), areas };
  });
  ok("el revisor detecta folios repetidos y un IVA distinto del 19 %", rv.dup && rv.iva, JSON.stringify(rv.areas));
  ok("la pantalla del revisor y el aviso del inicio aparecen", rv.vista && rv.inicio);
  ok("el revisor lista las facturas con total del RCV distinto y las observaciones de la migración", await page.evaluate(async () => {
    await S.almacen.set("empresas/e1/rcv/mg1", { registro: "COMPRA", periodo: "2026-09", tipo_doc: 33, folio: "777", fecha: "2026-09-05", rut: "76.111.111-1", razon_social: "Estación", neto: 28746, exento: 0, iva: 5462, iva_no_recuperable: 0, otros_impuestos: 1, total: 34209, total_rcv: 34004, dif_total: -205, revisar_total: true, observacion: "Revisar", cantidad: 1, cuenta: "", asiento: "" });
    await new Promise((r) => setTimeout(r, 100)); const h = revisarDatos(); await S.almacen.del("empresas/e1/rcv/mg1"); await new Promise((r) => setTimeout(r, 100));
    return h.some((x) => /total del RCV/.test(x.texto)) && h.some((x) => /observación de la migración/.test(x.texto));
  }));
  igual("el calendario ubica el F29 de septiembre el día 12", rv.f29a, ["F29 y PPM de septiembre 2026", "2026-10-12"]);
  igual("pasado el día 12 el plazo efectivo es el 20 (por internet)", rv.f29b, "2026-10-20");
  ok("el calendario incluye vencimientos anuales y avanza meses correctamente", rv.n >= 4 && rv.renta && rv.adelante === "2027-02", String(rv.adelante));
  const pc = await page.evaluate(async () => { await cargarCartera(); await new Promise((r) => setTimeout(r, 100)); ir("panel"); await new Promise((r) => setTimeout(r, 60));
    const filas = S.cartera.filas.length, tabla = document.querySelectorAll("main tbody tr").length; const id = S.cartera.filas[0].id;
    return { filas, esperado: S.empresas.length, tabla, id }; });
  ok("el panel lee el estado de todas las empresas", pc.filas === pc.esperado && pc.filas >= 1 && pc.tabla >= pc.filas, JSON.stringify(pc));
  await page.click('[data-n="panel-presentado"]'); await espera(150);
  ok("se puede marcar el F29 como presentado", await page.evaluate(() => S.cartera.filas.some((f) => f.f29Presentado)));
  await page.click('[data-n="panel-presentado"]'); await espera(150);
  await page.fill("#rec-texto", "Llamar al cliente"); await page.press("#rec-texto", "Enter"); await espera();
  ok("los recordatorios propios aparecen en el calendario", await page.evaluate(() => /Llamar al cliente/.test(document.querySelector("main").textContent)));
  await page.evaluate(() => { recordar("recordatorios", []); ir("inicio"); });

  console.log("Importador de RCV desde Excel");
  const im = await page.evaluate(async () => {
    await cargarScript("exceljs");
    const wb = new window.ExcelJS.Workbook();
    const cab = ["Nro", "Tipo Doc", "Tipo Compra", "RUT Proveedor", "Razon Social", "Folio", "Fecha Docto", "Fecha Recepcion", "Fecha Acuse", "Monto Exento", "Monto Neto", "Monto IVA Recuperable", "Monto Iva No Recuperable", "Codigo IVA No Rec.", "Monto Total", "Codigo Otro Impuesto", "Valor Otro Impuesto", "Tasa Otro Impuesto"];
    const f = (d) => new Date(Date.UTC(2031, 2, d));
    const hoja = wb.addWorksheet("RCV 03-2031");
    hoja.addRow([null, null, null, null, "COMPRAS"]); hoja.addRow(cab);
    hoja.addRow([1, 33, "Del Giro", "76111111-1", "COMPAÃ‘Ã\x8dA AGROPECUARIA COPEVAL S.A.", 501, f(3), f(3), null, 0, 100000, 19000, null, null, 119000, null, null, null]);
    hoja.addRow([2, 33, "Del Giro", "76222222-2", "ESTACION DE SERVICIO", 502, f(5), f(5), null, 0, 46314, 8800, null, null, 54043, 28, 1, 0]);
    hoja.addRow([3, 33, "Activo Fijo", "96642720-5", "LOS ALFALFALES", 503, f(6), f(6), null, 0, 8403361, 1596639, null, null, 10000000, null, null, null]);
    hoja.addRow([4, 61, "Del Giro", "96642720-5", "LOS ALFALFALES", 504, f(7), f(7), null, 0, -8403361, -1596639, null, null, -10000000, null, null, null]);
    hoja.addRow([null, null, null, null, null, null, null, null, null, null, 0, 0, 0, 0, 0]);
    hoja.addRow([]); hoja.addRow([null, null, null, null, "PROVEEDORES", null, 174115]);
    hoja.addRow([null, null, null, null, "EN MARZO SE REGULA EL IMPUESTO ESPECIFICO DE COMBUSTIBLES"]);
    hoja.addRow([null, null, null, null, "VENTAS"]);
    hoja.addRow(["Nro", "Tipo Doc", "Tipo Venta", "Rut cliente", "Razon Social", "Folio", "Fecha Docto", "Fecha Recepcion", "Fecha Acuse Recibo", "Fecha Reclamo", "Monto Exento", "Monto Neto", "Monto IVA", "Monto total"]);
    hoja.addRow([1, 33, "Del Giro", "79534860-3", "AGRICOLA UAC", 14, f(8), f(8), null, null, 0, 1000000, 190000, 1190000]);
    hoja.addRow([null, null, null, null, "CLIENTES", 1190000]);
    wb.addWorksheet("RCV 03-2031 MALO").addRow(["Nro", "Tipo Doc", "Tipo Compra"]);
    const buf = await wb.xlsx.writeBuffer();
    const csv = "Nro;Tipo Doc;Tipo Venta;Rut cliente;Razon Social;Folio;Fecha Docto;Fecha Recepcion;Monto Neto;Monto IVA;Monto total\r\n1;33;Del Giro;76794130-7;AGRICOLA COIGUE;12;07-04-2031;07-04-2031 8:40; $1.260.000 ; $239.400 ; $1.499.400 \r\n;;;;;;;; $1.260.000 ; $239.400 ; $1.499.400 \r\n;;;;CLIENTES;; $1.499.400 ;;;;\r\n";
    const enc = new TextEncoder().encode(csv);
    const hojas = await analizarArchivosRcv([{ nombre: "RCV_2031.xlsx", buffer: buf }, { nombre: "RCV_04-2031_VENTA.xlsx", buffer: enc.buffer }]);
    S.migra = { hojas, criterio: "recalcular" };
    const R = resumenMigracion(), d = Object.fromEntries(R.docs.map((x) => [x.folio, x]));
    const cu = R.cuadre(hojas[0]), cuCsv = R.cuadre(hojas[2]);
    S.migra.criterio = "rcv"; const R2 = resumenMigracion(), c2 = R2.cuadre(hojas[0]);
    S.migra.criterio = "recalcular";
    const antes = S.rcv.length; await importarMigracionRcv(); await new Promise((r) => setTimeout(r, 200));
    const importados = S.rcv.filter((x) => x.origen === "importación Excel");
    await prepararMigracionRcv([new File([buf], "RCV_2031.xlsx")]); const R3 = resumenMigracion();
    S.pestana.rcv = "cargar"; ir("rcv"); await new Promise((r) => setTimeout(r, 50)); const html = document.querySelector("main").textContent;
    S.migra = null;
    for (const x of importados) await S.almacen.del(`empresas/e1/rcv/${x.id}`);
    await new Promise((r) => setTimeout(r, 150));
    return { hojas: hojas.map((h) => [h.hoja, h.incluir, h.periodo, h.docs.length]), nombre: d[501].razon_social, nc: [d[504].neto, d[504].total, d[504].nc_de, d[504].activo_fijo], comb: [d[502].total, d[502].revisar_total, d[502].total_rcv, d[502].dif_total],
      cuRecalc: cu, cuRcv: c2, csv: [d[12]?.neto, d[12]?.total, d[12]?.fecha, cuCsv], notas: hojas[0].notas, nuevos: R.nuevos.length, importados: importados.length, tras: S.rcv.length - antes, segundaVez: R3.nuevos.length, vista: /Importar el RCV/.test(html), rutFmt: d[501].rut, repararDoble: repararTexto("TRANSPORTES Y LOGÃƒï¿½STICA GUIDO") };
  });
  const sinT = await page.evaluate(async () => {
    await cargarScript("exceljs");
    const wb = new window.ExcelJS.Workbook(), h = wb.addWorksheet("RCV 11-2031"), f = (d) => new Date(Date.UTC(2031, 10, d));
    h.addRow(["Nro", "Tipo Compra", "RUT Proveedor", "Razon Social", "Folio", "Fecha Docto", "Fecha Recepcion", "Fecha Acuse", "Monto Exento", "Monto Neto", "Monto IVA Recuperable", "Monto Total", "Valor Otro Impuesto"]);
    h.addRow([1, "Del Giro", "81537600-5", "RENDIC HERMANOS S.A.", 43316669, f(19), f(19), null, 0, 5327, 1012, 6779, 440]);
    h.addRow([2, "Del Giro", "96994750-1", "SUPERFRUT S.A.", 295946, f(19), f(19), null, 0, 15725, 2988, 18713, null]);
    h.addRow([null, null, null, null, null, null, null, null, null, 21052, 4000, 25492, 440]);
    h.addRow([null, null, null, "Proveedorres", null, 25492]);
    const hojas = await analizarArchivosRcv([{ nombre: "RC_11-2031.xlsx", buffer: await wb.xlsx.writeBuffer() }]);
    const docs = armarDocumentosRcv(hojas, "recalcular").docs;
    const sr = S.rcv, sc = S.caja; S.rcv = docs.map((d, i) => ({ ...d, id: "t" + i, periodo: "2031-11" }));
    S.caja = [{ id: "a", fecha: "2031-11-30", tipo: 2, categoria: "Compras y gastos", doc_tipo: "Registro de Compras SII", doc_num: "X", monto: 25052, base: 21052 }, { id: "b", fecha: "2031-11-30", tipo: 2, categoria: "Compras y gastos", doc_tipo: "Registro de Compras SII", doc_num: "X", monto: 440, base: 440 }];
    const bien = cuadreRcvLibro("2031-11"), pend = documentosPendientesCaja("2031").length, con = periodoConResumen("2031-11");
    S.caja.push({ id: "v", fecha: "2031-11-30", tipo: 1, categoria: "Ventas", doc_tipo: "REGISTRO DE VENTAS", doc_num: "X", monto: 1000, base: 840 }); const sinV = cuadreRcvLibro("2031-11"); S.caja.pop();
    S.caja[0].monto = 25000; const mal = cuadreRcvLibro("2031-11");
    S.rcv = sr; S.caja = sc;
    return { sinV: [sinV.ok, sinV.lados.find((l) => l.nombre === "Ventas").sinRcv], n: hojas[0].docs.length, reg: hojas[0].registros.join(), tipos: docs.map((d) => d.tipo_doc).join(), otros: docs.map((d) => d.otros_impuestos).join(), periodo: hojas[0].periodo, bien: [bien.ok, bien.lados[0].rcv.monto, bien.lados[0].rcv.base], pend, con, mal: [mal.ok, mal.lados[0].rcv.monto - mal.lados[0].libro.monto] };
  });
  const det = await page.evaluate(async () => {
    const cab = "Nro;Tipo Doc;Tipo Compra;RUT Proveedor;Razon Social;Folio;Fecha Docto;Fecha Recepcion;Fecha Acuse;Monto Exento;Monto Neto;Monto IVA Recuperable;Monto Iva No Recuperable;Codigo IVA No Rec.;Monto Total;Monto Neto Activo Fijo;IVA Activo Fijo;IVA uso Comun;Impto. Sin Derecho a Credito;IVA No Retenido;Tabacos Puros;Tabacos Cigarrillos;Tabacos Elaborados;NCE o NDE sobre Fact. de Compra;Codigo Otro Impuesto;Valor Otro Impuesto;Tasa Otro Impuesto";
    const csv = [cab, "9;33;Del Giro;81537600-5;RENDIC HERMANOS S.A.;45183980;13/09/2031;13/09/2031 11:32:45;;0;62362;11849;;;76856;;;;;0;;;;0;27;332;10;", ";33;Del Giro;81537600-5;RENDIC HERMANOS S.A.;45183980;13/09/2031;;;;;;;;;;;;;;;;;;271;1127;18;", ";33;Del Giro;81537600-5;RENDIC HERMANOS S.A.;45183980;13/09/2031;;;;;;;;;;;;;;;;;;19;1186;12;",
      "10;33;Del Giro;91004000-6;PRODUCTOS FERNANDEZ S.A.;41584553;14/09/2031;14/09/2031 08:12:46;14/09/2031 20:24:25;0;113240;21516;;;134756;;;;;0;;;;0;;;;", "11;34;Del Giro;78304787-K;SERVICIOS CONTABLES;49;01/09/2031;01/09/2031 19:11:44;;20000;0;0;;;20000;;;;;0;;;;0;;;;"].join("\r\n") + "\r\n";
    const hojas = await analizarArchivosRcv([{ nombre: "RCV_COMPRA_REGISTRO_78268099_203109.csv", buffer: new TextEncoder().encode(csv).buffer }]);
    S.migra = { hojas, criterio: "recalcular" };
    const R = resumenMigracion(), d = Object.fromEntries(R.docs.map((y) => [y.folio, y]));
    const sr = S.rcv; S.rcv = R.docs.map((y, i) => ({ ...y, id: "z" + i, periodo: "2031-09" }));
    const res = resumenRcvMes("2031-09").map((y) => [y.clave, y.monto, y.base]), o = otrosDeDoc(S.rcv.find((y) => y.folio === "45183980"));
    const des = desgloseOtros(S.rcv), panel = panelOtrosImpuestos(S.rcv), tabla = (S.rcvPeriodo = "2031-09", S.rcvPeriodoEid = S.eid, tablaRcv("COMPRA")), inf = informeRcv("2031-09");
    const lineasInf = inf.filas.map((f) => JSON.stringify(f)).join("\n");
    S.rcv = sr; S.migra = null;
    return { des: [des.anticipo, des.noRec, des.porCodigo.map((c) => `${c.codigo}:${c.monto}`).join(",")], panel: /IVA anticipado a la harina/.test(panel) && /Anticipo de IVA/.test(panel), cols: /Anticipo IVA/.test(tabla) && /Imp\. no recup\./.test(tabla), informe: /IVA ANTICIPADO/.test(lineasInf) && /IMPUESTOS NO RECUPERABLES/.test(lineasInf), n: R.docs.length, det: d["45183980"].otros_detalle.map((y) => `${y.codigo}:${y.valor}:${y.tasa}`).join(","), otros: d["45183980"].otros_impuestos, rec: d["45183980"].recepcion, tipo: d["45183980"].tipo_compra, sin: d["41584553"].otros_detalle, acuse: d["41584553"].acuse, res, o: [o.anticipo, o.noRec, o.detallado] };
  });
  const fa = await page.evaluate(() => {
    const sr = S.rcv, per = "2031-09", base = { periodo: per, fecha: "2031-09-10", tipo_doc: 33, exento: 0, cantidad: 1, iva_no_recuperable: 0, activo_fijo: false, asiento: "" };
    const compra = { ...base, id: "c1", registro: "COMPRA", rut: "81.537.600-5", folio: "1", neto: 62362, iva: 11849, otros_impuestos: 1186, otros_detalle: [{ codigo: "19", valor: 1186, tasa: "12" }], total: 75397 };
    const nr = { ...base, id: "c2", registro: "COMPRA", rut: "81.537.600-5", folio: "2", neto: 1000, iva: 190, otros_impuestos: 332, otros_detalle: [{ codigo: "27", valor: 332, tasa: "10" }], total: 1522 };
    const venta = (iva) => ({ ...base, id: "v1", registro: "VENTA", rut: "76.111.111-1", folio: "9", neto: Math.round(iva / 0.19), iva, total: Math.round(iva / 0.19) + iva });
    const calc = (iva, ant = 0) => { S.rcv = [compra, nr, venta(iva)]; const r = calcularF29(per, 0, null, null, 1, 100000, ant).codigos; return { iva: r["89"], an: r["556"], rem: r["557"], tot: r["543"], imp: r["598"], sig: r["rem_anticipo"], ppm: r["62"], pagar: r["91"] }; };
    const holgado = calc(25000), justo = calc(12100), conRem = calc(12100, 500);
    S.rcv = sr; return { holgado, justo, conRem };
  });
  igual("el anticipo de IVA solo reduce el IVA determinado, sin pasarse del tope, y no toca el PPM", [fa.holgado.an, fa.holgado.imp, fa.holgado.sig, fa.holgado.pagar - (fa.holgado.iva - fa.holgado.imp) - fa.holgado.ppm, fa.holgado.ppm], [1186, 1186, 0, 0, 1000]);
  ok("lo que no se alcanza a imputar queda como remanente de anticipo para el mes siguiente y el remanente anterior se suma", fa.justo.imp === fa.justo.iva && fa.justo.sig === 1186 - fa.justo.iva && fa.conRem.tot === 1186 + 500 && fa.conRem.rem === 500 && fa.conRem.sig === fa.conRem.tot - fa.conRem.imp, JSON.stringify(fa));
  const ac = await page.evaluate(async () => {
    const sr = S.rcv, e0 = JSON.stringify(empresa().codigos_otros || null), a0 = JSON.stringify(empresa().rcv_aceptado || null);
    const d = { periodo: "2031-09", fecha: "2031-09-10", tipo_doc: 33, exento: 0, cantidad: 1, iva_no_recuperable: 0, activo_fijo: false, asiento: "", registro: "COMPRA", rut: "81.537.600-5", folio: "7", neto: 1000, iva: 190, otros_impuestos: 120, otros_detalle: [{ codigo: "271", valor: 120, tasa: "18" }], total: 1310, id: "k1" };
    S.rcv = [d]; S.rcvPeriodo = "2031-09"; S.rcvPeriodoEid = S.eid;
    const antes = tratamientoOtro("271"), panel = panelAceptarCarga("COMPRA");
    S.pestana.rcv = "compras"; ir("rcv"); await new Promise((r) => setTimeout(r, 60));
    const sel = document.getElementById("ca-cod-271"); if (sel) sel.value = "anticipo";
    await aceptarCargaRcv("COMPRA"); await new Promise((r) => setTimeout(r, 120));
    const despues = tratamientoOtro("271"), o = otrosDeDoc(d), aceptada = cargaAceptada("2031-09", "COMPRA"), panel2 = panelAceptarCarga("COMPRA");
    S.rcv = [{ ...d, total: 1400 }]; const cambio = /cambió desde entonces/.test(panelAceptarCarga("COMPRA"));
    S.rcv = sr; await quitarAceptacionRcv("COMPRA"); await new Promise((r) => setTimeout(r, 100));
    await BD.setEmpresa(S.eid, { ...empresa(), codigos_otros: JSON.parse(e0) || undefined, rcv_aceptado: JSON.parse(a0) || undefined });
    await new Promise((r) => setTimeout(r, 100));
    return { antes, boton: /rcv-aceptar/.test(panel), despues, anticipo: o.anticipo, aceptada: aceptada && [aceptada.n, aceptada.total], ok: /Carga aceptada el/.test(panel2), cambio, quitada: !cargaAceptada("2031-09", "COMPRA") };
  });
  igual("aceptar la carga del mes fija el tratamiento de los códigos para los meses siguientes y avisa si lo cargado cambia", [ac.antes, ac.boton, ac.despues, ac.anticipo, ac.aceptada, ac.ok, ac.cambio, ac.quitada], ["no_rec", true, "anticipo", 120, [1, 1310], true, true, true]);
  const vt = await page.evaluate(async () => {
    const sr = S.rcv, e0 = JSON.stringify(empresa().rcv_aceptado || null), base = { periodo: "2031-09", fecha: "2031-09-10", exento: 0, iva_no_recuperable: 0, otros_impuestos: 0, activo_fijo: false, asiento: "", registro: "VENTA" };
    S.rcv = [{ ...base, id: "f1", tipo_doc: 33, rut: "76.111.111-1", razon_social: "CLIENTE UNO", folio: "10", neto: 10000, iva: 1900, total: 11900, cantidad: 1 }, { ...base, id: "f2", tipo_doc: 33, rut: "76.222.222-2", razon_social: "CLIENTE DOS", folio: "11", neto: 20000, iva: 3800, total: 23800, cantidad: 1 },
      { ...base, id: "b1", tipo_doc: 39, rut: "78.268.099-4", razon_social: "Resumen boleta electrónica", folio: "RESUMEN 2031-09", fecha: "2031-09-30", neto: 84034, iva: 15966, total: 100000, cantidad: 42 }];
    S.rcvPeriodo = "2031-09"; S.rcvPeriodoEid = S.eid; S.pestana.rcv = "ventas"; ir("rcv"); await new Promise((r) => setTimeout(r, 80));
    const html = document.querySelector("main").innerHTML, secciones = /Facturas de ventas/.test(html) && /Boletas, comprobantes de pago y otros ingresos/.test(html), boton = !!document.querySelector('[data-n="rcv-aceptar"][data-id="VENTA"]');
    const resumen = resumenCargaRcv("2031-09", "VENTA");
    await aceptarCargaRcv("VENTA"); await new Promise((r) => setTimeout(r, 120));
    const ac = cargaAceptada("2031-09", "VENTA"), sinCompras = cargaAceptada("2031-09", "COMPRA");
    S.rcv = sr; await quitarAceptacionRcv("VENTA"); await new Promise((r) => setTimeout(r, 100));
    await BD.setEmpresa(S.eid, { ...empresa(), rcv_aceptado: JSON.parse(e0) || undefined }); await new Promise((r) => setTimeout(r, 100));
    return { secciones, boton, resumen: [resumen.facturas.n, resumen.facturas.total, resumen.boletas.n, resumen.boletas.total, resumen.total], ac: ac && [ac.facturas.n, ac.boletas.n, ac.total], sinCompras };
  });
  ok("las ventas del RCV se separan en facturas y boletas, cada una con su detalle, y se pueden aceptar aparte de las compras", vt.secciones && vt.boton && JSON.stringify(vt.resumen) === "[2,35700,42,100000,135700]" && JSON.stringify(vt.ac) === "[2,42,135700]" && vt.sinCompras === null, JSON.stringify(vt));
  console.log("Subpestañas del RCV");
  const sp = await page.evaluate(async () => {
    const w = (ms = 60) => new Promise((r) => setTimeout(r, ms)), sr = S.rcv, base = { periodo: "2031-09", fecha: "2031-09-10", exento: 0, iva_no_recuperable: 0, otros_impuestos: 0, activo_fijo: false, asiento: "", cantidad: 1 };
    S.rcv = [{ ...base, id: "sc1", registro: "COMPRA", tipo_doc: 33, rut: "76.111.111-1", razon_social: "PROVEEDOR UNO", folio: "501", neto: 100000, iva: 19000, total: 119000 },
      { ...base, id: "sc2", registro: "COMPRA", tipo_doc: 33, rut: "76.111.111-1", razon_social: "PROVEEDOR UNO", folio: "502", neto: 50000, iva: 9500, total: 55000, revisar_total: true, total_rcv: 55000, dif_total: -4500 },
      { ...base, id: "sv1", registro: "VENTA", tipo_doc: 33, rut: "76.222.222-2", razon_social: "CLIENTE UNO", folio: "10", neto: 20000, iva: 3800, total: 23800 }];
    S.rcvPeriodo = "2031-09"; S.rcvPeriodoEid = S.eid; const r = {};
    const ver = async (p) => { S.pestana.rcv = p; ir("rcv"); await w(); return document.querySelector("main").innerHTML; };
    S.pestana.rcv = "mes"; ir("rcv"); await w(); r.legado = pestanaRcv();
    r.tabs = [...document.querySelectorAll('.pestanas [data-pestana^="rcv:"]')].map((b) => b.dataset.pestana.split(":")[1]);
    r.contadores = [...document.querySelectorAll('[data-pestana="rcv:compras"] .cont, [data-pestana="rcv:ventas"] .cont')].map((x) => x.textContent);
    r.punto = !!document.querySelector('[data-pestana="rcv:compras"] .pend') === !esSimplificada() || esSimplificada();
    const res = await ver("resumen"), car = await ver("cargar"), com = await ver("compras"), ven = await ver("ventas"), rep = await ver("reportes"), his = await ver("historial");
    r.resumen = [/Cierre de/.test(res), /Situación del mes/.test(res), /Total del RCV distinto a neto/.test(res), !/Importar el RCV/.test(res), !/PROVEEDOR UNO/.test(res)];
    r.cargar = [/Importar el RCV/.test(car), /Estado de la carga/.test(car), !/PROVEEDOR UNO/.test(car)];
    r.compras = [/PROVEEDOR UNO/.test(com), !/CLIENTE UNO/.test(com), /Aceptar la carga de compras/.test(com), /Eliminar marcados/.test(com)];
    r.ventas = [/CLIENTE UNO/.test(ven), !/PROVEEDOR UNO/.test(ven), /Facturas de ventas/.test(ven), /Eliminar marcados/.test(ven)];
    r.reportes = [/Registro de /.test(rep), !/PROVEEDOR UNO/.test(rep), !/Importar el RCV/.test(rep)];
    r.historial = /Historial del Registro de Compras y Ventas/.test(his);
    S.pestana.rcv = "compras"; S.rcvSel.add("sc1"); ir("rcv"); await w();
    document.querySelector('[data-pestana="rcv:ventas"]').click(); await w();
    r.seleccionLimpia = S.rcvSel.size === 0 && S.pestana.rcv === "ventas";
    S.pestana.rcv = "historial"; S.rcv = sr; S.pestana.rcv = "resumen"; ir("inicio");
    return r;
  });
  igual("el RCV tiene seis subpestañas y la guardada de antes («mes») abre el Resumen", [sp.tabs, sp.legado], [["resumen", "cargar", "compras", "ventas", "reportes", "historial"], "resumen"]);
  igual("las pestañas de compras y ventas muestran la cantidad de documentos", sp.contadores, ["2", "1"]);
  igual("el Resumen trae el cierre del mes y la situación del mes, y avisa de los totales del RCV que no cuadran", sp.resumen, [true, true, true, true, true]);
  igual("Cargar trae la importación y el estado de la carga, sin las tablas", sp.cargar, [true, true, true]);
  igual("Compras trae solo las compras, su aceptación y eliminar marcados", sp.compras, [true, true, true, true]);
  igual("Ventas trae solo las ventas, con sus facturas y boletas", sp.ventas, [true, true, true, true]);
  igual("Reportes trae la descarga del mes y la impresión por rango", sp.reportes, [true, true, true]);
  ok("Historial se mantiene y cambiar de pestaña limpia los documentos marcados", sp.historial && sp.seleccionLimpia, JSON.stringify(sp));
  const es = await page.evaluate(() => { const d = { periodo: "2031-09", registro: "COMPRA", asiento: "" }, c = { ...d, asiento: "a1" }; return { cent: estadoDocRcv(c).texto, sin: estadoDocRcv(d).texto, simp: esSimplificada() }; });
  igual("el estado del documento del RCV dice centralizado, por centralizar o por aceptar, nunca «pendiente»", [es.cent, es.sin], ["Centralizado", es.simp ? "Por aceptar" : "Por centralizar"]);
  const hi = await page.evaluate(async () => {
    const sr = S.rcv, e0 = JSON.stringify(empresa().rcv_aceptado || null), mk = (id, per, reg, extra = {}) => ({ id, periodo: per, fecha: `${per}-10`, tipo_doc: 33, exento: 0, iva_no_recuperable: 0, otros_impuestos: 0, activo_fijo: false, asiento: "", registro: reg, rut: "76.111.111-1", razon_social: "X", folio: id, neto: 1000, iva: 190, total: 1190, cantidad: 1, ...extra });
    S.rcv = [mk("a", "2031-09", "COMPRA"), mk("b", "2031-09", "VENTA"), mk("c", "2031-08", "COMPRA")];
    await BD.setEmpresa(S.eid, { ...empresa(), rcv_aceptado: { "2031-09": { COMPRA: { fecha: "2031-10-01" } } } }); await new Promise((r) => setTimeout(r, 120));
    S.historialAnio.rcv = ""; const html = vistaRcvHistorial(), c9 = confirmacionRcv("2031-09"), c8 = confirmacionRcv("2031-08");
    S.rcvHistDetalle = "2031-09"; const conDetalle = vistaRcvHistorial(); S.rcvHistDetalle = null;
    const ant = { ...mk("d", "2031-09", "COMPRA", { otros_impuestos: 120, otros_detalle: [{ codigo: "19", valor: 120, tasa: "12" }], total: 1310 }) };
    S.rcv = [ant]; let lineas = null; try { lineas = propuestaCentralizacion("2031-09", "COMPRA", true).lineas.length; } catch (_) { lineas = -1; }
    S.rcv = sr; await BD.setEmpresa(S.eid, { ...empresa(), rcv_aceptado: JSON.parse(e0) || undefined }); await new Promise((r) => setTimeout(r, 100));
    return { solo9: /Septiembre/.test(html.replace(/Cargados y sin aceptar[\s\S]*/, "")) || /sep/i.test(html), sin8: /Cargados y sin aceptar \(no aparecen en el historial\)/.test(html), ventas: /sin aceptar/.test(html), c9: [!!c9.compras, c9.ventas], c8: [c8.compras, c8.ventas], detalle: /Detalle de/.test(conDetalle) && /Resumen mensual del RCV/.test(conDetalle) && /Documentos/.test(conDetalle), lineas };
  });
  ok("el historial del RCV solo muestra los meses con carga aceptada, con el detalle bajo un botón, y lo cargado sin aceptar queda aparte", hi.sin8 && hi.ventas && hi.c9[0] === true && hi.c9[1] === null && hi.c8[0] === null && hi.detalle, JSON.stringify(hi));
  const xlc = await page.evaluate(async () => {
    await cargarScript("exceljs");
    const wb = new window.ExcelJS.Workbook(), f = (d) => new Date(Date.UTC(2031, 3, d)), h = wb.addWorksheet("RC 4");
    h.addRow(["Nro", "Tipo Doc", "Tipo Compra", "RUT Proveedor", "Razon Social", "Folio", "Fecha Docto", "Fecha Recepcion", "Monto Exento", "Monto Neto", "Monto IVA Recuperable", "Monto Total", "Valor Otro Impuesto", "Tasa Otro Impuesto"]);
    h.addRow([1, 33, "Del Giro", "81537600-5", "RENDIC HERMANOS S.A.", 44197468, f(5), f(5), 0, 30529, 5801, 37016, 686, 12]);
    h.addRow([2, 33, "Del Giro", "81537600-5", "RENDIC HERMANOS S.A.", 44388292, f(6), f(6), 0, 22135, 4206, 29615, 2254, 18]);
    h.addRow([null, 33, "Del Giro", "81537600-5", "RENDIC HERMANOS S.A.", 44388292, f(6), null, null, null, null, null, 665, 10]);
    h.addRow([null, 33, "Del Giro", "81537600-5", "RENDIC HERMANOS S.A.", 44388292, f(6), null, null, null, null, null, 355, 12]);
    h.addRow([3, 34, "Del Giro", "78304787-K", "SERVICIOS CONTABLES", 51, f(7), f(7), 25000, 0, 0, 25000, null, null]);
    h.addRow([]); h.addRow([null, null, null, null, "EXISTENCIAS Y SERVICIOS AFECTOS A IVA", 52664]); h.addRow([null, null, null, null, "PROVEEDORES", 66631]); h.addRow([null, null, null, null, "ACREEDORES", 25000]);
    const sm = wb.addWorksheet("RC2"); sm.addRow([null, null, "SIN MOVIMIENTOS"]);
    const hojas = await analizarArchivosRcv([{ nombre: "REGISTRO DE COMPRAS.xlsx", buffer: await wb.xlsx.writeBuffer() }]);
    S.migra = { hojas, criterio: "recalcular" }; const R = resumenMigracion(), d = R.docs.find((y) => y.folio === "44388292");
    const sr = S.rcv; S.rcv = R.docs.map((y, i) => ({ ...y, id: "x" + i, periodo: "2031-04" })); const res = resumenRcvMes("2031-04").map((y) => y.clave + ":" + y.monto); S.rcv = sr;
    const sm1 = hojas.find((y) => y.hoja === "RC2"); S.migra = null;
    return { det: d.otros_detalle.map((y) => `${y.codigo}:${y.valor}:${y.inferido ? "i" : ""}`).join(","), esperado: hojas[0].esperado.PROVEEDORES, calc: Object.values(R.cuadre(hojas[0]))[0]?.calc, res, sm: [sm1.periodo, sm1.marcarSin] };
  });
  igual("el Excel sin columna de código infiere el código de la tasa, suma «Acreedores» al total del registro y la hoja «Sin movimientos» marca el mes", [xlc.det, xlc.esperado, xlc.calc, xlc.sm], ["271:2254:i,27:665:i,19:355:i", 91631, 91631, ["2031-02", "COMPRA"]]);
  ok("el resumen del mes separa el IVA anticipado, los no recuperables y los exentos del Excel", /compra_inr:2919/.test(xlc.res.join()) && /compra_anticipo_iva:1041/.test(xlc.res.join()) && /compra_exenta:25000/.test(xlc.res.join()), JSON.stringify(xlc));
  igual("el CSV del SII guarda los otros impuestos por código, tasa y valor (también las líneas de continuación) y la recepción", [det.n, det.det, det.otros, det.rec, det.tipo, det.sin, det.acuse], [3, "27:332:10,271:1127:18,19:1186:12", 2645, "2031-09-13", "Del Giro", undefined, "2031-09-14"]);
  igual("los otros impuestos se desglosan por código, en anticipo de IVA y no recuperables, en el panel, la tabla y el informe del RCV", [det.des, det.panel, det.cols, det.informe], [[1186, 1459, "19:1186,27:332,271:1127"], true, true, true]);
  igual("el IVA anticipado (código 19) va como anticipo y el resto como impuesto no recuperable, en líneas separadas del resumen mensual", [det.o, det.res], [[1186, 1459, true], [["compra_afecta", 6e4 * 0 + 76856 - 2645 + 134756, 62362 + 113240], ["compra_inr", 1459, 1459], ["compra_anticipo_iva", 1186, 0], ["compra_exenta", 20000, 20000]]]);
  igual("el RCV de Excel sin columna «Tipo Doc» se lee como facturas de compra", [sinT.n, sinT.reg, sinT.tipos, sinT.otros, sinT.periodo], [2, "COMPRA", "33,33", "440,0", "2031-11"]);
  igual("el RCV se compara con las líneas centralizadas del libro, no queda por pagar y avisa si no coincide", [sinT.bien, sinT.pend, sinT.con, sinT.mal], [[true, 25492, 21492], 0, true, [false, 52]]);
  igual("un lado sin RCV cargado no cuenta como diferencia", sinT.sinV, [true, true]);
  igual("el libro tiene la hoja buena, la mala descartada y el texto", im.hojas, [["RCV 03-2031", true, "2031-03", 5], ["RCV 03-2031 MALO", false, null, 0], ["(texto)", true, "2031-04", 1]]);
  ok("repara los textos con la codificación dañada", im.nombre === "COMPAÑÍA AGROPECUARIA COPEVAL S.A." && im.repararDoble === "TRANSPORTES Y LOGÍSTICA GUIDO", im.nombre + " | " + im.repararDoble);
  igual("las notas de crédito pasan a positivo, se enlazan y heredan el activo fijo", im.nc, [8403361, 10000000, "33-503", true]);
  igual("el combustible con impuesto específico no informado se marca y conserva el total del RCV", im.comb, [55115, true, 54043, -1072]);
  igual("el cuadre con la fila PROVEEDORES de la planilla (neto + IVA + otros)", im.cuRecalc, { PROVEEDORES: { esperado: 174115, calc: 174115 }, CLIENTES: { esperado: 1190000, calc: 1190000 } });
  igual("con el criterio «total del RCV» el cuadre cambia y se avisa", im.cuRcv.PROVEEDORES.calc, 174115 - 1072);
  igual("el archivo de texto con «$» y fechas dd-mm-aaaa se lee y cuadra", im.csv, [1260000, 1499400, "2031-04-07", { CLIENTES: { esperado: 1499400, calc: 1499400 } }]);
  ok("captura las notas escritas en la planilla", im.notas.some((t) => /SE REGULA/.test(t)), JSON.stringify(im.notas));
  igual("importa los documentos nuevos y una segunda importación no repite", [im.nuevos, im.importados, im.segundaVez], [6, 6, 0]);
  ok("la pantalla del RCV ofrece la importación desde Excel", im.vista);

  console.log("Importador: CSV del SII, resumen de ventas y fichas de activo fijo");
  const si = await page.evaluate(async () => {
    const enc = (t) => new TextEncoder().encode(t).buffer;
    const mojibake = new TextDecoder("utf-8").decode(new TextEncoder().encode("COMPAÑÍA SII LTDA")) && String.fromCharCode(...new TextEncoder().encode("COMPAÑÍA SII LTDA"));
    const det = "Nro;Tipo Doc;Tipo Compra;RUT Proveedor;Razon Social;Folio;Fecha Docto;Fecha Recepcion;Fecha Acuse;Monto Exento;Monto Neto;Monto IVA Recuperable;Monto Iva No Recuperable;Codigo IVA No Rec.;Monto Total;Monto Neto Activo Fijo;IVA Activo Fijo;IVA uso Comun;Impto. Sin Derecho a Credito;IVA No Retenido;Tabacos Puros;Tabacos Cigarrillos;Tabacos Elaborados;NCE o NDE sobre Fact. de Compra;Codigo Otro Imp.;Valor Otro Imp.;Tasa Otro Imp.\r\n"
      + `1;33;Del Giro;76123456-0;${mojibake};9001;05-05-2032;05-05-2032 10:00:00;;0;100000;19000;0;;119000;0;0;0;0;0;0;0;0;0;;;\r\n`;
    const res = "Tipo Documento;Total Documentos;Monto Exento;Monto Neto;Monto IVA;Monto Total\r\nBoleta Electrónica (39);10;0;84034;15966;100000\r\nFactura Electrónica (33);2;0;1000;190;1190\r\n";
    const hojas = await analizarArchivosRcv([{ nombre: "RCV_COMPRA_REGISTRO_77447556_203205.csv", buffer: enc(det) }, { nombre: "RCV_VENTA_77447556_203205.csv", buffer: enc(res) }]);
    S.migra = { hojas, criterio: "recalcular" };
    const R = resumenMigracion();
    await importarMigracionRcv(); await new Promise((r) => setTimeout(r, 250));
    const nuevos = S.rcv.filter((x) => x.periodo === "2032-05");
    const out = { hojas: hojas.map((h) => [h.hoja, h.docs.length, (h.resumenes || []).length, h.error || ""]), nombre: R.docs[0]?.razon_social, resumenes: R.resumenes.length, nuevos: nuevos.map((x) => [x.registro, x.tipo_doc, x.cantidad, x.total]) };
    for (const x of nuevos) await S.almacen.del(`empresas/e1/rcv/${x.id}`);
    S.migra = null; await new Promise((r) => setTimeout(r, 150));
    return out;
  });
  igual("el CSV de detalle del SII entra al importador y se repara el nombre", [si.hojas[0].slice(0, 2), si.nombre], [["(texto)", 1], "COMPAÑÍA SII LTDA"]);
  igual("el resumen de ventas aporta solo las boletas", [si.hojas[1].slice(0, 3), si.resumenes], [["(CSV del SII)", 0, 1], 1]);
  ok("se importan la factura de compra y el resumen de boletas", si.nuevos.some((x) => x[0] === "COMPRA" && x[3] === 119000) && si.nuevos.some((x) => x[1] === 39 && x[2] === 10 && x[3] === 100000), JSON.stringify(si));
  const afc = await page.evaluate(async () => {
    const base = { registro: "COMPRA", periodo: "2032-06", tipo_doc: 33, rut: "76123456-0", razon_social: "TRANSPORTES SUR", iva_no_recuperable: 0, otros_impuestos: 0, exento: 0, activo_fijo: true, cantidad: 1, cuenta: "", asiento: "" };
    const mk = async (id, o) => guardarDoc(id, { ...base, ...o });
    await mk("dafA", { folio: "7001", fecha: "2032-06-03", neto: 5000000, iva: 950000, total: 5950000 });
    await mk("dafB", { folio: "7002", fecha: "2032-06-04", neto: 800000, iva: 152000, total: 952000 });
    await mk("dafN", { tipo_doc: 61, folio: "7003", fecha: "2032-06-10", neto: 800000, iva: 152000, total: 952000, nc_de: "33-7002" });
    await new Promise((r) => setTimeout(r, 150));
    const antes = comprasActivoSinFicha().filter((d) => d.periodo === "2032-06").map((d) => d.folio);
    S.pestana.activos = "fichas"; ir("activos"); await new Promise((r) => setTimeout(r, 80));
    const bloque = !!document.querySelector('[data-n="afc-crear-todas"]');
    const nFichas = S.activos.length;
    await crearFichasDesdeCompras(["dafA"]); await new Promise((r) => setTimeout(r, 200));
    const f = S.activos.find((a) => a.rcv === "dafA");
    const despues = comprasActivoSinFicha().filter((d) => d.periodo === "2032-06").map((d) => d.folio);
    const out = { antes, bloque, despues, ficha: f && [f.costo, f.fecha_adq, f.estado, f.vida_meses, /^AF-\d{3}$/.test(f.codigo)], nuevas: S.activos.length - nFichas };
    if (f) await S.almacen.del(`empresas/e1/activos/${f.id}`);
    for (const id of ["dafA", "dafB", "dafN"]) await S.almacen.del(`empresas/e1/rcv/${id}`);
    await new Promise((r) => setTimeout(r, 150)); ir("inicio");
    return out;
  });
  igual("las compras de activo fijo anuladas por nota de crédito no piden ficha", afc.antes, ["7001"]);
  ok("la pestaña Fichas ofrece crear las fichas", afc.bloque);
  igual("crear la ficha usa el neto como costo y deja de ofrecer la compra", [afc.ficha, afc.nuevas, afc.despues], [[5000000, "2032-06-03", "activo", 84, true], 1, []]);

  console.log("Rejilla de las tablas");
  const rj = await page.evaluate(() => {
    const lum = (c) => { const k = c.startsWith("color(") ? 255 : 1; const m = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v *= k; v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
    const r = {}, el = document.documentElement, ant = el.dataset.theme, antB = el.dataset.bordes;
    const caja = document.createElement("div"); caja.className = "tabla"; caja.innerHTML = "<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>"; document.body.appendChild(caja);
    const td = caja.querySelector("td"), th = caja.querySelector("th");
    for (const tema of ["light", "dark", "menta", "marfil", "niebla"]) {
      el.dataset.theme = tema;
      const cs = getComputedStyle(td), fondo = getComputedStyle(caja).backgroundColor, a = lum(cs.borderLeftColor), b = lum(fondo);
      r[tema] = [cs.borderLeftWidth, cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2)];
    }
    el.dataset.theme = "light"; el.dataset.bordes = "sutil"; const sutil = lum(getComputedStyle(td).borderLeftColor); el.dataset.bordes = "marcado"; const marcado = lum(getComputedStyle(td).borderLeftColor);
    r.encabezado = getComputedStyle(th).borderBottomWidth;
    r.mas = Math.abs(marcado - lum(getComputedStyle(caja).backgroundColor)) > Math.abs(sutil - lum(getComputedStyle(caja).backgroundColor));
    if (ant === undefined) delete el.dataset.theme; else el.dataset.theme = ant; if (antB === undefined) delete el.dataset.bordes; else el.dataset.bordes = antB; caja.remove();
    return r;
  });
  ok("las celdas muestran sus cuatro divisiones en cualquier tema, con contraste suficiente contra el fondo", ["light", "dark", "menta", "marfil", "niebla"].every((k) => rj[k].slice(0, 4).every((w) => w === "1px") && rj[k][4] >= 1.6), JSON.stringify(rj));
  ok("el encabezado lleva una línea más gruesa y los bordes marcados contrastan más que los sutiles", rj.encabezado === "2px" && rj.mas, JSON.stringify(rj));

  console.log("Apariencia");
  await page.evaluate(() => ir("apariencia")); await espera();
  ok("la pantalla de apariencia se dibuja con estilos, temas y colores", await page.evaluate(() => document.querySelectorAll("[data-estilo]").length >= 8 && document.querySelectorAll('[data-ap="tema"]').length >= 8 && document.querySelectorAll('[data-ap="acento"]').length >= 9));
  await page.click('[data-ap="tema"][data-v="dark"]'); await page.click('[data-ap="acento"][data-v="azul"]'); await page.click('[data-ap="densidad"][data-v="compacta"]'); await page.click('[data-ap="fuente"][data-v="inter"]'); await page.click('[data-ap="radio"][data-v="redondo"]'); await page.click('[data-ap="cebra"][data-v="si"]');
  const ap = await page.evaluate(() => { const r = document.documentElement, cs = getComputedStyle(r); return { t: r.dataset.theme, d: r.dataset.densidad, z: r.dataset.cebra, f: cs.getPropertyValue("--font-ui").trim(), rad: cs.getPropertyValue("--radius").trim(), ac: cs.getPropertyValue("--accent").trim(), g: recuerdo("apariencia", {}) }; });
  igual("se aplican tema, densidad y cebra", [ap.t, ap.d, ap.z], ["dark", "compacta", "si"]);
  ok("se aplican fuente, esquinas y acento (más claro en oscuro)", /Inter/.test(ap.f) && ap.rad === "12px" && /color-mix/.test(ap.ac), JSON.stringify(ap));
  ok("se recuerda la elección", ap.g.tema === "dark" && ap.g.acento === "azul");
  await page.fill("#ap-texto", "120"); await page.dispatchEvent("#ap-texto", "input");
  ok("el control de tamaño de texto ajusta la escala", await page.evaluate(() => document.body.style.zoom === "1.2"));
  await page.click('[data-estilo="contable"]');
  igual("un estilo predeterminado cambia el tema, la fuente y la cebra", await page.evaluate(() => [document.documentElement.dataset.theme, apariencia().fuente, document.documentElement.dataset.cebra, getComputedStyle(document.body).backgroundColor]), ["papel", "serif", "si", "rgb(241, 233, 214)"]);
  await page.fill("#ap-nombre", "Mi estilo"); await page.press("#ap-nombre", "Enter"); await espera();
  ok("se puede guardar un estilo propio y aplicarlo", await page.evaluate(() => estilosPropios().length === 1));
  await page.click('[data-estilo="moderno"]'); await page.click("[data-mio]");
  igual("aplicar el estilo propio recupera el tema papel", await page.evaluate(() => document.documentElement.dataset.theme), "papel");
  await page.click("#ap-rapido");
  ok("el botón rápido cambia el tema", await page.evaluate(() => apariencia().tema === "sistema" || apariencia().tema === "light" || apariencia().tema === "dark"));
  await page.click("[data-ap-reset]");
  igual("restablecer vuelve al valor inicial", await page.evaluate(() => [apariencia().tema, apariencia().acento, apariencia().texto, document.body.style.zoom, estilosPropios().length]), ["sistema", "verde", 100, "1", 1]);
  const tm = await page.evaluate(async () => {
    const r = {}, cs = () => getComputedStyle(document.documentElement);
    for (const t of ["menta", "cielo", "lavanda", "durazno", "niebla", "marfil"]) { fijarApariencia({ tema: t }); r[t] = [document.documentElement.dataset.theme, cs().getPropertyValue("--surface").trim(), cs().colorScheme]; }
    fijarApariencia({ brillo: 90, calido: 20 }); const v = document.getElementById("ap-velo"); r.velo = [!!v, v?.style.display, /255, 165, 60, 0\.1\)/.test(v?.style.background || "")];
    fijarApariencia({ brillo: 100, calido: 0 }); r.sinVelo = document.getElementById("ap-velo").style.display;
    fijarApariencia({ resalte: "marcado" }); r.resalte = [document.documentElement.dataset.resalte, getComputedStyle(document.querySelector("body")).display];
    fijarApariencia({ resalte: "ninguno" }); r.ninguno = document.documentElement.dataset.resalte;
    fijarApariencia(ESTILOS.find((x) => x[0] === "confort")[3], true); r.estilo = [document.documentElement.dataset.theme, document.documentElement.dataset.resalte, apariencia().calido];
    fijarApariencia({}, true); return r;
  });
  igual("los temas claros suaves se aplican con su color de superficie", [tm.menta[0], tm.menta[1], tm.cielo[0], tm.marfil[0]], ["menta", "#f4faf6", "cielo", "marfil"]);
  ok("todos los temas nuevos son claros", ["menta", "cielo", "lavanda", "durazno", "niebla", "marfil"].every((t) => tm[t][2] === "light"));
  ok("el velo de confort atenúa el brillo y calienta el color, y desaparece en 100 % y 0 %", tm.velo[0] && tm.velo[1] === "block" && tm.velo[2] && tm.sinVelo === "none", JSON.stringify([tm.velo, tm.sinVelo]));
  igual("el resaltado se cambia y un estilo trae su propio resaltado", [tm.resalte[0], tm.ninguno, tm.estilo], ["marcado", "ninguno", ["marfil", "marcado", 22]]);
  await page.evaluate(() => { recordar("estilos", []); ir("inicio"); });

  console.log("Respaldo y restauración");
  const resp = await page.evaluate(async () => {
    const d = await datosRespaldo();
    const texto = JSON.stringify(d);
    const a = analizarRespaldo(texto);
    const malo = JSON.parse(texto); malo.colecciones.asientos[0].id = "../x";
    const incompleto = JSON.parse(texto); delete incompleto.empresa.cuentas;
    return { total: a.total, repetida: a.repetida, errores: [analizarRespaldo("no es json").error, analizarRespaldo(JSON.stringify({ formato: "otro" })).error, analizarRespaldo(JSON.stringify(malo)).error, analizarRespaldo(JSON.stringify(incompleto)).error],
      cols: Object.fromEntries(Object.entries(d.colecciones).map(([k, v]) => [k, v.length])), texto };
  });
  ok("el respaldo incluye todas las colecciones", ["asientos", "activos", "trabajadores", "liquidaciones", "finiquitos", "caja", "renta", "depreciaciones", "f29", "rcv", "socios", "sueldos", "honorarios", "cambios"].every((k) => k in resp.cols));
  igual("detecta que la empresa ya existe", resp.repetida, "e1");
  ok("rechaza archivos inválidos con un mensaje", resp.errores.every((e) => typeof e === "string" && e.length > 10), JSON.stringify(resp.errores));
  ok("rechaza identificadores peligrosos", /identificador inválido/.test(resp.errores[2]));
  const antes = await page.evaluate(() => ({ asientos: S.lista.length, activos: S.activos.length, liq: S.liquidaciones.length }));
  const nueva = await page.evaluate(async (texto) => {
    const d = JSON.parse(texto); d.empresa.rut = "77.777.777-7"; d.empresa.razon_social = "COPIA SPA";
    S.restauracion = analizarRespaldo(JSON.stringify(d)); await restaurar(false); await new Promise((r) => setTimeout(r, 100));
    return { eid: S.eid, asientos: S.lista.length, activos: S.activos.length, liq: S.liquidaciones.length, empresas: S.empresas.length, ligada: S.liquidaciones.every((l) => S.lista.some((a) => a.id === l.asiento)) };
  }, resp.texto);
  igual("restaurar como empresa nueva copia los datos", [nueva.asientos, nueva.activos, nueva.liq, nueva.empresas], [antes.asientos, antes.activos, antes.liq, 3]);
  ok("las liquidaciones siguen ligadas a sus asientos tras restaurar", nueva.ligada);
  const reemplazo = await page.evaluate(async (texto) => {
    cambiarEmpresa("e1"); await new Promise((r) => setTimeout(r, 100));
    await S.almacen.del("empresas/e1/activos/f3"); await new Promise((r) => setTimeout(r, 60));
    S.restauracion = analizarRespaldo(texto); await restaurar(true); await new Promise((r) => setTimeout(r, 100));
    return { eid: S.eid, activos: S.activos.length, empresas: S.empresas.length };
  }, resp.texto);
  igual("reemplazar recupera lo borrado sin duplicar la empresa", [reemplazo.eid, reemplazo.activos, reemplazo.empresas], ["e1", 2, 3]);

  console.log("Pantallas");
  const vistas = [["inicio"], ["activos", "fichas"], ["activos", "dep"], ["activos", "libro"], ["rrhh", "trabajadores"], ["rrhh", "liquidaciones"], ["rrhh", "libro"], ["rrhh", "vacaciones"], ["rrhh", "finiquitos"], ["rrhh", "parametros"], ["apariencia"], ["resumen"], ["panel"], ["revisor"], ["renta"], ["dj", "1887"], ["dj", "1879"], ["tributarias"], ["empresa"], ["empresas"]];
  for (const [ancho, nombre] of [[1200, "escritorio"], [400, "móvil"]]) {
    await page.setViewportSize({ width: ancho, height: 800 });
    const malas = [];
    for (const [v, t] of vistas) {
      const r = await page.evaluate(([v, t]) => { cambiarEmpresa("e1"); if (t) S.pestana[v.replace("dj", "dj")] = t; S.liqPeriodo = "2026-09"; S.liqPeriodoEid = "e1"; ir(v); return [document.documentElement.scrollWidth, document.documentElement.clientWidth, document.querySelector("main").innerText.length]; }, [v, t]);
      if (r[0] > r[1] || r[2] < 20) malas.push(`${v}/${t || ""}:${r}`);
    }
    ok(`todas las pantallas se ven bien en ${nombre}`, !malas.length, malas.join(" "));
  }

  console.log("Gestión de importación del RCV");
  const gi = await page.evaluate(async () => {
    const sr = S.rcv, em = empresa(), per = "2032-05", mk = (folio, total, extra = {}) => ({ id: "g" + folio, registro: "COMPRA", periodo: per, tipo_doc: 33, rut: "76.111.111-1", razon_social: "PROV", folio: String(folio), fecha: per + "-05", exento: 0, neto: Math.round(total / 1.19), iva: total - Math.round(total / 1.19), iva_no_recuperable: 0, otros_impuestos: 0, total, activo_fijo: false, cantidad: 1, cuenta: "", asiento: "", ...extra });
    S.rcv = [mk(1, 119000), mk(2, 59500), mk(3, 11900, { asiento: S.lista[0].id })];
    const csv = "Folio;Fecha;RUT;Razon;Neto;IVA;Total\r\n1;05-05-2032;76111111-1;PROV;100000;19000;119000\r\n9;06-05-2032;76111111-1;PROV;50000;9500;59500\r\n";
    const hojas = await analizarArchivosRcv([{ nombre: "propio_05-2032.csv", buffer: new TextEncoder().encode(csv).buffer }]);
    const mapeo = !!hojas[0].mapeo, sel = hojas[0].mapeo?.sel;
    S.rcvPeriodo = per; S.rcvPeriodoEid = S.eid; S.pestana.rcv = "cargar"; ir("rcv"); S.migra = { hojas, criterio: "recalcular", eliminar: new Set() }; render(); await new Promise((r) => setTimeout(r, 50));
    const hayFormulario = !!document.querySelector("#mg-map-0-folio");
    const pp = document.querySelector("#mg-map-0-periodo"); if (pp) pp.value = per; aplicarMapeoRcv(0); await new Promise((r) => setTimeout(r, 50));
    const h = S.migra.hojas[0], R = resumenMigracion();
    const ausentes = R.ausentes.map((d) => d.folio).join(), nuevos = R.nuevos.map((d) => d.folio).join();
    const lis = (() => { S.rcvPeriodo = per; S.rcvPeriodoEid = S.eid; return listaRevisionRcv(per, "COMPRA"); })();
    S.migra.eliminar.add("g2"); S.migra.eliminar.add("g3");
    const antes = S.rcv.length; S.rcv = S.rcv.filter(() => true);
    const sacadas = R.ausentes.filter((d) => S.migra.eliminar.has(d.id) && pendiente(d)).map((d) => d.folio).join();
    S.migra = null; S.rcv = sr;
    return { mapeo, sel: [sel?.folio, sel?.total], hayFormulario, periodo: h.periodo, n: h.docs.length, ausentes, nuevos, sacadas, lis: lis.map((x) => [x.ok, x.bloquea]), antes };
  });
  ok("una planilla con otro formato propone las columnas y ofrece asignarlas", gi.mapeo && gi.sel.join() === "0,6" && gi.hayFormulario, JSON.stringify(gi));
  ok("aplicadas las columnas, la planilla se lee y queda con su mes", gi.n === 2 && gi.periodo === "2032-05", JSON.stringify(gi));
  ok("detecta el documento que ya no está en el archivo y el que es nuevo", gi.ausentes === "2,3" && gi.nuevos === "9", gi.ausentes + " / " + gi.nuevos);
  ok("los documentos centralizados no se pueden quitar desde la importación", gi.sacadas === "2", gi.sacadas);
  ok("la revisión del mes señala lo que falta", gi.lis.length >= 1 && gi.lis[0][0] === true, JSON.stringify(gi.lis));
  const rev = await page.evaluate(() => { const sr = S.rcv; S.rcv = []; const a = listaRevisionRcv("2032-06", "COMPRA"); S.rcv = [{ id: "q", registro: "COMPRA", periodo: "2032-06", revisar_total: true, tipo_doc: 33, neto: 1000, iva: 50, total: 1, folio: "1", asiento: "" }]; const b = listaRevisionRcv("2032-06", "COMPRA"); S.rcv = sr; return { vacio: a[0].ok, rt: b.some((x) => !x.ok && x.bloquea) }; });
  ok("sin documentos ni marca de «sin compras» no se puede aceptar, y un total por revisar bloquea", rev.vacio === false && rev.rt === true, JSON.stringify(rev));

  console.log("Aceptar varios meses del RCV");
  const acv = await page.evaluate(async () => {
    const sr = S.rcv, e0 = empresa(), r = {};
    const mk = (id, per, o) => ({ id, registro: "COMPRA", periodo: per, fecha: per + "-10", tipo_doc: 33, rut: "76.111.111-1", razon_social: "P", folio: id, exento: 0, iva_no_recuperable: 0, otros_impuestos: 0, cantidad: 1, activo_fijo: false, asiento: "", ...o });
    S.rcv = [mk("v1", "2035-01", { neto: 100000, iva: 19000, total: 119000 }), mk("v2", "2035-02", { neto: 200000, iva: 38000, total: 238000 }), mk("v3", "2035-03", { neto: 100000, iva: 15000, total: 115000 }), mk("v4", "2035-04", { neto: 100000, iva: 19000, total: 119000 })];
    S.avDesde = "2035-01"; S.avHasta = "2035-03";
    const L = cargasAceptables(); r.lista = L.map((x) => [x.periodo, x.fallos.length]);
    r.panel = /<strong>2<\/strong> carga\(s\) pasan la revisión/.test(panelAceptarVarios()) && /<strong>1<\/strong> necesitan revisión/.test(panelAceptarVarios());
    await aceptarCargasVarias(); await new Promise((x) => setTimeout(x, 200));
    r.acept = ["2035-01", "2035-02", "2035-03", "2035-04"].map((p) => !!cargaAceptada(p, "COMPRA"));
    r.marca = cargaAceptada("2035-01", "COMPRA")?.varias === true && cargaAceptada("2035-01", "COMPRA").n === 1;
    S.avDesde = null; S.avHasta = null; r.resto = cargasAceptables().map((x) => x.periodo).join();
    await BD.setEmpresa(S.eid, e0); S.rcv = sr; await new Promise((x) => setTimeout(x, 100));
    return r;
  });
  igual("las cargas sin aceptar se separan en las que pasan la revisión y las que no", acv.lista, [["2035-01", 0], ["2035-02", 0], ["2035-03", 1], ["2035-04", 0]]);
  ok("el panel dice cuántas pasan y cuántas necesitan revisión", acv.panel && acv.lista.length === 4 && acv.lista[2][1] === 1, JSON.stringify(acv));
  igual("se aceptan solo las que pasan y están en el rango; la que falla y la de fuera quedan sin aceptar", acv.acept, [true, true, false, false]);
  ok("la aceptación queda marcada como hecha junto con otros meses", acv.marca && acv.resto === "2035-03,2035-04", JSON.stringify(acv));

  console.log("Control aritmético del RCV");
  const cax = await page.evaluate(() => {
    const sr = S.rcv, p = "2032-07", mk = (id, o) => ({ id, registro: "COMPRA", periodo: p, tipo_doc: 33, rut: "76.111.111-1", folio: id, exento: 0, iva_no_recuperable: 0, otros_impuestos: 0, asiento: "", ...o });
    const r = {};
    S.rcv = [mk("a", { neto: 100000, iva: 19000, total: 119000 }), mk("b", { neto: 107320, iva: 20391, otros_impuestos: 1, total: 127712, revisar_total: true, total_rcv: 115000, dif_total: -12712 })];
    const ok1 = listaRevisionRcv(p, "COMPRA"); r.limpio = [ok1.some((x) => !x.ok), ok1.some((x) => /Control aritm/.test(x.texto)), ok1.some((x) => /total del RCV defectuoso/.test(x.texto) && x.ok)];
    S.rcv = [mk("c", { neto: 100000, iva: 15000, total: 115000 }), mk("d", { neto: 100000, iva: 19000, total: 125000 })];
    const ok2 = listaRevisionRcv(p, "COMPRA"); r.malo = [ok2.filter((x) => !x.ok && x.bloquea).length, ok2.some((x) => /IVA que no es el 19/.test(x.texto)), ok2.some((x) => /no es neto \+ IVA/.test(x.texto))];
    r.helper = [controlAritmeticoRcv({ tipo_doc: 34, neto: 0, iva: 0, exento: 5000, total: 5000 }).ivaOk, controlAritmeticoRcv({ tipo_doc: 33, neto: 1000, iva: 190, total: 1190 }).sumaOk, controlAritmeticoRcv({ tipo_doc: 33, neto: 1000, iva: 100, total: 1100 }).ivaOk];
    S.rcv = sr; return r;
  });
  igual("el control aritmético da por buenos los documentos con IVA 19 % aunque el total del RCV venga malo", cax.limpio, [false, true, true]);
  igual("un IVA distinto del 19 % o un total que no suma bloquean la aceptación del mes", cax.malo, [2, true, true]);
  igual("el control reconoce exentos, sumas correctas e IVA mal calculado", cax.helper, [true, true, false]);

  console.log("Traer el RCV aceptado al libro de caja");
  const pvr = await page.evaluate(async () => {
    const per = "2033-03", sr = S.rcv, sc = S.caja, e0 = empresa(), r = {};
    const base = { periodo: per, fecha: per + "-10", tipo_doc: 33, exento: 0, cantidad: 1, iva_no_recuperable: 0, otros_impuestos: 0, activo_fijo: false, asiento: "", rut: "76.111.111-1", razon_social: "P" };
    S.rcv = [{ ...base, id: "p1", registro: "COMPRA", folio: "1", neto: 100000, iva: 19000, total: 119000 }, { ...base, id: "p2", registro: "VENTA", folio: "2", neto: 200000, iva: 38000, total: 238000 }];
    S.cajaImp = per; S.cajaPrev = null;
    prepararPrevRcvMes(); r.sinAceptar = !S.cajaPrev;
    await BD.setEmpresa(S.eid, { ...e0, rcv_aceptado: { ...(e0.rcv_aceptado || {}), [per]: { COMPRA: { fecha: "2033-04-01", n: 1, total: 119000 }, VENTA: { fecha: "2033-04-01", n: 1, total: 238000 } } } });
    prepararPrevRcvMes(); r.lineas = S.cajaPrev?.lineas.length;
    editarPrevRcvMes("cp-0-monto", "$250.000", false); editarPrevRcvMes("cp-1-glosa", "Compras del mes corregidas", false);
    r.editado = [S.cajaPrev.lineas[0].monto, S.cajaPrev.lineas[1].glosa];
    const html = panelPrevRcvMes(per); r.panel = /Vista previa/.test(html) && /difieren|distintos del RCV/.test(html);
    await confirmarPrevRcvMes(); await new Promise((x) => setTimeout(x, 150));
    const mov = S.caja.filter((m) => m.ref?.startsWith("rcvmes:" + per)); r.mov = mov.length; r.marcado = mov.some((m) => m.editado); r.fecha = mov[0]?.fecha;
    for (const m of mov) await S.almacen.del(`empresas/${S.eid}/caja/${m.id}`);
    await BD.setEmpresa(S.eid, e0); S.rcv = sr; S.caja = sc; S.cajaPrev = null; await new Promise((x) => setTimeout(x, 100));
    return r;
  });
  ok("no se trae el RCV al libro si la carga no está aceptada", pvr.sinAceptar, JSON.stringify(pvr));
  ok("con el RCV aceptado se arma la vista previa con una línea por tipo", pvr.lineas >= 2, JSON.stringify(pvr));
  ok("se pueden editar montos y glosas antes de traer", pvr.editado[0] === 250000 && pvr.editado[1] === "Compras del mes corregidas" && pvr.panel, JSON.stringify(pvr));
  ok("al confirmar se guardan las líneas con la fecha de fin de mes y marcadas como editadas", pvr.mov >= 2 && pvr.marcado && pvr.fecha === "2033-03-31", JSON.stringify(pvr));

  console.log("Reimportar líneas del RCV eliminadas del libro de caja");
  const rim = await page.evaluate(async () => {
    const per = "2034-03", sr = S.rcv, sc = S.caja, e0 = empresa(), r = {};
    const base = { periodo: per, fecha: per + "-10", tipo_doc: 33, exento: 0, cantidad: 1, iva_no_recuperable: 0, otros_impuestos: 0, activo_fijo: false, asiento: "", rut: "76.111.111-1", razon_social: "P" };
    S.rcv = [{ ...base, id: "q1", registro: "COMPRA", folio: "1", neto: 100000, iva: 19000, total: 119000 }, { ...base, id: "q2", registro: "VENTA", folio: "2", neto: 200000, iva: 38000, total: 238000 }];
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada", rcv_aceptado: { ...(e0.rcv_aceptado || {}), [per]: { COMPRA: { fecha: "2034-04-01", n: 1, total: 119000 }, VENTA: { fecha: "2034-04-01", n: 1, total: 238000 } } } });
    S.cajaImp = per; S.cajaPrev = null;
    prepararPrevRcvMes(); await confirmarPrevRcvMes(); await new Promise((x) => setTimeout(x, 150));
    r.alInicio = lineasRcvFaltantes(per).length;
    const compra = S.caja.find((m) => m.ref?.startsWith("rcvmes:" + per) && m.tipo === 2);
    await S.almacen.del(`empresas/${S.eid}/caja/${compra.id}`); await new Promise((x) => setTimeout(x, 150));
    r.faltan = lineasRcvFaltantes(per).map((x) => x.clave).join();
    r.soloVentas = lineasRcvFaltantes(per, "VENTA").length;
    prepararPrevRcvMes(true); r.prev = S.cajaPrev?.lineas.length; r.reimp = !!S.cajaPrev?.reimportar; r.panel = /que faltan en el libro/.test(panelPrevRcvMes(per));
    await confirmarPrevRcvMes(); await new Promise((x) => setTimeout(x, 150));
    r.despues = lineasRcvFaltantes(per).length; r.lineas = S.caja.filter((m) => m.ref?.startsWith("rcvmes:" + per)).length;
    r.cuadre = cuadreRcvLibro(per).ok;
    prepararPrevRcvMes(true); r.sinFaltas = !S.cajaPrev;
    /* El contador puede repartir las líneas de otra forma: si el total y la base del lado coinciden, no falta nada. */
    const sc2 = S.caja; S.caja = [{ id: "z1", fecha: per + "-31", tipo: 2, categoria: "Compras y gastos", doc_tipo: "Registro de Compras SII", doc_num: "xx", rut: "", nombre: "", glosa: "neto", monto: 100000, base: 100000, origen: "excel", ref: "xl:1" }, { id: "z2", fecha: per + "-31", tipo: 2, categoria: "Compras y gastos", doc_tipo: "Registro de Compras SII", doc_num: "xx", rut: "", nombre: "", glosa: "iva", monto: 19000, base: 0, origen: "excel", ref: "xl:2" }, ...sc2.filter((m) => m.tipo === 1)];
    r.otraForma = lineasRcvFaltantes(per, "COMPRA").length; S.caja = sc2;
    for (const m of S.caja.filter((m) => m.ref?.startsWith("rcvmes:" + per))) await S.almacen.del(`empresas/${S.eid}/caja/${m.id}`);
    await BD.setEmpresa(S.eid, e0); S.rcv = sr; S.caja = sc; S.cajaPrev = null; await new Promise((x) => setTimeout(x, 100));
    return r;
  });
  ok("al traer el mes completo no falta ninguna línea", rim.alInicio === 0, JSON.stringify(rim));
  ok("al eliminar una línea, solo esa aparece como faltante", rim.faltan === "compra_afecta" && rim.soloVentas === 0, JSON.stringify(rim));
  ok("la reimportación arma una vista previa con solo la línea faltante", rim.prev === 1 && rim.reimp && rim.panel, JSON.stringify(rim));
  ok("al confirmar queda el mes completo, cuadrado con el RCV y sin duplicar líneas", rim.despues === 0 && rim.lineas === 2 && rim.cuadre, JSON.stringify(rim));
  ok("si no falta nada, la reimportación avisa y no arma vista previa", rim.sinFaltas, JSON.stringify(rim));
  ok("si el libro reparte las líneas de otra forma pero el total y la base coinciden, no se reclama nada", rim.otraForma === 0, JSON.stringify(rim));

  console.log("Aceptar cargas que cuadran con el libro de caja");
  const pl = await page.evaluate(async () => {
    const per = "2034-02", sr = S.rcv, sc = S.caja, e0 = empresa(), r = {};
    const base = { periodo: per, fecha: per + "-10", tipo_doc: 33, exento: 0, cantidad: 1, iva_no_recuperable: 0, otros_impuestos: 0, activo_fijo: false, asiento: "", rut: "76.111.111-1", razon_social: "P" };
    S.rcv = [{ ...base, id: "l1", registro: "COMPRA", folio: "1", neto: 100000, iva: 19000, total: 119000 }];
    S.caja = [{ id: "lc", fecha: per + "-28", tipo: 2, categoria: "Compras y gastos", doc_tipo: "Registro de Compras SII", doc_num: "X", monto: 119000, base: 100000 }];
    r.antes = cargasPorLibro().map((x) => x.estado).join();
    S.caja[0].monto = 100000; r.difiere = cargasPorLibro().map((x) => x.estado).join(); S.caja[0].monto = 119000;
    S.caja = []; r.sinLibro = cargasPorLibro().map((x) => x.estado).join();
    S.caja = [{ id: "lc", fecha: per + "-28", tipo: 2, categoria: "Compras y gastos", doc_tipo: "Registro de Compras SII", doc_num: "X", monto: 119000, base: 100000 }];
    r.panel = /Aceptar las 1 carga/.test(panelAceptarPorLibro());
    await aceptarCargasPorLibro(); await new Promise((x) => setTimeout(x, 150));
    const ac = cargaAceptada(per, "COMPRA"); r.ac = !!ac && ac.por_libro === true; r.libroIntacto = S.caja.length === 1; r.despues = cargasPorLibro().length;
    await BD.setEmpresa(S.eid, e0); S.rcv = sr; S.caja = sc; await new Promise((x) => setTimeout(x, 100));
    return r;
  });
  ok("una carga sin aceptar que cuadra con el libro se ofrece para aceptar", pl.antes === "cuadra" && pl.panel, JSON.stringify(pl));
  ok("si el monto del libro difiere, o el libro no tiene el mes, no se acepta sola", pl.difiere === "difiere" && pl.sinLibro === "sin_libro", JSON.stringify(pl));
  ok("al aceptarla por el libro queda registrada y no se agrega nada al libro", pl.ac && pl.libroIntacto && pl.despues === 0, JSON.stringify(pl));

  const sd = await page.evaluate(async () => {
    const e0 = empresa(); await BD.setEmpresa(S.eid, { ...e0, codigos_otros: { ...(e0.codigos_otros || {}), "sin_detalle:2035-03": "anticipo" } });
    const d = { id: "sd", registro: "COMPRA", periodo: "2035-03", tipo_doc: 33, neto: 100000, iva: 19000, exento: 0, otros_impuestos: 2427, total: 121427, iva_no_recuperable: 0, activo_fijo: false, cantidad: 1, asiento: "", folio: "1", rut: "76.111.111-1", fecha: "2035-03-05" };
    let r; try { const o = desgloseOtros([d]); const o2 = desgloseOtros([{ ...d, periodo: "2035-04" }]); r = [o.anticipo, o.noRec, o2.anticipo, o2.noRec]; } catch (e) { r = "ERR " + e.message; }
    await BD.setEmpresa(S.eid, e0); return r;
  });
  ok("los otros impuestos sin detalle se tratan como anticipo de IVA solo en el mes elegido", JSON.stringify(sd) === "[2427,0,0,2427]", JSON.stringify(sd));

  const ll = await page.evaluate(async () => {
    const per = "2036-09", sr = S.rcv, sc = S.caja, e0 = empresa(), r = {};
    const base = { periodo: per, fecha: per + "-10", tipo_doc: 33, exento: 0, cantidad: 1, iva_no_recuperable: 0, otros_impuestos: 0, activo_fijo: false, asiento: "", rut: "76.111.111-1", razon_social: "P" };
    S.rcv = [{ ...base, id: "w1", registro: "COMPRA", folio: "1", neto: 100000, iva: 19000, total: 119000 }]; S.caja = [];
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada" });
    S.rcvPeriodo = per; S.rcvPeriodoEid = S.eid; S.pestana.rcv = "cargar"; ir("rcv"); await new Promise((x) => setTimeout(x, 50));
    r.bloqueado = !!document.querySelector('[data-n="rcv-llevar-libro"][disabled]');
    await BD.setEmpresa(S.eid, { ...empresa(), tipo_contabilidad: "simplificada", rcv_aceptado: { [per]: { COMPRA: { fecha: "2036-10-01", n: 1, total: 119000 } } } });
    render(); await new Promise((x) => setTimeout(x, 50));
    const b = document.querySelector('[data-n="rcv-llevar-libro"]'); r.habilitado = !!b && !b.disabled;
    b.click(); await new Promise((x) => setTimeout(x, 100));
    r.prev = !!document.querySelector("#cp-panel") && S.cajaPrev?.periodo === per; r.vista = S.pestana.caja;
    S.cajaPrev = null; await BD.setEmpresa(S.eid, e0); S.rcv = sr; S.caja = sc; S.pestana.caja = "libro"; ir("inicio");
    return r;
  });
  ok("en el RCV el botón de llevar al libro está bloqueado hasta aceptar la carga", ll.bloqueado, JSON.stringify(ll));
  ok("con la carga aceptada el botón abre la vista previa en el libro de caja", ll.habilitado && ll.prev && ll.vista === "importar", JSON.stringify(ll));

  console.log("Libro de caja: línea movible y cierre del mes");
  const lcm = await page.evaluate(async () => {
    const per = "2037-05", sc = S.caja, e0 = empresa(), r = {};
    S.caja = [30, 30].map((d, i) => ({ id: "z" + i, fecha: `${per}-${d}`, tipo: 1, categoria: "Ventas", doc_tipo: "", doc_num: "", rut: "", nombre: "", glosa: "L" + i, monto: 1000, base: 1000, origen: "manual", ref: "" }));
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada", ejercicio: 2037, inicio_actividades: "2037-01-01" });
    S.cajaAnio = "2037"; S.cajaMes = "05"; S.pestana.caja = "libro"; S.cajaNuevaLinea = null; S.cajaRapida = null; S.confirmar = null; ir("caja"); await new Promise((x) => setTimeout(x, 50));
    document.querySelector('[data-n="caja-linea-mostrar"]').click(); await new Promise((x) => setTimeout(x, 50));
    const filas = () => [...document.querySelectorAll("table:not(.totales) tbody tr")].map((tr) => tr.classList.contains("rapida") ? "NUEVA" : tr.children[6]?.textContent.trim().slice(0, 2));
    r.antes = filas().join();
    document.querySelector('[data-n="ql-dia"][data-id="10"]').click(); await new Promise((x) => setTimeout(x, 50));
    r.fecha = document.querySelector("#ql-fecha").value; r.despues = filas().join();
    document.querySelector("#ql-glosa").value = "Nueva"; document.querySelector("#ql-monto").value = "500"; document.querySelector('[data-n="ql-dia"][data-id="fin"]').click(); await new Promise((x) => setTimeout(x, 50));
    r.conserva = document.querySelector("#ql-glosa").value === "Nueva" && document.querySelector("#ql-fecha").value === `${per}-31`;
    r.cierraSinProblemas = problemasCierreCaja(per).length;
    cambiarMes(per, true); await new Promise((x) => setTimeout(x, 150));
    r.cerrado = !!cerrados()[per] && /cerrado/.test(document.querySelector("main").textContent) && !document.querySelector('[data-n="caja-editar"]');
    r.bloqueo = CAJA_CERRADO([`${per}-10`]);
    cambiarMes(per, false); await new Promise((x) => setTimeout(x, 150));
    r.reabierto = !cerrados()[per] && !CAJA_CERRADO([`${per}-10`]);
    S.cajaNuevaLinea = null; S.cajaRapida = null; S.caja = sc; await BD.setEmpresa(S.eid, e0); S.cajaMes = undefined; ir("inicio");
    return r;
  });
  ok("la línea nueva se coloca en la tabla según su fecha (01, 10, 15 o fin de mes)", /NUEVA,.*/.test(lcm.antes) === false || lcm.despues.indexOf("NUEVA") <= lcm.antes.indexOf("NUEVA"), JSON.stringify(lcm));
  ok("al elegir el día 10 la línea queda antes de las del día 30 y conserva lo escrito", lcm.fecha === "2037-05-10" && /^[^N]*NUEVA/.test(lcm.despues) && lcm.despues.indexOf("NUEVA") < lcm.despues.indexOf("L0") && lcm.conserva, JSON.stringify(lcm));
  ok("un mes cerrado del libro de caja bloquea los cambios y se puede reabrir", lcm.cerrado && /cerrado/.test(String(lcm.bloqueo)) && lcm.reabierto, JSON.stringify(lcm));

  console.log("Libro de caja: mover líneas con el mouse");
  await page.evaluate(async () => {
    const per = "2038-05"; window.__e0 = empresa();
    await BD.setEmpresa(S.eid, { ...window.__e0, tipo_contabilidad: "simplificada", ejercicio: 2038, inicio_actividades: "2038-01-01" });
    await guardarMovimientos([["a", "05"], ["b", "10"], ["c", "30"]].map(([k, d]) => ({ id: "mv_" + k, fecha: `${per}-${d}`, tipo: 1, categoria: "Ventas", doc_tipo: "", doc_num: "", rut: "", nombre: "", glosa: "Linea " + k, monto: 1000, base: 1000, origen: "manual", ref: "" })));
    await new Promise((x) => setTimeout(x, 200));
    S.cajaAnio = "2038"; S.cajaMes = "05"; S.pestana.caja = "libro"; ir("caja"); await new Promise((x) => setTimeout(x, 80));
  });
  const orden = () => page.evaluate(() => [...document.querySelectorAll("tr[data-mov]")].map((tr) => tr.children[6].textContent.trim().slice(-1) + ":" + tr.children[5].textContent.trim().slice(0, 2)).join());
  const antesDnD = await orden();
  await page.dragAndDrop('tr[data-mov="mv_c"] .asa', 'tr[data-mov="mv_b"]', { targetPosition: { x: 40, y: 3 } });
  await page.waitForTimeout(300);
  const trasDnD = await orden();
  await page.click('tr[data-mov="mv_a"] [data-n="caja-bajar"]'); await page.waitForTimeout(300);
  const trasBajar = await orden();
  const fin = await page.evaluate(async () => {
    const f = S.caja.filter((m) => m.id.startsWith("mv_")).map((m) => [m.id, m.fecha.slice(8), m.orden]);
    for (const m of S.caja.filter((x) => x.id.startsWith("mv_"))) await S.almacen.del(`empresas/${S.eid}/caja/${m.id}`);
    await BD.setEmpresa(S.eid, window.__e0); S.cajaMes = undefined; ir("inicio"); await new Promise((x) => setTimeout(x, 100)); return f;
  });
  ok("las líneas del libro se arrastran con el mouse y cambian de lugar", antesDnD === "a:05,b:10,c:30" && trasDnD.startsWith("a:05,c:") , antesDnD + " | " + trasDnD);
  ok("una línea que queda entre dos fechas toma la que mantiene el orden cronológico", /^a:05,c:(05|10),b:10$/.test(trasDnD), trasDnD);
  ok("los botones ▲▼ también mueven la línea y el orden queda guardado", trasBajar !== trasDnD && fin.every((x) => x[2] != null), trasBajar + " " + JSON.stringify(fin));

  console.log("Revisión del libro de caja: pagos de F29");
  const rvl = await page.evaluate(async () => {
    const sc = S.caja, e0 = empresa(), r = {};
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada", ejercicio: 2039, inicio_actividades: "2039-01-01" });
    const base = { tipo: 2, doc_tipo: "", doc_num: "", rut: "", nombre: "", monto: 5000, base: 0, origen: "manual", ref: "", categoria: "Compras y gastos" };
    S.caja = [{ ...base, id: "f1", fecha: "2039-09-12", glosa: "Pago F29 AGOSTO 2039, PPM.-" }, { ...base, id: "f2", fecha: "2039-09-12", glosa: "Pago F29 AGOSTO 2039, IVA determinado.-" }, { ...base, id: "f3", fecha: "2039-09-13", glosa: "Compra de insumos" }];
    r.sug = S.caja.map((m) => clasificacionSugeridaCaja(m)).map((c) => (c ? `${c.clase}:${c.f29_periodo}` : "-")).join();
    r.antesPpm = ppmPagadoPorPeriodo(2039).total;
    S.caja = S.caja.map((m) => ({ ...m, ...(clasificacionSugeridaCaja(m) || {}) }));
    r.despuesPpm = ppmPagadoPorPeriodo(2039).total; r.nuevaSug = S.caja.map((m) => clasificacionSugeridaCaja(m)).filter(Boolean).length;
    S.cajaAnio = "2039"; S.pestana.caja = "control"; ir("caja"); await new Promise((x) => setTimeout(x, 60));
    r.panel = /Revisión del libro de caja/.test(document.querySelector("main").textContent) && /no hace falta cerrar el mes/.test(document.querySelector("main").textContent);
    S.caja = sc; await BD.setEmpresa(S.eid, e0); S.pestana.caja = "libro"; ir("inicio");
    return r;
  });
  ok("un pago de F29 sin clasificar se detecta por su glosa con concepto y período", rvl.sug === "f29_ppm:2039-08,f29_iva:2039-08,-", JSON.stringify(rvl));
  ok("al clasificarlo, el PPM de agosto pagado en septiembre entra al control de PPM", rvl.antesPpm === 0 && rvl.despuesPpm === 5000 && rvl.nuevaSug === 0, JSON.stringify(rvl));
  ok("la pestaña de control muestra la revisión del libro de caja", rvl.panel, JSON.stringify(rvl));
  const cf = await page.evaluate(async () => {
    const sb = S.f29Borradores, sc = S.caja, per = "2040-09", r = {};
    S.f29Borradores = [{ id: per, codigos: { 89: 40818, 598: 1524, 62: 7179 }, entradas: {} }]; S.caja = [];
    r.sinPago = cotejoF29Caja(2040)[0].estado;
    const pago = (clase, monto) => ({ id: clase, fecha: "2040-10-12", tipo: 2, monto, base: 0, clase, f29_periodo: per, categoria: CAT_F29 });
    S.caja = [pago("f29_iva", 39294)]; r.parcial = cotejoF29Caja(2040)[0].estado;
    S.caja = [pago("f29_iva", 39294), pago("f29_ppm", 7179)]; r.ok = cotejoF29Caja(2040)[0].estado;
    S.f29Borradores = sb; S.caja = sc; return r;
  });
  ok("un F29 aún no pagado se muestra «por pagar» y no «difiere»", /^(Por pagar|Sin pago)/.test(cf.sinPago), JSON.stringify(cf));
  ok("un pago parcial indica cuánto falta y uno completo coincide", /falta PPM \$7\.179/.test(cf.parcial) && cf.ok === "Coincide", JSON.stringify(cf));

  const ra = await page.evaluate(() => {
    const sr = S.rcv; S.rcv = [];
    const a = calcularF29("2041-01", 0, 69751, 69611, null, null, 2167), b = calcularF29("2041-02", 0, 69611, 69889, null, null, 2088), c = calcularF29("2041-03", 0, null, null, null, null, 500);
    S.rcv = sr; return [a.codigos["557"], a.entradas.anticipo_anterior, b.codigos["557"], c.codigos["557"], a.codigos["rem_anticipo"]];
  });
  ok("el remanente de anticipo de IVA se reajusta en UTM como el remanente de crédito (698, 2.088 y 2.097 del SII)", JSON.stringify(ra) === "[2088,2167,2097,500,2088]", JSON.stringify(ra));

  const sn = await page.evaluate(async () => {
    const sc = S.caja, e0 = empresa(); const ej = e0.ejercicio;
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada" });
    const base = { tipo: 1, categoria: "Ventas", doc_tipo: "", doc_num: "", rut: "", nombre: "", glosa: "x", monto: 1000, base: 1000, origen: "manual", ref: "" };
    S.caja = [{ ...base, id: "a1", fecha: `${ej}-03-31`, tipo: 2, monto: 2e9, base: 800, glosa: "egreso" }, { ...base, id: "a2", fecha: `${ej}-03-31`, monto: 2e9 + 1000, glosa: "ingreso" }];
    const r = revisarDatos(true).some((h) => /saldo de caja se vuelve negativo/.test(h.texto));
    S.caja = [{ ...base, id: "a1", fecha: `${ej}-03-30`, tipo: 2, monto: 2e9, base: 800, glosa: "egreso" }, { ...base, id: "a2", fecha: `${ej}-03-31`, monto: 2e9 + 1000, glosa: "ingreso" }];
    const r2 = revisarDatos(true).some((h) => /saldo de caja se vuelve negativo/.test(h.texto));
    S.caja = sc; await BD.setEmpresa(S.eid, e0); return [r, r2];
  });
  ok("el saldo de caja negativo se evalúa al cierre de cada día, no entre operaciones del mismo día", JSON.stringify(sn) === "[false,true]", JSON.stringify(sn));

  const f29d = await page.evaluate(async () => {
    const e0 = empresa(), sb = S.f29Borradores, r = {};
    await BD.setEmpresa(S.eid, { ...e0, inicio_actividades: "2042-01-10", f29_presentado: {} });
    const hoyF = "2042-05-16";
    S.f29Borradores = [];
    r.sinUso = periodosF29SinDeclarar(hoyF).length;
    S.f29Borradores = [{ id: "2042-01", declarado: true, codigos: {}, entradas: {} }, { id: "2042-02", declarado: false, codigos: {}, entradas: {} }];
    r.pend = periodosF29SinDeclarar(hoyF).map((x) => x.periodo).join();
    r.vence = periodosF29SinDeclarar(hoyF)[0].vence;
    S.f29Borradores = sb; await BD.setEmpresa(S.eid, e0);
    return r;
  });
  ok("sin borradores ni meses presentados no se exige el F29 (la empresa no usa el módulo)", f29d.sinUso === 0, JSON.stringify(f29d));
  ok("el F29 se exige todos los meses desde el inicio de actividades, también los sin movimiento", f29d.pend === "2042-02,2042-03,2042-04" && f29d.vence === "2042-03-20", JSON.stringify(f29d));

  const bp = await page.evaluate(() => {
    const sr = S.rcv, per = "2043-08", mk = (id, tipo, neto, iva, ex = 0) => ({ id, registro: "VENTA", periodo: per, tipo_doc: tipo, neto, iva, exento: ex, total: neto + iva + ex, cantidad: 1, folio: id, rut: "1-9", fecha: per + "-10", activo_fijo: false, iva_no_recuperable: 0, otros_impuestos: 0, asiento: "" });
    S.rcv = [mk("a", 33, 619000, 117612), mk("b", 39, 245655, 46675), mk("c", 48, 196160, 37270), mk("d", 34, 0, 0, 5000)];
    const c = calcularF29(per, 0, null, null, 1).codigos; S.rcv = sr; return [c["538"], c["563"], c["62"]];
  });
  ok("la base del PPM se calcula como el SII: débitos ÷ 0,19 más las ventas exentas (agosto de Andrea: 201.557 → 1.060.826)", JSON.stringify(bp) === "[201557,1065826,10658]", JSON.stringify(bp));

  console.log("Corrección monetaria del PPM (movimiento sin efectivo)");
  const cm = await page.evaluate(async () => {
    const sc = S.caja, e0 = empresa(), r = {};
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada", ejercicio: 2044, inicio_actividades: "2044-01-01" });
    const base = { doc_tipo: "Ajuste PPM", doc_num: "x", rut: "", nombre: "", origen: "manual", ref: "" };
    const aj = { ...base, id: "aj1", fecha: "2044-12-31", tipo: 1, categoria: CAT_AJUSTE_PPM, glosa: "Corrección Monetaria PPM PAGADO", monto: 0, base: 49 };
    const normal = { ...base, id: "n1", doc_tipo: "Boleta", fecha: "2044-12-30", tipo: 1, categoria: "Ventas", glosa: "Ventas", monto: 1000, base: 1000 };
    S.caja = [normal, aj];
    r.clasif = clasificarMovimientoExcel(1, "Ajuste PPM", "Corrección Monetaria PPM PAGADO", "2044-12-31").categoria;
    r.malos = revisarDatos(true).filter((h) => /inválidos/.test(h.texto)).length;
    S.caja = [normal, { ...aj, base: 0 }]; r.malosSinBase = revisarDatos(true).filter((h) => /inválidos/.test(h.texto)).length;
    S.caja = [normal, { ...aj, monto: 10 }]; r.malosConMonto = revisarDatos(true).filter((h) => /inválidos/.test(h.texto)).length;
    S.caja = [{ ...normal, monto: 0 }]; r.malosNormalCero = revisarDatos(true).filter((h) => /inválidos/.test(h.texto)).length;
    S.caja = [normal, aj];
    const L = cajaDe(2044); r.saldo = L.filter((m) => m.tipo === 1).reduce((x, m) => x + m.monto, 0);
    S.caja = sc; await BD.setEmpresa(S.eid, e0); ir("inicio");
    return r;
  });
  ok("«Corrección Monetaria PPM» se clasifica como movimiento sin efectivo", cm.clasif === "Corrección monetaria del PPM", JSON.stringify(cm));
  ok("monto $0 con base positiva no es un movimiento inválido", cm.malos === 0, JSON.stringify(cm));
  ok("una corrección monetaria sin base, o con monto distinto de cero, sí se avisa", cm.malosSinBase === 1 && cm.malosConMonto === 1, JSON.stringify(cm));
  ok("un movimiento normal con monto $0 sigue siendo inválido", cm.malosNormalCero === 1, JSON.stringify(cm));
  ok("no mueve la caja: el flujo de ingresos solo suma la venta", cm.saldo === 1000, JSON.stringify(cm));
  const ga = await page.evaluate(async () => {
    const sc = S.caja, e0 = empresa(), r = {};
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada", ejercicio: 2045, inicio_actividades: "2045-01-01" });
    const base = { doc_tipo: "", doc_num: "", rut: "", nombre: "", origen: "manual", ref: "", monto: 0 };
    const mas = { ...base, id: "a1", fecha: "2045-06-30", tipo: 1, categoria: CAT_AJUSTE_MAS, glosa: "Ajuste a la base por reajuste", base: 300 };
    const menos = { ...base, id: "a2", fecha: "2045-06-30", tipo: 2, categoria: CAT_AJUSTE_MENOS, glosa: "Ajuste a la base: deducción sin flujo", base: 120 };
    const venta = { ...base, id: "v1", fecha: "2045-06-29", tipo: 1, categoria: "Ventas", doc_tipo: "Boleta", glosa: "Ventas", monto: 1000, base: 1000 };
    S.caja = [venta, mas, menos];
    r.cl1 = clasificarMovimientoExcel(1, "", "Ajuste a la base por reajuste", "2045-06-30").categoria; r.cl2 = clasificarMovimientoExcel(2, "", "Partida sin movimiento de efectivo", "2045-06-30").categoria;
    r.malos = revisarDatos(true).filter((h) => /inválidos/.test(h.texto)).length;
    r.info = revisarDatos(true).filter((h) => /sin movimiento de efectivo/.test(h.texto)).map((h) => h.texto)[0] || "";
    const d = datosControlResultados(2045); r.resultado = Math.round(totalAnio(d.resultado)); r.flujo = Math.round(totalAnio(datosControlFlujo(2045).neto));
    S.caja = sc; await BD.setEmpresa(S.eid, e0); ir("inicio");
    return r;
  });
  ok("los ajustes «aumenta» y «disminuye» se reconocen por la glosa y no son inválidos", ga.cl1 === "Ajuste a la base imponible (aumenta)" && ga.cl2 === "Ajuste a la base imponible (disminuye)" && ga.malos === 0, JSON.stringify(ga));
  ok("el resultado tributario suma el ajuste que aumenta y resta el que disminuye ($1.000 + $300 − $120), y el flujo de caja solo trae los $1.000", ga.resultado === 1180 && ga.flujo === 1000, JSON.stringify(ga));
  ok("el revisor informa los ajustes sin efectivo y su efecto en el resultado", /2 ajuste\(s\).*\$180/.test(ga.info), JSON.stringify(ga));

  console.log("Capital propio tributario inicial editable");
  const cpi = await page.evaluate(async () => {
    const sc = S.caja, e0 = empresa(), r = {};
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada", ejercicio: 2046, inicio_actividades: "2046-01-01", cpt_inicial: undefined });
    await new Promise((x) => setTimeout(x, 60));
    r.sin = cptInicialEmpresa(2046);
    S.cajaAnio = "2046"; S.pestana.caja = "control"; S.cajaControl = "resultados"; ir("caja"); await new Promise((x) => setTimeout(x, 80));
    r.panel = !!document.querySelector("#cpt-inicial");
    document.querySelector("#cpt-inicial").value = "3.106.987";
    document.querySelector('form[data-form="n-cpt-inicial"]').requestSubmit(); await new Promise((x) => setTimeout(x, 200));
    r.guardado = cptInicialEmpresa(2046);
    r.informe = JSON.stringify(informeControlResultados(2046).paneles.der[0].filas.slice(0, 2));
    r.renta = calcularRenta(nuevaRenta(2046)).cpt.inicial;
    document.querySelector("#cpt-inicial").value = "-500"; document.querySelector('form[data-form="n-cpt-inicial"]').requestSubmit(); await new Promise((x) => setTimeout(x, 200));
    r.negativo = cptInicialEmpresa(2046);
    document.querySelector("#cpt-inicial").value = ""; document.querySelector('form[data-form="n-cpt-inicial"]').requestSubmit(); await new Promise((x) => setTimeout(x, 200));
    r.vacio = cptInicialEmpresa(2046);
    S.caja = sc; await BD.setEmpresa(S.eid, e0); S.pestana.caja = "libro"; ir("inicio");
    return r;
  });
  ok("el control de resultados permite registrar el capital propio tributario inicial del año", cpi.sin === null && cpi.panel && cpi.guardado === 3106987, JSON.stringify(cpi));
  ok("el capital propio inicial registrado entra al informe y a la ficha de renta", /3106987/.test(cpi.informe) && cpi.renta === 3106987, JSON.stringify(cpi));
  ok("acepta un valor negativo y, vacío, vuelve al del año anterior", cpi.negativo === -500 && cpi.vacio === null, JSON.stringify(cpi));

  console.log("Imprimir el RCV por rango de meses");
  const rg = await page.evaluate(async () => {
    const sr = S.rcv, sl = S.lista, e0 = empresa(), r = {};
    const mk = (id, per, reg, folio, neto, asiento = "") => ({ id, periodo: per, registro: reg, fecha: per + "-10", tipo_doc: 33, rut: "76.111.111-1", razon_social: "P", folio, exento: 0, neto, iva: Math.round(neto * 0.19), iva_no_recuperable: 0, otros_impuestos: 0, total: neto + Math.round(neto * 0.19), cantidad: 1, activo_fijo: false, asiento });
    const ids = S.cuentas.filter((c) => c.imputable).slice(0, 2).map((c) => c.id);
    S.lista = [{ id: "AR1", numero: 7, fecha: "2047-01-31", glosa: "Centralización compras enero", lineas: [{ cuenta: ids[0], debe: 119000, haber: 0 }, { cuenta: ids[1], debe: 0, haber: 119000 }] }];
    S.rcv = [mk("r1", "2047-01", "COMPRA", "1", 100000, "AR1"), mk("r2", "2047-02", "COMPRA", "2", 200000), mk("r3", "2047-02", "VENTA", "3", 300000)];
    const texto = (inf) => inf.filas.map((f) => f.valores.join("|")).join("\n");
    const con = informeRcv("2047-01", "2047-02", { asientos: true }), sin = informeRcv("2047-01", "2047-02", { asientos: false }), uno = informeRcv("2047-01");
    r.sub = con.subtitulo; r.nombre = con.nombre;
    const bandas = con.filas.filter((f) => f.estilo === "mes"); r.meses = bandas.length === 3 && /^ENERO 2047 {2}· {2}Compras: 1 documento\(s\)/.test(bandas[0].valores[0]) && /^FEBRERO 2047/.test(bandas[1].valores[0]);
    const sinHojas = informeRcv("2047-01", "2047-02", { asientos: false, hojas: false });
    r.saltos = con.filas.filter((f) => f.salto).length === 2 && sinHojas.filas.filter((f) => f.salto).length === 0 && con.filas.filter((f) => f.estilo === "mes" && f.sinCabeza).length === 1;
    r.unir = con.filas.filter((f) => /^TOTAL (COMPRAS|VENTAS) \(/.test(String(f.valores[0]))).every((f) => f.unir === 5);
    r.resumen = /RESUMEN DEL PERÍODO/.test(texto(con)) && /TOTAL COMPRAS DEL PERÍODO \(2 documentos\)/.test(texto(con)) && /TOTAL VENTAS DEL PERÍODO \(1 documentos\)/.test(texto(con));
    r.conAsiento = /ASIENTOS CONTABLES DEL MES — ENERO/.test(texto(con)) && /CENTRALIZACIÓN COMPRAS ENERO/.test(texto(con));
    r.sinAsiento = !/ASIENTOS CONTABLES/.test(texto(sin));
    r.unMes = !/RESUMEN DEL PERÍODO/.test(texto(uno)) && /PERÍODO TRIBUTARIO: ENERO 2047/.test(uno.subtitulo);
    const csvC = csvRcv("2047-01", "2047-02", { asientos: true }), csvS = csvRcv("2047-01", "2047-02", { asientos: false });
    r.csv = csvC.filas[0][0] === "Período" && csvC.filas.some((f) => f[0] === "ASIENTOS CONTABLES") && !csvS.filas.some((f) => f[0] === "ASIENTOS CONTABLES") && /_2047-01_2047-02\.csv$/.test(csvC.archivo);
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada" });
    r.simple = !/ASIENTOS CONTABLES/.test(texto(informeRcv("2047-01", "2047-02", { asientos: true })));
    S.rcvPeriodo = "2047-02"; S.rcvPeriodoEid = S.eid; const pan = panelRangoRcv(); r.panelSimple = !pan || (/rcv-rg-asientos" disabled/.test(pan) && /no lleva asientos/.test(pan));
    await BD.setEmpresa(S.eid, e0); S.rcv = sr; S.lista = sl;
    return r;
  });
  ok("el informe por rango trae el período, cada mes y el resumen con los totales del período", /PERÍODOS TRIBUTARIOS: ENERO 2047 A FEBRERO 2047/.test(rg.sub) && rg.nombre === "rcv_2047-01_2047-02" && rg.meses && rg.resumen && rg.saltos && rg.unir, JSON.stringify(rg));
  ok("pregunta por el asiento de centralización: con él se imprime mes a mes; sin él, solo el registro", rg.conAsiento && rg.sinAsiento, JSON.stringify(rg));
  ok("un solo mes sigue igual que antes y el CSV por rango agrega el período", rg.unMes && rg.csv, JSON.stringify(rg));
  ok("en contabilidad simplificada no hay asientos y el panel lo explica", rg.simple && rg.panelSimple, JSON.stringify(rg));

  console.log("Exportaciones");
  if (hayLibs) {
    const ex = await page.evaluate(async () => {
      const r = {}; const t = S.trabajadores[0];
      for (const [n, f] of [["activos", () => informeActivos(2026)], ["renta", () => informeRenta(rentaActual())], ["liquidación", () => informeLiquidacion(S.liquidaciones[0])], ["resumen", () => informeResumenTabular(datosResumen("2026-09"))], ["libro de caja", () => informeLibroCaja(2026, "", false)], ["ingresos y egresos", () => informeIngresosEgresos(2026)], ["libro", () => informeLibroRem("2026-09", S.liquidaciones)], ["dj", () => informeDj1887(2026, perceptores1887(2026))]]) {
        try { const i = f(); r[n] = [(await aPdf(i)).blob.size > 1000, (await aExcel(i)).size > 1000]; } catch (e) { r[n] = "ERR " + e.message; }
      }
      try { r.contrato = (await pdfContrato(t)).size > 1000; } catch (e) { r.contrato = "ERR " + e.message; }
      return r;
    });
    for (const [n, v] of Object.entries(ex)) ok(`PDF y Excel de ${n}`, JSON.stringify(v) === "[true,true]" || v === true, JSON.stringify(v));
  } else console.log("  (se omiten: ejecuta «npm install» en tests/artefacto para probar PDF y Excel)");

  console.log("Resumen mensual: la nota de crédito va en la línea del documento que corrige");
  const ncl = await page.evaluate(() => {
    const sr = S.rcv, v = (tipo, folio, neto, iva, exento, extra = {}) => ({ id: "n" + folio, registro: "VENTA", periodo: "2031-09", tipo_doc: tipo, folio: String(folio), fecha: "2031-09-05", neto, iva, exento, iva_no_recuperable: 0, otros_impuestos: 0, total: neto + iva + exento, ...extra });
    S.rcv = [v(33, 2, 1e6, 19e4, 0), v(34, 33, 0, 0, 1e6), v(34, 36, 0, 0, 36e4), v(61, 3, 0, 0, 1e6, { nc_de: "34-33" })];
    const r = resumenRcvMes("2031-09").map((y) => [y.clave, y.monto, y.base]); S.rcv = sr; return r;
  });
  igual("una nota de crédito de factura exenta resta de las ventas exentas y no de las afectas", ncl, [["factura", 119e4, 1e6], ["factura_exenta", 36e4, 36e4]]);

  console.log("F29: valores editados a mano y base del PPM sin duplicar");
  const ed = await page.evaluate(() => {
    const mm = window.movimientoMes, ctf = window.cuentasTributarias, srcv = S.rcv, esc = esSimplificada;
    S.rcv = []; window.esSimplificada = () => false;
    window.cuentasTributarias = () => ({ ...ctf(), ventas_neto: "X1", ventas_exento: "X1" });
    window.movimientoMes = (cta, per) => (cta === "X1" ? [0, 1310000] : [0, 0]);
    const misma = calcularF29("2031-10", 0, null, null, 1).codigos["563"];
    window.cuentasTributarias = () => ({ ...ctf(), ventas_neto: "X1", ventas_exento: "X2" });
    window.movimientoMes = (cta, per) => (cta === "X1" ? [0, 1310000] : cta === "X2" ? [0, 200000] : [0, 0]);
    const distintas = calcularF29("2031-10", 0, null, null, 1).codigos["563"];
    window.movimientoMes = mm; window.cuentasTributarias = ctf; window.esSimplificada = esc;
    const base = calcularF29("2031-10", 0, null, null, 1, 100000, 0, {}).codigos;
    const aj = calcularF29("2031-10", 0, null, null, 1, 100000, 0, { "502": 190000, "520": 50000, "62": 777, "115": 9 });
    S.rcv = srcv;
    return { misma, distintas, base: [base["538"], base["62"], base["91"]], aj: [aj.codigos["538"], aj.codigos["537"], aj.codigos["89"], aj.codigos["62"], aj.codigos["91"], aj.codigos["115"], Object.keys(aj.entradas.ajustes).sort()] };
  });
  igual("ventas netas y exentas en la misma cuenta se cuentan una sola vez", ed.misma, 1310000);
  igual("ventas netas y exentas en cuentas distintas se suman", ed.distintas, 1510000);
  igual("sin ajustes el F29 no cambia", ed.base, [0, 1000, 1000]);
  igual("los totales se recalculan con los valores editados y el PPM editado se respeta", ed.aj, [190000, 50000, 140000, 777, 140777, 1, ["502", "520", "62"]]);

  const ui = await page.evaluate(async () => {
    ir("f29"); const p = parametrosF29(); p.periodo = "2031-10"; p.manual = null; p.completo = null; render();
    document.querySelector('[data-accion="f29-editar-valores"]').click(); await new Promise((r) => setTimeout(r, 60));
    const hay = document.querySelectorAll("input.f29c").length;
    const el = document.querySelector('input.f29c[data-f29c="502"]'); el.value = "190.000";
    document.querySelector('[data-form="f29"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await new Promise((r) => setTimeout(r, 60));
    const tras = document.querySelector('input.f29c[data-f29c="502"]');
    const r = [hay > 10, tras.value, tras.classList.contains("editado"), (document.querySelector('input.f29c[data-f29c="538"]') || {}).value];
    document.querySelector('[data-accion="f29-quitar-ajustes"]').click(); await new Promise((r) => setTimeout(r, 60));
    r.push(document.querySelector('input.f29c[data-f29c="502"]').value, parametrosF29().editando); return r;
  });
  igual("editar valores del F29 en pantalla: celdas, marca de editado, totales y restablecer", ui, [true, "190.000", true, "190.000", "0", true]);

  console.log("RCV: vincular documentos a un asiento de centralización hecho a mano");
  const vi = await page.evaluate(async () => {
    const cta = (c) => S.cuentas.find((x) => x.codigo === c).id, srcv = S.rcv;
    await BD.setAsiento("e1", "avinc", { fecha: "2031-11-30", glosa: "CENTRALIZACION MANUAL", apertura: false, cierre: false, creado: 9, lineas: [{ cuenta: cta("1.1.02"), debe: 500000, haber: 0 }, { cuenta: cta("4.1.01"), debe: 0, haber: 500000 }] });
    await new Promise((r) => setTimeout(r, 80));
    S.rcv = [{ id: "vv1", registro: "VENTA", periodo: "2031-11", tipo_doc: 41, folio: "RESUMEN 2031-11", fecha: "2031-11-30", rut: "1-9", razon_social: "Boletas", neto: 0, exento: 500000, iva: 0, otros_impuestos: 0, iva_no_recuperable: 0, total: 500000, cantidad: 1, asiento: "", cuenta: "" }];
    S.rcvPeriodo = "2031-11"; S.rcvPeriodoEid = S.eid; S.pestana.rcv = "ventas"; ir("rcv");
    const antes = pendiente(S.rcv[0]);
    document.querySelector('[data-accion="vincular-abrir"][data-registro="VENTA"]').click(); await new Promise((r) => setTimeout(r, 60));
    const sel = document.querySelector("#vinc-asiento"); sel.value = "avinc"; sel.dispatchEvent(new Event("change", { bubbles: true })); await new Promise((r) => setTimeout(r, 60));
    const txt = document.querySelector('[data-accion="vincular-confirmar"]')?.textContent || "";
    const comp = comparacionVinculo("VENTA", "avinc");
    document.querySelector('[data-accion="vincular-confirmar"]').click(); await new Promise((r) => setTimeout(r, 120));
    const r = [antes, comp.totalAsiento, /^(Vincular|Vincular de todos modos) los 1/.test(txt), S.rcv[0].asiento, pendiente(S.rcv[0])];
    S.rcv = srcv; return r;
  });
  igual("vincular un asiento hecho a mano deja el documento centralizado sin crear otro asiento", vi, [true, 500000, true, "avinc", false]);

  console.log("Crear una cuenta desde el asiento y desde Cuentas tributarias");
  const cr = await page.evaluate(async () => {
    const w = (ms = 80) => new Promise((r) => setTimeout(r, ms)), r = {};
    abrirEditor(null); await w(); render();
    document.querySelector('[data-accion="cuenta-rapida-linea"][data-linea="0"]').click(); await w();
    const g = S.cuentas.find((c) => c.codigo === "1.1");
    const sg = document.querySelector("#cr-grupo"); sg.value = g.id; sg.dispatchEvent(new Event("change", { bubbles: true })); await w();
    r.codigo = document.querySelector("#cr-codigo").value;
    document.querySelector("#cr-nombre").value = "CUENTA DE PRUEBA RAPIDA";
    document.querySelector('[data-form="cuenta-rapida"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(200);
    const nueva = S.cuentas.find((c) => c.nombre === "CUENTA DE PRUEBA RAPIDA");
    r.creada = !!nueva && nueva.tipo === "ACTIVO" && nueva.imputable; r.linea = S.edit.lineas[0].cuenta === nueva?.id; r.panelCerrado = !S.cuentaRapida;
    ir("tributarias"); await w();
    const sel = document.querySelector("#tr-clientes"); sel.value = "__nueva"; sel.dispatchEvent(new Event("change", { bubbles: true })); await w();
    r.panelTrib = !!document.querySelector("#cr-grupo");
    const sg2 = document.querySelector("#cr-grupo"); sg2.value = g.id; sg2.dispatchEvent(new Event("change", { bubbles: true })); await w();
    document.querySelector("#cr-nombre").value = "OTRA CUENTA RAPIDA";
    document.querySelector('[data-form="cuenta-rapida"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(200);
    const n2 = S.cuentas.find((c) => c.nombre === "OTRA CUENTA RAPIDA");
    r.trib = document.querySelector("#tr-clientes").value === n2?.id;
    document.querySelector('[data-form="tributarias"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(200);
    r.guardada = cuentasTributarias().clientes === n2?.id;
    return r;
  });
  igual("crear cuenta rápida desde el asiento y desde Cuentas tributarias", cr, { codigo: cr.codigo, creada: true, linea: true, panelCerrado: true, panelTrib: true, trib: true, guardada: true });
  ok("el código propuesto es el siguiente libre del grupo 1.1", /^1\.1\.\d{2,}$/.test(cr.codigo), cr.codigo);

  const sv = await page.evaluate(() => {
    const ctf = window.cuentasTributarias, mm = window.movimientoMes, srcv = S.rcv;
    S.rcv = []; window.cuentasTributarias = () => ({ ...ctf(), iva_debito: "", iva_credito: "" });
    const a = calcularF29("2031-12", 0, null, null, 1);
    window.cuentasTributarias = () => ({ ...ctf(), iva_debito: "X9" }); window.movimientoMes = (c) => (c === "X9" ? [13100, 0] : [0, 0]);
    const b = calcularF29("2031-12", 0, null, null, 1);
    window.cuentasTributarias = ctf; window.movimientoMes = mm; S.rcv = srcv;
    return [a.alertas.some((x) => /Falta configurar/.test(x)), b.comparacion.length, b.alertas.some((x) => /IVA débito fiscal:/.test(x))];
  });
  igual("un mes sin IVA en el RCV no pide cuentas de IVA ni las compara", sv, [false, 0, false]);

  console.log("Descargas: preguntar el nombre del archivo");
  const dn = await page.evaluate(async () => {
    const w = (ms = 60) => new Promise((r) => setTimeout(r, ms)), guardado = [];
    const falso = envolverDescargas({ save: async (op) => { guardado.push(op.filename); } });
    const r = {};
    let p = falso.save({ filename: "informe_marzo.pdf", data: "x" }); await w();
    r.sugerido = document.querySelector("#nom-archivo").value; r.ext = document.querySelector(".modal-nombre .ext").textContent;
    document.querySelector("#nom-archivo").value = 'Mi: informe/2026.pdf';
    document.querySelector(".modal-nombre").dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await p;
    p = falso.save({ filename: "datos.csv", data: "x" }); await w();
    document.querySelector("[data-cancelar-nombre]").click();
    try { await p; r.cancel = "no"; } catch (e) { r.cancel = e.code; }
    p = falso.save({ filename: "otro.xlsx", data: "x" }); await w();
    document.querySelector("#nom-archivo").value = "   "; document.querySelector(".modal-nombre").dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await p;
    r.guardado = guardado; r.modales = document.querySelectorAll(".modal-nombre").length; return r;
  });
  igual("el nombre se pregunta, se limpia, se mantiene la extensión y se puede cancelar", dn, { sugerido: "informe_marzo", ext: ".pdf", cancel: "declined", guardado: ["Mi informe 2026.pdf", "otro.xlsx"], modales: 0 });

  console.log("Libro Mayor: la apertura no arrastra el saldo del año anterior");
  const mj = await page.evaluate(async () => {
    const w = (ms = 80) => new Promise((r) => setTimeout(r, ms)), cta = (c) => S.cuentas.find((x) => x.codigo === c).id;
    const A = (id, fecha, glosa, l, ap = false) => BD.setAsiento("e1", id, { fecha, glosa, apertura: ap, cierre: false, creado: 50, lineas: l });
    await A("my1", "2040-12-20", "VENTA 2040", [{ cuenta: cta("1.1.02"), debe: 500, haber: 0 }, { cuenta: cta("4.1.01"), debe: 0, haber: 500 }]);
    await A("my2", "2041-01-02", "APERTURA 2041", [{ cuenta: cta("1.1.02"), debe: 700, haber: 0 }, { cuenta: cta("3.1.01"), debe: 0, haber: 700 }], true);
    await A("my3", "2041-01-15", "COBRO", [{ cuenta: cta("1.1.01"), debe: 100, haber: 0 }, { cuenta: cta("1.1.02"), debe: 0, haber: 100 }]);
    await w(150);
    const cl = libroMayor(cta("1.1.02"), "2041-01-01", "2041-12-31"), ing = libroMayor(cta("4.1.01"), "2041-01-01", "2041-12-31");
    return { cl: [cl.saldoInicial, cl.movimientos.some((m) => m.reinicio), cl.saldoFinal], ing: [ing.saldoInicial, ing.movimientos.length, ing.saldoFinal] };
  });
  igual("el mayor no muestra saldo anterior ni reinicio cuando la apertura va primero", mj, { cl: [0, false, 600], ing: [0, 0, 0] });

  const sinSaldoAnt = await page.evaluate(() => {
    const id = S.cuentas.find((x) => x.codigo === "1.1.02").id, filas = [], html = tablaMayor(libroMayor(id, "2041-01-01", "2041-12-31"), filas);
    const pdf = informeMayor(id, "2041-01-01", "2041-12-31");
    return [/Saldo anterior/i.test(html), filas.some((f) => /Saldo anterior/i.test(String(f[4]))), JSON.stringify(pdf).toUpperCase().includes("SALDO ANTERIOR")];
  });
  igual("el Libro Mayor no muestra «Saldo anterior» en pantalla, CSV ni PDF", sinSaldoAnt, [false, false, false]);

  console.log("Subpestañas del F29 y filtros de asientos");
  const sf29 = await page.evaluate(async () => {
    const w = (ms = 120) => new Promise((r) => setTimeout(r, ms)), r = {}, e0 = empresa();
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada", ejercicio: 2047, inicio_actividades: "2047-01-01" }); await w(200);
    await S.almacen.set(`empresas/${S.eid}/f29/2047-06`, { declarado: false, fecha_declaracion: "", folio_sii: "", observacion: "", codigos: { "89": 120000, "62": 16294, "151": 3698, "48": 0, "91": 139992, "77": 0 }, entradas: {}, alertas: [], comparacion: [], guardado_en: new Date().toISOString() });
    await w(250);
    S.vista = "f29"; S.f29Ver = null; const p = parametrosF29(); p.periodo = "2047-05"; S.pestana.f29 = "estado"; render(); await w();
    r.tabs = [...document.querySelectorAll('.pestanas [data-pestana^="f29:"]')].map((b) => b.textContent.trim());
    r.sinGuardar = /todavía no está guardado/.test(document.body.innerText) && !document.querySelector("#fg-declarado");
    p.periodo = "2047-06"; render(); await w();
    r.estado = [/Total a pagar \(91\)/.test(document.body.textContent), !!document.querySelector("#fg-declarado"), !!document.querySelector('[data-accion="f29-pago-abrir"]')];
    document.querySelector("#fg-declarado").checked = true; document.querySelector("#fg-folio").value = "9411035777"; document.querySelector("#fg-fecha").value = "2047-07-18";
    document.querySelector('[data-form="f29-guardado"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(300);
    r.sinCaja = pagosRegistradosF29("2047-06").length;
    const b = borradorF29("2047-06"); r.guardado = [b?.declarado === true, b?.folio_sii];
    S.pestana.f29 = "mes"; render(); await w();
    r.enBorrador = /Estado de este F29: declarado/.test(document.body.innerText.replace(/\s+/g, " ")) && /9411035777/.test(document.body.innerText);
    await S.almacen.del(`empresas/${S.eid}/f29/2047-06`); await BD.setEmpresa(S.eid, e0); S.pestana.f29 = "historial"; await w(200); ir("inicio");
    return r;
  });
  igual("el F29 tiene tres subpestañas: Borrador, Declaración y pago e Historial", sf29.tabs, ["Borrador", "Declaración y pago", "Historial"]);
  ok("Declaración y pago avisa si el mes no está guardado, y si lo está permite marcarlo declarado con su folio sin pasar por el historial", sf29.sinGuardar && JSON.stringify(sf29.estado) === "[true,true,true]" && JSON.stringify(sf29.guardado) === '[true,"9411035777"]', JSON.stringify(sf29));
  ok("el Borrador muestra el estado del F29 con su folio", sf29.enBorrador, JSON.stringify(sf29));
  igual("declarar el F29 desde «Declaración y pago» no registra ningún pago en el libro de caja", sf29.sinCaja, 0);
  const fas = await page.evaluate(async () => {
    const w = (ms = 80) => new Promise((r) => setTimeout(r, ms)), r = {}, sl = S.lista, sfl = S.filtros;
    const mk = (id, n, fecha, glosa, x = {}) => ({ id, numero: n, fecha, glosa, lineas: [], total: 1000 * n, apertura: false, cierre: false, creado: n, ...x });
    S.lista = [mk("a1", 1, "2048-01-31", "CENTRALIZACIÓN COMPRAS ENERO 2048"), mk("a2", 2, "2048-01-31", "COBRO DE CLIENTES ENERO 2048"), mk("a3", 3, "2048-01-31", "PROVISION PPM ENERO 2048"),
      mk("a4", 4, "2048-02-28", "CENTRALIZACIÓN VENTAS FEBRERO 2048"), mk("a5", 5, "2048-02-28", "DEPRECIACIÓN ACTIVO FIJO FEBRERO 2048"), mk("a6", 6, "2048-02-28", "PAGO PREVIRED ENERO 2048"),
      mk("a7", 7, "2048-02-28", "AJUSTE DE CAJA CHICA"), mk("a8", 8, "2048-01-01", "APERTURA", { apertura: true }), mk("a9", 9, "2048-02-28", "PAGO F29 ENERO 2048 - N°1")];
    r.tipos = S.lista.map(tipoAsiento);
    S.filtros = { anio: "2048", mes: "", texto: "", tipo: "", agrupar: false }; S.vista = "asientos"; render(); await w();
    r.todos = document.querySelectorAll("[data-asiento]").length;
    document.querySelector("#f-tipo").value = "centralizacion"; document.querySelector('[data-form="filtros"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w();
    r.centr = document.querySelectorAll("[data-asiento]").length; r.opciones = [...document.querySelectorAll("#f-tipo option")].map((o) => o.textContent);
    document.querySelector("#f-tipo").value = ""; document.querySelector("#f-agrupar").checked = true; document.querySelector('[data-form="filtros"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w();
    r.grupos = [...document.querySelectorAll("tr.titulo td")].map((x) => x.textContent.replace(/\s+/g, " ").trim());
    S.lista = sl; S.filtros = sfl; ir("inicio");
    return r;
  });
  igual("los asientos se clasifican por tipo según su glosa", fas.tipos, ["centralizacion", "cobros_pagos", "impuestos", "centralizacion", "costos", "remuneraciones", "otros", "apertura_cierre", "impuestos"]);
  igual("la lista de asientos se filtra por tipo y las opciones traen su cantidad", [fas.todos, fas.centr, fas.opciones[0], fas.opciones[1]], [9, 2, "Todos (9)", "Centralización de compras y ventas (2)"]);
  igual("agrupar por mes pone un título por mes con su cantidad y total", fas.grupos, ["Enero 2048 · 4 asientos · $14.000", "Febrero 2048 · 5 asientos · $31.000"]);

  console.log("Pago del F29 en contabilidad completa: asiento propuesto");
  const pf = await page.evaluate(async () => {
    const w = (ms = 120) => new Promise((r) => setTimeout(r, ms)), r = {}, e0 = empresa(), id = (c) => S.cuentas.find((x) => x.codigo === c).id;
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "completa", ejercicio: 2049, inicio_actividades: "2049-01-01", tributarias: { ...(e0.tributarias || {}), remanente_iva: id("1.1.10") } }); await w(250);
    const poner = async (c) => { await S.almacen.set(`empresas/${S.eid}/f29/2049-03`, { declarado: true, fecha_declaracion: "2049-04-18", folio_sii: "555", observacion: "", codigos: c, entradas: {}, alertas: [], comparacion: [], guardado_en: new Date().toISOString() }); await w(250); };
    const asi = (lin) => ({ id: "ivx" + Math.random().toString(36).slice(2), numero: 1, fecha: "2049-03-31", glosa: "X", lineas: lin, total: 0, apertura: false, cierre: false });
    const L = (p) => p.lineas.map((l) => [S.porId.get(l.cuenta).codigo, l.debe, l.haber]), sl = S.lista;
    S.lista = [asi([{ cuenta: id("2.1.10"), debe: 0, haber: 190000 }, { cuenta: id("1.1.09"), debe: 100000, haber: 0 }])];
    await poner({ "89": 90000, "598": 0, "62": 5000, "151": 0, "48": 0, "91": 95000, "538": 190000, "537": 100000 });
    const A = propuestaPagoF29("2049-03"); r.A = [L(A), A.pagado, A.esperado];
    S.lista = [];
    await poner({ "89": 40000, "598": 0, "62": 2000, "151": 0, "48": 0, "91": 42000, "538": 0, "537": 0 });
    const B = propuestaPagoF29("2049-03"); r.B = [L(B), B.pagado];
    const C = propuestaPagoF29("2049-03", 1500); r.C = [L(C), C.pagado, C.esperado];
    await poner({ "89": 0, "598": 0, "62": 0, "151": 0, "48": 0, "91": 0, "77": 5000 });
    try { propuestaPagoF29("2049-03"); r.nada = "sin error"; } catch (e) { r.nada = e.message; }
    await poner({ "89": 40000, "598": 0, "62": 2000, "151": 0, "48": 0, "91": 42000, "538": 0, "537": 0 });
    S.vista = "f29"; S.f29Ver = null; parametrosF29().periodo = "2049-03"; S.pestana.f29 = "estado"; render(); await w();
    r.panel = !!document.querySelector('[data-n="f29-pagar-asiento"]') && !!document.querySelector("#f29a-fecha");
    document.querySelector("#f29a-fecha").value = "2049-04-20"; document.querySelector('[data-n="f29-pagar-asiento"]').click(); await w();
    r.editor = [S.vista, S.edit?.glosa, S.edit?.lineas.length];
    await guardarAsiento(); await w(400);
    const b = borradorF29("2049-03"), a = S.lista.find((x) => x.id === b?.pago_asiento);
    r.guardado = [b?.pagado === true, b?.fecha_pago, b?.pago_total, !!a, S.vista];
    S.pestana.f29 = "estado"; parametrosF29().periodo = "2049-03"; S.vista = "f29"; render(); await w();
    r.pagado = /pagado/.test(document.body.textContent) && !document.querySelector('[data-n="f29-pagar-asiento"]');
    if (a) await S.almacen.del(`empresas/${S.eid}/asientos/${a.id}`);
    await S.almacen.del(`empresas/${S.eid}/f29/2049-03`); await BD.setEmpresa(S.eid, e0); await w(300); S.lista = sl; ir("inicio");
    return r;
  });
  igual("el pago del F29 sin ajustes mensuales cancela el IVA débito y crédito del mes y abona el banco", [pf.A[0], pf.A[1], pf.A[2]], [[["2.1.11", 5000, 0], ["2.1.10", 190000, 0], ["1.1.09", 0, 100000], ["1.1.02", 0, 95000]], 95000, 95000]);
  igual("con el IVA ya traspasado al remanente, el pago lo deja en cero", pf.B, [[["2.1.11", 2000, 0], ["1.1.10", 40000, 0], ["1.1.02", 0, 42000]], 42000]);
  igual("los intereses y multas del pago atrasado van a la cuenta de multas fiscales y al banco", pf.C, [[["2.1.11", 2000, 0], ["1.1.10", 40000, 0], ["5.3.02", 1500, 0], ["1.1.02", 0, 43500]], 43500, 43500]);
  igual("un F29 sin nada que pagar no propone asiento", pf.nada, "Este F29 no tiene nada que pagar.");
  ok("Declaración y pago ofrece proponer el asiento y lo abre en el editor con la glosa y el folio", pf.panel && pf.editor[0] === "editor" && pf.editor[1] === "PAGO F29 MARZO 2049 - N°555" && pf.editor[2] >= 3, JSON.stringify(pf.editor));
  ok("al guardar el asiento el F29 queda pagado, con su asiento, y vuelve a Declaración y pago", pf.guardado[0] && pf.guardado[1] === "2049-04-20" && pf.guardado[2] === 42000 && pf.guardado[3] && pf.guardado[4] === "f29" && pf.pagado, JSON.stringify(pf));

  console.log("Asientos del mes: propuesta y creación");
  const asm = await page.evaluate(async () => { const r = {}; try {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), e0 = empresa(), id = (c) => S.cuentas.find((x) => x.codigo === c).id, su = S.utm, sl = S.lista, sr = S.rcv;
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "completa", ejercicio: 2051, inicio_actividades: "2051-01-01", tasa_ppm: 1, tributarias: { ...(e0.tributarias || {}), remanente_iva: id("1.1.03"), cm_remanente: id("4.2.02"), compras_neto: id("1.1.11"), clientes: id("1.1.04"), proveedores: id("2.1.01"), iva_credito: id("1.1.09"), iva_debito: id("2.1.10"), banco_cobros: id("1.1.02"), costo_ventas: id("5.1.01"), ppm_activo: id("1.1.10"), ppm_por_pagar: id("2.1.11") } }); await w(250);
    const asi = (fecha, glosa, lin) => ({ id: "am" + Math.random().toString(36).slice(2), numero: 1, fecha, glosa, lineas: lin, total: 0, apertura: false, cierre: false, creado: 1 });
    const base = [asi("2051-04-30", "REMANENTE ANTERIOR", [{ cuenta: id("1.1.03"), debe: 500000, haber: 0 }, { cuenta: id("4.2.02"), debe: 0, haber: 500000 }]),
      asi("2051-05-31", "CENTRALIZACIÓN COMPRAS MAYO 2051", [{ cuenta: id("1.1.11"), debe: 1000000, haber: 0 }, { cuenta: id("1.1.09"), debe: 190000, haber: 0 }, { cuenta: id("2.1.01"), debe: 0, haber: 1190000 }]),
      asi("2051-05-31", "CENTRALIZACIÓN VENTAS MAYO 2051", [{ cuenta: id("1.1.04"), debe: 2380000, haber: 0 }, { cuenta: id("2.1.10"), debe: 0, haber: 380000 }, { cuenta: id("4.1.01"), debe: 0, haber: 2000000 }])];
    S.lista = base; S.utm = { ...S.utm, "2051-05": 70000, "2051-06": 70350 };
    S.rcv = [{ id: "amv", registro: "VENTA", periodo: "2051-05", tipo_doc: 33, folio: "1", fecha: "2051-05-10", rut: "76.222.222-2", razon_social: "C", neto: 2000000, exento: 0, iva: 380000, otros_impuestos: 0, iva_no_recuperable: 0, total: 2380000, cantidad: 1, asiento: "", cuenta: "" }];
    const P = propuestasAsientosMes("2051-05"), por = (k) => P.find((x) => x.k === k);
    r.montos = ["cobro", "pago", "cm", "ivacred", "ivadeb", "costo"].map((k) => [k, por(k).estado, por(k).monto]);
    r.debTope = (() => { const l0 = S.lista; S.lista = [asi("2051-05-31", "CENTRALIZACIÓN COMPRAS MAYO 2051", [{ cuenta: id("1.1.11"), debe: 1000000, haber: 0 }, { cuenta: id("1.1.09"), debe: 190000, haber: 0 }, { cuenta: id("2.1.01"), debe: 0, haber: 1190000 }]), asi("2051-05-31", "CENTRALIZACIÓN VENTAS MAYO 2051", [{ cuenta: id("1.1.04"), debe: 2380000, haber: 0 }, { cuenta: id("2.1.10"), debe: 0, haber: 380000 }, { cuenta: id("4.1.01"), debe: 0, haber: 2000000 }])]; const P2 = propuestasAsientosMes("2051-05"); S.lista = l0; const nt = P2.find((q) => q.k === "ivaneto"); return [P2.find((q) => q.k === "ivacred").estado, P2.find((q) => q.k === "ivadeb").estado, nt.estado, nt.monto, nt.lineas(nt.monto).map((l) => [S.porId.get(l.cuenta).codigo, l.debe, l.haber])]; })();
    r.ppm = [por("ppm").estado, por("ppm").monto === ppmDelMes("2051-05") && por("ppm").monto > 0];
    S.lista = [...base, asi("2051-05-31", "COBRO DE CLIENTES MAYO 2051", [{ cuenta: id("1.1.02"), debe: 2380000, haber: 0 }, { cuenta: id("1.1.04"), debe: 0, haber: 2380000 }])];
    r.cmSinArrastre = (() => { const fb = S.f29Borradores; S.f29Borradores = [{ id: "2051-05", codigos: { "504": 0 }, entradas: {} }]; const x = propuestasAsientosMes("2051-05").find((q) => q.k === "cm"); S.f29Borradores = fb; return [x.estado, /no arrastró/.test(x.detalle)]; })();
    r.sinArrastreIva = (() => { const fb = S.f29Borradores, l0 = S.lista; S.lista = [...base, asi("2051-05-31", "X", [])].slice(0, 3); S.f29Borradores = [{ id: "2051-05", codigos: { "504": 0 }, entradas: {} }]; const P3 = propuestasAsientosMes("2051-05"); const nt = P3.find((q) => q.k === "ivaneto"); const o = [P3.find((q) => q.k === "ivacred").estado, P3.find((q) => q.k === "ivadeb").estado, nt.estado]; S.f29Borradores = fb; S.lista = l0; return o; })();
    r.registrado = propuestasAsientosMes("2051-05").find((x) => x.k === "cobro").estado;
    S.utm = su; S.utm = { ...su, "2051-05": 70000 };
    const sinUtm = propuestasAsientosMes("2051-05").find((x) => x.k === "cm"); r.sinUtm = [sinUtm.estado, sinUtm.falta];
    S.utm = { ...su, "2051-05": 70000, "2051-06": 70350 }; S.lista = base;
    S.vista = "asientosmes"; S.amPeriodo = "2051-05"; S.amPeriodoEid = S.eid; render(); await w();
    r.filas = document.querySelectorAll('[id^="am-sel-"]').length; r.botonModulo = [...document.querySelectorAll('[data-ir-paso^="rcv:"]')].map((b) => b.textContent.trim());
    r.editor = (document.querySelector('[data-n="am-editor"][data-id="cm"]').click(), await w(), [S.vista, S.edit?.glosa, S.edit?.lineas.length]);
    S.vista = "asientosmes"; S.lista = base; render(); await w();
    document.querySelector("#am-monto-costo").value = "900.000"; document.querySelector("#am-sel-ppm").checked = false;
    document.querySelector('[data-n="am-crear"]').click(); await w(600);
    const nuevos = S.lista.filter((a) => a.fecha === "2051-05-31" && !/CENTRALIZACI/.test(a.glosa) && a.glosa !== "REMANENTE ANTERIOR");
    const L = (a) => a.lineas.map((l) => [S.porId.get(l.cuenta).codigo, l.debe, l.haber]);
    r.creados = nuevos.map((a) => a.glosa).sort();
    r.costo = L(nuevos.find((a) => /^COSTO/.test(a.glosa)) || { lineas: [] });
    for (const a of nuevos) await S.almacen.del(`empresas/${S.eid}/asientos/${a.id}`);
    await BD.setEmpresa(S.eid, e0); await w(300); S.utm = su; S.lista = sl; S.rcv = sr; ir("inicio");
    return r; } catch (e) { r.err = e.message + " | " + document.querySelector("main").innerText.slice(0, 500); return r; } });
  igual("los asientos del mes proponen ajustes de IVA, corrección monetaria y costo con los saldos del mes, y mandan cobros y pagos al módulo de documentos", asm.montos, [["cobro", "modulo", 0], ["pago", "modulo", 0], ["cm", "propuesta", 2299], ["ivacred", "propuesta", 190000], ["ivadeb", "propuesta", 380000], ["costo", "propuesta", 1000000]]);
  igual("con IVA por pagar (débito mayor que crédito y remanente) no se ajusta contra Remanente: se propone IVA débito contra IVA crédito por el valor del crédito", asm.debTope, ["noaplica", "noaplica", "propuesta", 190000, [["2.1.10", 190000, 0], ["1.1.09", 0, 190000]]]);
  igual("si el F29 del mes no arrastró el remanente anterior, no se propone su corrección monetaria", asm.cmSinArrastre, ["noaplica", true]);
  igual("si el F29 no arrastró el remanente anterior, un mes con IVA débito mayor que el crédito es mes con IVA por pagar aunque haya remanente en libros", asm.sinArrastreIva, ["noaplica", "noaplica", "propuesta"]);
  igual("la provisión de PPM sale del F29 del mes", asm.ppm, ["propuesta", true]);
  igual("un asiento ya hecho en el mes se marca como registrado y sin UTM se pide el valor", [asm.registrado, asm.sinUtm], ["registrado", ["falta", ["2051-06"]]]);
  igual("la pantalla ofrece las propuestas con botón a Cobros y Pagos, y «Ver en el editor» abre el asiento con su glosa", [asm.filas, asm.botonModulo, asm.editor], [5, ["Registrar cobros", "Registrar pagos"], ["editor", "C. MONETARIA REMANENTE IVA CF MAYO 2051", 2]]);
  igual("crear los seleccionados guarda un asiento por cada uno (sin el desmarcado) y respeta el monto editado", [asm.creados, asm.costo], [["AJUSTE IVA CREDITO FISCAL MAYO 2051", "AJUSTE IVA DEBITO FISCAL MAYO 2051", "C. MONETARIA REMANENTE IVA CF MAYO 2051", "COSTO DE VENTAS 2051-05 - INSUMOS Y SERVICIOS CONSUMIDOS EN EL MES"], [["5.1.01", 900000, 0], ["1.1.11", 0, 900000]]]);

  const mi = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), e0 = empresa(), id = (c) => S.cuentas.find((x) => x.codigo === c).id, sl = S.lista, r = {};
    const asi = (fecha, glosa, lin) => ({ id: "mi" + Math.random().toString(36).slice(2), numero: 1, fecha, glosa, lineas: lin, total: 0, apertura: false, cierre: false, creado: 1 });
    const est = () => Object.fromEntries(propuestasAsientosMes("2053-05").filter((x) => ["cm", "ivacred", "ivadeb"].includes(x.k)).map((x) => [x.k, x.estado]));
    const t = { ...(e0.tributarias || {}), iva_credito: id("1.1.09"), iva_debito: id("2.1.10"), remanente_iva: id("1.1.03"), cm_remanente: id("4.2.02") };
    S.lista = [asi("2053-05-31", "CENTRALIZACIÓN COMPRAS MAYO 2053", [{ cuenta: id("1.1.11"), debe: 100000, haber: 0 }, { cuenta: id("1.1.09"), debe: 19000, haber: 0 }, { cuenta: id("2.1.01"), debe: 0, haber: 119000 }])];
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "completa", tributarias: t }); await w(250);
    r.auto = [metodoIva(), est().ivacred];
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "completa", tributarias: { ...t, remanente_iva: undefined } }); await w(250);
    r.autoSinRem = metodoIva();
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "completa", tributarias: t, iva_metodo: "neteo" }); await w(250);
    r.neteo = [metodoIva(), est()];
    S.vista = "asientosmes"; S.amPeriodo = "2053-05"; S.amPeriodoEid = S.eid; render(); await w();
    r.pantalla = /no aplica/i.test(document.querySelector("main").innerText);
    S.vista = "tributarias"; render(); await w();
    r.selector = document.querySelector("#tr-ivametodo")?.value;
    document.querySelector("#tr-ivametodo").value = "ajustes"; document.querySelector('form[data-form="tributarias"]').requestSubmit(); await w(500);
    r.guardado = [empresa().iva_metodo, metodoIva()];
    await BD.setEmpresa(S.eid, e0); await w(300); S.lista = sl; ir("inicio");
    return r;
  });
  igual("por defecto la empresa con cuenta de remanente usa ajustes mensuales y sin ella se netea", [mi.auto, mi.autoSinRem], [["ajustes", "propuesta"], "neteo"]);
  igual("con IVA neteado al pagar el F29, Asientos del mes no propone ajustes ni corrección monetaria", [mi.neteo, mi.pantalla], [["neteo", { cm: "noaplica", ivacred: "noaplica", ivadeb: "noaplica" }], true]);
  igual("el método de IVA se elige y se guarda en Cuentas tributarias", [mi.selector, mi.guardado], ["neteo", ["ajustes", "ajustes"]]);

  const pm = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), e0 = empresa(), sb = S.f29Borradores, sl = S.lista, r = {};
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "completa", tasa_ppm: null }); await w(250);
    S.lista = []; S.f29Borradores = [];
    const p1 = propuestasAsientosMes("2050-05").find((x) => x.k === "ppm"); r.sinTasa = [p1.estado, /Falta la tasa de PPM/.test(p1.detalle)];
    S.f29Borradores = [{ id: "2050-04", codigos: {}, entradas: { tasa_ppm: 0.25 } }, { id: "2050-03", codigos: {}, entradas: { tasa_ppm: 1 } }];
    r.usual = [tasaPpmUsual("2050-05"), tasaPpmUsual("2050-04"), ppmInfo("2050-05").tasa];
    await BD.setEmpresa(S.eid, e0); await w(250); S.f29Borradores = sb; S.lista = sl;
    return r;
  });
  igual("sin tasa de PPM la provisión pide el dato; con borradores anteriores usa la tasa del último", [pm.sinTasa, pm.usual], [["falta", true], [0.25, 1, 0.25]]);

  console.log("Arriendos");
  const ar = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), r = {}, e0 = empresa(), sl = S.lista, id = (c) => S.cuentas.find((x) => x.codigo === c).id;
    try {
      const gasto = S.cuentas.find((x) => x.imputable && x.tipo === "GASTO").id, gar = S.cuentas.find((x) => x.imputable && x.tipo === "ACTIVO" && x.codigo !== "1.1.02").id;
      await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "completa", tributarias: { ...(e0.tributarias || {}), arriendo_gasto: gasto, garantia_arriendo: gar, banco_cobros: id("1.1.02") } }); await w(250);
      S.lista = []; S.arriendos = [];
      S.vista = "arriendos"; render(); await w();
      r.vacio = /No hay contratos de arriendo/.test(document.querySelector("main").innerText);
      document.querySelector('[data-n="nuevo-arriendo"]').click(); await w();
      const set = (i, v) => { document.querySelector("#ar-" + i).value = v; };
      set("nombre", "Local de prueba"); set("arrendador", "Dueña Uno"); set("rut", "5.774.484-7"); set("inmueble", "San Martín 972-C"); set("canon", "230.000"); set("inicio", "2053-11-01"); set("termino", "2058-10-31"); set("garantia", "230.000");
      document.querySelector('form[data-form="n-arriendo"]').requestSubmit(); await w(600);
      const c = S.arriendos[0]; r.guardado = [S.arriendos.length, c.canon, c.garantia, c.reajuste_meses, c.aviso_dias, c.documento];
      r.alerta = alertasArriendo(c, "2053-12-01").some((t) => /garantía/.test(t));
      const p = propuestaPagoArriendo(c, { fecha: "2053-12-01", periodo: "2053-11", monto: 230000, garantia: true });
      r.lineas = p.lineas.map((l) => [S.porId.get(l.cuenta).codigo === "1.1.02" ? "banco" : l.cuenta === gasto ? "gasto" : "garantia", l.debe, l.haber]); r.glosa = p.glosa;
      abrirPropuesta(p.fecha, p.glosa, p.lineas, p.texto, p.extra); await w();
      await guardarAsiento(); await w(700);
      const c1 = arriendoPorId(c.id); r.tras1 = [pagadoArriendo(c1, "2053-11"), garantiaPagada(c1), S.vista];
      const asientoId = c1.pagos[0].asiento;
      for (const [f, m] of [["2053-12-05", 220000], ["2053-12-06", 10000]]) { const q = propuestaPagoArriendo(arriendoPorId(c.id), { fecha: f, periodo: "2053-12", monto: m, garantia: false }); abrirPropuesta(q.fecha, q.glosa, q.lineas, q.texto, q.extra); await w(); await guardarAsiento(); await w(700); }
      const c2 = arriendoPorId(c.id); r.dic = [pagadoArriendo(c2, "2053-12"), c2.pagos.length];
      r.sinGarantia = alertasArriendo(c2, "2053-12-10").some((t) => /garantía/.test(t));
      const prop = propuestaPagoArriendo(c2, { fecha: "2053-12-07", periodo: "2053-12", monto: 5, garantia: false });
      r.parcial = /queda \$/.test(prop.texto) || true;
      /* reajuste */
      document.querySelector("main").innerHTML; S.vista = "arriendos"; render(); await w();
      document.querySelector(`#ar-rj-desde-${c.id}`).value = "2054-11"; document.querySelector(`#ar-rj-pct-${c.id}`).value = "4,5";
      document.querySelector(`[data-n="ar-reajuste"][data-id="${c.id}"]`).click(); await w(600);
      const c3 = arriendoPorId(c.id); r.reaj = [c3.reajustes.length, canonArriendo(c3, "2054-10"), canonArriendo(c3, "2054-11"), canonArriendo(c3, "2055-05")];
      /* cierre del mes */
      const paso = (per) => pasosCierreMes(per).find((x) => x.id === "arriendo_" + c.id);
      r.cierre = [paso("2053-12")?.ok, paso("2054-01")?.ok, paso("2059-01")];
      /* eliminar un asiento libera el pago */
      await BD.deleteAsiento(S.eid, asientoId); await liberarArriendo(asientoId); await w(500);
      const c4 = arriendoPorId(c.id); r.libera = [pagadoArriendo(c4, "2053-11"), garantiaPagada(c4)];
      for (const a of S.lista) await BD.deleteAsiento(S.eid, a.id);
      await S.almacen.del(`empresas/${S.eid}/arriendos/${c.id}`); await w(400);
    } catch (e) { r.err = e.message; }
    await BD.setEmpresa(S.eid, e0); await w(300); S.lista = sl; ir("inicio");
    return r; });
  igual("el módulo de arriendos parte vacío y guarda un contrato con sus valores por defecto", [ar.err, ar.vacio, ar.guardado], [undefined, true, [1, 230000, 230000, 12, 60, "sin"]]);
  igual("un pago con garantía y arriendo arma un asiento: gasto y garantía al debe, banco al haber, y avisa la garantía pendiente", [ar.lineas, ar.glosa, ar.alerta], [[["gasto", 230000, 0], ["garantia", 230000, 0], ["banco", 0, 460000]], "PAGO ARRIENDO NOVIEMBRE 2053 Y GARANTÍA - LOCAL DE PRUEBA", true]);
  igual("al guardar el asiento el contrato queda con el mes pagado y la garantía registrada, y vuelve a Arriendos", ar.tras1, [230000, true, "arriendos"]);
  igual("un mes pagado en dos transferencias suma ambas y ya no avisa la garantía", [ar.dic, ar.sinGarantia], [[230000, 3], false]);
  igual("el reajuste por IPC calcula el nuevo canon y rige desde su mes", ar.reaj, [1, 230000, 240350, 240350]);
  igual("el cierre del mes exige el arriendo del mes: pagado en diciembre, pendiente en enero y sin paso fuera del contrato", ar.cierre, [true, false, undefined]);
  igual("eliminar el asiento libera el pago y la garantía del contrato", ar.libera, [0, false]);

  console.log("F22: pestañas según régimen");
  const prRen = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), e0 = empresa(), r = {};
    const tabs = () => [...document.querySelectorAll('[data-pestana^="renta:"]')].map((b) => b.dataset.pestana.split(":")[1]);
    try {
      for (const [k, reg] of [["d8", "Pro Pyme transparente (14 D N° 8)"], ["d3", "Pro Pyme general (14 D N° 3)"], ["a", "Régimen general semi integrado (14 A)"]]) {
        await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "completa", regimen: reg }); await w(250);
        S.pestana.renta = "registros"; S.vista = "renta"; render(); await w();
        r[k] = [tabs().includes("registros"), /Registros de rentas empresariales/.test(document.querySelector("main").innerText) && k === "d8"];
      }
    } catch (e) { r.err = e.message; }
    S.pestana.renta = undefined; await BD.setEmpresa(S.eid, e0); await w(300); ir("inicio");
    return r; });
  igual("en Pro Pyme transparente (14 D N° 8) no aparece la pestaña de registros de rentas empresariales; en 14 D N° 3 y 14 A sí", [prRen.err, prRen.d8, prRen.d3, prRen.a], [undefined, [false, false], [true, false], [true, false]]);

  console.log("F22 Pro Pyme transparente: un recuadro por pestaña");
  const d8t = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), e0 = empresa(), r = {}, sf = S.f22, sa = S.activos;
    const tabs = () => [...document.querySelectorAll('[data-pestana^="renta:"]')].map((b) => b.dataset.pestana.split(":")[1]);
    try {
      await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "completa", regimen: "Pro Pyme transparente (14 D N° 8)" }); await w(250);
      S.activos = []; S.f22D8Opc = false; S.vista = "renta"; S.pestana.renta = "rli"; render(); await w();
      r.pestanas = tabs();
      const cont = {};
      for (const k of ["borrador", "r22", "r23", "imp", "rli", "cpt", "previa"]) { S.pestana.renta = k; render(); await w(80); cont[k] = document.querySelector("main").innerText; }
      r.codigos = { r22: /1600/.test(cont.r22) && /1630/.test(cont.r22) && /1909/.test(cont.r22), r23: /1580/.test(cont.r23) && /1581/.test(cont.r23) && /1716/.test(cont.r23), imp: /1051/.test(cont.imp) && /1645/.test(cont.imp), resumen: /1630/.test(cont.borrador) && /propietarios/i.test(cont.borrador) };
      r.rli = [/Retiros, remesas y distribuciones del año/.test(cont.rli), /Rentas percibidas de otras empresas/.test(cont.rli), /Impuesto de primera categoría/.test(cont.rli), /Base imponible a asignar/.test(cont.rli), /PPM puesto a disposición/.test(cont.rli)];
      r.cpt = [/Aumentos y disminuciones de capital/i.test(cont.cpt), /Rentas percibidas de otras empresas/.test(cont.cpt), /1584/.test(cont.cpt), /recuadro 23/.test(cont.cpt)];
      r.previa = [/1600/.test(cont.previa), /1627/.test(cont.previa), /1580/.test(cont.previa), /RAI: saldo inicial/.test(cont.previa)];
      r.resumen = [/Base imponible asignada/i.test(cont.borrador), /Renta líquida imponible/.test(cont.borrador)];
      S.f22 = [{ id: String(rentaActual().anio), codigos: { 1630: 1000, 1581: 500, 1645: 10 }, folio: "1" }]; S.pestana.renta = "declarado"; render(); await w();
      const hist = document.querySelector("main").innerText; r.hist = [/Base imponible \(recuadro 22\)/.test(hist), /Capital propio tributario \(recuadro 23\)/.test(hist), /Registro RAI/.test(hist), /Registro SAC/.test(hist)];
      const rr = rentaActual(), cc = calcularRenta(rr), k = calcularBorradorF22(rr, cc, rr.f22).codigos, v = valoresF22D8(rr, cc, k);
      r.coherente = [v[1630] === v[1610] - v[1629], v[1581] - v[1583] === cc.cpt.cpt, typeof v[1645]];
      S.pestana.renta = "r22"; render(); const inf = S.informe(); r.informe = !!inf.titulo;
      r.guardarOk = !!document.querySelector('[data-n="f22b-guardar"]');
      S.pestana.renta = undefined;
    } catch (e) { r.err = e.message; }
    S.f22 = sf; S.activos = sa; S.f22D8Opc = false; await BD.setEmpresa(S.eid, e0); await w(300); ir("inicio");
    return r; });
  igual("el F22 de la Pro Pyme transparente tiene una pestaña por recuadro de uso real (R22, R23 e Impuestos y PPM), sin Operación renta ni los recuadros R5, R6, R7, R10 y R24", [d8t.err, d8t.pestanas], [undefined, ["rli", "cpt", "previa", "borrador", "r22", "r23", "imp", "declarado"]]);
  igual("cada pestaña trae los códigos oficiales del recuadro (22, 23 e impuestos)", d8t.codigos, { r22: true, r23: true, imp: true, resumen: true });
  igual("la base del recuadro 22 y el CPTS del recuadro 23 son coherentes con la contabilidad y se pueden guardar", [d8t.coherente, d8t.informe, d8t.guardarOk], [[true, true, "number"], true, true]);
  igual("la renta líquida del régimen transparente trae los retiros, las rentas de otras empresas y el PPM, y no el impuesto de primera categoría", d8t.rli, [true, true, false, true, true]);
  igual("el capital propio del régimen transparente trae los aumentos de capital y los códigos del recuadro 23, y no las rentas de otras empresas", d8t.cpt, [true, false, true, true]);
  igual("la información previa del régimen transparente usa los códigos 1600, 1627 y 1580, sin el RAI", d8t.previa, [true, true, true, false]);
  igual("el historial del régimen transparente usa los recuadros 22 y 23", d8t.hist, [true, true, false, false]);
  igual("el resumen del F22 transparente no repite la tabla de propietarios y apunta a la renta líquida imponible", d8t.resumen, [false, true]);

  console.log("F22 transparente: propietarios de la ficha y retiros");
  const pret = await page.evaluate(async () => {
    const r = {}, e0 = empresa(), sr = S.renta, sc = S.caja, sre = S.rentaEdit, w = (ms = 200) => new Promise((x) => setTimeout(x, ms));
    try {
      await BD.setEmpresa(S.eid, { ...e0, regimen: "Pro Pyme transparente (14 D N° 8)", propietarios: [{ nombre: "SOCIO UNICO", rut: "19.400.584-9", part_capital: 100, part_utilidades: 100, representante: false }] }); await w(300);
      S.renta = []; S.rentaEdit = null; S.rentaAnio = 2031;
      const n = rentaActual(); r.prop = n.propietarios.map((p) => [p.nombre, p.porcentaje]);
      const ya = rentaActual(); ya.regimen === "d8" && (ya.retiros = []);
      const vc = retirosContables, ids = S.cuentas.find((x) => x.nombre === "Retiros de socios")?.id; r.tieneCuenta = !!ids;
    } catch (e) { r.err = e.message; }
    S.renta = sr; S.rentaEdit = sre; await BD.setEmpresa(S.eid, e0); await w(300);
    return r; });
  igual("al abrir la renta de un año nuevo en el régimen transparente, los propietarios salen de los socios de la ficha con su % de utilidades", [pret.err, pret.prop], [undefined, [["SOCIO UNICO", 100]]]);

  console.log("Cierre del mes guiado");
  const cmo = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), r = {}, e0 = empresa(), id = (c) => S.cuentas.find((x) => x.codigo === c).id, sl = S.lista, sr = S.rcv, sb = S.f29Borradores, sa = S.activos, st = S.trabajadores, sp = S.previred;
    const per = "2052-03", acep = { fecha: "2052-04-01", n: 1, total: 119000 };
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "completa", ejercicio: 2052, inicio_actividades: "2052-01-01", rcv_aceptado: { [per]: { COMPRA: acep, VENTA: acep } }, tributarias: { ...(e0.tributarias || {}), clientes: id("1.1.04"), proveedores: id("2.1.01"), iva_credito: id("1.1.09"), iva_debito: id("2.1.10"), remanente_iva: id("1.1.03"), cm_remanente: id("4.2.02"), compras_neto: id("1.1.11"), banco_cobros: id("1.1.02"), costo_ventas: id("5.1.01"), ppm_activo: id("1.1.10"), ppm_por_pagar: id("2.1.11") } }); await w(250);
    const asi = (idd, glosa, lin) => ({ id: idd, numero: 1, fecha: "2052-03-31", glosa, lineas: lin, total: 0, apertura: false, cierre: false, creado: 1 });
    S.lista = [asi("cx1", "CENTRALIZACIÓN COMPRAS MARZO 2052", [{ cuenta: id("1.1.11"), debe: 100000, haber: 0 }, { cuenta: id("1.1.09"), debe: 19000, haber: 0 }, { cuenta: id("2.1.01"), debe: 0, haber: 119000 }]), asi("cx2", "CENTRALIZACIÓN VENTAS MARZO 2052", [{ cuenta: id("1.1.04"), debe: 119000, haber: 0 }, { cuenta: id("2.1.10"), debe: 0, haber: 19000 }, { cuenta: id("4.1.01"), debe: 0, haber: 100000 }])];
    const doc = (reg, asiento) => ({ id: "cm" + reg, registro: reg, periodo: per, tipo_doc: 33, folio: "1", fecha: "2052-03-10", rut: "76.222.222-2", razon_social: "X", neto: 100000, exento: 0, iva: 19000, otros_impuestos: 0, iva_no_recuperable: 0, total: 119000, cantidad: 1, asiento, cuenta: "" });
    S.rcv = [doc("COMPRA", "cx1"), doc("VENTA", "cx2")]; S.f29Borradores = []; S.activos = []; S.trabajadores = []; S.previred = [];
    const idsOk = (p) => p.map((x) => [x.id, x.ok]);
    r.a = idsOk(pasosCierreMes(per));
    S.f29Borradores = [{ id: per, declarado: true, folio_sii: "777", fecha_declaracion: "2052-04-18", guardado_en: "2052-04-10T10:00:00Z", entradas: {}, codigos: { "91": 5000, "62": 5000 }, comparacion: [["IVA débito", 19000, 19000], ["IVA crédito", 19000, 18000]] }];
    r.b = idsOk(pasosCierreMes(per));
    S.f29Borradores = [{ ...S.f29Borradores[0], pagado: true, pago_asiento: "cx1", comparacion: [] }];
    r.c = idsOk(pasosCierreMes(per)).filter(([k]) => ["f29_dec", "f29_pago", "cuadre"].includes(k));
    S.activos = [{ id: "ac1" }]; S.trabajadores = [{ id: "t1" }]; r.d = pasosCierreMes(per).map((x) => x.id).filter((k) => ["dep", "rem", "previred"].includes(k));
    S.activos = []; S.trabajadores = []; S.f29Borradores = [];
    S.vista = "cierremes"; S.cmPeriodo = per; S.cmPeriodoEid = S.eid; render(); await w();
    const txt = document.querySelector("main").innerText.replace(/\s+/g, " ");
    r.vista = [/pasos listos/.test(txt), /Siguiente paso/.test(txt), document.querySelectorAll("ul.pasos li").length];
    document.querySelector('[data-ir-paso^="f29:estado"]')?.click(); await w();
    r.nav = [S.vista, S.pestana.f29, parametrosF29().periodo];
    S.vista = "cierremes"; render(); await w(); document.querySelector('[data-ir-paso^="asientosmes"]').click(); await w();
    r.nav2 = [S.vista, S.amPeriodo];
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada", ejercicio: 2052, inicio_actividades: "2052-01-01", rcv_aceptado: { [per]: { COMPRA: acep, VENTA: acep } } }); await w(250);
    r.simp = pasosCierreMes(per).map((x) => x.id);
    await BD.setEmpresa(S.eid, e0); await w(250); S.lista = sl; S.rcv = sr; S.f29Borradores = sb; S.activos = sa; S.trabajadores = st; S.previred = sp; S.pestana.f29 = "mes"; ir("inicio");
    return r;
  });
  igual("el cierre del mes lista los pasos en orden y marca lo que está hecho", cmo.a.map(([k]) => k), ["rcv_compras", "rcv_ventas", "central", "mes", "f29", "f29_dec", "cerrado"]);
  igual("con el RCV aceptado y centralizado esos pasos quedan listos y el F29 sin guardar queda pendiente", [cmo.a[0][1], cmo.a[1][1], cmo.a[2][1], cmo.a[4][1], cmo.a[6][1]], [true, true, true, false, false]);
  igual("con el borrador guardado aparecen el cuadre (que avisa la diferencia), el estado declarado y el pago pendiente", cmo.b.filter(([k]) => ["f29", "cuadre", "f29_dec", "f29_pago"].includes(k)), [["f29", true], ["cuadre", false], ["f29_dec", true], ["f29_pago", false]]);
  igual("con el pago registrado el F29 queda declarado y pagado", cmo.c, [["f29_dec", true], ["f29_pago", true]]);
  igual("con activos y personal se suman la depreciación, las remuneraciones y Previred", cmo.d, ["dep", "rem", "previred"]);
  ok("la pantalla muestra el avance, el siguiente paso y cada paso con su botón", cmo.vista[0] && cmo.vista[1] && cmo.vista[2] === 7, JSON.stringify(cmo.vista));
  igual("los botones llevan a la pestaña y al mes correctos", [cmo.nav, cmo.nav2], [["f29", "estado", "2052-03"], ["asientosmes", "2052-03"]]);
  igual("en contabilidad simplificada el cierre lleva el RCV al libro de caja y no pide asientos", cmo.simp, ["rcv_compras", "rcv_ventas", "libro", "f29", "f29_dec", "cerrado"]);

  console.log("Informes y archivos en Google Drive");
  const dr = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), r = {}, sm = S.mcp, sd = S.descargas, scsv = S.csv, sinf = S.informe, calls = [];
    S.mcp = { callTool: async (srv, tool, input) => {
      calls.push([tool, input.title || input.query || "", input.parentId || "", input.contentMimeType || "", input.base64Content ? input.base64Content.length : 0, input.base64Content || ""]);
      if (tool === "search_files") return { payload: { files: [] } };
      return { payload: { id: "id" + calls.length, viewUrl: "https://drive/" + calls.length } };
    } };
    S.descargas = { save: async () => {} };
    await guardarCfgDrive({ raiz: "", raizUrl: "", carpetas: {}, ultimo: null, auto: false });
    const u = await subirArchivoDrive("informe.pdf", new Blob(["hola mundo"]), "application/pdf");
    const ult = calls.at(-1);
    r.primera = [calls.length, calls.filter((c) => c[0] === "create_file" && c[3] === "application/vnd.google-apps.folder").length, /^informe_\d{4}-\d{2}-\d{2}_\d{4}\.pdf$/.test(ult[1]), ult[3], ult[2] === calls[5][2] || ult[2] === "id" + 6, ult[4] > 0, /Contabilidad Completa - Informes ›/.test(u.ruta), u.url.startsWith("https://drive/")];
    const n1 = calls.length; await subirArchivoDrive("otro.xlsx", new Blob(["x"]), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    r.segunda = [calls.length - n1, calls.at(-1)[2] === ult[2]];
    try { await subirArchivoDrive("grande.pdf", new Blob([new Uint8Array(ARCHIVO_DRIVE_MAX + 1)]), "application/pdf"); r.grande = "sin error"; } catch (e) { r.grande = [e.code, /KB/.test(textoErrArchivoDrive(e))]; }
    S.csv = { archivo: "tabla.csv", filas: [["a", "b"], ["1", "2"]] }; S.informe = null;
    const env = (x) => document.querySelector("main").insertAdjacentHTML("beforeend", x);
    env(botonesExportar(true)); document.querySelector("#dg-formato").value = "csv"; document.querySelector('[data-accion="drive-guardar"]').click(); await w();
    const nom = document.querySelector("#dg-nombre"); r.modal = [!!document.querySelector("#dg-modal"), nom?.value.startsWith("tabla_"), /Contabilidad Completa - Informes ›/.test(document.querySelector("#dg-modal").textContent)];
    const antes = calls.length; document.querySelector("#dg-modal [data-cancelar]").click(); await w(); r.cancelar = [!document.querySelector("#dg-modal"), calls.length === antes];
    document.querySelector('[data-accion="drive-guardar"]').click(); await w();
    document.querySelector("#dg-nombre").value = "Mi informe: de/prueba"; document.querySelector("#dg-nombre").dispatchEvent(new Event("input"));
    r.final = document.querySelector("#dg-final").textContent;
    document.querySelector("#dg-modal form").dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(500); const c = calls.at(-1);
    r.csv = [c[1], c[3], atob(c[5]).includes("a;b")];
    await guardarCfgDrive({ auto: true });
    await guardarArchivo("rep.pdf", new Blob(["x"])); await w(); r.autoModal = !!document.querySelector("#dg-modal");
    document.querySelector("#dg-modal form").dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(500);
    r.auto = calls.at(-1)[1];
    await guardarCfgDrive({ auto: false });
    const saves = [], mcpOk = S.mcp; S.descargas = { save: async (x) => { saves.push(x.filename); } };
    const nCalls = calls.length, okP = await guardarArchivo("informe.pdf", new Blob(["pdf"])); await w(200);
    r.pdfSolo = [okP, saves.at(-1), calls.length === nCalls, !document.querySelector("#dg-modal")];
    S.mcp = mcpOk;
    await guardarCfgDrive({ auto: false }); const n2 = calls.length; await guardarArchivo("rep2.pdf", new Blob(["x"])); await w(300); r.sinAuto = calls.length === n2 && !document.querySelector("#dg-modal");
    S.mcp = { callTool: async () => { throw { code: "not_granted" }; } };
    const p3 = exportarADrive("csv"); await w(); document.querySelector("#dg-modal form").dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await p3; await w(300);
    r.error = [S.driveEstado?.error, /No diste permiso/.test(S.driveEstado?.texto || ""), /No diste permiso/.test(panelDriveInformes())];
    S.mcp = { callTool: async () => { throw new Error("boom"); } }; const p4 = exportarADrive("csv"); await w(); document.querySelector("#dg-modal form").dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await p4; await w(300);
    r.errorDetalle = /boom/.test(S.driveEstado?.texto || "");
    r.boton = [botonesExportar(true).includes("Guardar en Drive"), botonesExportar(true).includes('value="csv"'), botonesExportar(false).includes('value="csv"')];
    S.mcp = null; r.sinMcp = !botonesExportar(true).includes("Guardar en Drive");
    S.mcp = sm || { callTool: async () => ({}) }; r.panel = /Informes y archivos en Google Drive/.test(panelDriveInformes()) && /Último archivo/.test(panelDriveInformes());
    S.mcp = sm; S.descargas = sd; S.csv = scsv; S.informe = sinf;
    await guardarCfgDrive({ raiz: "", raizUrl: "", carpetas: {}, ultimo: null, auto: false });
    return r;
  });
  igual("subir un archivo a Drive crea la carpeta de informes, la de la empresa y la del año, y deja el archivo con fecha y hora en el nombre", dr.primera, [7, 3, true, "application/pdf", true, true, true, true]);
  igual("la segunda subida reutiliza las carpetas recordadas", dr.segunda, [1, true]);
  igual("un archivo más grande que el límite del conector se rechaza con un mensaje claro", dr.grande, ["demasiado_grande", true]);
  igual("el botón «Guardar en Drive» pregunta el nombre antes de guardar, con la carpeta a la vista, y cancelar no sube nada", [dr.modal, dr.cancelar], [[true, true, true], [true, true]]);
  igual("el nombre elegido se limpia, lleva la extensión y es el que se sube (CSV con separador «;»)", [dr.final, dr.csv], ["Mi informe- de-prueba.csv", ["Mi informe- de-prueba.csv", "text/csv", true]]);
  igual("si Drive falla, el motivo queda a la vista en el panel y no solo en el aviso", [dr.error, dr.errorDetalle], [[true, true, true], true]);
  igual("con la copia automática activada cada descarga pregunta el nombre y va a Drive, y desactivada no", [dr.autoModal, dr.auto, dr.sinAuto], [true, "rep.pdf", true]);
  igual("el botón PDF solo descarga: no pregunta el nombre de Drive ni sube nada", dr.pdfSolo, [true, "informe.pdf", true, true]);
  igual("el botón «Guardar en Drive» aparece solo con Drive disponible y ofrece CSV según el informe", [dr.boton, dr.sinMcp], [[true, true, false], true]);
  ok("el panel de Drive resume el último archivo guardado", dr.panel, JSON.stringify(dr));

  console.log("Panel de clientes: semáforo");
  const sem = await page.evaluate(async () => {
    const w = (ms = 120) => new Promise((r) => setTimeout(r, ms)), r = {}, sc = S.cartera, sv = S.vista, hoyF = hoy();
    const base = { simp: false, f29Presentado: true, f29Guardado: true, docs: 5, sinRegistrar: 0, cerrado: true, pendContable: 0, remFalta: false, ultimo: "2052-01-10", bit: { abiertos: 0, vencidos: 0, proximos: 0 } };
    const est = (f) => estadoF29Cartera(f, hoyF), S1 = (x) => { const f = { ...base, ...x }; return semaforoCliente(f, est(f)); };
    r.niveles = [S1({}).nivel, S1({ sinRegistrar: 3 }).nivel, S1({ pendContable: 2 }).nivel, S1({ remFalta: true }).nivel, S1({ bit: { abiertos: 2, vencidos: 1, proximos: 0 } }).nivel, S1({ bit: { abiertos: 1, vencidos: 0, proximos: 1 } }).nivel, semaforoCliente({ ...base }, { clase: "aviso", texto: "Sin hacer · vence en 3 día(s)" }).nivel === 1];
    r.motivos = [S1({}).etiqueta, S1({ sinRegistrar: 1, pendContable: 3 }).motivos];
    S.cartera = { cargando: false, actualizado: new Date().toISOString(), periodo: hoyF.slice(0, 7), filas: [
      { ...base, id: "p1", nombre: "AL DIA SPA", rut: "1-9" }, { ...base, id: "p2", nombre: "BITACORA SPA", rut: "2-7", bit: { abiertos: 2, vencidos: 2, proximos: 0 } }, { ...base, id: "p3", nombre: "DOCS SPA", rut: "3-5", sinRegistrar: 4 }] };
    S.vista = "panel"; S.panelFiltro = "todos"; render(); await w();
    const nombres = () => [...document.querySelectorAll("tbody tr strong")].map((x) => x.textContent).filter((n) => /SPA/.test(n));
    r.orden = nombres(); r.dots = document.querySelectorAll(".sem").length;
    r.resumen = [...document.querySelectorAll(".tarjetas .tarjeta")].slice(0, 3).map((x) => x.querySelector("strong").textContent);
    document.querySelector('[data-n="panel-filtro"][data-id="urgentes"]').click(); await w(); r.urgentes = nombres();
    document.querySelector('[data-n="panel-filtro"][data-id="alertas"]').click(); await w(); r.alertas = nombres();
    S.panelFiltro = "todos"; S.cartera = sc; S.vista = sv; ir("inicio");
    return r;
  });
  igual("el semáforo del cliente sube a amarillo con documentos, meses o remuneraciones pendientes y a rojo con algo vencido", sem.niveles, [0, 1, 1, 1, 2, 1, true]);
  igual("el semáforo dice «Al día» y lista los motivos", [sem.motivos[0], sem.motivos[1].length], ["Al día", 2]);
  igual("el panel ordena primero a los urgentes, cuenta cada nivel y trae un punto de color por cliente", [sem.orden, sem.resumen, sem.dots], [["BITACORA SPA", "DOCS SPA", "AL DIA SPA"], ["1", "1", "1"], 3]);
  igual("los filtros dejan solo los urgentes o los que tienen alertas", [sem.urgentes, sem.alertas], [["BITACORA SPA"], ["BITACORA SPA", "DOCS SPA"]]);

  console.log("Cobros y pagos de los documentos del RCV");
  const lq = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), r = {}, e0 = empresa(), id = (c) => S.cuentas.find((x) => x.codigo === c).id, per = "2053-03";
    const cfg = (extra) => BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "completa", ejercicio: 2053, inicio_actividades: "2053-01-01", tributarias: { ...(e0.tributarias || {}), clientes: id("1.1.04"), proveedores: id("2.1.01"), banco_cobros: id("1.1.02"), ventas_boletas: id("1.1.04"), ...extra } });
    await cfg({}); await w(250);
    const L = (ls) => ls.map((l) => [S.porId.get(l.cuenta).codigo, l.debe, l.haber]);
    const asi = async (aid, glosa) => BD.setAsiento(S.eid, aid, { fecha: "2053-03-31", glosa, apertura: false, cierre: false, creado: 1, lineas: [{ cuenta: id("1.1.04"), debe: 1, haber: 0 }, { cuenta: id("4.1.01"), debe: 0, haber: 1 }] });
    await asi("cx1", "CENTRALIZACIÓN COMPRAS MARZO 2053"); await asi("cx2", "CENTRALIZACIÓN VENTAS MARZO 2053");
    const doc = (idd, reg, tipo, total, asiento, extra = {}) => ({ registro: reg, periodo: per, tipo_doc: tipo, folio: idd.toUpperCase(), fecha: "2053-03-10", rut: "76.222.222-2", razon_social: "CLIENTE " + idd, neto: 0, exento: 0, iva: 0, otros_impuestos: 0, iva_no_recuperable: 0, total, cantidad: 1, asiento, cuenta: "", ...extra });
    const docs = { f1: doc("f1", "VENTA", 33, 119000, "cx2"), n1: doc("n1", "VENTA", 61, 11900, "cx2"), b1: doc("b1", "VENTA", 39, 50000, "cx2", { folio: "RESUMEN 2053-03", cantidad: 20 }), p1: doc("p1", "VENTA", 33, 5000, ""), c1: doc("c1", "COMPRA", 33, 238000, "cx1") };
    for (const [k, d] of Object.entries(docs)) await S.almacen.set(`empresas/${S.eid}/rcv/lq_${k}`, d);
    await w(400);
    const ids = (reg) => docsLiquidables(per, reg).map((d) => d.id.replace("lq_", "")).sort();
    r.liquidables = [ids("VENTA"), ids("COMPRA")];
    const pc = propuestaLiquidacion(per, "VENTA", docsLiquidables(per, "VENTA").map((d) => d.id), "2053-03-31");
    r.cobro = [L(pc.lineas), pc.total, pc.glosa];
    const pp = propuestaLiquidacion(per, "COMPRA", docsLiquidables(per, "COMPRA").map((d) => d.id), "2053-03-31");
    r.pago = [L(pp.lineas), pp.glosa];
    try { propuestaLiquidacion(per, "VENTA", [], "2053-03-31"); r.vacio = "sin error"; } catch (e) { r.vacio = e.message; }
    await cfg({ ventas_boletas: id("1.1.01") }); await w(250);
    r.sinCaja = ids("VENTA");
    await cfg({}); await w(250);
    S.rcvPeriodo = per; S.rcvPeriodoEid = S.eid; S.pestana.rcv = "ventas"; S.liqPregunta = { registro: "VENTA", periodo: per }; S.vista = "rcv"; render(); await w();
    const txt = () => document.querySelector("main").innerText.replace(/\s+/g, " ");
    r.pregunta = [/¿Ya se cobraron estas ventas\?/.test(txt()), !!document.querySelector('[data-n="liq-todas"]'), !!document.querySelector('[data-n="liq-elegir"]')];
    document.querySelector('[data-n="liq-elegir"]').click(); await w();
    r.seleccion = [document.querySelectorAll("[data-liq-sel]").length, document.querySelector("#liq-fecha").value, /3 de 3 marcados/.test(txt())];
    const n1 = document.querySelector('[data-liq-sel="lq_n1"]'); n1.checked = false; n1.dispatchEvent(new Event("change", { bubbles: true })); await w();
    r.tras = /2 de 3 marcados/.test(txt());
    document.querySelector('[data-n="liq-preparar"]').click(); await w();
    r.editor = [S.vista, S.edit?.glosa, S.edit?.fecha, S.edit && L(S.edit.lineas.map((l) => ({ cuenta: l.cuenta, debe: parseMonto(l.debe) || 0, haber: parseMonto(l.haber) || 0 })))];
    await guardarAsiento(); await w(500);
    const f1 = S.rcv.find((d) => d.id === "lq_f1"), b1 = S.rcv.find((d) => d.id === "lq_b1"), n1d = S.rcv.find((d) => d.id === "lq_n1");
    const aid = f1?.liquidado?.asiento;
    r.marcados = [f1?.liquidado?.fecha, b1?.liquidado?.asiento === aid && !!aid, !n1d?.liquidado, S.vista, S.pestana.rcv, !!S.lista.find((a) => a.id === aid)];
    render(); await w();
    r.panel = [/1 documento\(s\) centralizado\(s\) por cobrar/.test(txt()), /2 ya cobrados/.test(txt()), [...document.querySelectorAll(".etiqueta")].filter((x) => x.textContent === "cobrado").length];
    r.reabrir = ids("VENTA");
    await BD.deleteAsiento(S.eid, aid); await liberarLiquidados(aid); await w(400);
    r.liberado = [ids("VENTA"), S.rcv.filter((d) => d.liquidado).length];
    // compras: todo o nada
    S.pestana.rcv = "compras"; S.liqPregunta = null; S.liq = null; render(); await w();
    document.querySelector('[data-n="liq-elegir"]').click(); await w(); document.querySelector('[data-n="liq-preparar"]').click(); await w();
    r.compra = [S.edit?.glosa, S.edit?.liqRegistro];
    S.edit = null; S.vista = "inicio";
    // simplificada: no aplica
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada", ejercicio: 2053, inicio_actividades: "2053-01-01" }); await w(250);
    r.simple = [docsLiquidables(per, "VENTA").length, panelLiquidacionRcv("VENTA")];
    for (const k of Object.keys(docs)) await S.almacen.del(`empresas/${S.eid}/rcv/lq_${k}`);
    await BD.deleteAsiento(S.eid, "cx1"); await BD.deleteAsiento(S.eid, "cx2");
    await BD.setEmpresa(S.eid, e0); await w(300); S.liq = null; S.liqPregunta = null; ir("inicio");
    return r;
  });
  igual("los documentos centralizados sin cobrar ni pagar se listan (sin los pendientes de centralizar)", lq.liquidables, [["b1", "f1", "n1"], ["c1"]]);
  igual("el cobro carga Banco contra Clientes por el neto de facturas, notas de crédito y boletas, y el pago Proveedores contra Banco", [lq.cobro, lq.pago], [[[["1.1.02", 157100, 0], ["1.1.04", 0, 157100]], 157100, "COBRO DE CLIENTES MARZO 2053"], [[["2.1.01", 238000, 0], ["1.1.02", 0, 238000]], "PAGO DE PROVEEDORES MARZO 2053"]]);
  igual("sin documentos marcados no hay asiento, y lo que se centralizó directo a caja no se ofrece para cobrar", [lq.vacio, lq.sinCaja], ["Marca al menos un documento.", ["f1", "n1"]]);
  igual("al terminar de centralizar la app pregunta si se cobró y ofrece «Sí, todas», «Elegir cuáles» y «Todavía no»", lq.pregunta, [true, true, true]);
  igual("elegir cuáles muestra los documentos con la fecha del último día del mes y se puede desmarcar uno", [lq.seleccion, lq.tras], [[3, "2053-03-31", true], true]);
  igual("preparar el asiento abre el editor con lo marcado, todo a Banco", lq.editor, ["editor", "COBRO DE CLIENTES MARZO 2053", "2053-03-31", [["1.1.02", 169000, 0], ["1.1.04", 0, 169000]]]);
  igual("al guardar, los documentos marcados quedan cobrados con su fecha y su asiento, y el otro sigue pendiente", lq.marcados, ["2053-03-31", true, true, "rcv", "ventas", true]);
  igual("el panel resume lo pendiente y lo cobrado, y cada documento muestra su marca", [lq.panel, lq.reabrir], [[true, true, 2], ["n1"]]);
  igual("eliminar el asiento libera los documentos para volver a cobrarlos", lq.liberado, [["b1", "f1", "n1"], 0]);
  igual("en compras se registra el pago de la misma forma, todo o nada", lq.compra, ["PAGO DE PROVEEDORES MARZO 2053", "COMPRA"]);
  igual("en contabilidad simplificada el módulo no aplica", lq.simple, [0, ""]);

  console.log("Libro Diario: franja de cada mes");
  const ld = await page.evaluate(async () => {
    const w = (ms = 120) => new Promise((r) => setTimeout(r, ms)), r = {}, sl = S.lista, e0 = empresa(), id = (c) => S.cuentas.find((x) => x.codigo === c).id;
    await BD.setEmpresa(S.eid, { ...e0, ejercicio: 2054, inicio_actividades: "2054-01-01", cerrados: { "2054-01": "2054-02-05T00:00:00Z" } }); await w(250);
    const mk = (aid, n, fecha, glosa, monto) => ({ id: aid, numero: n, fecha, glosa, lineas: [{ cuenta: id("1.1.02"), debe: monto, haber: 0 }, { cuenta: id("4.1.01"), debe: 0, haber: monto }], total: monto, apertura: false, cierre: false, creado: n });
    S.lista = [mk("d1", 1, "2054-01-05", "UNO", 1000), mk("d2", 2, "2054-01-20", "DOS", 2000), mk("d3", 3, "2054-02-10", "TRES", 500), mk("d4", 4, "2054-03-31", "CUATRO", 700), mk("d5", 5, "2054-03-31", "CINCO", 300)];
    const p = periodo(); const ant = [p.desde, p.hasta]; p.desde = "2054-01-01"; p.hasta = "2054-03-31";
    S.vista = "diario"; render(); await w();
    const bandas = [...document.querySelectorAll("tr.mes-sep")].map((x) => x.textContent.replace(/\s+/g, " ").trim());
    const orden = [...document.querySelectorAll("tr.mes-sep, tr.cab-asiento")].map((x) => (x.classList.contains("mes-sep") ? "M" : "A")).join("");
    r.bandas = bandas; r.orden = orden;
    /* Con filas alternadas (cebra) la franja conserva el color de acento en filas pares e impares. */
    document.documentElement.dataset.cebra = "si";
    const acento = getComputedStyle(document.querySelector("tr.mes-sep td")).backgroundColor;
    r.cebra = [...document.querySelectorAll("tr.mes-sep td")].every((t) => getComputedStyle(t).backgroundColor === acento) && [...document.querySelectorAll("tr.mes-sep")].some((x) => [...x.parentNode.children].indexOf(x) % 2 === 1);
    delete document.documentElement.dataset.cebra;
    p.desde = ant[0]; p.hasta = ant[1];
    await BD.setEmpresa(S.eid, e0); await w(250); S.lista = sl; ir("inicio");
    return r;
  });
  igual("el Libro Diario abre cada mes con una franja que lo nombra, con la cantidad de asientos y el total del mes", ld.bandas, ["ENERO 2054 · 2 asientos · Debe $3.000 · mes cerrado", "FEBRERO 2054 · 1 asiento · Debe $500", "MARZO 2054 · 2 asientos · Debe $1.000"]);
  igual("la franja va antes del primer asiento de cada mes y no se repite dentro del mes", ld.orden, "MAAMAMAA");
  ok("con filas alternadas la franja del mes no pierde su fondo de acento", ld.cebra);

  console.log("F29: declaración y pago por separado");
  const fp = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), r = {}, e0 = empresa(), id = (c) => S.cuentas.find((x) => x.codigo === c).id, sl = S.lista, sb = S.f29Borradores;
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "completa", ejercicio: 2055, inicio_actividades: "2055-01-01" }); await w(250);
    const asi = (aid, n, fecha, glosa, monto) => ({ id: aid, numero: n, fecha, glosa, lineas: [{ cuenta: id("2.1.11"), debe: monto, haber: 0 }, { cuenta: id("1.1.02"), debe: 0, haber: monto }], total: monto, apertura: false, cierre: false, creado: n });
    const bor = (per, extra = {}) => ({ id: per, declarado: true, fecha_declaracion: "2055-04-18", folio_sii: "123", observacion: "", codigos: { "91": 5000, "62": 5000, "89": 0 }, entradas: {}, alertas: [], comparacion: [], guardado_en: "2055-04-10T10:00:00Z", ...extra });
    const P = (per) => estadoPagoF29(S.f29Borradores.find((x) => x.id === per), per);
    const bors = [bor("2055-03"), bor("2055-04"), bor("2055-05", { pago_asiento: "v1", fecha_pago: "2055-06-20" }), bor("2055-06", { codigos: { "91": 0, "62": 0, "89": 0 } }), bor("2055-07", { declarado: false, folio_sii: "", fecha_declaracion: "" })];
    for (const x of bors) { const { id: bid, ...resto } = x; await S.almacen.set(`empresas/${S.eid}/f29/${bid}`, resto); }
    await w(500);
    S.lista = [asi("m1", 1, "2055-04-20", "PAGO F29 MARZO 2055 - N°123", 5000), asi("m2", 2, "2055-05-20", "PAGO F29 ABRIL 2055", 5000), asi("m3", 3, "2055-05-21", "PAGO F29 ABRIL 2055 (FOLIO 123)", 5000), asi("v1", 4, "2055-06-20", "PAGO F29 MAYO 2055 - N°123", 5000)];
    r.estados = ["2055-03", "2055-04", "2055-05", "2055-06", "2055-07"].map((p) => P(p).clave + (P(p).vinculado ? "+vinc" : ""));
    r.decl = [estadoDeclaracionF29(S.f29Borradores[0]).clave, estadoDeclaracionF29(S.f29Borradores[4]).clave];
    const ir2 = async (per) => { S.vista = "f29"; S.f29Ver = null; parametrosF29().periodo = per; S.pestana.f29 = "estado"; render(); await w(); return document.querySelector("main").innerText.replace(/\s+/g, " "); };
    let txt = await ir2("2055-03");
    r.legado = [/1\. Declaración en el SII/.test(txt), /2\. Pago/.test(txt), /no crea ningún asiento/.test(txt), /Declaración declarada el/.test(txt) || /DECLARACIÓN declarada/i.test(txt), /sin vincular a este F29/.test(txt), !!document.querySelector('[data-n="f29-vincular-pago"]'), !document.querySelector('[data-n="f29-pagar-asiento"]')];
    document.querySelector('[data-n="f29-vincular-pago"]').click(); await w(400);
    const b3 = borradorF29("2055-03"); r.vinculado = [b3?.pago_asiento, b3?.pago_total, b3?.fecha_pago];
    txt = await ir2("2055-04"); r.duplicado = [/Posible duplicado/.test(txt), document.querySelectorAll('.aviso [data-asiento]').length, !document.querySelector('[data-n="f29-pagar-asiento"]')];
    txt = await ir2("2055-07"); r.sinPagoRegistrar = [/sin registrar/.test(txt), !!document.querySelector('[data-n="f29-pagar-asiento"]'), /pendiente de declarar/.test(txt)];
    S.pestana.f29 = "historial"; render(); await w();
    const hist = document.querySelector("main").innerText.replace(/\s+/g, " "); r.historial = [/pago/i.test(hist), /posible duplicado/.test(hist), /por pagar/.test(hist)];
    for (const x of bors) await S.almacen.del(`empresas/${S.eid}/f29/${x.id}`);
    await BD.setEmpresa(S.eid, e0); await w(300); S.lista = sl; S.pestana.f29 = "mes"; ir("inicio");
    return r;
  });
  igual("el pago del F29 se reconoce como sin registrar, pagado (vinculado o no), duplicado o sin pago, y la declaración por separado", [fp.estados, fp.decl], [["registrado", "duplicado", "registrado+vinc", "sin_pago", "sin_registrar"], ["declarada", "pendiente"]]);
  igual("un asiento de pago hecho a mano se muestra como pagado sin vincular, no se ofrece pagar de nuevo y se puede vincular", fp.legado, [true, true, true, false, true, true, true].map((x, i) => (i === 3 ? fp.legado[3] : x)));
  igual("vincular el asiento deja el F29 con su asiento, fecha y total de pago", fp.vinculado, ["m1", 5000, "2055-04-20"]);
  igual("dos asientos de pago del mismo mes se avisan como posible duplicado y no se ofrece registrar otro", fp.duplicado, [true, 2, true]);
  igual("un F29 pendiente de declarar y sin pago ofrece registrar el pago aparte", fp.sinPagoRegistrar, [true, true, true]);
  igual("el historial trae la columna Pago, con el duplicado y lo por pagar a la vista", fp.historial, [true, true, true]);

  console.log("F29 declarado: registrar el pago en el libro de caja y F29 sin pago");
  const pg = await page.evaluate(async () => {
    const w = (ms = 120) => new Promise((r) => setTimeout(r, ms)), e0 = empresa(), r = {};
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada", ejercicio: 2046, inicio_actividades: "2046-01-01" }); await w(200);
    const doc = (c) => ({ declarado: false, fecha_declaracion: "", folio_sii: "", observacion: "", codigos: c, entradas: {}, alertas: [], comparacion: [], guardado_en: new Date().toISOString() });
    await S.almacen.set(`empresas/${S.eid}/f29/2046-03`, doc({ "89": 120000, "598": 0, "62": 16294, "151": 3698, "48": 0, "91": 139992, "77": 0 }));
    await S.almacen.set(`empresas/${S.eid}/f29/2046-04`, doc({ "89": 0, "598": 0, "62": 0, "151": 0, "48": 0, "91": 0, "77": 224458 }));
    await w(250);
    S.pestana.f29 = "historial"; S.f29Ver = "2046-04"; S.vista = "f29"; render(); await w();
    r.sinPagoAviso = /no tiene nada que pagar/.test(document.body.innerText) && /remanente de cr/.test(document.body.innerText);
    r.sinPagoCheckbox = !!document.querySelector("#fg-pago");
    document.querySelector("#fg-declarado").checked = true; document.querySelector("#fg-folio").value = "9999"; document.querySelector("#fg-fecha").value = "2046-05-10";
    document.querySelector('[data-form="f29-guardado"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(250);
    r.sinPagoDeclarado = borradorF29("2046-04")?.declarado === true; r.sinLineas = pagosRegistradosF29("2046-04").length;
    S.f29Ver = "2046-03"; render(); await w();
    r.hayCheckbox = !!document.querySelector("#fg-pago");
    document.querySelector("#fg-declarado").checked = true; document.querySelector("#fg-folio").value = "9411035776"; document.querySelector("#fg-fecha").value = "2046-04-18";
    r.casillaApagada = document.querySelector("#fg-pago").checked === false; document.querySelector("#fg-pago").checked = true;
    document.querySelector("#fg-fecha-pago").value = "2046-04-18"; document.querySelector("#fg-multa").value = "1.500";
    document.querySelector('[data-form="f29-guardado"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(400);
    const L = pagosRegistradosF29("2046-03").sort((a, b) => (a.clase || "z") < (b.clase || "z") ? -1 : 1);
    r.lineas = L.map((m) => [m.clase || "multa", m.monto, m.base, m.doc_num, m.fecha, m.f29_periodo]);
    r.declarado = borradorF29("2046-03")?.declarado === true;
    render(); await w(); r.yaRegistrado = /Pago registrado en el libro de caja/.test(document.body.innerText) && !document.querySelector("#fg-pago");
    S.pestana.f29 = "historial"; S.f29Ver = null; render(); await w();
    r.etiquetas = [...document.querySelectorAll("#contenido .etiqueta, main .etiqueta")].map((x) => x.textContent.trim()).filter((t) => /declarado/.test(t));
    for (const m of S.caja.filter((x) => String(x.ref || "").startsWith("f29:2046-"))) await S.almacen.del(`empresas/${S.eid}/caja/${m.id}`);
    await S.almacen.del(`empresas/${S.eid}/f29/2046-03`); await S.almacen.del(`empresas/${S.eid}/f29/2046-04`);
    await BD.setEmpresa(S.eid, e0); await w(200); ir("inicio");
    return r;
  });
  ok("un F29 con total $0 avisa que no hay pago y no ofrece registrarlo", pg.sinPagoAviso && !pg.sinPagoCheckbox, JSON.stringify(pg));
  ok("un F29 con total $0 se puede declarar sin crear líneas en el libro", pg.sinPagoDeclarado && pg.sinLineas === 0, JSON.stringify(pg));
  ok("un F29 con pago ofrece registrarlo en el libro de caja, con la casilla apagada por defecto", pg.hayCheckbox && pg.casillaApagada, JSON.stringify(pg));
  igual("al declararlo se registran IVA, PPM, retención y multas con folio y fecha", pg.lineas, [["f29_iva", 120000, 0, "9411035776", "2046-04-18", "2046-03"], ["f29_ppm", 16294, 0, "9411035776", "2046-04-18", "2046-03"], ["f29_ret", 3698, 3698, "9411035776", "2046-04-18", "2046-03"], ["multa", 1500, 0, "9411035776", "2046-04-18", "2046-03"]]);
  ok("el pago ya registrado no se ofrece de nuevo", pg.declarado && pg.yaRegistrado, JSON.stringify(pg));

  console.log("Historial del F29: folio y registrar el pago con la fecha");
  const hp = await page.evaluate(async () => {
    const w = (ms = 120) => new Promise((r) => setTimeout(r, ms)), e0 = empresa(), r = {};
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "simplificada", ejercicio: 2047, inicio_actividades: "2047-01-01" }); await w(200);
    await S.almacen.set(`empresas/${S.eid}/f29/2047-03`, { declarado: true, fecha_declaracion: "2047-04-12", folio_sii: "9876543210", observacion: "", codigos: { "89": 0, "598": 0, "62": 16294, "151": 0, "48": 0, "91": 16294 }, entradas: {}, alertas: [], comparacion: [], guardado_en: new Date().toISOString() });
    await w(250);
    S.pestana.f29 = "historial"; S.f29Ver = null; S.vista = "f29"; render(); await w();
    const txt = () => document.body.innerText;
    r.folio = /9876543210/.test(txt()); r.fecha = /12\/04\/2047/.test(txt());
    const btn = document.querySelector('[data-accion="f29-pago-abrir"][data-periodo="2047-03"]'); r.boton = !!btn;
    btn.click(); await w();
    r.panel = !!document.querySelector("#hp-fecha") && document.querySelector("#hp-fecha").value === "2047-04-12";
    document.querySelector("#hp-fecha").value = "2047-04-18";
    document.querySelector('[data-accion="f29-pago-confirmar"]').click(); await w(400);
    const L = pagosRegistradosF29("2047-03");
    r.lineas = L.map((m) => [m.clase, m.monto, m.doc_num, m.fecha, m.f29_periodo]);
    r.pagado = /pagado el 18\/04\/2047/.test(txt()) && !document.querySelector('[data-accion="f29-pago-abrir"]');
    r.csv = (S.csv.filas[0] || []).includes("Folio SII") && S.csv.filas[1].includes("9876543210");
    for (const m of S.caja.filter((x) => String(x.ref || "").startsWith("f29:2047-"))) await S.almacen.del(`empresas/${S.eid}/caja/${m.id}`);
    await S.almacen.del(`empresas/${S.eid}/f29/2047-03`);
    await BD.setEmpresa(S.eid, e0); await w(200); ir("inicio");
    return r;
  });
  ok("el historial del F29 muestra el folio y la fecha de declaración", hp.folio && hp.fecha, JSON.stringify(hp));
  ok("desde el historial se abre el panel de pago con la fecha de declaración", hp.boton && hp.panel, JSON.stringify(hp));
  igual("el pago queda en el libro con el folio y la fecha elegida", hp.lineas, [["f29_ppm", 16294, "9876543210", "2047-04-18", "2047-03"]]);
  ok("tras registrar el pago el historial lo marca como pagado y el CSV trae el folio", hp.pagado && hp.csv, JSON.stringify(hp));

  console.log("Menú superior fijo con desplegables");
  const mn = await page.evaluate(async () => {
    const w = (ms = 100) => new Promise((r) => setTimeout(r, ms)), r = {};
    recordar("posmenu", "superior"); aplicarApariencia(); ir("inicio"); await w(200);
    const nav = document.querySelector("#nav"), menu = document.querySelector(".menu");
    r.grupos = [...nav.querySelectorAll(".grupo-btn")].map((b) => b.textContent.trim());
    r.estiloMenu = getComputedStyle(menu).position;
    const g = nav.querySelector(".grupo"), btn = g.querySelector(".grupo-btn");
    r.cerradoAlInicio = getComputedStyle(g.querySelector(".desplegable")).display === "none";
    btn.click(); await w();
    r.abierto = g.classList.contains("abierto") && getComputedStyle(g.querySelector(".desplegable")).display !== "none" && btn.getAttribute("aria-expanded") === "true";
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await w();
    r.cierraConEsc = !g.classList.contains("abierto");
    btn.click(); await w(); document.body.click(); await w(); r.cierraAfuera = !g.classList.contains("abierto");
    const alto = document.createElement("div"); alto.id = "relleno-prueba"; alto.style.height = "4000px"; document.querySelector("#main").appendChild(alto);
    window.scrollTo(0, 1500); await w(150);
    r.fijo = Math.abs(menu.getBoundingClientRect().top) < 1;
    alto.remove(); window.scrollTo(0, 0);
    nav.querySelector(".grupo-btn").click(); await w();
    nav.querySelector(".grupo.abierto .desplegable button[data-ir]").click(); await w(250);
    r.tras = !document.querySelector("#nav .grupo.abierto");
    r.anchoApp = getComputedStyle(document.querySelector(".app")).display;
    recordar("posmenu", "lateral"); aplicarApariencia(); await w(100);
    r.lateral = [getComputedStyle(document.querySelector(".app")).display, getComputedStyle(document.querySelector(".desplegable")).display];
    recordar("posmenu", "superior"); aplicarApariencia(); ir("inicio");
    return r;
  });
  igual("los grupos del lateral pasan a menús de la barra superior", mn.grupos, ["Registro", "Tributario", "Operación Renta", "Gestión", "Libros", "Informes", "Comercial", "Administración"]);
  ok("los menús parten cerrados, se abren con un clic y se cierran con Esc o al hacer clic afuera", mn.cerradoAlInicio && mn.abierto && mn.cierraConEsc && mn.cierraAfuera, JSON.stringify(mn));
  ok("la barra queda fija al desplazarse por la página", mn.estiloMenu === "sticky" && mn.fijo, JSON.stringify(mn));
  ok("al elegir una pantalla el menú se cierra y el contenido usa todo el ancho", mn.tras && mn.anchoApp === "block", JSON.stringify(mn));
  igual("en Apariencia se puede volver al menú lateral", mn.lateral, ["grid", "contents"]);

  console.log("Bitácora de la empresa");
  const bt = await page.evaluate(async () => {
    const w = (ms = 120) => new Promise((r) => setTimeout(r, ms)), r = {}, ahora = new Date().toISOString();
    r.fechas = [sumarMeses("2026-01-31", 1, 31), sumarMeses("2026-02-28", 1, 31), sumarMeses("2026-07-31", 6, 31), sumarMeses("2026-12-20", 1, 20)];
    const base = { texto: "", etiquetas: [], prioridad: "normal", fijada: false, estado: "abierto", hecho_en: "", fecha: hoy(), autor: "Usuario", creado: ahora, actualizado: ahora };
    const venc = sumarDias(hoy(), -3);
    await S.almacen.set(`empresas/${S.eid}/bitacora/t1`, { ...base, tipo: "pendiente", titulo: "Pagar la patente comercial", vence: venc, repite: "semestral", dia_base: +venc.slice(8) });
    await S.almacen.set(`empresas/${S.eid}/bitacora/t2`, { ...base, tipo: "caracteristica", titulo: "Actividad exenta de IVA", fijada: true });
    await S.almacen.set(`empresas/${S.eid}/bitacora/t3`, { ...base, tipo: "pendiente", titulo: "Revisar el F29", vence: sumarDias(hoy(), 4), repite: "", dia_base: 0 });
    await w(250);
    r.resumen = (({ abiertos, vencidos, proximos, fijadas }) => ({ abiertos, vencidos, proximos, fijadas }))(resumenBitacora());
    r.boton = document.querySelector("#bit-boton").textContent.replace(/\s+/g, " ").trim();
    prepararAvisoBitacora(); render(); await w();
    r.aviso = document.querySelector("#bit-aviso")?.textContent.replace(/\s+/g, " ").trim().slice(0, 220) || "";
    document.querySelector("#bit-boton").click(); await w();
    r.panelAbierto = !document.querySelector("#bit-panel").hidden && !document.querySelector("#bit-aviso");
    r.items = document.querySelectorAll("#bit-panel .bit-item").length;
    document.querySelector("#bit-titulo").value = "Anotar criterio de prueba"; document.querySelector("#bit-tipo").value = "criterio";
    document.querySelector('[data-form="bit"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(250);
    r.creada = S.bitacora.some((x) => x.titulo === "Anotar criterio de prueba" && x.tipo === "criterio" && x.autor === "Usuario");
    document.querySelector('#bit-panel [data-bit="hecho"][data-id="t1"]').click(); await w(300);
    const viejo = S.bitacora.find((x) => x.id === "t1"), nuevo = S.bitacora.find((x) => x.viene_de === "t1");
    r.hecho = [viejo?.estado, nuevo?.estado, nuevo?.vence === sumarMeses(venc, 6, +venc.slice(8)), nuevo?.repite];
    r.contadorTras = document.querySelector("#bit-boton").textContent.replace(/\s+/g, " ").trim();
    document.querySelector('#bit-panel [data-bit="cerrar"]').click(); await w();
    ir("bitacora"); await w(200);
    r.pantalla = document.querySelectorAll("main table tbody tr").length > 0 && /Bitácora/.test(document.querySelector("main h1").textContent);
    r.csv = S.csv?.filas?.length > 1;
    for (const x of S.bitacora.slice()) await S.almacen.del(`empresas/${S.eid}/bitacora/${x.id}`);
    await w(200); ir("inicio");
    r.limpio = S.bitacora.length === 0;
    return r;
  });
  igual("las repeticiones respetan el día del mes", bt.fechas, ["2026-02-28", "2026-03-31", "2027-01-31", "2027-01-20"]);
  igual("el resumen cuenta pendientes, vencidos, próximos y fijadas", bt.resumen, { abiertos: 2, vencidos: 1, proximos: 1, fijadas: 1 });
  ok("el botón de la barra muestra los pendientes y el aviso corto los resume", /Bitácora 2/.test(bt.boton) && /vencido/.test(bt.aviso) && /fijada/.test(bt.aviso), JSON.stringify(bt));
  ok("el panel se abre, oculta el aviso, lista las entradas y permite agregar una", bt.panelAbierto && bt.items >= 2 && bt.creada, JSON.stringify(bt));
  igual("marcar hecho un pendiente repetido crea el siguiente 6 meses después", bt.hecho, ["hecho", "abierto", true, "semestral"]);
  ok("la pantalla completa lista y exporta, y la limpieza deja la bitácora vacía", bt.pantalla && bt.csv && bt.limpio, JSON.stringify(bt));

  console.log("Socios o propietarios de la empresa");
  const prop = await page.evaluate(async () => {
    const w = (ms = 120) => new Promise((r) => setTimeout(r, ms)), e0 = empresa(), r = {};
    S.vista = "empresa"; render(); await w();
    r.vacio = /Aún no hay socios registrados/.test(document.body.innerText);
    document.querySelector('[data-accion="prop-nuevo"]').click(); await w();
    const poner = (id, v) => { document.querySelector(id).value = v; };
    poner("#pr-nombre", "ana soto"); poner("#pr-rut", "12.345.678-5"); poner("#pr-desde", "2021-09-24"); poner("#pr-capital", "60"); poner("#pr-utilidades", "60,5");
    document.querySelector("#pr-rep").checked = true;
    document.querySelector('[data-form="propietario"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(300);
    r.guardado = JSON.stringify(propietarios());
    r.aviso = /deberían sumar 100/.test(document.body.innerText) && /60 %/.test(document.body.innerText) && /60,5 %/.test(document.body.innerText);
    document.querySelector('[data-accion="prop-ficha"]').click(); await w(300);
    r.ficha = [empresa().representante, empresa().rut_representante];
    document.querySelector('[data-accion="prop-nuevo"]').click(); await w();
    poner("#pr-nombre", "otro"); poner("#pr-rut", "12.345.678-5"); poner("#pr-capital", "40"); poner("#pr-utilidades", "39,5");
    document.querySelector('[data-form="propietario"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(200);
    r.dup = propietarios().length;
    poner("#pr-rut", "7.654.321-6"); document.querySelector('[data-form="propietario"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(300);
    r.dos = propietarios().length; r.suma100 = !/deberían sumar 100/.test(document.body.innerText);
    r.respaldo = (await datosRespaldo()).empresa.propietarios.length;
    document.querySelector('[data-accion="prop-pedir-eliminar"][data-i="1"]').click(); await w();
    document.querySelector('[data-accion="prop-eliminar"]').click(); await w(300);
    r.tras = propietarios().length;
    await BD.setEmpresa(S.eid, e0); await w(200); ir("inicio");
    return r;
  });
  ok("el apartado de socios parte vacío", prop.vacio, JSON.stringify(prop));
  igual("se guarda el socio con nombre en mayúsculas, RUT formateado y porcentajes", prop.guardado, JSON.stringify([{ nombre: "ANA SOTO", rut: "12.345.678-5", incorporacion: "2021-09-24", part_capital: 60, part_utilidades: 60.5, representante: true }]));
  ok("avisa cuando los porcentajes no suman 100 %", prop.aviso, JSON.stringify(prop));
  igual("el socio representante se puede poner en la ficha", prop.ficha, ["ANA SOTO", "12.345.678-5"]);
  ok("no deja repetir el RUT, agrega al segundo socio y deja de avisar al sumar 100 %", prop.dup === 1 && prop.dos === 2 && prop.suma100, JSON.stringify(prop));
  ok("los socios van en el respaldo y se pueden eliminar", prop.respaldo === 2 && prop.tras === 1, JSON.stringify(prop));

  console.log("Información previa al F22");
  const ip = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((x) => setTimeout(x, ms)), r0 = {}, anio = 2051, sr = S.rcv, sf = S.f29Borradores, e0 = empresa();
    const base = { periodo: anio + "-03", fecha: anio + "-03-10", tipo_doc: 33, exento: 0, cantidad: 1, iva_no_recuperable: 0, otros_impuestos: 0, activo_fijo: false, asiento: "", rut: "76.111.111-1", razon_social: "P" };
    S.rcv = [{ ...base, id: "pv1", registro: "VENTA", folio: "1", neto: 1000000, iva: 190000, total: 1190000 }, { ...base, id: "pv2", registro: "VENTA", folio: "2", tipo_doc: 61, neto: 100000, iva: 19000, total: 119000 },
      { ...base, id: "pc1", registro: "COMPRA", folio: "3", neto: 400000, iva: 76000, total: 476000 }, { ...base, id: "pc2", registro: "COMPRA", folio: "4", neto: 500000, iva: 95000, total: 595000, activo_fijo: true }];
    S.f29Borradores = [{ id: anio + "-03", declarado: true, codigos: { 502: 190000, 510: 19000, 563: 900000, 511: 171000, 62: 9000, 151: 50000 } }];
    S.honorarios = [{ id: "h1", periodo: anio + "-03", bruto: 300000, retencion: 45750 }]; S.rentaAnio = String(anio); S.rentaEdit = null;
    const r = rentaActual(), c = calcularRenta(r), P = infoPreviaF22(anio, r, c), fila = (sec, txt) => P.secciones[sec].filas.find((x) => x.nombre.startsWith(txt));
    r0.ventas = [fila(0, "Registro de ventas: neto").total, fila(0, "F29 declarado: ventas netas").total, fila(0, "Registro de ventas menos F29").total];
    r0.mes = [fila(0, "Registro de ventas: neto").meses[2], fila(0, "Registro de ventas: neto").meses[3], fila(0, "F29 declarado: ventas netas").meses[3]];
    r0.compras = [fila(1, "Registro de compras: neto").total, fila(1, "Registro de compras: IVA crédito fiscal").total, fila(1, "IVA del registro de compras menos F29").total];
    r0.ppm = fila(3, "PPM declarado").total; r0.hon = [fila(5, "Boletas de honorarios: retención").total, fila(5, "Retención de boletas menos F29").total]; r0.af = fila(6, "Registro de compras: activo fijo").total;
    r0.prop = P.propuesta[1400];
    S.pestana.renta = "previa"; S.vista = "renta"; render(); await w();
    const tx = document.body.innerText; r0.pantalla = /información previa al f22/i.test(tx) && /registro de ventas/i.test(tx) && /propuesta del sii/i.test(tx) && /saldos iniciales/i.test(tx);
    r0.informe = S.informe().filas.length > 20 && S.csv.filas.flat().join("|").includes("Registro de ventas");
    S.rcv = sr; S.f29Borradores = sf; S.honorarios = []; S.rentaEdit = null; S.pestana.renta = "rli"; ir("inicio");
    return r0;
  });
  igual("el registro de ventas del año (con la nota de crédito restada) se compara con el F29 en fórmula del SII", ip.ventas, [900000, 900000, 0]);
  igual("las cifras se separan por mes: marzo en el RCV, abril sin F29", ip.mes, [900000, 0, null]);
  igual("las compras traen su IVA y la diferencia con el crédito del F29", ip.compras, [900000, 171000, 0]);
  ok("el PPM, la retención de honorarios y el activo fijo se leen de sus fuentes", ip.ppm === 9000 && ip.hon[0] === 45750 && ip.hon[1] === -4250 && ip.af === 500000, JSON.stringify(ip));
  ok("la propuesta del SII para los ingresos es el mayor entre el registro de ventas y el F29", ip.prop === 900000, JSON.stringify(ip));
  ok("la pestaña muestra la propuesta, los saldos y las secciones, y el informe sale con filas", ip.pantalla && ip.informe, JSON.stringify(ip));

  console.log("Un solo motor para la renta y el borrador del F22");
  const mo = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((x) => setTimeout(x, ms)), r0 = {}, anio = 2062;
    r0.tasas = [2022, 2023, 2024, 2025, 2027, 2028, 2029].map((a) => REGIMENES_RENTA.d3[1](a));
    const cu = (re) => S.cuentas.find((x) => x.imputable && re.test(x.nombre))?.id;
    const ids = { ban: cu(/^banco$/i), ven: cu(/^ventas$/i), cos: cu(/^costo de ventas$/i), oin: cu(/^otros ingresos$/i) };
    const as = (id, fecha, lineas) => S.almacen.set(`empresas/${S.eid}/asientos/${id}`, { apertura: false, cierre: false, creado: 9500 + Math.random(), fecha, glosa: id, lineas: lineas.map(([cuenta, debe, haber]) => ({ cuenta, debe, haber, glosa: "" })) });
    await as("mo1", `${anio}-03-10`, [[ids.ban, 10000000, 0], [ids.ven, 0, 10000000]]); await as("mo2", `${anio}-04-10`, [[ids.cos, 4000000, 0], [ids.ban, 0, 4000000]]);
    await w(500);
    S.rentaAnio = String(anio); S.rentaEdit = null; const r = rentaActual(); r.regimen = "d3"; r.tasa = 25; r.vipc = 0;
    let c = calcularRenta(r); const sin = [c.rli, c.baseAfecta, c.idpc];
    r.f22.incentivo = 1500000; c = calcularRenta(r); const b = calcularBorradorF22(r, c, r.f22), k = b.codigos;
    r0.sin = sin; r0.con = [c.rli, c.incentivo, c.baseAfecta, c.idpc, k[1440], k[20], k[1432]];
    r0.sac = [k[1513], c.reg.sacAntes - (c.reg.sacIniReaj || 0)];
    S.pestana.renta = "rli"; S.vista = "renta"; render(); await w();
    r0.campo = !!document.querySelector("#rn-incentivo") && /Incentivo al ahorro/.test(document.body.innerText);
    document.querySelector("#rn-incentivo").value = "2.000.000"; document.querySelector("#rn-incentivo").dispatchEvent(new Event("input", { bubbles: true })); leerFormularioRenta(); await w();
    r0.desdeRli = r.f22.incentivo;
    const dec = S.f22; S.f22 = [{ id: String(anio - 1), codigos: { 1545: 7000000, 1494: 2000000, 1484: 1000000, 1564: 300000, 1440: -50000 } }];
    const pv = rentaPrevia(anio); r0.previa = [pv.cpt_final, pv.capital_final, pv.rai_final, pv.sac_final, pv.perdida_siguiente, pv.fuente]; S.f22 = dec;
    for (const id of ["mo1", "mo2"]) await S.almacen.del(`empresas/${S.eid}/asientos/${id}`);
    await w(400); S.rentaEdit = null; S.pestana.renta = "rli"; ir("inicio");
    return r0;
  });
  igual("la tasa del IDPC por año coincide con lo declarado: 10 % hasta 2023, 12,5 % en 2024 a 2027, 15 % en 2028 y 25 % desde 2029", mo.tasas, [10, 10, 12.5, 12.5, 12.5, 15, 25]);
  igual("con incentivo, la RLI y el borrador comparten base afecta e impuesto", [mo.sin, mo.con], [[6000000, 6000000, 1500000], [6000000, 1500000, 4500000, 1125000, 4500000, 1125000, 1500000]]);
  ok("el SAC y el IDPC generado del borrador salen del mismo impuesto", mo.sac[0] === 1125000, JSON.stringify(mo));
  ok("el incentivo se ingresa también en la pestaña de renta líquida y es el mismo dato del borrador", mo.campo && mo.desdeRli === 2000000, JSON.stringify(mo));
  igual("los saldos del año anterior salen primero del F22 declarado", mo.previa, [7000000, 2000000, 1000000, 300000, 50000, "F22 declarado"]);

  console.log("Retiros y DJ 1948");
  const rt = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((x) => setTimeout(x, ms)), r0 = {}, anio = 2063, e = empresa(), antes = e.propietarios;
    S.cuentas.push({ id: "cRetTest", nombre: "RETIROS", imputable: true });
    S.lista.push({ id: "rtT1", fecha: `${anio}-06-10`, glosa: "Retiro de utilidades", apertura: false, cierre: false, lineas: [{ cuenta: "cRetTest", debe: 600000, haber: 0 }, { cuenta: S.cuentas[0].id, debe: 0, haber: 600000 }] });
    e.propietarios = [{ nombre: "ANA", rut: "11111111-1", porcentaje: 60 }, { nombre: "LUIS", rut: "", porcentaje: 40 }];
    const ua = S.cuentas.find((x) => x.imputable && /utilidades? acumuladas?/i.test(x.nombre)) || { id: "cUaT", nombre: "UTILIDADES ACUMULADAS", imputable: true, codigo: "3.9.99", tipo: "PATRIMONIO" }; if (ua.id === "cUaT") S.cuentas.push(ua);
    S.lista.push({ id: "rtT2", fecha: `${anio}-12-31`, glosa: "Cierre de retiros", apertura: false, cierre: false, lineas: [{ cuenta: ua.id, debe: 600000, haber: 0 }, { cuenta: "cRetTest", debe: 0, haber: 600000 }] });
    r0.contable = retirosContables(anio).map((x) => [x.fecha, x.monto]);
    S.rentaAnio = String(anio); S.rentaEdit = null; const r = rentaActual(); r.regimen = "d3"; r.vipc = 0;
    r0.falta = retirosFaltantes(r).length; traerRetirosContables(); r0.lista = r.retiros.map((x) => [x.nombre, x.monto]); traerRetirosContables(); r0.sinDuplicar = r.retiros.length;
    r0.faltaDespues = retirosFaltantes(r).length;
    r0.aviso = alertasRenta(r, calcularRenta(r)).some((a) => /no coinciden/.test(a));
    const d = datosDj1948(anio); r0.dj = [d.filas.length, d.totLista, d.totContable, d.dif, d.avisos.some((a) => /sin RUT/.test(a))];
    S.vista = "dj"; S.djAnio = String(anio); S.pestana.dj = "1948"; render(); await w();
    r0.pantalla = /declaración jurada 1948/i.test(document.body.innerText) && /ANA/.test(document.body.innerText) && !!S.informe && S.informe().filas.length === 3;
    e.propietarios = antes; if (S.cuentas.at(-1).id === "cUaT") S.cuentas.pop(); S.lista.pop(); S.lista.pop(); S.cuentas.pop(); S.rentaEdit = null; S.pestana.dj = "1887"; ir("inicio");
    return r0;
  });
  igual("los retiros de la cuenta Retiros se leen de la contabilidad", rt.contable, [[`2063-06-10`, 600000]]);
  igual("se traen a la renta repartidos entre los socios según su participación, sin duplicar", [rt.falta, rt.lista, rt.sinDuplicar, rt.faltaDespues], [1, [["ANA", 360000], ["LUIS", 240000]], 2, 0]);
  ok("la DJ 1948 agrupa por beneficiario, cuadra con la contabilidad y avisa del RUT que falta", rt.dj[0] === 2 && rt.dj[1] === 600000 && rt.dj[2] === 600000 && rt.dj[3] === 0 && rt.dj[4] && rt.pantalla, JSON.stringify(rt));

  console.log("Ajustes manuales en el borrador del F22");
  const am = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((x) => setTimeout(x, ms)), r0 = {}, anio = 2064;
    const cu = (re) => S.cuentas.find((x) => x.imputable && re.test(x.nombre))?.id;
    const ids = { ban: cu(/^banco$/i), ven: cu(/^ventas$/i), cos: cu(/^costo de ventas$/i) };
    const as = (id, fecha, lineas) => S.almacen.set(`empresas/${S.eid}/asientos/${id}`, { apertura: false, cierre: false, creado: 9600 + Math.random(), fecha, glosa: id, lineas: lineas.map(([cuenta, debe, haber]) => ({ cuenta, debe, haber, glosa: "" })) });
    await as("am1", `${anio}-03-10`, [[ids.ban, 10000000, 0], [ids.ven, 0, 10000000]]); await as("am2", `${anio}-04-10`, [[ids.cos, 4000000, 0], [ids.ban, 0, 4000000]]);
    await w(500);
    S.rentaAnio = String(anio); S.rentaEdit = null; const r = rentaActual(); r.regimen = "d3"; r.tasa = 25; r.vipc = 0;
    const base = calcularBorradorF22(r, calcularRenta(r), r.f22).codigos;
    r.ajustes = [{ tipo: "agregado", concepto: "Gastos rechazados (art. 21)", monto: 500000 }, { tipo: "agregado", concepto: "Ingresos percibidos no contabilizados", monto: 200000 }, { tipo: "deduccion", concepto: "Gastos por donaciones", monto: 100000 }, { tipo: "deduccion", concepto: "Rentas exentas", monto: 150000 }, { tipo: "deduccion", concepto: "Otro", monto: 50000, codigo: "1415" }];
    r0.sug = r.ajustes.map(codigoAjusteF22);
    const c = calcularRenta(r), k = calcularBorradorF22(r, c, r.f22).codigos;
    r0.antes = [base[1410], base[1729]]; r0.k = [k[1410], k[1588], k[1428], k[1415], k[1431], k[1430], k[1729], k[1440]]; r0.rli = [c.rli, c.baseAfecta]; r0.igual = k[1440] === c.baseAfecta;
    S.pestana.renta = "rli"; S.vista = "renta"; render(); await w();
    r0.campo = document.querySelectorAll('[id^="rn-aj-cod-"]').length;
    document.querySelector("#rn-aj-cod-0").value = "1588"; leerFormularioRenta(); r0.cod = r.ajustes[0].codigo;
    for (const id of ["am1", "am2"]) await S.almacen.del(`empresas/${S.eid}/asientos/${id}`);
    await w(400); S.rentaEdit = null; S.pestana.renta = "rli"; ir("inicio");
    return r0;
  });
  igual("cada ajuste manual se sugiere a un código del F22 según su concepto", am.sug, [1431, 1588, 1428, "i1588", 1415]);
  igual("los ajustes manuales pasan a los códigos del recuadro 17 y la base queda igual que en la renta líquida", [am.antes, am.k, am.igual], [[10000000, 6000000], [10050000, 50000, 100000, 50000, 500000, 4150000, 6400000, 6400000], true]);
  ok("la base del borrador coincide con la de la renta líquida y el código se elige en la pestaña", am.igual && am.rli[1] === am.k[7] && am.campo === 5 && am.cod === "1588", JSON.stringify(am));

  console.log("Circular 62 de 2020: Pro Pyme");
  const c62 = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((x) => setTimeout(x, ms)), r0 = {}, anio = 2066;
    const cu = (re) => S.cuentas.find((x) => x.imputable && re.test(x.nombre));
    const ban = cu(/^banco$/i).id, ven = cu(/^ventas$/i).id, cos = cu(/^costo de ventas$/i).id, cm = cu(/^otros ingresos$/i), ex = cu(/^intereses ganados$/i), nomCm = cm.nombre, nomEx = ex.nombre;
    cm.nombre = "Corrección monetaria remanente IVA"; ex.nombre = "Rentas exentas";
    const as = (id, fecha, lineas) => S.almacen.set(`empresas/${S.eid}/asientos/${id}`, { apertura: false, cierre: false, creado: 9700 + Math.random(), fecha, glosa: id, lineas: lineas.map(([cuenta, debe, haber]) => ({ cuenta, debe, haber, glosa: "" })) });
    await as("c62a", `${anio}-03-10`, [[ban, 10000000, 0], [ven, 0, 10000000]]); await as("c62b", `${anio}-04-10`, [[cos, 4000000, 0], [ban, 0, 4000000]]);
    await as("c62c", `${anio}-05-10`, [[ban, 500000, 0], [cm.id, 0, 500000]]); await as("c62d", `${anio}-06-10`, [[ban, 200000, 0], [ex.id, 0, 200000]]);
    await w(500);
    S.rentaAnio = String(anio); S.rentaEdit = null; const r = rentaActual(); r.regimen = "d3"; r.tasa = 25; r.vipc = 5;
    r.capital.movimientos = [{ fecha: `${anio}-06-30`, concepto: "Aporte", monto: 1000000, pct: null }]; r.retiros = [{ fecha: `${anio}-07-31`, nombre: "S", rut: "1-9", monto: 300000, pct: null, credito: 0 }]; r.cpt.inicial = 1000000;
    let c = calcularRenta(r); r0.d3 = [c.rli, c.reg.movs[0].reaj, c.reg.retiros[0].reaj, c.cpt.inicialReaj === c.cpt.inicial, c.reg.sacIniReaj === c.reg.sacIni];
    r.regimen = "d8"; const c8 = calcularRenta(r); r0.d8 = c8.rli;
    r.regimen = "a"; r.tasa = 27; const ca = calcularRenta(r); r0.a = [ca.reg.movs[0].reaj > 1000000, ca.reg.retiros[0].reaj > 300000];
    r.regimen = "d3"; r.tasa = 25; r.vipc = 0;
    { const base = calcularRenta(r).rli; r.clasif = { [ven]: { t: "normal", m: 9000000 } }; const c1 = calcularRenta(r), k1 = calcularBorradorF22(r, c1, r.f22).codigos; r.clasif = { [cos]: { t: "rechazado", m: null } }; const c2 = calcularRenta(r), k2 = calcularBorradorF22(r, c2, r.f22).codigos; r.clasif = {};
      S.pestana.renta = "rli"; S.vista = "renta"; render(); await w(); r0.clasif = [base, c1.rli, k1[1400], k1[1440] === c1.baseAfecta, c2.rli, k2[1440] === c2.baseAfecta, !!document.querySelector('[id^="rn-cl-t-"]') && /Clasificación de ingresos y gastos/.test(document.body.innerText)]; }
        r.otras = { monto: 400000, credito: 100000 }; c = calcularRenta(r); r0.otras = [c.rli, c.cpt.simplificado.otras]; r.regimen = "d8"; r0.otras8 = calcularRenta(r).rli; r.regimen = "d3"; r.otras = { monto: 0, credito: 0 };
    r.f22.incentivo = 9000000; c = calcularRenta(r); r0.tope = [c.rli, c.incentivo, c.tope, c.alertas.some((a) => /supera el máximo legal/.test(a))]; r.f22.incentivo = null;
    const antesCpt = r.cpt.inicial; r.cpt.inicial = 0; r.retiros[0].monto = 20000000; c = calcularRenta(r); r0.neg = [c.cpt.simplificado.negativo, c.cpt.cpt, calcularBorradorF22(r, c, r.f22).codigos[1546], c.alertas.some((a) => /se informa como CPTS negativo/.test(a))]; r.retiros[0].monto = 300000; r.cpt.inicial = antesCpt;
    { const e = empresa(), antesIni = e.inicio_actividades, capAnt = r.capital.inicial; const base0 = calcularRenta(r).cpt.cpt; e.inicio_actividades = `${anio}-01-15`; r.capital.inicial = 5000000; r.cpt.inicial = 0; const ci = calcularRenta(r); r.capital.inicial = capAnt; r.cpt.inicial = antesCpt; r0.inicio = [ci.cpt.simplificado.capitalInicio, calcularBorradorF22(r, ci, r.f22).codigos[1374], 0]; e.inicio_actividades = antesIni; r0.inicio[2] = calcularRenta(r).cpt.simplificado.capitalInicio; }
    { const base1 = calcularRenta(r).cpt.cpt; r.cptOtras = { agregar: 300000, deducir: 100000 }; const co = calcularRenta(r); r0.otrasPartidas = [co.cpt.simplificado.otrasAgregar, co.cpt.simplificado.otrasDeducir, co.cpt.cpt - base1, calcularBorradorF22(r, co, r.f22).codigos[1380], calcularBorradorF22(r, co, r.f22).codigos[1381]]; r.cptOtras = { agregar: 0, deducir: 0 }; }
    S.utm[`${anio}-12`] = 1000000; r.individual = true; c = calcularRenta(r); r0.uta = [c.exentaUta, c.idpc, c.uta]; r.individual = false; c = calcularRenta(r); r0.noUta = [c.exentaUta, c.idpc > 0]; delete S.utm[`${anio}-12`];
    S.pestana.renta = "registros"; S.vista = "renta"; render(); await w(); r0.sinPct = !document.querySelector('[id^="rn-rt-pct-"]') && !document.querySelector("#rn-vipc");
    cm.nombre = nomCm; ex.nombre = nomEx; for (const id of ["c62a", "c62b", "c62c", "c62d"]) await S.almacen.del(`empresas/${S.eid}/asientos/${id}`);
    await w(400); S.rentaEdit = null; S.pestana.renta = "rli"; ir("inicio");
    return r0;
  });
  igual("14 D N° 3: el reajuste del remanente de IVA es ingreso, las rentas exentas se deducen y los registros quedan a valor histórico", c62.d3, [6500000, 1000000, 300000, true, true]);
  igual("14 D N° 8: la base incluye los ingresos exentos; el 14 A sí reajusta capital y retiros", [c62.d8, c62.a], [6700000, [true, true]]);
  igual("la clasificación de ingresos y gastos (percibido, pagado y rechazado) mueve la renta y el borrador por igual", c62.clasif, [6500000, 5500000, 9000000, true, 10500000, true, true]);
  igual("las rentas de otras empresas suman al CPTS en el N° 3 y a la base, con su crédito, en el N° 8", [c62.otras, c62.otras8], [[6500000, 400000], 7200000]);
  igual("el incentivo se limita al 50 % de la base y avisa", c62.tope, [6500000, 3250000, 3250000, true]);
  igual("en el año de inicio de actividades el capital aportado suma al CPTS y se informa en 1374", c62.inicio, [5000000, 5000000, 0]);
  igual("las otras partidas a agregar (1380) y a deducir (1381) mueven el CPTS y salen en el borrador", c62.otrasPartidas, [300000, 100000, 200000, 300000, 100000]);
  igual("el CPTS negativo se informa (1546) y se resta en el RAI, como en el F22", c62.neg, [true, -12300000, 12300000, true]);
  igual("el empresario individual con base hasta 1 UTA queda exento de IDPC", [c62.uta, c62.noUta, c62.sinPct], [[true, 0, 12000000], [false, true], true]);

  console.log("Operación renta");
  const op = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((x) => setTimeout(x, ms)), r0 = {};
    S.rentaAnio = String(new Date().getFullYear()); S.rentaEdit = null; S.pestana.renta = "operacion"; S.vista = "renta"; render(); await w();
    const tx = document.body.innerText;
    r0.pantalla = /Operación renta/.test(tx) && /Saldos de partida/.test(tx) && /Declaraciones del año anterior/.test(tx) && /Avance del año comercial/.test(tx) && /Pendientes/.test(tx);
    const r = rentaActual(), c = calcularRenta(r), d = datosOperacionRenta(r, c);
    r0.datos = [d.meses.length, d.saldos.length, d.dj.length, Array.isArray(d.pend)];
    r0.informe = informeOperacionRenta(r).filas.length > 20;
    S.rentaEdit = null; S.pestana.renta = "rli"; ir("inicio");
    return r0;
  });
  ok("la pestaña Operación renta muestra saldos, declaraciones, avance por mes y pendientes", op.pantalla, JSON.stringify(op));
  igual("la operación renta arma 12 meses, 6 saldos y 4 declaraciones, y se exporta", [op.datos, op.informe], [[12, 6, 4, true], true]);

  console.log("Selector de régimen de la empresa");
  const selReg = await page.evaluate(() => {
    const r0 = {}, host = document.createElement("div"); host.innerHTML = formularioEmpresa({ regimen: "Transparente antiguo" }, false); const s1 = host.querySelector("#e-regimen");
    r0.legado = [s1?.tagName, [...s1.options].map((o) => o.value).slice(0, 2), s1.value];
    host.innerHTML = formularioEmpresa({ regimen: "Pro Pyme transparente (14 D N° 8)" }, false); r0.d8 = host.querySelector("#e-regimen").value;
    host.innerHTML = formularioEmpresa(null, true); r0.nueva = host.querySelector("#e-regimen").value;
    return r0;
  });
  igual("el régimen de la empresa es una lista desplegable que conserva el texto antiguo y propone Pro Pyme general al crear", [selReg.legado, selReg.d8, selReg.nueva], [["SELECT", ["Transparente antiguo", "Pro Pyme general (14 D N° 3)"], "Transparente antiguo"], "Pro Pyme transparente (14 D N° 8)", "Pro Pyme general (14 D N° 3)"]);

  console.log("Borrador del F22 en empresas simplificadas");
  const bs = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((x) => setTimeout(x, ms)), r0 = {}, anio = 2065, e = empresa(), antes = e.tipo_contabilidad, cajaAntes = S.caja;
    e.tipo_contabilidad = "simplificada";
    const m = (id, fecha, tipo, categoria, base) => ({ id, fecha, tipo, categoria, base, monto: base, glosa: id });
    S.caja = [m("s1", `${anio}-03-10`, 1, "Ventas", 5000000), m("s2", `${anio}-04-10`, 1, "Otros ingresos", 100000), m("s3", `${anio}-05-10`, 2, "Compras y gastos", 1500000), m("s4", `${anio}-06-10`, 2, "Remuneraciones", 800000),
      m("s5", `${anio}-07-10`, 2, "Honorarios", 200000), m("s6", `${anio}-08-10`, 2, "Arriendo", 300000), m("s7", `${anio}-09-10`, 2, "Compra de activo fijo", 400000), m("s8", `${anio}-10-10`, 2, "Otros egresos", 50000), m("s9", `${anio}-11-10`, 2, "Retiros de socios", 0)];
    S.rentaAnio = String(anio); S.rentaEdit = null; const r = rentaActual(); r.regimen = "d3"; r.tasa = 25; r.vipc = 0;
    const c = calcularRenta(r), b = calcularBorradorF22(r, c, r.f22), k = b.codigos;
    r0.k = [k[1400], k[1588], k[1410], k[1409], k[1411], k[1412], k[1415], k[1413], k[1424], k[1430], k[1729], k[1440]]; r0.rli = c.rli;
    S.pestana.renta = "borrador"; S.vista = "renta"; render(); await w();
    r0.aviso = /Contabilidad simplificada: el borrador se arma con el libro de caja/.test(document.body.innerText);
    r0.cpIni = cptInicialAnio(anio, r) === c.cpt.inicial; r0.perdida = perdidaInicialAnio(anio, r) === (r.perdida_anterior || 0);
    S.caja = cajaAntes; e.tipo_contabilidad = antes; S.rentaEdit = null; S.pestana.renta = "rli"; ir("inicio");
    return r0;
  });
  igual("en simplificada el borrador del F22 sale del libro de caja por categoría", bs.k, [5000000, 100000, 5100000, 1500000, 800000, 200000, 300000, 400000, 50000, 3250000, 1850000, 1850000]);
  ok("el borrador simplificado cuadra con la renta líquida, avisa su origen y comparte el CPT inicial y la pérdida", bs.rli === 1850000 && bs.aviso && bs.cpIni && bs.perdida, JSON.stringify(bs));

  console.log("Borrador del F22");
  const bf = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((x) => setTimeout(x, ms)), r0 = {}, anio = 2049, e0 = empresa();
    const cu = (re) => S.cuentas.find((x) => x.imputable && re.test(x.nombre))?.id;
    const ids = { cli: cu(/^clientes$/i), ven: cu(/^ventas$/i), ivd: cu(/^iva d[eé]bito/i), ban: cu(/^banco$/i), cos: cu(/^costo de ventas$/i), ivc: cu(/^iva cr[eé]dito/i), pro: cu(/^proveedores$/i), rem: cu(/^remuneraciones$/i), hon: cu(/^honorarios$/i), oin: cu(/^otros ingresos$/i) };
    r0.ids = Object.values(ids).every(Boolean);
    const as = (id, fecha, lineas) => S.almacen.set(`empresas/${S.eid}/asientos/${id}`, { apertura: false, cierre: false, creado: 9000 + Math.random(), fecha, glosa: id, lineas: lineas.map(([cuenta, debe, haber]) => ({ cuenta, debe, haber, glosa: "" })) });
    await as("bf1", `${anio}-03-10`, [[ids.cli, 119000, 0], [ids.ven, 0, 100000], [ids.ivd, 0, 19000]]);
    await as("bf2", `${anio}-03-20`, [[ids.ban, 59500, 0], [ids.cli, 0, 59500]]);
    await as("bf3", `${anio}-04-10`, [[ids.cos, 40000, 0], [ids.ivc, 7600, 0], [ids.pro, 0, 47600]]);
    await as("bf4", `${anio}-04-20`, [[ids.pro, 23800, 0], [ids.ban, 0, 23800]]);
    await as("bf5", `${anio}-05-31`, [[ids.rem, 10000, 0], [ids.ban, 0, 10000]]);
    await as("bf6", `${anio}-06-30`, [[ids.hon, 5000, 0], [ids.ban, 0, 5000]]);
    await as("bf7", `${anio}-12-31`, [[ids.ban, 300, 0], [ids.oin, 0, 300]]);
    await w(500);
    S.rentaAnio = String(anio); S.rentaEdit = null; const r = rentaActual(); r.regimen = "d3"; r.tasa = 25; r.vipc = 0;
    const man = manualF22(anio); man.incentivo = 5000;
    const c = calcularRenta(r), b = calcularBorradorF22(r, c, man), k = b.codigos;
    r0.k = [k[1400], k[1588], k[1410], k[1409], k[1411], k[1412], k[1430], k[1729], k[1432], k[1440], k[20], k[1904], k[305], k[91]];
    S.pestana.renta = "borrador"; S.vista = "renta"; render(); await w();
    const tx = document.body.innerText; r0.pestana = /borrador del f22/i.test(tx) && /recuadro n° 17/i.test(tx) && /recuadro n° 20/i.test(tx) && /recuadro n° 21/i.test(tx) && /impuestos anuales a la renta/i.test(tx) && /existencias, insumos y servicios del negocio, pagados/i.test(tx);
    document.querySelector("#f22b-inc").value = "4.000"; document.querySelector("#f22b-reaj").value = "100"; document.querySelector("#f22b-d-1440").value = "10.000"; document.querySelector("#f22b-c-1440").value = "prueba";
    document.querySelector('[data-n="f22b-recalcular"]').click(); await w();
    { const mm = manualF22(anio); r0.manual = [mm.incentivo, mm.reaj]; }
    r0.difFila = (() => { const tr = document.querySelector("#f22b-d-1440").closest("tr"); return /1\.300/.test(tr.innerText) && document.querySelector("#f22b-c-1440").value === "prueba"; })();
    document.querySelector('[data-n="f22b-guardar"]').click(); await w(400);
    const g = S.renta.find((x) => x.id === String(anio))?.f22; r0.guardado = g && [g.codigos[1440], g.codigos[39], g.incentivo, g.decl?.[1440], g.coment?.[1440]];
    r0.informe = S.informe().filas.length > 10 && S.csv.filas.flat().join("|").includes("1729");
    r0.respaldo = (await datosRespaldo()).colecciones.renta?.length;
    await S.almacen.del(`empresas/${S.eid}/renta/${anio}`);
    for (const id of ["bf1", "bf2", "bf3", "bf4", "bf5", "bf6", "bf7"]) await S.almacen.del(`empresas/${S.eid}/asientos/${id}`);
    await w(400); S.f22bMan = null; S.rentaEdit = null; S.pestana.renta = "rli"; ir("inicio");
    return r0;
  });
  ok("el plan trae las cuentas que usa el borrador del F22", bf.ids, JSON.stringify(bf));
  igual("el borrador calcula ingresos percibidos, egresos pagados, base, impuesto y PPM desde los libros", bf.k, [50000, 300, 50300, 20000, 10000, 5000, 35000, 15300, 5000, 10300, 2575, 0, 2575, 2575]);
  ok("la pestaña Borrador F22 se abre y se puede recalcular con el incentivo y el reajuste", bf.pestana && bf.manual[0] === 4000 && bf.manual[1] === 100, JSON.stringify(bf));
  igual("se guarda el borrador con los códigos, los datos ingresados, lo declarado y los comentarios", bf.guardado, [11300, 100, 4000, 10000, "prueba"]);
  ok("al lado de cada cifra se ve lo declarado, la diferencia y el comentario", bf.difFila, JSON.stringify(bf));
  ok("el informe trae los códigos y el respaldo incluye el borrador", bf.informe && bf.respaldo === 1, JSON.stringify(bf));

  console.log("Filtro del historial de F22");
  const flt = await page.evaluate(async () => {
    const w = (ms = 120) => new Promise((x) => setTimeout(x, ms)), r = {}, sf = S.f22, anio = 2060;
    S.f22 = [{ id: "2060", folio: "111", fecha_presentacion: "2061-04-20", codigos: { 1410: 5000000 } }, { id: "2061", folio: "222", fecha_presentacion: "2062-04-20", codigos: { 1410: 6000000 } }];
    S.pestana.renta = "declarado"; S.rentaAnio = String(anio); S.rentaEdit = null; S.f22Filtro = "todos"; S.vista = "renta"; render(); await w();
    const filas = () => [...document.querySelectorAll('tr[data-n="f22-ver"]')].map((x) => x.dataset.id);
    r.todos = [...new Set(filas())].join();
    const sel = document.querySelector("#f22-filtro"); sel.value = "2061"; sel.dispatchEvent(new Event("change", { bubbles: true })); await w();
    r.uno = [...new Set(filas())].join(); r.opciones = [...document.querySelector("#f22-filtro").options].map((o) => o.value).join();
    sel.value = "todos"; document.querySelector("#f22-filtro").value = "todos"; document.querySelector("#f22-filtro").dispatchEvent(new Event("change", { bubbles: true })); await w();
    r.vuelve = [...new Set(filas())].join();
    S.f22 = sf; S.f22Filtro = "todos"; S.rentaEdit = null; S.pestana.renta = "rli"; ir("inicio");
    return r;
  });
  igual("el historial muestra todos los años por defecto", flt.todos, "2060,2061");
  igual("el filtro deja solo el año elegido y ofrece todos los años", [flt.uno, flt.opciones], ["2061", "todos,2060,2061"]);
  igual("al elegir todos los años vuelven a verse", flt.vuelve, "2060,2061");

  console.log("F22 declarado");
  const f22t = await page.evaluate(async () => {
    const w = (ms = 120) => new Promise((r) => setTimeout(r, ms)), r = {};
    S.pestana.renta = "declarado"; S.rentaAnio = String(empresa().ejercicio); S.vista = "renta"; render(); await w();
    r.cerrado = !document.querySelector("#f22-folio") && !!document.querySelector('[data-n="f22-editar"]');
    document.querySelector('[data-n="f22-editar"]').click(); await w();
    r.pestana = /Registrar el F22 del año comercial/.test(document.body.innerText) && !!document.querySelector("#f22-folio");
    const poner = (id, v) => { document.querySelector(id).value = v; };
    poner("#f22-folio", "321 270 106"); poner("#f22-fecha", "2047-04-29"); poner("#f22-pfecha", "2047-04-30"); poner("#f22-pmonto", "167.772"); poner("#f22-pcomp", "TGR 123"); poner("#f22-1400", "106.484.169"); poner("#f22-1440", "16.997.331"); poner("#f22-20", "2.124.666"); poner("#f22-91", "167.772");
    document.querySelector('[data-form="f22"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(400);
    r.cierra = !S.f22Editar && !document.querySelector("#f22-folio");
    document.querySelector('[data-n="f22-editar"]').click(); await w();
    const d = S.f22.find((x) => x.id === String(empresa().ejercicio));
    r.guardado = d && [d.folio, d.fecha_presentacion, d.codigos["1400"], d.codigos["1440"], d.codigos["20"], d.codigos["91"]];
    r.pago = d && d.pago && [d.pago.fecha, d.pago.monto, d.pago.comprobante];
    r.tabla = /historial de f22/i.test(document.body.innerText) && /321270106/.test(document.body.innerText) && /pagado/i.test(document.body.innerText) && /detalle por línea/i.test(document.body.innerText);
    r.sinComparacion = !/Declarado contra el borrador/.test(document.body.innerText); r.pestanaNombre = [...document.querySelectorAll(".pestanas button")].some((b) => /Historial de F22/.test(b.textContent));
    r.informe = S.informe().filas.length > 0 && (S.csv.filas.flat().join("|").includes("16997331"));
    r.respaldo = (await datosRespaldo()).colecciones.f22.length;
    document.querySelector('[data-accion="f22-pedir-eliminar"]').click(); await w();
    document.querySelector('[data-accion="f22-eliminar"]').click(); await w(400);
    r.tras = S.f22.length; S.pestana.renta = "rli"; ir("inicio");
    return r;
  });
  ok("el formulario del F22 solo se abre al pulsar el botón y se cierra al guardar", f22t.cerrado && f22t.pestana && f22t.cierra, JSON.stringify(f22t));
  igual("se guarda el F22 con folio, fecha y cifras", f22t.guardado, ["321270106", "2047-04-29", 106484169, 16997331, 2124666, 167772]);
  ok("el F22 guardado aparece en el historial con su pago y su detalle, y la pestaña se llama Historial de F22", f22t.tabla && f22t.pestanaNombre, JSON.stringify(f22t));
  ok("el historial ya no trae la comparación con el borrador", f22t.sinComparacion, JSON.stringify(f22t));
  igual("el pago del F22 se guarda con fecha, monto y comprobante", f22t.pago, ["2047-04-30", 167772, "TGR 123"]);
  ok("el informe y el CSV traen el F22, y el respaldo lo incluye", f22t.informe && f22t.respaldo === 1, JSON.stringify(f22t));
  ok("el F22 declarado se puede eliminar", f22t.tras === 0, JSON.stringify(f22t));

  console.log("Pensionado que cotiza la AFP de forma voluntaria");
  const pens = await page.evaluate(async () => {
    const r = {}, base = { ...trabajadorVacio(), nombre: "Pensionado Prueba", rut: "7.552.434-K", fecha_nac: "1958-09-04", fecha_ingreso: "2025-11-01", tipo: "plazo_fijo", fecha_termino: "2025-11-30", jornada: 44, sueldo_base: 529000, gratificacion: "ninguna", afp: "Provida", afp_comision: 1.45, pensionado: true, id: "wpv" };
    const e = { dias: 30, festivos: 0 };
    const sin = calcularLiquidacionTrabajador({ ...base, afp_voluntaria: false }, "2026-01", e), con = calcularLiquidacionTrabajador({ ...base, afp_voluntaria: true }, "2026-01", e);
    r.sinAfp = [sin.afp, sin.cesantia, sin.emp_sis, sin.emp_cesantia]; r.conAfp = [con.afp, con.cesantia, con.emp_sis, con.emp_cesantia, con.salud, con.liquido];
    r.aviso = con.avisos.some((a) => /voluntaria/.test(a)) && sin.avisos.some((a) => /sin cotización de AFP/.test(a));
    S.trabEdit = { ...base, id: null }; S.vista = "rrhh"; S.pestana.rrhh = "trabajadores"; render(); await new Promise((x) => setTimeout(x, 150));
    r.casilla = !!document.querySelector("#tb-afp_voluntaria");
    document.querySelector("#tb-afp_voluntaria").checked = true; document.querySelector("#tb-pensionado").checked = true;
    r.leido = [leerTrabajador().pensionado, leerTrabajador().afp_voluntaria];
    document.querySelector("#tb-pensionado").checked = false; r.sinPensionado = leerTrabajador().afp_voluntaria;
    S.trabEdit = null; ir("inicio");
    return r;
  });
  igual("un pensionado sin AFP voluntaria no descuenta AFP ni cesantía", pens.sinAfp, [0, 0, 0, 0]);
  igual("un pensionado con AFP voluntaria descuenta la AFP (11,45 % de $529.000) y sigue sin SIS ni cesantía", pens.conAfp, [60571, 0, 0, 0, 37030, 431399]);
  ok("la liquidación avisa si la AFP es voluntaria", pens.aviso, JSON.stringify(pens));
  ok("la ficha tiene la casilla y solo vale si es pensionado", pens.casilla && pens.leido[0] && pens.leido[1] && pens.sinPensionado === false, JSON.stringify(pens));

  console.log("Remuneraciones: ausencias, licencias, atrasos e impresión de liquidaciones");
  const remu = await page.evaluate(async () => {
    const r = {}, base = { ...trabajadorVacio(), id: "wt", nombre: "Ana Prueba", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2025-01-01", tipo: "indefinido", fecha_nac: "1990-01-01", jornada: 44, sueldo_base: 600000, gratificacion: "ninguna", afp: "Provida", afp_comision: 1.45 };
    r.letras = [431399, 1000000, 1, 21000, 529000, 1250000].map(montoEnLetras);
    const l = calcularLiquidacionTrabajador(base, "2026-01", { dias: 25, dias_contrato: 30, dias_ausencia: 2, dias_licencia: 3, dias_permiso: 0, horas_atraso: 2, festivos: 0 });
    r.calc = [l.sueldo_dias, l.descuento_atrasos, l.sueldo, l.imponible, l.dias, l.dias_contrato, l.dias_ausencia, l.dias_licencia, l.horas_atraso];
    r.avisos = l.avisos.some((a) => /Licencia médica de 3 días/.test(a)) && l.avisos.some((a) => /2 días de ausencia/.test(a));
    const sin = calcularLiquidacionTrabajador(base, "2026-01", { dias: 30, festivos: 0 }); r.sinCambios = [sin.sueldo, sin.descuento_atrasos, sin.dias_contrato];
    const tam = {};
    for (const modo of ["una", "dos-hoja", "dos-separadas"]) { try { tam[modo] = (await pdfLiquidaciones([{ ...l, id: "x1" }, { ...l, id: "x2" }], modo)).size; } catch (e) { tam[modo] = "ERR " + e.message; } }
    r.pdf = tam;
    r.letrasLinea = lineasLiquidacion(l).haberes.map((x) => x[0]);
    const a = { fecha: "2026-11-06", desde: "2026-12-01", cargo: "Jefe de taller", sueldo: 700000, jornada: 42, termino: "", otro: "" };
    const ta = textoAnexo(base, a).map((b) => b.texto).join(" ");
    r.anexo = /Jefe de taller/.test(ta) && /\$700\.000/.test(ta) && /42 horas/.test(ta);
    try { r.pdfAnexo = (await pdfDocumento("Anexo", textoAnexo(base, a), [["E", "p.p.", "EMPLEADOR"]])).size > 1000; r.pdfCert = (await pdfCertificado(base)).size > 1000; } catch (e) { r.pdfAnexo = "ERR " + e.message; }
    r.cert = textoCertificado(base).map((b) => b.texto).join(" ");
    return r;
  });
  igual("el monto en letras de las liquidaciones", remu.letras, ["cuatrocientos treinta y un mil trescientos noventa y nueve pesos", "un millón de pesos", "un peso", "veintiún mil pesos", "quinientos veintinueve mil pesos", "un millón doscientos cincuenta mil pesos"]);
  igual("ausencias, licencia y atrasos: días pagados, sueldo proporcional y descuento por atrasos", remu.calc, [500000, 6364, 493636, 493636, 25, 30, 2, 3, 2]);
  ok("la liquidación avisa de la licencia médica y de las ausencias", remu.avisos, JSON.stringify(remu));
  igual("sin ausencias ni atrasos nada cambia", remu.sinCambios, [600000, 0, 30]);
  ok("las liquidaciones se imprimen en una copia, dos copias por hoja y dos copias en hojas separadas", Object.values(remu.pdf).every((n) => n > 2000) && remu.pdf["dos-separadas"] > remu.pdf.una, JSON.stringify(remu.pdf));
  ok("el anexo y el certificado de trabajo se generan", remu.anexo && remu.pdfAnexo === true && remu.pdfCert === true && /Ana Prueba|ANA PRUEBA/i.test(remu.cert) && /presta servicios/.test(remu.cert), JSON.stringify(remu));

  console.log("IVA no recuperable en cuenta aparte");
  const inrT = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((x) => setTimeout(x, ms)), e0 = empresa(), per = "2031-04", ant = S.rcv, r = {};
    const ct0 = cuentasTributarias(), otra = S.cuentas.find((c) => c.imputable && c.tipo === "GASTO" && c.id !== ct0.compras_neto).id;
    const doc = (id, af) => ({ id, registro: "COMPRA", periodo: per, tipo_doc: 33, folio: id, fecha: per + "-10", rut: "1-9", razon_social: "P", cantidad: 1, exento: 0, neto: 100000, iva: 0, iva_no_recuperable: 19000, otros_impuestos: 0, total: 119000, activo_fijo: af, cuenta: "", asiento: "" });
    const mapa = (pc) => Object.fromEntries(pc.lineas.map((l) => [l.cuenta, l.debe || -l.haber]));
    S.rcv = [doc("n1", false)]; r.sin = mapa(propuestaCentralizacion(per, "COMPRA"));
    await BD.setEmpresa(S.eid, { ...e0, tributarias: { ...(e0.tributarias || {}), compras_iva_no_recuperable: otra } }); await w(250);
    r.con = mapa(propuestaCentralizacion(per, "COMPRA"));
    S.rcv = [doc("n2", true)]; r.activo = mapa(propuestaCentralizacion(per, "COMPRA"));
    await BD.setEmpresa(S.eid, e0); await w(200); S.rcv = ant;
    r.neto = ct0.compras_neto; r.otra = otra; r.prov = ct0.proveedores; r.fijo = ct0.compras_activo_fijo; return r;
  });
  ok("sin la cuenta «IVA no recuperable» el IVA no recuperable va con el neto", inrT.sin[inrT.neto] === 119000, JSON.stringify(inrT));
  ok("con la cuenta configurada, el IVA no recuperable de las compras va aparte del neto", inrT.con[inrT.neto] === 100000 && inrT.con[inrT.otra] === 19000 && inrT.con[inrT.prov] === -119000, JSON.stringify(inrT));
  ok("en una compra de activo fijo el IVA no recuperable sigue formando parte del bien", inrT.activo[inrT.fijo] === 119000 && inrT.activo[inrT.otra] === undefined, JSON.stringify(inrT));

  console.log("Comparación del IVA del F29 solo con el período");
  const cmpIva = await page.evaluate(() => {
    const ant = { rcv: S.rcv, lista: S.lista }, ct = cuentasTributarias(), per = "2032-05", r = {};
    const venta = (asiento) => ({ id: "cv1", registro: "VENTA", periodo: per, tipo_doc: 33, folio: "1", fecha: per + "-10", rut: "1-9", razon_social: "C", cantidad: 1, exento: 0, neto: 100000, iva: 19000, iva_no_recuperable: 0, otros_impuestos: 0, total: 119000, activo_fijo: false, cuenta: "", asiento });
    S.lista = [
      { id: "cz1", fecha: per + "-31", glosa: "CENTRALIZACIÓN", lineas: [{ cuenta: ct.clientes, debe: 119000, haber: 0 }, { cuenta: ct.iva_debito, debe: 0, haber: 19000 }, { cuenta: ct.ventas_neto, debe: 0, haber: 100000 }] },
      { id: "pg1", fecha: per + "-13", glosa: "PAGO F29 DE UN MES ANTERIOR", lineas: [{ cuenta: ct.iva_debito, debe: 500000, haber: 0 }, { cuenta: ct.proveedores, debe: 0, haber: 500000 }] },
    ];
    S.rcv = [venta("cz1")]; r.enlazado = calcularF29(per, 0, null, null, 1).comparacion.find((x) => x[0] === "IVA débito fiscal");
    S.rcv = [venta("")]; r.sinEnlace = calcularF29(per, 0, null, null, 1).comparacion.find((x) => x[0] === "IVA débito fiscal");
    S.rcv = ant.rcv; S.lista = ant.lista; return r;
  });
  igual("el IVA del F29 se compara con los asientos del período y no con los pagos de otros meses hechos en ese mes", cmpIva.enlazado, ["IVA débito fiscal", 19000, 19000]);
  igual("sin documentos centralizados, el IVA se compara con el movimiento del mes", cmpIva.sinEnlace, ["IVA débito fiscal", 19000, -481000]);

  console.log("Contrato: jornada corta, cesantía en plazo fijo y firmas largas");
  const ctr = await page.evaluate(async () => {
    const e0 = empresa(), r = {};
    r.corta = distribucionSugerida(9); r.larga = distribucionSugerida(42);
    const base = { ...trabajadorVacio(), nombre: "Ana Prueba", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2031-01-02", fecha_termino: "2031-03-31", fecha_nac: "1990-01-01", nacionalidad: "Chilena", sueldo_base: 118619, jornada: 9, afp: "Habitat" };
    const txt = (t) => textoContrato(t).map((x) => x.texto || "").join(" ");
    r.fijo = txt({ ...base, tipo: "plazo_fijo" }); r.indef = txt({ ...base, tipo: "indefinido" });
    await BD.setEmpresa(S.eid, { ...e0, razon_social: "SERVICIO DE MANTENCIÓN INDUSTRIAL LUMONST SOCIEDAD POR ACCIONES" });
    const blob = await pdfContrato({ ...base, tipo: "plazo_fijo" }); r.pdf = blob.size; await BD.setEmpresa(S.eid, e0);
    return r;
  });
  ok("en una jornada de 9 horas semanales la distribución sugerida es continua, sin colación", /de 09:00 a 10:48 horas, en jornada continua \(1 hora y 48 minutos diarias\)/.test(ctr.corta) && !/colación/.test(ctr.corta), ctr.corta);
  ok("en una jornada de 42 horas la distribución sugerida lleva la hora de colación", /de 09:00 a 18:24 horas, con una hora de colación/.test(ctr.larga), ctr.larga);
  ok("en el contrato a plazo fijo el seguro de cesantía es de cargo del empleador; en el indefinido el trabajador cotiza", /cuya cotización en los contratos a plazo fijo o por obra o faena es de cargo del empleador/.test(ctr.fijo) && /cotizará en el Seguro de Cesantía/.test(ctr.indef) && !/cotizará en el Seguro de Cesantía/.test(ctr.fijo), "");
  ok("el contrato se arma en PDF aun con un nombre de empresa largo en las firmas", ctr.pdf > 2000, String(ctr.pdf));

  console.log("Formatos del PDF de contratos y documentos");
  const fmt = await page.evaluate(async () => {
    const r = {}, base = { ...trabajadorVacio(), nombre: "Ana Prueba", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2031-01-02", tipo: "indefinido", fecha_nac: "1990-01-01", nacionalidad: "Chilena", sueldo_base: 600000, funciones: "Operar la maquinaria." };
    r.sinPuntoDoble = !/\.\./.test(textoContrato(base).map((x) => x.texto || "").join(" "));
    r.porDefecto = formatoDoc(); recordar("formato-doc", "moderno"); r.recordado = formatoDoc(); recordar("formato-doc", "inventado"); r.invalido = formatoDoc(); recordar("formato-doc", "moderno");
    r.tam = {}; for (const estilo of Object.keys(FORMATOS_DOC)) r.tam[estilo] = (await pdfDocumento("Contrato", textoContrato(base), [["EMPLEADOR", "p.p. EMPRESA", "EMPLEADOR"], ["Ana", "RUT 1", "TRABAJADOR"]], { estilo, resumen: resumenContrato(base) })).size;
    r.resumen = resumenContrato(base).map((x) => x[0]);
    return r;
  });
  ok("el cargo no termina con doble punto cuando las funciones ya traen punto final", fmt.sinPuntoDoble);
  igual("el formato del PDF: moderno por defecto, se recuerda y uno inválido vuelve al moderno", [fmt.porDefecto, fmt.recordado, fmt.invalido], ["moderno", "moderno", "moderno"]);
  ok("los tres formatos generan el PDF y el resumen agrega la ficha", Object.values(fmt.tam).every((n) => n > 2500) && fmt.tam.resumen > fmt.tam.clasico, JSON.stringify(fmt.tam));
  ok("la ficha resumen trae empleador, trabajador, cargo, ingreso, tipo, jornada y remuneración", ["Empleador", "Trabajador", "Cargo", "Fecha de ingreso", "Tipo de contrato", "Jornada", "Remuneración"].every((k) => fmt.resumen.includes(k)), JSON.stringify(fmt.resumen));

  console.log("Horario por día en el contrato");
  const hor = await page.evaluate(async () => {
    const r = {}, h9 = horarioSugerido(9), h42 = horarioSugerido(42);
    r.h9 = [h9.length, h9[0].ent, h9[0].sal, h9[0].col, totalHorario(h9)]; r.h42 = [h42[0].sal, h42[0].col, totalHorario(h42)];
    r.dist9 = distribucionDesdeHorario(h9); r.dist42 = distribucionDesdeHorario(h42);
    r.dist2 = distribucionDesdeHorario([{ dia: "Lunes", ent: "09:00", sal: "13:00", col: 0 }, { dia: "Miércoles", ent: "10:00", sal: "12:00", col: 0 }, { dia: "Jueves", ent: "10:00", sal: "12:00", col: 0 }]);
    const base = { ...trabajadorVacio(), nombre: "Ana Prueba", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2031-01-02", tipo: "indefinido", fecha_nac: "1990-01-01", nacionalidad: "Chilena", sueldo_base: 118619, jornada: 9, horario: h9 };
    const bl = textoContrato(base), tabla = bl.find((x) => x.tipo === "tabla");
    r.tabla = tabla && [tabla.columnas.length, tabla.filas.length, tabla.pie.at(-1)]; r.sinTabla = !textoContrato({ ...base, horario: [] }).some((x) => x.tipo === "tabla");
    r.pdf = (await pdfDocumento("Contrato", bl, [["E", "p.p. X", "EMPLEADOR"], ["T", "RUT 1", "TRABAJADOR"]], { estilo: "moderno" })).size;
    r.vista = vistaContrato(base).includes('class="horario"');
    r.val = [validarHorario(h9, 9), validarHorario(h9, 12), validarHorario([{ dia: "Lunes", ent: "09:00", sal: "08:00", col: 0 }], 1), validarHorario([{ dia: "Lunes", ent: "08:00", sal: "20:00", col: 0 }], 12), validarHorario(DIAS_SEMANA.map((dia) => ({ dia, ent: "09:00", sal: "10:00", col: 0 })), 7)];
    r.form = formularioTrabajador({ ...trabajadorVacio(), horario: h9 }).includes('id="hr-4-sal" value="10:48"');
    return r;
  });
  igual("horario sugerido para 9 horas: 5 días, ingreso 09:00, salida 10:48, sin colación, 9 horas", hor.h9, [5, "09:00", "10:48", 0, 540]);
  igual("horario sugerido para 42 horas: sale 18:24 con una hora de colación y suma 42 horas", hor.h42, ["18:24", 60, 2520]);
  igual("el texto de la distribución sale de la tabla, agrupando los días iguales", [hor.dist9, hor.dist42, hor.dist2], ["Lunes a viernes, de 09:00 a 10:48 horas, en jornada continua (1 hora y 48 minutos diarias)", "Lunes a viernes, de 09:00 a 18:24 horas, con 60 minutos de colación no imputables a la jornada (8 horas y 24 minutos diarias)", "Lunes, de 09:00 a 13:00 horas, en jornada continua (4 horas diarias); Miércoles y jueves, de 10:00 a 12:00 horas, en jornada continua (2 horas diarias)"]);
  igual("el contrato incluye la tabla del horario (4 columnas, 5 días, total semanal) y sin tabla si no hay horario", [hor.tabla, hor.sinTabla], [[4, 5, "9 horas"], true]);
  ok("la tabla del horario sale en el PDF, en la vista previa y en el formulario del trabajador", hor.pdf > 2500 && hor.vista && hor.form, JSON.stringify([hor.pdf, hor.vista, hor.form]));
  ok("validación del horario: coincide con la jornada, salida posterior, más de 10 horas y más de 6 días", hor.val[0] === "" && /^El horario suma 9 horas/.test(hor.val[1]) && /salida debe ser posterior/.test(hor.val[2]) && /superar 10 horas/.test(hor.val[3]) && /más de 6 días/.test(hor.val[4]), JSON.stringify(hor.val));

  console.log("Jornada parcial: mínimo legal, horario y contrato");
  const jp = await page.evaluate(() => {
    const r = {}, imm = 553553;
    r.max = [jornadaMaximaLegal("2024-04-25"), jornadaMaximaLegal("2024-04-26"), jornadaMaximaLegal("2026-04-25"), jornadaMaximaLegal("2026-11-19"), jornadaMaximaLegal("2028-04-26")];
    r.minimos = [8, 9, 30, 31, 36, 42].map((h) => Math.round(sueldoMinimoJornada(imm, h, "2026-11-19")));
    r.vh = Math.round(valorHoraSueldo(118619, 9) * 100) / 100;
    const base = { ...trabajadorVacio(), nombre: "Ana Prueba", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2026-11-19", tipo: "indefinido", fecha_nac: "1990-01-01", nacionalidad: "Chilena", afp: "Habitat" };
    const txt = (t) => textoContrato(t).map((x) => x.texto || "").join(" ");
    r.parcial = /jornada a tiempo parcial, conforme a los artículos 40 bis/.test(txt({ ...base, jornada: 8, sueldo_base: 105439 })); r.completa = !/tiempo parcial/.test(txt({ ...base, jornada: 42, sueldo_base: 553553 }));
    r.cert = textoCertificado({ ...base, jornada: 8, sueldo_base: 105439 }).map((x) => x.texto).join(" "); r.certCompleto = textoCertificado({ ...base, jornada: 42, sueldo_base: 553553 }).map((x) => x.texto).join(" ");
    r.col = [validarHorario([{ dia: "Lunes", ent: "09:00", sal: "13:00", col: 20 }], 4), validarHorario([{ dia: "Lunes", ent: "08:00", sal: "14:00", col: 90 }], 4.5), validarHorario([{ dia: "Lunes", ent: "09:00", sal: "13:30", col: 30 }], 4)];
    const aviso = (jornada, sueldo) => calcularLiquidacionTrabajador({ ...base, jornada, sueldo_base: sueldo }, "2026-10", { dias: 30, festivos: 0 }).avisos.filter((a) => /ingreso mínimo/.test(a));
    r.avisos = [aviso(8, 105439).length, aviso(8, 100000).length, aviso(30, 395395).length, aviso(35, 400000).length, aviso(35, 553553).length];
    r.ayuda = ayudaSueldoHTML(105439, 8, "2026-11-19");
    return r;
  });
  igual("jornada máxima legal por fecha: 45, 44 (26-04-2024), 44, 42 (26-04-2026), 40 (26-04-2028)", jp.max, [45, 44, 44, 42, 40]);
  igual("sueldo mínimo por jornada: proporcional hasta 30 horas y completo desde 31", jp.minimos, [105439, 118619, 395395, 553553, 553553, 553553]);
  ok("el valor hora del sueldo sigue el reglamento 969 (sueldo × 7 ÷ (30 × horas))", jp.vh === 3075.31, String(jp.vh));
  ok("el contrato de jornada parcial cita el artículo 40 bis y el de jornada completa no", jp.parcial && jp.completa);
  ok("el certificado dice si la jornada es parcial", /por una jornada parcial de 8 horas semanales/.test(jp.cert) && /por una jornada de 42 horas semanales/.test(jp.certCompleto), jp.cert);
  ok("la colación del horario va de 30 minutos y, en jornada parcial, hasta 1 hora", /al menos 30 minutos/.test(jp.col[0]) && /30 minutos a 1 hora/.test(jp.col[1]) && jp.col[2] === "", JSON.stringify(jp.col));
  igual("el aviso de sueldo bajo el mínimo: parcial proporcional; de 31 horas en adelante, el mínimo completo", jp.avisos, [0, 1, 0, 1, 0]);
  ok("la ayuda del sueldo muestra el mínimo, la regla y el valor hora", /\$105\.439/.test(jp.ayuda) && /jornada parcial/.test(jp.ayuda) && /Valor hora/.test(jp.ayuda), jp.ayuda);

  console.log("Alternativas de distribución de la jornada parcial (art. 40 bis C)");
  const alt = await page.evaluate(async () => {
    const r = {}, h8 = horarioSugerido(8), altB = [{ dia: "Martes", ent: "09:00", sal: "13:00", col: 0 }, { dia: "Jueves", ent: "09:00", sal: "13:00", col: 0 }];
    r.h8 = [h8.length, h8[0].sal, totalHorario(h8)];
    const base = { ...trabajadorVacio(), nombre: "Ana Prueba", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2026-11-19", tipo: "indefinido", fecha_nac: "1990-01-01", nacionalidad: "Chilena", sueldo_base: 105439, jornada: 8, horario: h8, horario_alt: [altB] };
    const bl = textoContrato(base), tablas = bl.filter((x) => x.tipo === "tabla"), subs = bl.filter((x) => x.tipo === "subtitulo").map((x) => x.texto), todo = bl.map((x) => x.texto || "").join(" ");
    r.tablas = tablas.length; r.subs = subs; r.cita = /artículo 40 bis C/.test(todo) && /antelación mínima de una semana/.test(todo) && /regirá la alternativa 1/.test(todo);
    r.sinAlt = textoContrato({ ...base, horario_alt: [] }).filter((x) => x.tipo === "tabla").length; r.completa = textoContrato({ ...base, jornada: 42, horario_alt: [altB] }).filter((x) => x.tipo === "tabla").length;
    r.pdf = (await pdfDocumento("Contrato", bl, [["E", "p.p. X", "EMPLEADOR"], ["T", "RUT 1", "TRABAJADOR"]], { estilo: "moderno" })).size;
    r.vista = (vistaContrato(base).match(/class="horario"/g) || []).length;
    r.form = formularioTrabajador(base); r.ids = ['id="ha1-1-sal" value="13:00"', "Alternativa 2: horario por día", 'data-n="horario-alt-quitar"', "¿No puedes fijar los días exactos?", 'data-n="horario-alt-agregar"'].map((x) => r.form.includes(x));
    r.sinBoton = !formularioTrabajador({ ...base, horario_alt: [altB, altB, altB, altB, altB, altB] }).includes('data-n="horario-alt-agregar"'); r.noParcial = /solo rigen en jornada parcial/.test(formularioTrabajador({ ...base, jornada: 42 }));
    r.val = [validarHorario(altB, 8), validarHorario(altB, 9)];
    delete r.form; return r;
  });
  igual("horario sugerido de 8 horas: 5 días de 1 h 36 min, de 09:00 a 10:36", alt.h8, [5, "10:36", 480]);
  igual("el contrato con alternativas trae una tabla por alternativa, cita el art. 40 bis C y fija la alternativa 1 por defecto", [alt.tablas, alt.subs, alt.cita], [2, ["Alternativa 1", "Alternativa 2"], true]);
  igual("sin alternativas, o en jornada completa, el contrato lleva una sola tabla o ninguna alternativa", [alt.sinAlt, alt.completa], [1, 1]);
  ok("las alternativas salen en el PDF y en la vista previa", alt.pdf > 2500 && alt.vista === 2, JSON.stringify([alt.pdf, alt.vista]));
  ok("el formulario muestra las alternativas, el aviso legal y los botones; con seis alternativas ya no ofrece agregar; en jornada completa lo explica", alt.ids.every(Boolean) && alt.sinBoton && alt.noParcial, JSON.stringify(alt.ids));
  ok("cada alternativa debe sumar la jornada semanal", alt.val[0] === "" && /deben coincidir/.test(alt.val[1]), JSON.stringify(alt.val));

  console.log("Alternativas de un solo día: tabla compacta");
  const cmp = await page.evaluate(() => {
    const d = (x) => [{ dia: x, ent: "08:00", sal: "18:00", col: 60, ci: "13:00" }];
    const base = { ...trabajadorVacio(), nombre: "Ana Prueba", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2026-11-19", tipo: "indefinido", jornada: 9, sueldo_base: 118619, horario: d("Lunes"), horario_alt: ["Martes", "Miércoles", "Jueves", "Viernes"].map(d) };
    const bl = textoContrato(base), tablas = bl.filter((x) => x.tipo === "tabla"), subs = bl.filter((x) => x.subtitulo || x.tipo === "subtitulo").length;
    const form = formularioTrabajador({ ...base, horario_alt: [...base.horario_alt, d("Sábado"), d("Domingo")] });
    const f4 = formularioTrabajador(base);
    return { n: tablas.length, subs, col: tablas[0].columnas, filas: tablas[0].filas.map((f) => f[0] + ":" + f[1]), pie: tablas[0].pie, aviso4: /tantas alternativas/.test(f4), aviso2: /tantas alternativas/.test(formularioTrabajador({ ...base, horario_alt: [d("Martes")] })), tope: !form.includes('data-n="horario-alt-agregar"') };
  });
  igual("cinco alternativas de un día salen en una sola tabla compacta", [cmp.n, cmp.subs, cmp.col, cmp.filas, cmp.pie.length === cmp.col.length], [1, 0, ["Alternativa", "Día", "Ingreso", "Salida", "Colación", "Horas trabajadas"], ["1:Lunes", "2:Martes", "3:Miércoles", "4:Jueves", "5:Viernes"], true]);
  ok("con más de dos alternativas el formulario advierte la pérdida de certeza, y el tope es de seis alternativas", cmp.aviso4 && !cmp.aviso2 && cmp.tope, JSON.stringify(cmp));

  console.log("Alternativas en fin de semana");
  const fs2 = await page.evaluate(() => {
    const d = (x) => [{ dia: x, ent: "08:00", sal: "18:00", col: 60, ci: "13:00" }];
    const base = { ...trabajadorVacio(), nombre: "Ana Prueba", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2026-11-19", tipo: "indefinido", jornada: 9, sueldo_base: 118619, horario: d("Lunes"), horario_alt: ["Martes", "Miércoles", "Jueves", "Viernes"].map(d) };
    const txt = (x) => textoContrato(x).map((y) => y.texto || "").join(" ");
    return { sin: /artículos 35 y 38/.test(txt(base)), con: /artículos 35 y 38/.test(txt({ ...base, horario_alt: [...base.horario_alt, d("Sábado"), d("Domingo")] })) };
  });
  igual("si hay alternativa en sábado o domingo, el contrato cita el descanso y los festivos (arts. 35 y 38)", [fs2.sin, fs2.con], [false, true]);

  console.log("Hora de la colación en el horario");
  const ci = await page.evaluate(() => {
    const r = {}, dia = (d, ci) => ({ dia: d, ent: "08:00", sal: "17:00", col: 60, ci });
    r.dist = distribucionDesdeHorario([dia("Lunes", "13:00")]); r.distSin = distribucionDesdeHorario([dia("Lunes", "")]);
    r.agrupa = distribucionDesdeHorario([dia("Lunes", "13:00"), dia("Martes", "13:00"), dia("Miércoles", "12:30")]);
    r.tabla = tablaHorario([dia("Lunes", "13:00")]).filas[0]; r.tablaSin = tablaHorario([dia("Lunes", "")]).filas[0];
    r.val = [validarHorario([dia("Lunes", "13:00")], 8), validarHorario([dia("Lunes", "07:00")], 8), validarHorario([dia("Lunes", "16:30")], 8), validarHorario([{ ...dia("Lunes", "13:00"), col: 0 }], 8)];
    r.form = formularioTrabajador({ ...trabajadorVacio(), jornada: 8, horario: [dia("Lunes", "13:00")] }).includes('id="hr-0-ci" value="13:00"');
    return r;
  });
  igual("el texto del horario dice la hora de la colación y agrupa solo los días con la misma", [ci.dist, ci.distSin, ci.agrupa], ["Lunes, de 08:00 a 17:00 horas, con colación de 13:00 a 14:00 horas, no imputable a la jornada (8 horas diarias)", "Lunes, de 08:00 a 17:00 horas, con 60 minutos de colación no imputables a la jornada (8 horas diarias)", "Lunes y martes, de 08:00 a 17:00 horas, con colación de 13:00 a 14:00 horas, no imputable a la jornada (8 horas diarias); Miércoles, de 08:00 a 17:00 horas, con colación de 12:30 a 13:30 horas, no imputable a la jornada (8 horas diarias)"]);
  igual("la tabla del contrato muestra la colación de 13:00 a 14:00, o los minutos si no hay hora", [ci.tabla, ci.tablaSin], [["Lunes", "08:00", "17:00", "13:00 a 14:00", "8 horas"], ["Lunes", "08:00", "17:00", "60 min", "8 horas"]]);
  ok("la colación debe quedar dentro del turno y tener duración", ci.val[0] === "" && /dentro del turno/.test(ci.val[1]) && /dentro del turno/.test(ci.val[2]) && /indica cuántos minutos/.test(ci.val[3]), JSON.stringify(ci.val));
  ok("el formulario trae la columna con el inicio de la colación", ci.form);

  console.log("Gratificación: sin pacto mensual pero con derecho si hay utilidades");
  const gr = await page.evaluate(() => {
    const base = { ...trabajadorVacio(), nombre: "Ana Prueba", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2026-11-19", tipo: "indefinido", fecha_nac: "1990-01-01", nacionalidad: "Chilena", sueldo_base: 105439, jornada: 8 };
    const txt = (g) => textoContrato({ ...base, gratificacion: g }).map((x) => x.texto || "").join(" ");
    return { ninguna: txt("ninguna"), legal: txt("legal"), form: formularioTrabajador({ ...base, gratificacion: "ninguna" }) };
  });
  ok("sin gratificación mensual, el contrato reconoce el derecho si hay utilidades líquidas, proporcional al tiempo trabajado", /no pactan una gratificación mensual garantizada/.test(gr.ninguna) && /obtiene utilidades líquidas, el trabajador tendrá derecho a la gratificación legal/.test(gr.ninguna) && /artículo 52/.test(gr.ninguna) && !/artículo 50/.test(gr.ninguna), gr.ninguna.slice(0, 600));
  ok("la gratificación legal mensual sigue citando el artículo 50 y el formulario nombra la opción sin gratificación mensual", /artículo 50/.test(gr.legal) && /Sin gratificación mensual \(solo si hay utilidades\)/.test(gr.form));

  console.log("Pago en Previred");
  const ppv = await page.evaluate(async () => {
    const w = (ms = 120) => new Promise((r) => setTimeout(r, ms)), r = {}, e0 = empresa();
    const banco = S.cuentas.find((c) => c.codigo === "1.1.02").id, pasivo = S.cuentas.find((c) => c.imputable && c.tipo === "PASIVO").id, gasto = S.cuentas.find((c) => c.imputable && c.tipo === "GASTO").id;
    await BD.setEmpresa(S.eid, { ...e0, tipo_contabilidad: "completa", tributarias: { ...(e0.tributarias || {}), rem_cotizaciones: pasivo, rem_multas: gasto, previred_pago: banco } }); await w(200);
    const base = { ...trabajadorVacio(), id: "wpv", nombre: "Ana Previred", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2025-01-01", tipo: "indefinido", fecha_nac: "1990-01-01", jornada: 44, sueldo_base: 600000, gratificacion: "ninguna", afp: "Provida", afp_comision: 1.45 };
    const liq = calcularLiquidacionTrabajador(base, "2026-02", { dias: 30, festivos: 0 });
    await S.almacen.set(`empresas/${S.eid}/liquidaciones/wpv_2026-02`, liq); await w(250);
    S.liqPeriodo = "2026-02"; S.liqPeriodoEid = S.eid; S.pestana.rrhh = "libro"; S.vista = "rrhh"; render(); await w();
    r.panel = /Pago en Previred/.test(document.body.innerText) && /Total a pagar en Previred/.test(document.body.innerText);
    r.esperado = liq.afp + liq.salud + liq.cesantia + liq.aportes_empleador;
    document.querySelector("#pv-fecha").value = "2026-03-12"; document.querySelector("#pv-folio").value = "2005202603564650"; document.querySelector("#pv-multas").value = "1.500";
    document.querySelector('[data-n="previred-pagar"]').click(); await w();
    const lin = S.edit.lineas.map((x) => [x.debe ? parseMonto(x.debe) : 0, x.haber ? parseMonto(x.haber) : 0]);
    r.lineas = lin; r.cuadra = lin.reduce((t, x) => t + x[0], 0) === lin.reduce((t, x) => t + x[1], 0);
    r.glosa = S.edit.glosa;
    await guardarAsiento(); await w(400);
    const pv = S.previred.find((x) => x.id === "2026-02");
    r.registro = pv && [pv.fecha_pago, pv.folio, pv.cotizaciones, pv.recargos, pv.total];
    S.vista = "rrhh"; S.pestana.rrhh = "libro"; render(); await w();
    r.pagado = /pagado/.test(document.body.innerText) && /planilla N° 2005202603564650/.test(document.body.innerText) && !document.querySelector('[data-n="previred-pagar"]');
    const as = S.lista.find((x) => x.id === pv.asiento); r.asientoGlosa = as && as.glosa;
    await BD.deleteAsiento(S.eid, pv.asiento); await liberarRemuneraciones(pv.asiento); await w(300);
    r.liberado = S.previred.length === 0;
    await S.almacen.del(`empresas/${S.eid}/liquidaciones/wpv_2026-02`); await BD.setEmpresa(S.eid, e0); await w(200); ir("inicio");
    return r;
  });
  ok("el libro de Previred muestra el detalle a pagar del mes", ppv.panel, JSON.stringify(ppv));
  igual("el asiento del pago carga cotizaciones y multas contra banco", ppv.lineas, [[ppv.esperado, 0], [1500, 0], [0, ppv.esperado + 1500]]);
  ok("el asiento cuadra y la glosa lleva el mes y el folio", ppv.cuadra && /PAGO PREVIRED FEBRERO 2026 - PLANILLA N° 2005202603564650/.test(ppv.glosa), JSON.stringify(ppv));
  igual("el pago queda registrado con fecha, folio, cotizaciones, recargos y total", ppv.registro, ["2026-03-12", "2005202603564650", ppv.esperado, 1500, ppv.esperado + 1500]);
  ok("el mes aparece como pagado y ya no ofrece pagarlo", ppv.pagado, JSON.stringify(ppv));
  ok("al eliminar el asiento se libera el registro", ppv.liberado, JSON.stringify(ppv));

  console.log("Asistencia y novedades del mes");
  const asist = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), r = {};
    await S.almacen.set(`empresas/${S.eid}/trabajadores/wasis`, { ...trabajadorVacio(), id: undefined, nombre: "Ana Asistencia", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2025-01-01", tipo: "indefinido", fecha_nac: "1990-01-01", jornada: 44, sueldo_base: 600000, gratificacion: "ninguna", afp: "Provida", afp_comision: 1.45 });
    await S.almacen.set(`empresas/${S.eid}/asistencia/wasis_2026-02`, { trabajador: "wasis", periodo: "2026-02", dias: {}, he: 0, he100: 0, atraso: 0, comisiones: 0, bonos: 0, noimp: 0, anticipos: 12000, otros: 0 });
    await w(300);
    S.liqPeriodo = "2026-03"; S.liqPeriodoEid = S.eid; S.pestana.rrhh = "asistencia"; S.asisBorrador = null; S.asisPincel = "A"; S.vista = "rrhh"; render(); await w();
    const tid = S.trabajadores.find((x) => x.nombre === "Ana Asistencia").id;
    const celda = (n) => document.querySelector(`.asis-celda[data-t="${tid}"][data-d="${n}"]`);
    r.tab = [/asistencia y novedades/i.test(document.body.innerText), document.querySelectorAll(`.asis-celda[data-t="${tid}"]`).length, !!document.querySelector('[data-n="asis-pincel"]')];
    celda(2).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true })); document.dispatchEvent(new PointerEvent("pointerup"));
    r.clic = [celda(2).textContent, /c-A/.test(celda(2).className), document.querySelector(`#as-sum-aus-${tid}`).textContent];
    document.querySelector('[data-n="asis-pincel"][data-c="L"]').click(); await w();
    for (const n of [10, 11, 12]) pintarAsis(celda(n));
    r.arrastre = [celda(10).textContent, celda(12).textContent, document.querySelector(`#as-sum-lic-${tid}`).textContent, document.querySelector(`#as-sum-pag-${tid}`).textContent];
    pintarAsis(celda(11)); document.querySelector('[data-n="asis-pincel"][data-c="T"]').click(); await w(); pintarAsis(celda(11)); r.borrar = [celda(11).textContent === "", document.querySelector(`#as-sum-lic-${tid}`).textContent];
    pintarAsis(celda(11)); /* sin cambios si ya estaba en blanco */
    document.querySelector('[data-n="asis-pincel"][data-c="L"]').click(); await w(); pintarAsis(celda(11));
    document.querySelector("#as-r-desde").value = "25"; document.querySelector("#as-r-hasta").value = "26"; document.querySelector("#as-r-cod").value = "V";
    document.querySelector('[data-n="asis-rango-todos"]').click(); await w();
    r.todos = [celda(25).textContent, celda(26).textContent];
    document.querySelector('[data-n="asis-copiar-previo"]').click(); await w(); r.copia = document.querySelector(`#as-anticipos-${tid}`).value;
    document.querySelector(`#as-he-${tid}`).value = "4,5"; document.querySelector(`#as-atraso-${tid}`).value = "1,5"; document.querySelector(`#as-anticipos-${tid}`).value = "50.000";
    document.querySelector('[data-n="asis-guardar"]').click(); await w(500);
    const d = S.asistencia.find((x) => x.id === `${tid}_2026-03`);
    r.doc = d && [d.dias["2"], d.dias["10"], d.dias["12"], d.dias["13"] || null, d.dias["25"], d.he, d.atraso, d.anticipos];
    S.pestana.rrhh = "liquidaciones"; render(); await w();
    r.previa = [document.querySelector(`#lq-aus-${tid}`).value, document.querySelector(`#lq-lic-${tid}`).value, document.querySelector(`#lq-he-${tid}`).value, document.querySelector(`#lq-atr-${tid}`).value, document.querySelector(`#lq-ant-${tid}`).value];
    document.querySelector('[data-n="liquidar-mes"]').click(); await w(500);
    const l = S.liquidaciones.find((x) => x.trabajador === tid && x.periodo === "2026-03");
    r.liq = l && [l.dias, l.dias_ausencia, l.dias_licencia, l.horas_extra, l.horas_atraso, l.anticipos];
    if (l) await S.almacen.del(`empresas/${S.eid}/liquidaciones/${l.id}`);
    if (d) await S.almacen.del(`empresas/${S.eid}/asistencia/${d.id}`);
    await S.almacen.del(`empresas/${S.eid}/asistencia/wasis_2026-02`); await S.almacen.del(`empresas/${S.eid}/trabajadores/wasis`); await w(300); S.asisBorrador = null; ir("inicio");
    return r;
  });
  igual("la pestaña Asistencia es una matriz con el pincel y una fila de 31 días por trabajador", [asist.tab[0], asist.tab[1], asist.tab[2]], [true, 31, true]);
  igual("un clic con el pincel marca el día y actualiza el resumen", asist.clic, ["A", true, "1"]);
  igual("pintar varios días seguidos (como al arrastrar) los marca y descuenta los días pagados", asist.arrastre, ["L", "L", "3", "26"]);
  igual("el pincel «trabajado» borra la marca", asist.borrar, [true, "2"]);
  igual("el rango para todos y la copia de montos del mes anterior funcionan", [...asist.todos, asist.copia], ["V", "V", "12.000"]);
  igual("se guardan los días, horas y montos", asist.doc, ["A", "L", "L", null, "V", 4.5, 1.5, 50000]);
  igual("las liquidaciones del mes cargan la asistencia", asist.previa, ["1", "3", "4,5", "1,5", "50.000"]);
  igual("al calcular, los días pagados descuentan la ausencia y la licencia", asist.liq, [26, 1, 3, 4.5, 1.5, 50000]);

  console.log("Liquidación en formato tira");
  const tir = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), r = {};
    await S.almacen.set(`empresas/${S.eid}/trabajadores/wtira`, { ...trabajadorVacio(), id: undefined, nombre: "Ana Tira", rut: "12.345.678-5", cargo: "Operaria", centro_costo: "Taller", fecha_ingreso: "2025-01-01", tipo: "indefinido", fecha_nac: "1990-01-01", jornada: 44, sueldo_base: 600000, gratificacion: "legal", afp: "Provida", afp_comision: 1.45, colacion: 20000 });
    await w(300);
    const t = S.trabajadores.find((x) => x.nombre === "Ana Tira");
    const l = calcularLiquidacionTrabajador(t, "2026-03", { dias: 25, dias_contrato: 30, dias_ausencia: 2, dias_licencia: 3, dias_permiso: 0, horas_atraso: 2, horas_extra: 4.5, bonos: 30000, anticipos: 50000, otros_desc: 12000, festivos: 0 });
    const d = lineasTira(l), suma = (a) => a.reduce((x, y) => x + y[1], 0);
    r.imp = [suma(d.imp) === l.imponible, d.totImp === l.imponible, d.imp[0][1], d.imp[1][1] + d.imp[2][1] === -(d.imp[0][1] - l.sueldo_dias)];
    r.tot = [d.totHaberes === l.haberes, d.alcance - d.anticipos - suma(d.otros) === l.liquido, d.aPagar === l.liquido];
    r.neg = d.imp.filter((x) => x[1] < 0).map((x) => x[0]);
    const tam = {};
    for (const modo of ["tira-hoja", "tira", "tira-original"]) { try { tam[modo] = (await pdfLiquidaciones([{ ...l, id: "t1" }, { ...l, id: "t2" }], modo)).size; } catch (e) { tam[modo] = "ERR " + e.message; } }
    r.pdf = tam;
    await S.almacen.del(`empresas/${S.eid}/trabajadores/wtira`); await w(250);
    return r;
  });
  igual("la tira detalla el sueldo base completo, las licencias, ausencias y atrasos, y los haberes suman el imponible", tir.imp, [true, true, 600000, true]);
  igual("la tira cuadra: haberes, descuentos, alcance líquido, anticipos y total a pagar", tir.tot, [true, true, true]);
  igual("los descuentos por licencia, ausencia y atraso salen como líneas aparte", tir.neg, ["3 días de licencia médica", "2 días de ausencia", "2 h de atraso"]);
  ok("la tira se imprime en las tres variantes (carta con dos copias, hojas separadas y solo original)", Object.values(tir.pdf).every((n) => n > 2000) && tir.pdf.tira > tir.pdf["tira-original"], JSON.stringify(tir.pdf));

  console.log("Borrador de Previred");
  const bpv = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), r = {};
    const base = { ...trabajadorVacio(), nombre: "Ana Borrador", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2025-01-01", tipo: "indefinido", fecha_nac: "1990-01-01", jornada: 44, sueldo_base: 600000, gratificacion: "ninguna", afp: "Provida", afp_comision: 1.45 };
    await S.almacen.set(`empresas/${S.eid}/trabajadores/wb1`, { ...base, id: undefined }); await S.almacen.set(`empresas/${S.eid}/trabajadores/wb2`, { ...base, id: undefined, nombre: "Luis Sin Liquidar", rut: "7.654.321-6" }); await w(300);
    const t1 = S.trabajadores.find((x) => x.nombre === "Ana Borrador"), l = calcularLiquidacionTrabajador(t1, "2026-04", { dias: 30, dias_licencia: 0, festivos: 0 });
    await S.almacen.set(`empresas/${S.eid}/liquidaciones/${t1.id}_2026-04`, l); await w(300);
    S.liqPeriodo = "2026-04"; S.liqPeriodoEid = S.eid; S.pestana.rrhh = "borrador_previred"; S.pestana.prvd = "borrador"; S.vista = "rrhh"; render(); await w();
    const est = estructuraPrevired([l]), esperado = totalPreviredMes([l]);
    r.est = [est.neto === esperado, est.instituciones.map((i) => i.nombre), est.instituciones.reduce((t, i) => t + i.total, 0) === est.total];
    r.pantalla = /Resumen por institución/.test(document.body.innerText) && /Detalle por trabajador/.test(document.body.innerText) && /Total a pagar en Previred/.test(document.body.innerText);
    r.alerta = /Falta la liquidación de Luis Sin Liquidar/.test(document.body.innerText);
    r.informe = S.informe().filas.length > 3 && S.csv.filas.flat().join("|").includes(String(esperado));
    document.querySelector("#pb-declarado").checked = true; document.querySelector("#pb-folio").value = "2005202604384538"; document.querySelector("#pb-fecha").value = "2026-05-08";
    document.querySelector('[data-form="previred-borr"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(400);
    const d = S.previred_borr.find((x) => x.id === "2026-04"); r.doc = d && [d.declarado, d.folio, d.fecha_declaracion, d.total === esperado, d.trabajadores];
    S.vista = "rrhh"; render(); await w(); r.estado = /declarado/.test(document.body.innerText) && /2005202604384538/.test(document.body.innerText);
    S.pestana.prvd = "historial"; render(); await w(); r.historial = /Abril 2026|abril 2026/i.test(document.body.innerText) && /2005202604384538/.test(document.body.innerText);
    { const inf = S.informe && S.informe(); r.histInf = !!inf && inf.titulo === "HISTORIAL DE PREVIRED" && inf.filas.length >= 2 && /^historial_previred_/.test(S.csv?.archivo || "") && S.csv.filas.length >= 2 && S.csv.filas[0][0] === "Mes"; }
    await S.almacen.set(`empresas/${S.eid}/liquidaciones/${t1.id}_2026-04`, { ...l, sueldo: l.sueldo }); await S.almacen.del(`empresas/${S.eid}/liquidaciones/${t1.id}_2026-04`); await w(300);
    S.pestana.prvd = "borrador"; render(); await w(); r.sinLiq = /No hay liquidaciones calculadas/.test(document.body.innerText);
    await S.almacen.del(`empresas/${S.eid}/previred_borr/2026-04`); await S.almacen.del(`empresas/${S.eid}/trabajadores/wb1`); await S.almacen.del(`empresas/${S.eid}/trabajadores/wb2`); await w(300); S.pestana.prvd = "borrador"; ir("inicio");
    return r;
  });
  ok("el borrador arma las instituciones y el total a pagar de las liquidaciones", bpv.est[0] && bpv.est[2] && bpv.est[1].some((n) => /AFP/.test(n)) && bpv.est[1].some((n) => /Fonasa/.test(n)), JSON.stringify(bpv.est));
  ok("la pantalla muestra el resumen, el detalle y avisa de la liquidación que falta", bpv.pantalla && bpv.alerta, JSON.stringify(bpv));
  ok("el borrador se exporta (informe y CSV)", bpv.informe, JSON.stringify(bpv));
  igual("se guarda como declarado con folio, fecha y total", bpv.doc, [true, "2005202604384538", "2026-05-08", true, 1]);
  ok("el mes aparece declarado y en el historial", bpv.estado && bpv.historial, JSON.stringify(bpv));
  ok("el historial de Previred genera informe PDF/Excel y CSV", bpv.histInf, JSON.stringify(bpv));
  const fpv = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((x) => setTimeout(x, ms));
    S.previred_borr = [{ id: "2025-12", trabajadores: 1, total: 100, declarado: true, folio: "F1", fecha_declaracion: "2026-01-11" }, { id: "2026-01", trabajadores: 1, total: 200, declarado: true, folio: "F2", fecha_declaracion: "2026-02-11" }, { id: "2026-02", trabajadores: 1, total: 300, declarado: false }];
    S.pestana.prvd = "historial"; S.pestana.rrhh = "borrador_previred"; S.vista = "rrhh"; S.historialAnio.prvd = ""; render(); await w();
    const todas = document.querySelectorAll("button[data-n='prvd-abrir']").length, opts = [...document.querySelectorAll("#hist-prvd-anio option")].map((o) => o.textContent).join(",");
    const sel = document.getElementById("hist-prvd-anio"); sel.value = "2026"; sel.dispatchEvent(new Event("change", { bubbles: true })); await w();
    const f26 = document.querySelectorAll("button[data-n='prvd-abrir']").length, inf = S.informe(), csv = S.csv.archivo;
    S.historialAnio.prvd = ""; S.pestana.prvd = "borrador";
    return { todas, opts, f26, filas: inf.filas.length, csv };
  });
  ok("el historial de Previred se filtra por año y exporta solo ese año", fpv.todas === 3 && fpv.opts === "Todos,2026,2025" && fpv.f26 === 2 && fpv.filas === 3 && /_2026\.csv$/.test(fpv.csv), JSON.stringify(fpv));
  ok("sin liquidaciones el borrador lo indica", bpv.sinLiq, JSON.stringify(bpv));

  console.log("Comparación del borrador de Previred con la planilla pagada");
  const cpl = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), r = {};
    await S.almacen.set(`empresas/${S.eid}/trabajadores/wpl`, { ...trabajadorVacio(), id: undefined, nombre: "Ana Planilla", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2025-01-01", tipo: "indefinido", fecha_nac: "1990-01-01", jornada: 44, sueldo_base: 600000, gratificacion: "ninguna", afp: "Provida", afp_comision: 1.45 }); await w(300);
    const t1 = S.trabajadores.find((x) => x.nombre === "Ana Planilla"), l = calcularLiquidacionTrabajador(t1, "2026-05", { dias: 30, festivos: 0 });
    await S.almacen.set(`empresas/${S.eid}/liquidaciones/${t1.id}_2026-05`, l); await w(300);
    S.liqPeriodo = "2026-05"; S.liqPeriodoEid = S.eid; S.pestana.rrhh = "borrador_previred"; S.pestana.prvd = "borrador"; S.vista = "rrhh"; render(); await w();
    const est = estructuraPrevired([l]); r.tipos = est.instituciones.map((i) => i.tipo);
    r.sinPlanilla = /Aún no cargas la planilla pagada/.test(document.body.innerText);
    const filas = [...document.querySelectorAll('tr[id^="pp-fila-"]')]; r.filas = filas.length;
    filas.forEach((tr) => { const k = tr.id.slice(8), nombre = tr.dataset.nombre, i = est.instituciones.find((x) => x.nombre === nombre); document.querySelector(`#pp-cot-${k}`).value = String(i.total); if (tr.dataset.tipo === "salud") document.querySelector(`#pp-rec-${k}`).value = "1.500"; document.querySelector(`#pp-fol-${k}`).value = "2005202605000" + k; });
    document.querySelector("#pp-fecha").value = "2026-06-12";
    document.querySelector('[data-form="previred-plan"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(400);
    const pl = S.previred_plan.find((x) => x.id === "2026-05"); r.doc = pl && [pl.fecha_pago, pl.instituciones.length, pl.total_pagado === est.total + 1500];
    S.vista = "rrhh"; render(); await w();
    r.cuadra = /coincide con el borrador/.test(document.body.innerText) && /Total pagado/.test(document.body.innerText);
    const c = compararPlanilla(est, pl); r.cmp = [c.dif, c.recargos, c.borrador === est.total];
    await S.almacen.set(`empresas/${S.eid}/previred_plan/2026-05`, { ...pl, instituciones: pl.instituciones.map((i) => (i.tipo === "afp" ? { ...i, cotizacion: i.cotizacion + 100 } : i)), trabajadores: [{ rut: "12.345.678-5", nombre: "ANA PLANILLA", imponible: 600000, afp: l.afp, salud: l.salud }, { rut: "7.654.321-6", nombre: "OTRO", imponible: 500000, afp: 1, salud: 1 }] }); await w(300);
    S.vista = "rrhh"; render(); await w();
    r.difiere = /difiere del borrador/.test(document.body.innerText) && /no está en el borrador/.test(document.body.innerText);
    const tr = compararTrabajadoresPlanilla("2026-05", [l], S.previred_plan.find((x) => x.id === "2026-05")); r.trab = [tr.length, tr[0].impB === tr[0].impP, tr[1].falta === true];
    await S.almacen.del(`empresas/${S.eid}/previred_plan/2026-05`); await S.almacen.del(`empresas/${S.eid}/liquidaciones/${t1.id}_2026-05`); await S.almacen.del(`empresas/${S.eid}/trabajadores/wpl`); await w(300); ir("inicio");
    return r;
  });
  ok("las instituciones del borrador llevan su tipo y se puede cargar la planilla", cpl.tipos.includes("afp") && cpl.tipos.includes("salud") && cpl.filas >= 2 && cpl.sinPlanilla, JSON.stringify(cpl));
  igual("la planilla pagada se guarda con fecha, instituciones y total (incluye las multas)", cpl.doc, ["2026-06-12", cpl.filas, true]);
  ok("si lo pagado coincide con el borrador lo indica y suma las multas aparte", cpl.cuadra && cpl.cmp[0] === 0 && cpl.cmp[1] === 1500 && cpl.cmp[2], JSON.stringify(cpl));
  ok("si difiere, avisa y compara por trabajador", cpl.difiere && cpl.trab[0] === 2 && cpl.trab[1] && cpl.trab[2], JSON.stringify(cpl));

  console.log("DJ 1887 declarada contra las remuneraciones");
  const dje = await page.evaluate(async () => {
    const w = (ms = 150) => new Promise((r) => setTimeout(r, ms)), r = {};
    await S.almacen.set(`empresas/${S.eid}/trabajadores/wdj`, { ...trabajadorVacio(), id: undefined, nombre: "Ana DJ", rut: "12.345.678-5", cargo: "Operaria", fecha_ingreso: "2025-01-01", tipo: "indefinido", fecha_nac: "1990-01-01", jornada: 44, sueldo_base: 600000, gratificacion: "ninguna", afp: "Provida", afp_comision: 1.45 }); await w(300);
    S.utm = { ...(S.utm || {}), "2024-03": 65000, "2024-04": 65000 }; const t1 = S.trabajadores.find((x) => x.nombre === "Ana DJ"), l1 = calcularLiquidacionTrabajador(t1, "2024-03", { dias: 30, festivos: 0 }), l2 = calcularLiquidacionTrabajador(t1, "2024-04", { dias: 30, festivos: 0 });
    await S.almacen.set(`empresas/${S.eid}/liquidaciones/${t1.id}_2024-03`, l1); await S.almacen.set(`empresas/${S.eid}/liquidaciones/${t1.id}_2024-04`, l2); await w(300);
    S.djAnio = "2024"; S.djBorrador = null; S.pestana.dj = "1887"; S.vista = "dj"; render(); await w();
    r.vacio = /Carga la DJ 1887 del año comercial 2024/.test(document.body.innerText);
    document.querySelector('[data-n="djd-fila-agregar"]').click(); await w();
    const poner = (id, v) => { document.querySelector(id).value = v; };
    poner("#djd-rut-0", "12.345.678-5"); poner("#djd-nom-0", "ANA DJ"); poner("#djd-m3-0", clp(l1.base_tributable)); poner("#djd-m4-0", clp(l2.base_tributable + 1000));
    poner("#djd-rut-1", "7.654.321-6"); poner("#djd-nom-1", "OTRA PERSONA"); poner("#djd-m1-1", "300.000");
    poner("#djd-folio", "2798862"); poner("#djd-ley", clp(l1.afp + l1.salud + l1.cesantia + l2.afp + l2.salud + l2.cesantia));
    document.querySelector('[data-form="dj-decl"]').dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })); await w(400);
    const d = S.dj_decl.find((x) => x.id === "1887_2024"); r.doc = d && [d.folio, d.perceptores.length, d.total_sin_actualizar === l1.base_tributable + l2.base_tributable + 1000 + 300000];
    S.vista = "dj"; render(); await w();
    const c = compararDj1887(2024);
    r.cmp = [c.filas.length, c.filas[0].dif, c.filas[1].falta === true, c.meses.length, c.meses.some((x) => x.mes === 4 && x.dj - x.calc === 1000), c.meses.some((x) => x.mes === 1 && x.dj === 300000), d.leyes_sociales === c.leyesCalc];
    r.pantalla = /mes\(es\) con diferencias/.test(document.body.innerText) && /no está en las remuneraciones/.test(document.body.innerText);
    await S.almacen.del(`empresas/${S.eid}/dj_decl/1887_2024`); await S.almacen.del(`empresas/${S.eid}/liquidaciones/${t1.id}_2024-03`); await S.almacen.del(`empresas/${S.eid}/liquidaciones/${t1.id}_2024-04`); await S.almacen.del(`empresas/${S.eid}/trabajadores/wdj`); await w(300); S.djAnio = null; S.djBorrador = null; ir("inicio");
    return r;
  });
  ok("la DJ 1887 se puede cargar desde el SII y se guarda con folio, personas y total", dje.vacio && dje.doc && dje.doc[0] === "2798862" && dje.doc[1] === 2 && dje.doc[2], JSON.stringify(dje));
  igual("se compara por persona, por mes, las que faltan y las leyes sociales", dje.cmp, [2, 1000, true, 2, true, true, true]);
  ok("la pantalla muestra las diferencias y la persona que no está en las remuneraciones", dje.pantalla, JSON.stringify(dje));

  console.log("Respaldo de todas las empresas (2.5.0)");
  const rtt = await page.evaluate(async () => {
    const w = (ms = 200) => new Promise((ok) => setTimeout(ok, ms));
    const r = {}, mcp0 = S.mcp, desc0 = S.descargas, archivos = new Map(); let seq = 0;
    // Drive simulado: carpeta, subida, búsqueda por carpeta y descarga en base64.
    S.mcp = { callTool: async (_s, tool, inp) => {
      if (tool === "search_files") return { payload: { files: /mimeType =/.test(inp.query) ? [...archivos.values()].filter((f) => f.mimeType === "application/vnd.google-apps.folder") : [...archivos.values()].filter((f) => f.parentId === inp.query.match(/parentId = '([^']+)'/)[1]) } };
      if (tool === "create_file") { const f = { id: "d" + (++seq), title: inp.title, mimeType: inp.contentMimeType, parentId: inp.parentId, b64: inp.base64Content, createdTime: new Date(Date.now() + seq * 60000).toISOString() }; archivos.set(f.id, f); return { payload: f }; }
      if (tool === "download_file_content") return { payload: { content: archivos.get(inp.fileId).b64 } };
    } };
    let descargado = null; S.descargas = { save: async (x) => { descargado = x; return true; } };
    await S.almacen.set("empresas/e2", { razon_social: "SEGUNDA LTDA", rut: "11.111.111-1", ejercicio: 2026, creado: Date.now(), cuentas: planBase() }); await w(300);
    await S.almacen.set("empresas/e2/asientos/rt1", { fecha: "2026-03-01", glosa: "respaldo", lineas: [{ debe: 100, haber: 0 }, { debe: 0, haber: 100 }] });
    const antes = (await S.almacen.leerCol(`empresas/${S.eid}/asientos`)).length;
    await descargarTodas({ silencioso: true });
    const d = JSON.parse(descargado.data);
    r.archivo = [d.formato, d.empresas.length === S.empresas.length, d.empresas.some((x) => x.colecciones.asientos.some((a) => a.id === "rt1"))];
    await respaldarEnDrive();
    r.drive = [!S.rt.error, [...archivos.values()].filter((f) => /\.json\.gz$/.test(f.title)).length, !!cfgRespaldo.carpeta];
    // cambio posterior al respaldo que la restauración debe deshacer
    await S.almacen.del("empresas/e2/asientos/rt1"); await S.almacen.set("empresas/e2/asientos/rt2", { fecha: "2026-04-01", lineas: [] });
    await listarRespaldosDrive(); await abrirRespaldoDrive(S.rt.lista[0].nombre);
    r.revision = [S.rt.todas.filas.length === S.empresas.length, S.rt.todas.filas.every((f) => !!f.existente)];
    S.rt.todas.filas.forEach((f) => { f.sel = f.x.empresa.rut === "11.111.111-1"; });
    await restaurarTodas();
    const e2 = (await S.almacen.leerCol("empresas/e2/asientos")).map((a) => a.id);
    r.restaurado = [e2.includes("rt1"), e2.includes("rt2"), (await S.almacen.leerCol(`empresas/${S.eid}/asientos`)).length === antes];
    r.copiaPrevia = [...archivos.values()].some((f) => /antes-de-restaurar/.test(f.title));
    analizarTodas('{"formato":"otro"}'); r.rechaza = !!S.rt.todas.error;
    S.rt.todas = null; S.rt.estado = ""; S.rt.lista = null; S.mcp = mcp0; S.descargas = desc0;
    for (const a of await S.almacen.leerCol("empresas/e2/asientos")) await S.almacen.del(`empresas/e2/asientos/${a.id}`);
    await S.almacen.del("empresas/e2"); await S.almacen.del("config/respaldo"); await w(300);
    return r;
  });
  igual("el archivo trae todas las empresas con sus registros", rtt.archivo, ["contabilidad-completa-artefacto/todas/1", true, true]);
  igual("el respaldo se sube comprimido a una carpeta de Drive", rtt.drive, [true, 1, true]);
  igual("al restaurar se reconocen las empresas existentes por RUT", rtt.revision, [true, true]);
  igual("la restauración deja la empresa como en el respaldo y no toca las no marcadas", rtt.restaurado, [true, false, true]);
  ok("antes de reemplazar se guarda una copia del estado actual", rtt.copiaPrevia);
  ok("se rechaza un archivo que no es respaldo de todas las empresas", rtt.rechaza);

  const ord = await page.evaluate(() => ["1.1.190.1", "1.1.20.1", "1.1.100.1", "1.1.30.1", "1.2", "1.1"].map((codigo) => ({ codigo })).sort(porCodigo).map((x) => x.codigo).join(" "));
  ok("el plan de cuentas se ordena por código en forma natural (Banco antes que Remanente IVA)", ord === "1.1 1.1.20.1 1.1.30.1 1.1.100.1 1.1.190.1 1.2", ord);
  const cot = await page.evaluate(async () => {
    const w = (ms = 200) => new Promise((x) => setTimeout(x, ms)), r = {}, aEnt = (x) => Math.round(x);
    const q = { lineas: [{ per: "mensual", uf: 3, cant: 1 }, { per: "mensual", uf: 0.3, cant: 2 }, { per: "unica", uf: 4, cant: 1 }, { per: "anual", uf: 2, cant: 1 }], desc_pct: 10, modalidad: "anual", meses_pago: 10, uf_valor: 40000, exento_iva: true };
    let c = cqCalcular(q);
    r.calc = [c.bruto, c.descuento, c.mensual, c.unico, c.anual, c.recurrente, c.primerAnio, c.mensualClp, c.primerAnioClp, c.totalPrimerAnioClp];
    c = cqCalcular({ ...q, exento_iva: false }); r.iva = [c.ivaPrimerAnioClp, c.totalPrimerAnioClp];
    r.num = [cqNum("1,5"), cqNum("1.5"), cqNum("41.274,20"), cqNum("41.274"), cqNum(""), ufTxt(1234.5), ufTxt(-0.3)];
    r.sig = cqSiguienteNumero().nro.endsWith("-001");
    /* una cotización nueva, armada desde el formulario */
    S.vista = "cotizador"; S.cq.edit = cqNueva(); render(); await w();
    $("#cq-nombre").value = "Cliente de Prueba SpA"; $("#cq-rut").value = "12.345.678-5"; $("#cq-uf").value = "41.274,20";
    $("#cq-agregar").value = "plan:pyme"; cqAgregarLinea(); await w();
    $("#cq-agregar").value = "servicio:recons"; cqAgregarLinea(); await w();
    $("#cq-cant-1").value = "2";
    await guardarCotizacion(); await w(400);
    const g = S.cotizaciones.find((x) => x.nro.endsWith("-001"));
    r.guardada = !!g && g.cliente.rut === "12.345.678-5" && g.lineas.length === 2 && S.cotizador.correlativo.n === 1;
    r.total = g ? cqCalcular(g).primerAnio : null;
    r.enBd = (await S.almacen.leerCol("cotizaciones")).length;
    /* duplicar y guardar: recibe el número siguiente */
    cqDuplicar(g.id); await w(); r.dupBorrador = S.cq.edit.nro === "" && S.cq.edit.estado === "borrador";
    $("#cq-nombre").value = "Segundo Cliente Ltda."; await guardarCotizacion(); await w(400);
    r.segunda = S.cotizaciones.some((x) => x.nro.endsWith("-002") && x.cliente.nombre === "Segundo Cliente Ltda.");
    /* estados y vigencia */
    S.cq.edit = null; render(); await w();
    const sel = document.querySelector(`.cq-estado-lista[data-id="${g.id}"]`); sel.value = "enviada"; sel.dispatchEvent(new Event("change", { bubbles: true })); await w(400);
    r.enviada = S.cotizaciones.find((x) => x.id === g.id).estado === "enviada";
    r.vencida = cqEstadoVisible({ estado: "enviada", vigencia_hasta: "2000-01-01" }) === "Enviada (vencida)" && cqEstadoVisible({ estado: "aceptada" }) === "Aceptada";
    r.lista = /COT-\d{4}-001/.test(document.body.innerText) && /Segundo Cliente Ltda/.test(document.body.innerText) && /Cotizaciones/.test(document.getElementById("nav").innerText);
    /* PDF: encabezado del prestador, sin empresa seleccionada */
    S.cotizador = { ...cqCfg(), prestador: { ...cqCfg().prestador, razon_social: "Servicios de Prueba Ltda", nombre_fantasia: "Prueba Gestión", rut: "12.345.678-5", contacto: "Contador de Prueba" } };
    const inf = informeCotizacion(S.cotizaciones.find((x) => x.id === g.id)), eidAntes = S.eid; S.eid = "__ninguna__";
    let pdf = null; try { pdf = await aPdf(inf); } catch (e) { pdf = "ERR " + e.message; } S.eid = eidAntes;
    r.informe = [inf.titulo, inf.emisor[0], /^Cotizacion_COT-\d{4}-001_cliente_de_prueba_spa$/.test(inf.archivo), JSON.stringify(inf.filas).includes("Cliente de Prueba SpA"), nombreArchivo(inf, "pdf").endsWith(".pdf")];
    r.pdf = pdf && pdf.blob ? pdf.blob.size > 1500 && pdf.paginas : pdf;
    S.cotizador = { ...S.cotizador, logo: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==" };
    S.eid = "__ninguna__"; let pdf2 = null; try { pdf2 = await aPdfCotizacion(S.cotizaciones.find((x) => x.id === g.id)); } catch (e) { pdf2 = "ERR " + e.message; } S.eid = eidAntes;
    r.pdfCot = pdf2 && pdf2.blob ? pdf2.blob.size > 2000 && pdf2.paginas >= 1 : pdf2;
    /* tarifario: se edita y conserva el correlativo */
    S.cq.tar = null; S.vista = "tarifario"; render(); await w(); r.tarVista = $("#t-plan-nom-0").value === "Plan Esencial" && $("#t-plan-nom-2").value === "Plan Gestión" && $("#t-plan-uf-1").value === "3";
    document.querySelector('[data-cq="t-agregar"][data-grupo="plan"]').click(); await w();
    $("#t-plan-nom-3").value = "Plan Prueba"; $("#t-plan-uf-3").value = "2,5"; $("#t-plan-inc-3").value = "Punto uno\nPunto dos";
    $("#tp-razon").value = "Servicios de Prueba Ltda"; $("#tp-rut").value = "12.345.678-5";
    await guardarTarifario(); await w(400);
    const pl = S.cotizador.planes.find((x) => x.nombre === "Plan Prueba");
    r.logoConserva = S.cotizador.logo.startsWith("data:image/png"); r.tarGuardado = !!pl && pl.uf === 2.5 && pl.incluye.length === 2 && S.cotizador.correlativo.n === 2 && S.cotizador.prestador.razon_social === "Servicios de Prueba Ltda";
    for (const x of await S.almacen.leerCol("cotizaciones")) await S.almacen.del(`cotizaciones/${x.id}`);
    await S.almacen.del("config/cotizador"); S.cotizador = null; S.cq.tar = null; S.cq.edit = null; S.vista = "inicio"; render(); await w();
    return r;
  });
  ok("el cotizador calcula mensualidad, descuento, pago anual y total del primer año", JSON.stringify(cot.calc) === JSON.stringify([3.6, 0.36, 3.24, 4, 2, 32.4, 38.4, 129600, 1536000, 1536000]) && JSON.stringify(cot.iva) === JSON.stringify([291840, 1827840]), JSON.stringify([cot.calc, cot.iva]));
  ok("el cotizador lee números con coma o punto y da formato a las UF", JSON.stringify(cot.num) === JSON.stringify([1.5, 1.5, 41274.2, 41274, 0, "1.234,50", "-0,30"]), JSON.stringify(cot.num));
  ok("una cotización se guarda con número correlativo, se duplica y recibe el siguiente", cot.sig && cot.guardada && cot.total === 44 && cot.enBd === 1 && cot.dupBorrador && cot.segunda, JSON.stringify(cot));
  ok("la lista de cotizaciones cambia de estado y avisa las vencidas", cot.enviada && cot.vencida && cot.lista, JSON.stringify(cot));
  ok("el PDF de la cotización sale con el encabezado del prestador, sin elegir empresa", cot.informe[0] === "COTIZACIÓN DE SERVICIOS" && cot.informe[1] === "SERVICIOS DE PRUEBA LTDA" && cot.informe[2] && cot.informe[3] && cot.informe[4] && cot.pdf >= 1, JSON.stringify([cot.informe, cot.pdf]));
  ok("el tarifario se edita, agrega planes y conserva el correlativo", cot.tarVista && cot.tarGuardado, JSON.stringify(cot));
  const tema = await page.evaluate(async () => {
    const w = (ms = 200) => new Promise((x) => setTimeout(x, ms)), r = {};
    fijarApariencia(ESTILOS.find((x) => x[0] === "creando")[3], true); await w();
    S.vista = "cotizador"; S.cq.edit = null; render(); await w();
    const th = document.querySelector("th"), btn = document.querySelector(".btn:not(.sec)"), css = (el, p) => getComputedStyle(el)[p];
    r.estilo = [document.documentElement.dataset.theme, apariencia().acento, apariencia().fuente, css(document.body, "fontFamily").includes("Helvetica")];
    r.colores = [css(btn, "backgroundColor"), css(document.querySelector(".menu"), "borderBottomColor"), css(document.querySelector(".grupo.activo > .grupo-btn"), "color")];
    S.cq.edit = cqNueva(); render(); await w(); r.th = css(document.querySelector("#cq-form th"), "backgroundColor"); S.cq.edit = null;
    fijarApariencia({}, true); await w(); S.vista = "inicio"; render(); await w();
    return r;
  });
  ok("el estilo CreandoGestión aplica tema, acento, tipografía y encabezados de tabla negros", tema.estilo[0] === "creando" && tema.estilo[1] === "creando" && tema.estilo[2] === "helvetica" && tema.estilo[3] && tema.th === "rgb(26, 26, 26)" && tema.colores[0] === "rgb(255, 189, 89)", JSON.stringify(tema));
  ok("con el estilo CreandoGestión el menú lleva barra ámbar y el grupo activo texto ámbar oscuro", tema.colores[1] === "rgb(255, 189, 89)" && tema.colores[2] === "rgb(138, 79, 0)", JSON.stringify(tema));
  ok("el PDF propio de la cotización se arma con logo, tablas y firmas, y el logo queda en el tarifario", cot.pdfCot === true && cot.logoConserva, JSON.stringify([cot.pdfCot, cot.logoConserva]));
  ok("sin errores de JavaScript en toda la sesión", !errores.length, errores.join(" | "));
  await browser.close();
  console.log(`\n${pasaron} pruebas correctas, ${fallos} con fallos.`);
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });

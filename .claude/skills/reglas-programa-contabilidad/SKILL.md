---
name: reglas-programa-contabilidad
description: Reglas del programa de contabilidad chilena (artefacto HTML) y flujo de trabajo para cambiar el sistema: pruebas, documentación, commit, publicación del artefacto y PR. Usar al modificar contabilidad.html o al trabajar con datos de las empresas.
---

# Reglas del programa y flujo de cambios

## Qué es
Sistema contable chileno en un solo archivo HTML con JavaScript puro: `artefacto/contabilidad.html`. Se publica como artefacto de Claude (misma URL) y sus datos están en la base del artefacto. Dos modos: contabilidad simplificada (libro de caja, RCV, F29, renta) y contabilidad completa (plan de cuentas, asientos, balances).

## Reglas con el usuario
- Los cambios al artefacto deben quedar tanto en Claude (publicado) como en GitHub.
- Solo implementar cambios a nivel sistema. No cambiar datos reales de las empresas, salvo que el usuario lo pida explícitamente para esa tarea (cargas de RCV, F29, libros, asientos).
- La aceptación de cargas de RCV es del usuario, salvo que diga "si coinciden, acéptalos".
- No crear cuentas que no existan en el plan de una empresa sin preguntar.
- No hacer cálculos ni cambios más allá de lo pedido; si algo no cuadra, informarlo.
- Antes de modificar un documento de la base, vuelve a leerlo y cambia solo la clave necesaria (`update` reemplaza los campos de primer nivel completos).
- Preguntar antes de decidir criterios (cobros y pagos de facturas, fechas de pago, costo de ventas, rectificatorias). Si una cifra dada antes resulta errada, corregirla de inmediato y decir cuál era la correcta.
- Si el usuario dice que los cambios los revisará después, dejar todo guardado y listar al final lo que debe revisar.
- El usuario es contador: responder en español, claro y directo, con cifras comprobadas. Si el usuario dice "dame acceso al programa", abrir el artefacto con `Artifact open`.

## Decisiones vigentes
- **Vinculación de asientos a su módulo: pendiente para enero de 2027.** El dueño decidió que todo asiento generado por un módulo guarde su origen y que los módulos revisen duplicados, pero **solo desde la contabilidad de enero de 2027**; lo anterior queda tal cual (sin vincular ni cambiar). Diseño y alcance en `PENDIENTES.md`. Hasta entonces, **no crear asientos recurrentes (depreciación, remuneraciones, Previred, pago del F29) a mano o por script**: usar el módulo, o revisar antes que el mes no tenga ya su asiento; en noviembre de 2026 un asiento hecho a mano duplicó la depreciación de Arellano.

## Flujo por cada cambio de código
1. Editar `artefacto/contabilidad.html` y subir `VERSION`.
2. Lint y pruebas (`tests/artefacto/probar.js`, arnés Playwright); añadir pruebas del cambio.
3. Actualizar `README.md` (entrada de versión) y `PENDIENTES.md` si corresponde.
4. Commit y push a la rama de desarrollo.
5. Publicar el artefacto (mismo `file_path` y `url`).
6. PR y fusión (squash). Si hay conflicto tras una fusión squash: `git merge origin/main`, resolver y verificar que no queden marcadores `<<<<<<<`.

## Procedimiento mensual de contabilidad completa (criterio del contador)
Orden de trabajo de cada mes, tal como se aplicó en la distribuidora de gas y en Arellano:
1. **RCV:** cargar compras y ventas, revisar clasificaciones (IVA no recuperable, código 14 del gas, notas de crédito) y aceptar el mes.
2. **Centralización** de compras y ventas (deja IVA crédito e IVA débito en sus cuentas), luego **cobros y pagos** documento por documento; los pagos recurrentes (arriendo, depreciación, remuneraciones, Previred, pago F29) van desde su módulo.
3. **Cierre del mes, en este orden al último día:** costo de ventas (decisión del contador si hay stock) → corrección monetaria del remanente → ajustes de IVA (penúltimo asiento) → provisión de PPM (último asiento, código 62 del F29).
4. **Remanente de arrastre y UTM:** cuando viene remanente del mes anterior y el F29 lo arrastra (código 504 mayor que cero), el remanente se **reajusta por UTM** con el asiento «C. MONETARIA REMANENTE IVA CF <MES>» (Debe Remanente, Haber Corrección monetaria del remanente, ingreso): remanente anterior ÷ UTM del mes × UTM del mes siguiente, menos el remanente. Así el saldo del Mayor queda listo, ya reajustado, para el F29 del mes siguiente. Si el F29 declara el remanente anterior en cero (no se arrastró), no hay corrección monetaria y el remanente inutilizado se lleva a gasto como impuestos no recuperables.
5. **Ajuste del IVA según el mes:**
   - *Mes con IVA por pagar* (IVA débito mayor que el crédito y el remanente que se arrastra): Debe IVA débito y Haber IVA crédito por el valor del crédito. El crédito queda en cero y el saldo por pagar queda en IVA débito; no se usa la cuenta Remanente. Si hay remanente arrastrado, se compensa también contra el IVA débito (Haber Remanente).
   - *Mes con remanente a favor* (crédito más remanente alcanzan para el débito): ajuste de crédito (Debe Remanente, Haber IVA crédito) y ajuste de débito (Debe IVA débito, Haber Remanente).
6. **F29:** «declarado» (folio y fecha) deja solo constancia tributaria y no crea asientos; el **pago** se registra aparte, con su fecha (debita IVA débito, PPM por pagar y multas, contra Banco).
7. **Cuadre:** el IVA débito y el PPM por pagar del Mayor deben coincidir con los F29 pendientes de pago del historial; el IVA crédito debe quedar en cero y el Remanente igual al código 77 del F29.
8. Ante un cambio sobre datos reales, verificar antes que las demás cuentas queden idénticas en cada fecha y que no cambie la suma del IVA. No crear cuentas sin preguntar.

## Conceptos del motor
- Asientos: el sistema numera por año ordenando fecha, apertura primero, cierre último, luego `creado`, luego id.
- Libro de caja: orden por fecha, orden, id; cierre mensual por `empresa.cerrados`.
- F29: `calcularF29`; remanentes reajustados por UTM con 2 decimales; códigos 114/115 son anticipo del mes y remanente de anticipo; base PPM 563 = round(538/0,19) + 142.
- Skills relacionadas: `cargar-rcv-y-libro-de-caja`, `contabilidad-completa-desde-rcv`, `cotejo-f29-carpeta-tributaria`, `iva-regimenes-especiales-y-remanente`, `operar-base-de-datos-artefacto`.
- Notas de crédito y de débito de venta van en la línea del documento que corrigen (1.61.0).
- Reajuste del remanente: UTM del mes de presentación del F29.
- RCV: `rcv_aceptado`, `rcv_meses`, `codigos_otros` (incluye `sin_detalle:AAAA-MM`).
- Coherencia tributaria: lo declarado en el SII manda (ej. anticipo de IVA no es gasto); los ajustes de años declarados se registran para el año siguiente.

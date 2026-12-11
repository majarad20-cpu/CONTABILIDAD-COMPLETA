# Contabilidad (Chile)

Programa de contabilidad general para empresas chilenas. Puede llevar varias empresas a la vez.
Funciona en tu PC y se usa desde el navegador. Los datos quedan en un archivo local (`datos/contabilidad.db`).

## Cómo iniciarlo

Haz doble clic en **`iniciar.bat`**. La primera vez instala lo necesario (requiere Python 3.10 o superior).
Después se abre el navegador en http://127.0.0.1:5000. Para detener el programa, cierra la ventana negra.

## Versión portable (pendrive)

Para llevar el programa a cualquier PC con Windows 10 u 11, sin instalar Python ni tener internet:

```
.venv\Scripts\python.exe crear_portable.py E:\Contabilidad
```

(cambia `E:` por la letra del pendrive; sin destino, se arma en `dist\Contabilidad`). La carpeta pesa unos 52 MB y
trae su propio Python. En el otro PC basta con doble clic en **Abrir Contabilidad.bat**; para cerrar, se cierra la
ventana negra. Si se hace doble clic otra vez con el programa abierto, solo se muestra el navegador.

- Los datos viajan en la carpeta `datos` del pendrive. Se copian desde este PC **solo la primera vez**.
- Para actualizar el programa del pendrive, se vuelve a ejecutar el mismo comando: reemplaza `python` y
  `programa`, y **nunca toca** la carpeta `datos`.
- Desde que se usa el pendrive, ese es el lugar de trabajo: los datos de este PC ya no se actualizan solos.
- Conviene respaldar la carpeta `datos` del pendrive de vez en cuando (perder el pendrive es perder los datos).

## Versión en línea (artefacto de Claude)

`artefacto/contabilidad.html` es una versión del programa que funciona como artefacto de Claude
(https://claude.ai/artifact/QS67HRARtFdqVpfFghd92y): se abre desde cualquier navegador con la cuenta de Claude y
guarda los datos en el artefacto. Incluye empresas, plan de cuentas, asientos con correlativo anual, Libro Diario,
Libro Mayor, Balance de 8 columnas, Estado de Resultados y Balance General, con descarga en CSV. Los cálculos son
los mismos del programa local.

Para llevar una empresa: en este programa, **Respaldos → Descargar para la versión en línea** genera un `.json`;
en el artefacto, **Empresas e importación** lo importa después de mostrar un resumen. Los datos de ambas versiones
son independientes: lo que se registra en una no aparece en la otra.

## Activo fijo, personal y renta (por ahora solo en la versión en línea)

Estos módulos están en el artefacto y todavía no en el programa de escritorio.

**Activo fijo** (menú Gestión): ficha de cada bien (costo, valor residual, categoría y vida útil, con depreciación
acelerada opcional), depreciación lineal por meses desde el mes de adquisición, y asiento mensual propuesto
(Depreciación del ejercicio / Depreciación acumulada) que se revisa antes de guardar. El **Libro de activo fijo**
muestra el ejercicio por bien, los bienes dados de baja y la **conciliación** de costo y depreciación acumulada contra
las cuentas contables. Las vidas útiles de la lista son de referencia (Resolución Exenta SII N° 43 de 2002): verifica
cada bien.

**Personal y remuneraciones** (menú Gestión):
- *Trabajadores y contratos*: ficha con los datos del art. 10 del Código del Trabajo y **contrato de trabajo en PDF**
  (indefinido, plazo fijo u obra o faena), con la jornada de 42 horas vigente desde el 26 de abril de 2026.
- *Liquidaciones*: sueldo proporcional a los días, horas extra, gratificación legal (25 % con tope de 4,75 ingresos
  mínimos al año), colación y movilización, AFP, salud (Fonasa o isapre en UF), seguro de cesantía, **impuesto único**
  con la UTM del mes, anticipos y otros descuentos. Se aplican los topes imponibles si se ingresa la UF. Cada
  liquidación se exporta a PDF y Excel.
- *Libro de remuneraciones* del mes con el resumen de cotizaciones (AFP por administradora, salud, cesantía, SIS,
  aporte adicional del empleador y mutual) para declarar en Previred. «Contabilizar remuneraciones» propone el
  asiento completo.
- *Vacaciones*: feriado anual (15 días hábiles más feriado progresivo, art. 68), días devengados, tomados y saldo por trabajador, con valor estimado.
- *Finiquitos*: cálculo con indemnización por años de servicio (tope 11 años y 90 UF), aviso previo, vacaciones proporcionales y remuneración del mes; PDF del finiquito y de la carta de término, baja del trabajador y asiento contable.
- *Reforma de pensiones (Ley 21.735)*: cotización adicional del empleador con su calendario (1 % desde agosto de 2025, 3,5 % desde agosto de 2026, hasta 8,5 % en 2033); desde agosto de 2026 incluye el SIS. La liquidación muestra los aportes del empleador (reforma, SIS, cesantía, mutual con SANNA, trabajo pesado) y el costo total para la empresa.
- *Más haberes y descuentos*: asignación familiar por tramo y cargas, comisiones y semana corrida, haberes y descuentos fijos (pensión de alimentos, cuota sindical, créditos), APV régimen A o B, trabajo pesado, y planilla de apoyo para Previred en CSV.
- *Parámetros*: ingreso mínimo, topes, SIS y cotización adicional del empleador, y tasa de la mutual. Los valores
  vienen de fuentes públicas y son referenciales: confírmalos con Previred y la Superintendencia de Pensiones, y
  regístralos aquí cuando cambien.

**Renta anual y declaraciones juradas** (menú Tributario):
- *Renta anual (F22)*, en tres pestañas:
  - **Renta líquida imponible**: parte del resultado contable y aplica ajustes automáticos (impuesto de primera categoría y multas contabilizados, depreciación contable y tributaria según las fichas de activo fijo, corrección monetaria del capital propio en el 14 A) y, en Pro Pyme, la **conversión a base de caja** con la variación de las cuentas por cobrar, por pagar, anticipos y existencias. Admite ajustes manuales, **pérdida tributaria de años anteriores reajustada con la VIPC**, créditos (PPM y otros), tasa por régimen (Pro Pyme general 12,5 % en 2025 a 2027, transparente y 14 A) y atribución a propietarios.
  - **Capital propio tributario**: activos que son inversión efectiva a valor tributario menos el pasivo exigible (art. 41 N° 1 LIR), con el tratamiento y el ajuste de cada cuenta, el ajuste del activo fijo según las fichas, el CPT inicial reajustado y su variación.
  - **Registros de rentas empresariales**: RAI, REX y SAC (y DDAN en el 14 A), capital aportado, retiros con su orden de imputación (RAI, DDAN y REX) y arrastre de los saldos finales al año siguiente.
  Cada pestaña se exporta a PDF, Excel y CSV. Todo es un borrador referencial: compáralo con la propuesta del SII y con los recuadros del F22 antes de declarar.
- *Declaraciones juradas*: planillas de apoyo para la **DJ 1887** (sueldos de trabajadores, finiquitos y sueldo empresarial) y la
  **DJ 1879** (retenciones de honorarios), con certificados por persona. No reemplazan el formulario del SII.

Las cuentas que usan estos módulos se configuran en **Tributario → Cuentas tributarias**.

Lo que falta por hacer, con su prioridad, está en [PENDIENTES.md](PENDIENTES.md).

## Versiones del artefacto

El número de versión aparece al pie del menú lateral y se define en `VERSION` dentro de `artefacto/contabilidad.html`.

- **1.10.0**: importador de RCV desde Excel o planillas de texto (varias hojas, vista previa, reparación de textos, notas de crédito, cuadre con la planilla y elección del criterio para combustibles). Ver PENDIENTES.md.
- **1.11.0**: el importador de RCV lee también el CSV del SII y el resumen de ventas (con reparación de textos) y se pueden crear las fichas de activo fijo desde las compras marcadas.
- **1.12.0**: ideas del programa de contabilidad simplificada del dueño. Cálculo de IVA, retención de honorarios, total y base en cada movimiento del libro de caja (solo la factura, nota de crédito o débito y DIN dan crédito fiscal; boleta de compra y gasto rechazado), nuevas categorías (existencias, intereses, leyes sociales, gasto rechazado, venta de activo fijo…), tasa de PPM vigente sugerida por régimen y año, meses cerrados que bloquean movimientos, aviso de registro atrasado, RUT emisor y cierres mensuales C10 a C15 en el libro de caja, y doble registro devengado y percibido en el libro de ingresos y egresos. No modifica datos existentes.
- **1.12.1**: con las Resoluciones Ex. SII N° 14 y N° 31 leídas, el libro de caja explica quién lo lleva, que debe estar al día y las sanciones, y el Revisor avisa si un régimen Pro Pyme transparente (14 D N° 8) usa gastos rechazados del art. 21, que no le aplica.
- **1.13.0**: libros de la contabilidad simplificada según los Anexos 2, 4, 2.1 y 4.1 de las Res. Ex. SII N° 14 y N° 31. Libro de caja con C1 a C9 (el saldo inicial es el registro 1) y cierres C10 a C15; resumen diario de caja por día y tipo de operación; libro de ingresos y egresos con sección A de ingresos y B de egresos, correlativos, sumatoria mensual, marca X de entidades relacionadas y resumen diario. Los préstamos, aportes, retiros e impuestos van solo al libro de caja.
- **1.13.1**: el Excel del libro de caja, del libro de ingresos y egresos y de sus resúmenes diarios sale con la disposición de las planillas oficiales del SII (Anexos 3, 1, 3.1 y 1.1 de las Res. 14 y 31): título, período, RUT, razón social, registro de operaciones con la fila de códigos, saldos y totales con los cierres mensuales. Las columnas del libro de caja quedan en el orden C1 a C9.
- **1.13.2**: el Revisor ya no avisa por una tasa de PPM de 1 % (la tasa inicial que muchas empresas pagan según su F29) y aclara que la tasa que vale es la del F29 de cada empresa.
- **1.14.0**: libro de caja de la contabilidad simplificada como lo lleva el contador. «Pago de F29» registra una línea por concepto (IVA, PPM, retención de honorarios, impuesto único); solo la retención afecta la base. Importación del **resumen mensual del RCV** (una línea por tipo de documento, a fin de mes) en vez de un movimiento por documento, sin mezclarse con la importación uno a uno. Las boletas de honorarios se importan por su líquido. La compra importada incluye los otros impuestos no recuperables en la base. Nuevos tipos de documento: boleta exenta, comprobante de pago, Formulario 29 y resúmenes del Registro de Compras y Ventas.
- **1.15.0**: pestaña «Control anual» del libro de caja con tres informes que se exportan a PDF, Excel y CSV: resultados tributarios por mes y categoría (con el resumen para el F22, el capital propio tributario simplificado y los datos de la DJ 1947 en el régimen transparente), flujo de caja por categoría (el saldo final coincide con el del libro) y PPM pagados por mes del F29. Nueva categoría de multas.
- **1.16.0**: importador de libros de caja en Excel (una hoja por mes, como los lleva el contador) en la pestaña Importar. Antes de importar revisa que cada hoja cuadre (totales contra sus filas, saldo inicial contra el saldo final del mes anterior y del año anterior, correlativos y fechas), propone la categoría de cada movimiento según el documento y la glosa, reconoce el pago del F29 en líneas, bloquea el libro de otro RUT y no repite lo ya importado.
- **1.17.0**: remuneraciones con reglas del programa de remuneraciones del dueño. Trabajadores pensionados (sin AFP, SIS ni seguro de cesantía), mayores de 65 años (sin la parte del SIS), seguro de cesantía con 11 años o más de servicio (trabajador 0 %, empleador 0,8 %), horas extra al 100 % en las novedades del mes y avisos en la liquidación (ingreso mínimo proporcional a la jornada y descuentos voluntarios sobre el 45 %). Verificado contra el otro programa con casos de septiembre de 2026: coinciden al peso.
- **1.18.0**: finiquito con las reglas del programa de remuneraciones. Causales nuevas (desahucio art. 161 inc. 2, caso fortuito art. 159 N° 6, liquidación concursal art. 163 bis), recargo del art. 168 (30, 50, 80 o 100 %) sobre la indemnización, imputación del aporte del empleador al seguro de cesantía en la causal de necesidades de la empresa, feriado proporcional con conversión exacta de días hábiles a corridos (sábado inhábil, feriados 2025–2027, contados desde el día siguiente al término) sobre una base sin colación ni movilización, tope de 11 años solo para contratos desde el 14-08-1981 y antigüedad calculada por meses exactos. Los finiquitos ya guardados no se modifican.
- **1.19.0**: archivos de Previred y LRE como borrador. En «Libro y Previred» hay dos botones nuevos: el archivo de Previred de largo variable con 105 campos (TXT) y el CSV del Libro de Remuneraciones Electrónico de la Dirección del Trabajo, con la misma estructura del programa de remuneraciones del dueño. Una revisión previa lista lo que falta (sexo del trabajador, región y comuna, mutual, isapre no reconocida, RUT inválido). Se agregaron el sexo en la ficha del trabajador y la CCAF, región y comuna en los datos de la mutual. Verificado contra el otro programa: los archivos coinciden campo a campo, salvo el prorrateo de topes por días (diferencia pendiente). No están validados con los portales: súbelos primero a la validación de Previred y de Mi DT.
- **1.20.0**: vacaciones con feriados. El feriado devengado se calcula como en el programa de remuneraciones: 15 días hábiles por año completo, el feriado progresivo de cada año (un día por cada 3 años sobre 10, con hasta 10 años previos) y la fracción del año en curso. Los períodos registrados muestran el último día de vacaciones y la fecha de reintegro, saltando sábados, domingos y feriados. El valor estimado usa los días corridos exactos y excluye colación y movilización. Nuevo calendario de feriados editable (viene 2025–2027): agrega los de otros años o los decretados, y se usa también en el finiquito. Los días tomados ya registrados no cambian; el saldo puede variar levemente porque ahora el progresivo se aplica año por año.
- **1.21.0**: diferencias con el programa de remuneraciones resueltas. (6) Con menos de 30 días trabajados en el mes, los topes imponibles de AFP/salud y de cesantía se prorratean por los días (por ejemplo, ingreso a mitad de mes), lo que cambia las cotizaciones de sueldos altos en esos meses; el archivo de Previred y el LRE ya coinciden con el otro programa sin diferencias. (4) Se mantiene que la cotización adicional de trabajo pesado rebaja la base del impuesto único, por ser una cotización previsional obligatoria del trabajador. (5) Se mantiene que el tramo de la asignación familiar usa la remuneración imponible más los haberes no imponibles.
- **1.22.0**: F29 de empresas con contabilidad simplificada. La tasa de PPM ya no depende de «Cuentas tributarias» (que esas empresas no tienen): se ingresa en el propio borrador del F29, por mes (con botón para guardarla como tasa habitual de la empresa), y también en «Datos de la empresa». Sin RCV, la base del PPM (código 563) se toma de los ingresos del libro de caja del mes, netos de IVA; con la tasa de 1 % reproduce el PPM que pagó Alimentos Andrea. Los avisos del revisor y del F29 apuntan ahora a esos lugares.
- **1.23.0**: meses con poco o nada de movimiento (cualquier tipo de contabilidad). En el RCV, un panel «Situación del mes»: marcar «Sin ventas» o «Sin compras» (el F29 deja de avisar que faltan documentos) y elegir por mes si el IVA de las compras es crédito fiscal o gasto. Con «gasto», la centralización suma el IVA al costo y no usa la cuenta de crédito fiscal, el F29 lo muestra como compra sin derecho a crédito y los movimientos nuevos del libro de caja lo incluyen en la base. El borrador del F29 muestra solo las líneas con valor cuando el mes no tiene operaciones con IVA (botón para ver todas), y trae un campo «Base PPM» para corregir los ingresos del mes; sin RCV la base sale de las cuentas de ventas de la contabilidad completa o del libro de caja. Las boletas exentas del mes se ingresan a mano en el formulario de resumen (tipo 41). Se corrigió además que el borrador guardado recalculaba con la tasa de la empresa en vez de la guardada.
- **1.24.0**: libro de caja más ágil. Abre en el mes en curso (con flechas ◀ ▶ y el selector para consultar otro mes o todo el año). «Nuevo movimiento», «Pago de F29» y «Saldo inicial» se despliegan con botones y se cierran al guardar. Cada línea se edita en su lugar (fecha, glosa, tipo, monto, base, categoría y datos del documento) y al pie de la tabla hay una línea de captura rápida (fecha, glosa, tipo, monto y base; Enter agrega). El PDF, Excel y CSV del libro salen por rango de meses (mes inicial y final), con su total del período y cierre de cada mes. Editar el monto de una línea importada quita su desglose de neto e IVA; la línea conserva su referencia, así que no se duplica al volver a importar.
- **1.25.0**: al consultar un mes del libro de caja, el panel pregunta si los saldos de las tarjetas son solo del mes (con el saldo de cierre del mes anterior como saldo inicial) o acumulados de enero al mes consultado (con el saldo inicial del año). La tabla siempre muestra solo el mes; el saldo final es el mismo en ambos casos.
- **1.26.0**: libro de caja igual al modelo del contador. En pantalla cada mes se ve como una hoja: línea 1 con el saldo inicial (folio de la hoja anterior, «Libro de Caja» del mes previo, resultado acumulado como base), todas las columnas de detalle (N° correlativo, tipo de operación, N° de documento, tipo, RUT emisor, fecha, glosa, monto con los egresos en negativo y monto que afecta la base) y la tabla «Saldos y totales» al pie; las líneas se editan y se agregan con todas sus columnas. El PDF del libro sale idéntico: hoja apaisada por mes con folio, encabezado del contribuyente, saldos y totales y firmas del representante legal y del contador. El resultado neto sale positivo cuando los ingresos superan a los egresos, como en el modelo. Los folios impresos se recuerdan por mes y se sugiere el siguiente. Al generar el PDF el sistema pregunta si se agregan al final, sin folio, el control de resultados, el flujo de caja y los PPM pagados (también se imprimen por separado). Los PPM pagados quedan con la corrección monetaria pendiente. Se corrige además la lectura del período del F29 cuando la glosa no trae el año, el pie «Contabilidad simplificada» de los PDF y el tamaño de letra de los informes de 12 columnas.
- **1.27.0**: el control de resultados tributarios se ve y se imprime como la planilla del contador: «Resultados para el Formulario 22 de la empresa» a la izquierda y «Capital propio tributario simplificado» a la derecha, con los datos de la DJ 1947 (régimen transparente) y un recuadro de observaciones en el PDF. Todo el informe cabe en una hoja apaisada, y en pantalla la tabla mensual es más compacta. El PPM pagado acumulado para la DJ 1947 cuenta los F29 del año comercial (período enero a diciembre), no por fecha de pago. El Excel y el CSV mantienen las filas en secuencia.
- **1.28.0**: el PPM del año comercial se determina por el período del F29 y no por la fecha de pago ni por el borrador del F29. Cuentan los F29 de enero a diciembre del año consultado, se paguen cuando se paguen (el de diciembre se paga en enero del año siguiente y entra al año consultado; el de diciembre del año anterior, pagado en enero, no cuenta). Cada pago de F29 del libro de caja lleva su período: las importaciones lo leen de la glosa (si no trae año, lo deduce del mes de pago) y al registrar o editar una línea con la categoría «Pago de impuestos» se indican el período y el concepto del F29 (IVA, PPM, retención, impuesto único). El control de PPM muestra cada período con su fecha de pago y marca los pagos desfasados; los pagos sin período se avisan en el informe y en el revisor y no se consideran. La DJ 1947 y el crédito por PPM de la renta anual de las empresas simplificadas usan este mismo cálculo. Se quitó del control el PPM del borrador del F29.
- **1.29.0**: contabilidad al día. Cada empresa tiene su fecha de inicio de actividades (en Datos de la empresa y al crearla) y se elige desde cuándo se pone la contabilidad al día: el año en curso (para la operación renta del año siguiente, lo normal) o el inicio de actividades (información histórica); nunca se avisa de meses anteriores al inicio de actividades. El sistema da un solo aviso en el revisor de datos con los meses cerrados sin contabilizar (sin movimientos en el libro de caja, o sin asientos en contabilidad completa) y una columna «Meses sin contabilizar» en el panel de clientes. Un mes sin movimientos se marca con un botón: en el libro de caja el saldo pasa al mes siguiente (el PDF muestra la hoja con el saldo inicial y sin filas), y en el libro diario aparece «Mes sin movimientos contables», también en el PDF. No hay marca para el mes en curso. La marca no impide agregar movimientos después: un mes con movimientos cuenta como contabilizado.
- **1.30.0**: apariencia más cómoda para la vista. Seis temas claros nuevos de bajo brillo (Menta suave, Cielo, Lavanda, Durazno, Niebla y Marfil tenue) con contraste de texto sobre 12:1 y tres estilos predeterminados que los combinan (Suave a la vista, Confort cálido y Cielo claro). Nueva sección «Confort visual» con brillo (70 a 100 %), tono cálido (0 a 50 %) y la opción de calentar más el color de 19:00 a 07:00; funciona como un velo sobre la pantalla y no cambia los datos ni los PDF o Excel. Nueva sección «Resaltar lo importante» (sin resaltar, suave o marcado): destaca totales, saldos, cifras negativas, avisos y las tarjetas clave (saldo de caja, base imponible, resultado de caja). Todo se guarda en este navegador.
- **1.60.0**: mejor presentación del Registro de Compras y Ventas impreso por rango de meses. Cada mes parte con una franja de color (mes, cantidad de compras y de ventas) y, si se elige, en hoja nueva; los totales llevan la etiqueta fundida en una sola celda; el tipo de documento se escribe con su nombre («33 · Factura», «61 · N. crédito»); los títulos de las columnas de montos quedan alineados a la derecha; el resumen final separa compras y ventas por mes con sus totales. Las mismas mejoras valen para PDF y Excel (franjas, celdas unidas y saltos de página), y el panel pregunta si cada mes va en hoja nueva.
- **2.16.0**: **«Cierre del mes»** (Registro, y Tributario en simplificada): una lista de pasos del mes elegido, en el orden de trabajo, con una barra de avance, el «Siguiente paso» destacado y un botón en cada paso pendiente que lleva a la pestaña y al mes correctos. Pasos: RCV de compras y de ventas cargado y aceptado; centralización de compras y ventas; asientos del mes (cobros, pagos, IVA, corrección monetaria, PPM y costo de ventas, con la lista de lo que falta); depreciación, remuneraciones y Previred pagado si la empresa tiene activos o personal; borrador del F29 guardado; si el F29 cuadra con la contabilidad (con la diferencia a la vista); F29 declarado con su folio; F29 pagado (con el vencimiento y «vencido» si pasó); y mes cerrado. En contabilidad simplificada reemplaza la centralización y los asientos por «RCV llevado al libro de caja». Probado con los datos de Arellano: octubre y noviembre muestran lo que realmente falta.
- **2.15.0**: **Registro → «Asientos del mes»** (contabilidad completa). Propone, con los saldos de la contabilidad al último día del mes elegido, los asientos que se repiten cada mes: cobro de clientes, pago a proveedores, corrección monetaria del remanente de IVA (con la UTM del mes y la del siguiente, como el SII; si falta alguna se pide ahí mismo), ajustes del IVA crédito y débito, provisión de PPM (tasa del borrador del mes, de la empresa o del último borrador guardado) y costo de ventas. Cada fila trae su monto editable, se puede desmarcar, abrir en el editor o crear todos los marcados de una vez; lo ya hecho en el mes aparece como «ya registrado» y depreciación y remuneraciones llevan a su módulo. Cobros y pagos suponen que todo lo centralizado se cobró y pagó, y el costo de ventas que todo lo comprado se consumió: se ajusta el monto si no es así. Nuevas cuentas tributarias (grupo «Asientos del mes»): banco de cobros y pagos, costo de ventas, PPM (activo) y corrección monetaria del remanente; se sugieren por nombre y no se crea ninguna cuenta. Probado con los datos de Arellano: reproduce al peso los asientos de noviembre.
- **2.14.0**: **pago del F29 en contabilidad completa con asiento propuesto.** En Borrador F29 → «Declaración y pago» aparece «Registrar el pago del F29»: con la fecha de pago y los intereses y multas (si pagaste atrasado) se abre el asiento ya armado para revisarlo antes de guardar: carga PPM por pagar (cód. 62), retención de honorarios (151) e impuesto único (48), trata el IVA según el estado del mes (si el débito y el crédito siguen en sus cuentas, los cancela y lleva la diferencia al remanente; si los ajustes de fin de mes ya lo pasaron al remanente, lo deja en cero) y abona el banco; la glosa lleva el folio. Al guardar, el F29 queda marcado como pagado con su asiento y se vuelve a la pantalla. Nuevas cuentas tributarias (Borrador del F29): «PPM por pagar», «Multas e intereses fiscales» y «Banco del pago»; se sugieren por nombre y no se crea ninguna cuenta. El pago de Previred ya existía y no cambia; en simplificada sigue yendo al libro de caja.
- **2.13.0**: más módulos ordenados como el RCV. **Borrador F29** pasa a tres subpestañas: **Borrador** (cálculo, con el estado del F29 y su folio a la vista), **Declaración y pago** (nueva: marcar declarado, fecha, folio, observaciones y pago en el libro de caja del mes elegido, con sus totales, sin pasar por el historial) e **Historial**. **Asientos** suma el filtro por **tipo** (centralización, cobros y pagos, IVA/PPM/F29, remuneraciones y Previred, costo y depreciación, apertura y cierre, manuales) con la cantidad de cada uno, y la opción **Agrupar por mes** con título, cantidad y total de cada mes. Personal y remuneraciones ya estaba en pestañas y no cambia. Los textos de ayuda del RCV y del F29 apuntan a las pestañas nuevas. No cambia ningún cálculo ni dato.
- **2.12.0**: el Registro de Compras y Ventas (Tributario) se ordena en **seis subpestañas**: **Resumen** (lista de cierre del mes con enlaces a lo que falta, aviso de documentos cuyo total del RCV no es neto + IVA + otros impuestos, y la situación del mes), **Cargar** (importar CSV o Excel, estado de las cargas y aceptación por libro o de varios meses), **Compras**, **Ventas** (tablas, agregar documento, aceptar la carga y eliminar marcados), **Reportes** (descargar el mes e imprimir por rango de meses) e **Historial** (sin cambios). Las pestañas de compras y ventas muestran la cantidad de documentos y un punto si hay pendientes de centralizar o aceptar. Solo se reubica la pantalla: no cambia ningún cálculo, asiento ni dato. Al cambiar de subpestaña se limpia la selección de documentos marcados.
- **2.11.1**: si alguna alternativa de distribución cae en sábado o domingo, el contrato agrega que el empleador respetará el descanso semanal y los días festivos (arts. 35 y 38 del Código del Trabajo).
- **2.11.0**: el horario por día admite hasta **6 alternativas de distribución** (art. 40 bis C), con una advertencia cuando hay más de 2 (la Dirección del Trabajo señala que muchas alternativas restan certeza). Si cada alternativa es de un solo día, el contrato las muestra en **una sola tabla** (Alternativa, Día, Ingreso, Salida, Colación, Horas), en vez de una tabla por alternativa.
- **2.10.2**: en los PDF de contratos y otros documentos, las firmas ya no quedan solas en una hoja: si no caben tras el texto, la última cláusula pasa a la hoja de las firmas.
- **2.10.1**: gratificación. La opción «Sin gratificación mensual (solo si hay utilidades)» deja en el contrato que no se pacta una gratificación mensual garantizada, pero que, si al cierre del ejercicio el empleador obtiene utilidades líquidas, el trabajador tiene derecho a la gratificación legal (arts. 46 y siguientes), proporcional al tiempo trabajado (art. 52), pagadera una vez determinada la utilidad. No fija el sistema (30 % de las utilidades del art. 47 o 25 % con tope del art. 50), para que el empleador lo elija cada año.
- **2.10.0**: el horario por día admite la **hora de inicio de la colación** (por ejemplo, de 13:00 a 14:00). El texto de la distribución y la tabla del contrato la muestran; se valida que la colación quede dentro del turno y tenga duración. Sin esa hora, el contrato dice solo los minutos, como antes.
- **2.9.1**: en el PDF del contrato, el título de cada alternativa reserva solo el espacio de su propia tabla (antes dejaba media hoja en blanco cuando la tabla era corta).
- **2.9.0**: **alternativas de distribución de la jornada parcial (art. 40 bis C).** Si en un contrato part time no se pueden fijar los días exactos, la ley no permite dejarlos «a disposición del empleador» (art. 10 N° 5: el contrato debe decir la duración y la distribución de la jornada; la Dirección del Trabajo exige certeza). Lo que sí permite es pactar alternativas de distribución de la misma jornada, y que el empleador elija una con una semana de aviso por escrito. En la ficha del trabajador se pueden agregar hasta dos alternativas (cada una con su tabla de ingreso y salida) además del horario principal, solo en jornada parcial (hasta 30 horas semanales); cada alternativa debe sumar la jornada pactada. El contrato las incluye como «Alternativa 1, 2 y 3», cita el artículo 40 bis C, exige el aviso escrito con una semana de antelación y fija la alternativa 1 mientras no se comunique otra. El formulario explica la regla. En el PDF, el título de cada alternativa queda junto a su tabla.
- **2.8.0**: **jornada parcial y sueldo mínimo según la normativa vigente.** La jornada parcial es la de hasta 30 horas semanales (art. 40 bis; ya no son «dos tercios»), sin un mínimo de horas. El sueldo base mínimo es proporcional solo en jornada parcial (ingreso mínimo × horas ÷ jornada máxima legal: 44 horas desde el 26-04-2024, 42 desde el 26-04-2026, 40 desde el 26-04-2028); entre 31 horas y el máximo legal corresponde el ingreso mínimo completo (Dirección del Trabajo, dictamen 827/48 de 2025 y consulta actualizada al 28-04-2026). Antes la app prorrateaba también las jornadas de 31 a 41 horas. En la ficha del trabajador, bajo el sueldo base: el mínimo legal para la jornada, el valor hora (sueldo × 7 ÷ (30 × horas), como el reglamento 969), un campo de valor hora que recalcula el sueldo base y el botón «Usar el sueldo mínimo para esta jornada». La liquidación avisa con la regla correcta; al guardar se avisa si la jornada supera el máximo legal. El contrato de jornada parcial cita los artículos 40 bis y siguientes (jornada diaria continua, colación de media hora a una hora); el certificado dice la jornada; en el horario, la colación debe ser de al menos 30 minutos y, en jornada parcial, de hasta una hora.
- **2.7.0**: **horario por día en el contrato**. En la ficha del trabajador hay una tabla de ingreso, salida y colación (en minutos, no imputable) para cada día de la semana; muestra las horas por día y el total semanal, avisa si no coincide con la jornada y arma sola el texto de la distribución. Un botón sugiere el horario según la jornada semanal (de lunes a viernes desde las 09:00; con una hora de colación solo si la jornada diaria supera 5 horas). El contrato incluye la tabla en la cláusula de jornada, en el PDF y en la vista previa. Al guardar se valida: máximo 6 días, salida posterior al ingreso, hasta 10 horas diarias y suma igual a la jornada. El formato **Moderno** pasa a ser el predeterminado de los PDF de documentos.
- **2.6.6**: los PDF de contrato, anexo, certificado, finiquito y cartas salen con los párrafos **justificados** (la última línea de cada párrafo queda a la izquierda), número de página y firmas ordenadas. Hay tres formatos a elegir en la pantalla del contrato (se recuerda en el navegador): «Clásico» (Times), «Moderno» (encabezado con la empresa en cada hoja, tipografía sin serifa y cada cláusula con su título en línea aparte) y «Con cuadro resumen» (ficha con los datos clave antes del texto, solo en el contrato). La vista previa del contrato también va justificada. Se corrigió el doble punto cuando las funciones del cargo ya terminaban con punto.
- **2.6.5**: revisión del contrato de trabajo. (1) En el PDF de contratos, certificados, anexos y finiquitos, las líneas del bloque de firmas se parten al ancho de su columna: con un nombre de empresa largo ya no se montan sobre la firma del lado. (2) La distribución de jornada sugerida lleva la hora de colación solo si la jornada diaria supera 5 horas (artículo 34 del Código del Trabajo: la colación corresponde cuando la jornada se divide en dos partes); en jornadas cortas, como 9 horas semanales, sugiere jornada continua. (3) En contratos a plazo fijo o por obra, la cláusula de previsión dice que la cotización del seguro de cesantía es de cargo del empleador, en vez de decir que el trabajador «cotizará».
- **2.6.4**: el borrador del F29 compara el IVA débito y el crédito con los asientos que centralizaron los documentos del período, no con todo el movimiento del mes calendario. Así, los pagos de F29 de meses anteriores hechos en ese mes (por declaraciones atrasadas) o un ajuste de remanente ya no generan una alerta falsa. Si los documentos del período no están centralizados, se sigue comparando con el movimiento del mes.
- **2.6.3**: nueva cuenta tributaria opcional «Compras: IVA no recuperable» (Tributario → Cuentas tributarias). Si se configura, la centralización de compras lleva el IVA no recuperable del RCV a esa cuenta, aparte del neto, para dar más detalle al asiento (sigue siendo parte del costo). Sin configurar, todo funciona como antes; en las compras de activo fijo ese IVA sigue formando parte del bien.
- **2.6.2**: nuevo estilo «CreandoGestión» en Apariencia (también como tema, color de acento y tipografía Helvetica): fondo blanco, texto negro, barra ámbar bajo el menú y los títulos, encabezados de tabla negros con letra blanca, filas de sección en crema, totales en ámbar y botones ámbar con texto oscuro, igual que las cotizaciones en PDF. Los textos de color usan un ámbar oscuro para que se lean bien sobre blanco.
- **2.6.1**: el cotizador tiene logo (se carga en «Tarifario y datos», se reduce a un tamaño liviano y se guarda con el tarifario) y un PDF propio armado con jsPDF y AutoTable: logo y datos del prestador arriba, número y fechas, cliente, detalle agrupado en mensual, único y anual con descuento, cuadro de totales con el total del primer año, qué incluye cada plan, observaciones, condiciones, firma del prestador y aceptación del cliente, y pie con numeración de páginas. Funciona sin empresa seleccionada.
- **2.6.0**: cotizador de servicios, propio del contador y sin depender de una empresa (menú «Comercial»). En «Tarifario y datos» se guardan los datos del prestador (salen en el encabezado del PDF), el valor de la UF, la vigencia, la modalidad de pago anual, los planes mensuales, los adicionales, los servicios únicos y anuales y las condiciones, con precios iniciales sugeridos. En «Cotizaciones» se arma cada cotización (cliente, detalle con cantidades y precios editables, descuento, pago mensual o anual anticipado, IVA exento o afecto, notas), con total en UF y en pesos, número correlativo COT-AAAA-NNN, estados (borrador, enviada, aceptada, rechazada, con aviso de vencida), duplicar, filtros por estado y año, ingreso mensual de las aceptadas y PDF listo para enviar. Las cotizaciones guardadas conservan los valores con que se hicieron. El tarifario y las cotizaciones tienen su propio respaldo en JSON.
- **2.5.5**: el historial de Previred tiene un filtro por año (Todos o un año), igual que los historiales de F29, honorarios y sueldos. Los botones PDF, Excel y CSV exportan solo el año elegido, y el nombre del CSV lleva el año.
- **2.5.4**: el historial de Previred (Recursos humanos → Borrador de Previred → pestaña Historial) tiene botones PDF, Excel y CSV. El informe lista los meses de más antiguo a más reciente con el total a pagar, el estado, la planilla, la fecha de declaración, la fecha de pago y el monto pagado, y un total al pie.
- **2.5.3**: el plan de cuentas base que usan las empresas nuevas queda ordenado de lo más líquido a lo menos líquido y de lo más exigible a lo menos exigible: en el activo circulante, las existencias (Mercaderías) van después de los anticipos, el IVA crédito y el PPM; en el pasivo circulante, Proveedores y Préstamos bancarios van primero, luego las remuneraciones y cotizaciones, las retenciones y los impuestos. Las empresas ya creadas conservan sus códigos; sus cuentas se renumeran desde Plan de cuentas sin afectar asientos, saldos ni cuentas tributarias, que usan el identificador interno de la cuenta.
- **2.5.2**: las cuentas se ordenan por código de forma natural: cada tramo separado por punto se compara como número, por lo que Banco (1.1.20.1) aparece antes que Remanente IVA crédito fiscal (1.1.190.1) en el plan, el balance, el libro mayor y los informes. Antes se ordenaban como texto y el 190 quedaba antes que el 20.\n- **2.5.1**: los retiros de la contabilidad ya no cuentan el asiento que cierra la cuenta Retiros contra utilidades acumuladas al final del año, de modo que el total de retiros del año sigue coincidiendo con la renta y la DJ 1948.
- **2.5.0**: respaldo de todas las empresas a la vez, sin importar cuál esté seleccionada («Empresas e importación» › «Respaldo de todas las empresas»). Un solo archivo con cada empresa, sus 22 subcolecciones y la configuración compartida (UTM, parámetros previsionales y contador). Se descarga como .json o se guarda en Google Drive, comprimido (gzip) en la carpeta «Contabilidad Completa - Respaldos» y en partes de 520 KB si supera el límite de 1 MiB por llamada del conector. Tras la primera copia manual a Drive, se hace una copia automática semanal al abrir la app (se puede desactivar). La restauración, desde Drive o desde archivo, muestra las empresas del respaldo para marcar cuáles recuperar, avisa los asientos que no cuadran, reemplaza las que tienen el mismo RUT y agrega las demás; antes de reemplazar guarda una copia del estado actual (en Drive o descargada) y, si no puede, no restaura. Escribe primero los registros del respaldo y después borra los sobrantes, de modo que un corte a mitad de camino no deja la empresa vacía. Requiere el permiso de Google Drive (search_files, create_file, download_file_content).
- **2.4.0**: en el 14 D la pestaña Renta líquida imponible incluye una tabla de clasificación de ingresos y gastos (base de caja): cada cuenta de resultado muestra su monto devengado, el monto percibido o pagado (editable) y su tratamiento (normal, ingreso no renta o exento, o gasto rechazado). La renta líquida, el CPTS y el Borrador F22 usan esa misma clasificación; los valores por defecto reproducen el criterio anterior, de modo que las cifras no cambian hasta que se modifique una fila.
- **2.3.1**: en los regímenes Pro Pyme (14 D N° 3 y N° 8) la pestaña Capital propio tributario muestra solo el cálculo simplificado: se quita la tabla del balance con sus tratamientos y ajustes a valor tributario, que son propios del 14 A, y el informe PDF sale con las partidas del CPTS. La pérdida de arrastre se rotula a valor histórico.
- **2.3.0**: nueva pestaña «Operación renta» en Renta anual, con la información disponible para preparar el F22 del año tributario siguiente: saldos de partida tomados del F22 anterior (CPTS, capital, RAI, REX, SAC y pérdida), estado de las declaraciones del año anterior (F22, DJ 1887, 1879 y 1948), avance mes a mes (asientos, F29, compras y ventas aceptadas en el RCV, remuneraciones, Previred y depreciación), retiros del año y una lista de pendientes. Se exporta en PDF, Excel y CSV.
- **2.2.4**: el aviso de «falta la VIPC» ya no aparece en el régimen Pro Pyme (14 D), que no reajusta.
- **2.2.3**: se agregan los códigos 1380 y 1381 del recuadro 19 («otras partidas a agregar» y «a deducir»): dos campos en la pestaña Capital propio tributario simplificado que suman o restan al CPTS y salen en el Borrador F22.
- **2.2.2**: el capital aportado por una empresa que inicia actividades en el año se incorpora al CPTS y se informa en el código 1374 del recuadro 19, tomándolo del capital aportado inicial de Registros cuando la fecha de inicio de actividades de la empresa cae en el año comercial.
- **2.2.1**: se ajustan el CPTS y el RAI a los recuadros 18 y 19 del F22 AT2026. Las rentas exentas e ingresos no renta generados en el año (código 1377) suman al CPTS y se anotan solos en el REX. Las rentas percibidas de otras empresas van al código 1726 y se agrega el código 1591 al recuadro 19. El CPTS negativo ya no se recorta a cero: se informa en los códigos 1546 y 1719 y se resta en el RAI, como lo hace el formulario.
- **2.2.0**: se aplica la Circular N° 62 de 2020 del SII (Pro Pyme, art. 14 D N° 3 y N° 8). (1) En el 14 D los registros RAI, REX y SAC, el capital, los retiros y el CPTS se anotan a valor histórico: se quitan la VIPC y los reajustes de esos regímenes. (2) El reajuste del remanente de IVA se incorpora como ingreso, igual que el del PPM (ap. 1.5.1.3 e). (3) En el 14 D N° 8 la base incluye todos los ingresos, también los no renta y exentos, y las rentas de otras empresas con su crédito por IDPC (ap. 2.3). (4) El CPTS negativo no se considera para ningún efecto tributario (letra j). (5) Las rentas percibidas de otras empresas suman al CPTS en el 14 D N° 3. (6) El incentivo al ahorro se limita al 50 % de la base y a 5.000 UF. (7) El empresario individual con base hasta 1 UTA queda exento de IDPC (art. 40 N° 6).
- **2.1.0**: en los regímenes Pro Pyme (14 D N° 3 y N° 8) la pestaña Capital propio tributario determina el capital propio tributario simplificado: CPTS inicial + aportes − retiros + ingresos percibidos menos egresos pagados (sin gastos rechazados), con el balance solo como control y su diferencia. Ese valor alimenta el RAI, el recuadro 19 del F22 y el saldo inicial del año siguiente. En el régimen 14 A el capital propio sigue saliendo del balance.
- **2.0.2**: el régimen tributario de la empresa (al crearla y en Datos de la empresa) se elige en una lista desplegable: Pro Pyme general (14 D N° 3), Pro Pyme transparente (14 D N° 8) y régimen general semi integrado (14 A). Un texto antiguo distinto se conserva como opción.
- **2.0.1**: en Renta anual el régimen tributario ya no se elige: se toma de los datos de la empresa (Administración → Datos de la empresa) y se muestra solo de lectura.
- **2.0.0**: tres ordenamientos del módulo F22. (1) El Borrador F22 ya sirve en contabilidad simplificada: se arma con los ingresos percibidos y egresos pagados del libro de caja que afectan la base, por categoría (ventas, otros ingresos, compras y servicios, remuneraciones, honorarios, arriendos, activo fijo y otros), y avisa su origen. (2) El capital propio inicial y la pérdida de arrastre salen de una sola función para la renta y para el libro de caja, de modo que no se separan. (3) Los años anteriores al año comercial 2025 muestran una nota: el Borrador usa la estructura de códigos del F22 AT2026 y conviene compararla con el formulario de ese año.
- **1.99.0**: los ajustes manuales de la renta líquida (agregados y deducciones) ahora se trasladan al Borrador F22. Cada ajuste lleva su código del recuadro 17 (1431 agregados, 1588 y 1402 ingresos, 1424, 1428, 1427, 1418, 1415, 1419 y 1423 gastos, o «resta de ingresos» para los no renta y exentos), que se elige en la tabla o se sugiere según el concepto. La base del borrador y la de la pestaña Renta líquida ya no se separan por esta causa.
- **1.98.0**: la pérdida tributaria de años anteriores se imputa y se arrastra a valor histórico, sin reajustarla con la VIPC (código 1426 del F22, renta líquida y borrador).
- **1.97.0**: los retiros de los socios quedan enlazados con la DJ 1948. En Renta anual → Registros, «Traer retiros de la contabilidad» incorpora los movimientos de la cuenta Retiros (o «Retiros de socios» del libro de caja en las empresas simplificadas), repartidos entre los socios según su participación y sin duplicar; la pantalla compara el total contable con la lista y la renta avisa si difieren. La nueva pestaña «DJ 1948 · Retiros» de Declaraciones juradas agrupa por beneficiario con monto histórico y reajustado, imputación a RAI, DDAN y REX, retiros en exceso y crédito del IDPC, avisa de RUT faltantes y créditos sin confirmar, y exporta la planilla en PDF y CSV.
- **1.96.0**: un solo motor para la renta y el borrador del F22. El incentivo al ahorro (art. 14 letra E) y el reajuste del art. 72 son ahora un dato de la ficha de renta del año, y se ingresan tanto en la pestaña Renta líquida imponible como en el Borrador F22. La base afecta a IDPC y el impuesto descuentan el incentivo en ambas pestañas, así que los registros (SAC) y el borrador salen del mismo impuesto. La corrección monetaria del remanente de IVA y los ingresos no renta se deducen, y el reajuste del art. 72 se agrega, con el mismo criterio en los dos cálculos. El PPM incluye su reajuste en los dos lugares. Hay un solo «borrador» guardado por año (la ficha de renta); los datos de borradores anteriores del F22 se leen desde donde estaban. Los saldos del año anterior (CPT, capital, RAI, SAC y pérdida) salen primero del F22 declarado y, si no hay, del borrador guardado. La tasa del IDPC Pro Pyme por defecto es 10 % hasta 2023, 12,5 % en 2024 a 2027, 15 % en 2028 y 25 % desde 2029, según lo que muestran los F22 declarados. El borrador avisa si su base afecta difiere de la de la pestaña de renta, por ajustes manuales que no traslada a los códigos.
- **1.95.0**: en el Historial de F22 el formulario de registro ya no está siempre al final: se abre con el botón «Registrar el F22 del año…» o «Editar el F22 del año…» y se cierra al guardar o con Cancelar. Además se ordena por línea, como una tabla de tres columnas (dato, código y valor) agrupada por recuadros, en vez de campos sueltos.
- **1.94.0**: el Historial de F22 tiene un filtro «Mostrar»: todos los años o solo el año comercial elegido, en todos los recuadros de categoría a la vez.
- **1.93.0**: el Historial de F22 se ordena por categoría, cada una en su recuadro con una línea por año: Presentación y pago, Ingresos, egresos y base imponible, Impuesto y PPM, Capital propio tributario, Registro RAI, Registro SAC, y Retiros y capital aportado. Se acabó la tabla ancha con desplazamiento horizontal.
- **1.92.0**: la pestaña «F22 declarado» pasa a llamarse **Historial de F22**. Cada año es una línea con su folio, fecha de presentación, estado y fecha del pago, monto pagado y las cifras principales (ingresos, egresos, base, incentivo, IDPC, PPM, resultado, total a pagar, CPTS inicial y final, RAI, SAC, retiros y capital aportado). Al elegir un año se ve el detalle por línea con las glosas del formulario, y el formulario de registro suma el pago (fecha, monto y comprobante de la TGR) y más códigos de los recuadros 17 a 21. El historial responde solo a lo declarado y pagado; la comparación con los borradores queda en la pestaña Borrador F22.
- **1.91.0**: Renta anual → nueva pestaña «Información previa», antes del Borrador F22. Muestra, mes a mes y totalizado por año, lo que tiene el SII según lo cargado (registro de ventas y de compras, F29, DJ 1887, boletas de honorarios y Previred) contra lo que dicen los libros: ingresos del giro (con la fórmula con que el SII propone el código 1400 desde los F29), compras e IVA crédito, IVA y F29, PPM, remuneraciones, honorarios y activo fijo. Incluye la propuesta del SII para los códigos 1400, 1904, 1445 y 1426, los saldos iniciales desde el F22 del año anterior y filas de diferencia con ✓ cuando coinciden. Se exporta como informe.
- **1.90.0**: las tablas llevan rejilla visible, con líneas entre filas y entre columnas y un borde más grueso bajo el encabezado y alrededor del cuadro. El color se calcula a partir del color del texto de cada tema, así que contrasta con el fondo en cualquier tema o estilo, claro u oscuro. En Apariencia, «Líneas de tablas y bordes» (Sutiles o Marcados) regula la intensidad.
- **1.89.0**: en el Borrador F22, al lado de cada cifra sacada de la contabilidad hay tres columnas: «Declarado o por declarar» (se llena solo desde el F22 declarado del año, o se escribe a mano), «Diferencia» (contabilidad menos declarado) y «Comentarios» (texto libre por código). Todo se guarda con el borrador y sale en el informe exportado; no pasa por la bitácora.
- **1.88.0**: el Borrador F22 se presenta tal como el formulario del SII (año tributario 2026, Pro Pyme general): Datos de balance (recuadro 6), recuadros 17 (base imponible, con todas las líneas, glosas, códigos y signos), 18 (RAI), 19 (CPTS), 20 (registro de rentas empresariales con sus columnas RAI, REX y STUT), 21 (registro SAC con sus columnas) e Impuestos anuales a la renta (líneas 54, 53, 85, 109, 110, 112 a 115). Las multas van en el código 1422 y se agregan de vuelta en el 1431, y la pérdida de años anteriores en el 1426, como en el formulario. Las líneas sin cifra quedan en blanco.
- **1.87.0**: Renta anual → nueva pestaña «Borrador F22». Arma el formulario del F22 con los códigos calculados desde la contabilidad (ingresos percibidos y egresos pagados de la Pro Pyme general, base, incentivo al ahorro, impuesto, PPM, resultado y capital propio y registros), con la explicación de dónde sale cada cifra. El incentivo al ahorro (1432) y el reajuste del art. 72 (39) se ingresan a mano y se recalcula. Se guarda como borrador, se exporta como informe y, si hay un F22 declarado del mismo año, se compara código por código con sus diferencias.
- **1.86.0**: nueva presentación de la liquidación de sueldo en las copias verticales (una por hoja, dos por hoja y dos separadas), armada con tablas de la biblioteca jsPDF-AutoTable: encabezado con la empresa, datos del trabajador, resumen de asistencia del mes (días, ausencias, licencias, permisos, atrasos y horas extra), tablas de haberes y descuentos con sus totales, líquido destacado, datos de cálculo y firmas. Se adapta a hoja completa o media hoja. El formato de tira no cambia.
- **1.85.0**: en el Registro de compras y ventas aparece «Aceptar varios meses a la vez». Muestra cuántas cargas sin aceptar pasan toda la revisión del mes (documentos cargados, cuadre con la planilla y control aritmético del IVA y del total) y cuántas necesitan revisión, con el motivo; se puede acotar por rango de meses. Un botón acepta de una vez las que pasan, sin cambiar el tratamiento de los otros impuestos de la empresa; las que no pasan se aceptan una a una.
- **1.84.0**: control aritmético automático del RCV. Al revisar un mes, el sistema recalcula cada documento sin fiarse del total precargado (que a veces viene malo): el IVA debe ser el 19 % del neto y el total debe ser neto + exento + IVA + otros impuestos. Si el total del archivo no cuadra pero el neto y el IVA sí, el documento se registra con la suma correcta y no bloquea; si el IVA o la suma no cuadran, se bloquea la aceptación hasta revisarlo. En las alertas, los totales defectuosos con IVA correcto salen como información.
- **1.83.0**: en Declaraciones juradas → DJ 1887 se puede cargar la DJ declarada ante el SII (folio, leyes sociales y, por persona, el monto de cada mes y el impuesto) y el sistema la compara con las remuneraciones: por persona y por mes, con las diferencias, las personas que faltan en un lado o en otro y las leyes sociales.
- **1.82.0**: el Borrador de Previred se compara con la planilla realmente pagada: se carga por mes lo que muestra Previred (cotización, multas, intereses y reajustes y N° de planilla por institución, y opcionalmente cada trabajador) y el borrador muestra, por institución y por trabajador, el calculado contra lo pagado, con las diferencias y avisos.
- **1.81.0**: en Remuneraciones hay una pestaña **Borrador Previred**, como el borrador del F29: resumen del mes por institución (cada AFP, Fonasa o isapre, seguro de cesantía, mutual) con su detalle y el total a pagar, detalle por trabajador con los movimientos del mes (ingresos, términos, licencias, pensionados), revisiones (liquidaciones que faltan, cambios desde el último borrador, variación contra el mes anterior, plazo vencido, datos que faltan para el archivo), estado borrador o declarado con folio y fecha, estado del pago, exportación a PDF, Excel y CSV, el archivo borrador de Previred y un historial de los meses.
- **1.80.0**: las liquidaciones se pueden imprimir en el formato de «tira» angosta (4 × 11 pulgadas): datos de la empresa, el trabajador (cargo, centro de costo, fecha de contrato, cotización pactada, valor UF y tope imponible), el sueldo base completo con las licencias, ausencias y atrasos como descuentos a la vista, horas extra, haberes imponibles y no imponibles, descuentos, alcance líquido, anticipos y total a pagar con el monto en letras, la declaración de recibo y la firma. Original y copia lado a lado en una hoja carta, en hojas separadas, o solo el original. La ficha del trabajador tiene un centro de costo nuevo.
- **1.79.0**: la pestaña **Asistencia** es ahora una matriz con todos los trabajadores y los días del mes en una sola pantalla: se elige un pincel (ausencia, licencia médica, permiso sin goce, vacaciones o trabajado) y se marca con un clic o arrastrando el mouse o el dedo; las horas extra, atrasos y montos se escriben en la misma fila, con el resumen de días pagados al lado. Hay una acción para marcar un rango de días a todos a la vez (feriados, permisos colectivos), copiar los montos del mes anterior y limpiar el mes.
- **1.78.0**: en Remuneraciones hay una pestaña **Asistencia**: para cada trabajador y mes se marcan en un calendario los días de ausencia, licencia médica, permiso sin goce y vacaciones (con una herramienta para marcar rangos) y se anotan las horas extra y de atraso, comisiones, bonos, haberes no imponibles, anticipos y otros descuentos. No cambia la ficha; al calcular las liquidaciones del mes, esos datos se cargan solos.
- **1.77.0**: en «Libro y Previred» hay un apartado **Pago en Previred**: el detalle a pagar del mes por institución (AFP, salud, cesantía, SIS, mutual, etc.), y un botón que arma el asiento del pago (cotizaciones por pagar y multas e intereses contra banco) con la fecha y el folio de la planilla. El mes queda marcado como pagado y avisa si lo pagado difiere de lo que salen de las liquidaciones; si se elimina el asiento, se libera el registro.
- **1.76.1**: las copias de la liquidación de sueldo son verticales: dos copias (empleador y trabajador) lado a lado en una hoja carta apaisada, o una por hoja vertical, con los haberes y descuentos en columna.
- **1.76.0**: remuneraciones: la liquidación mensual registra días de ausencia, licencia médica, permisos sin goce y horas de atraso (los días pagados son los del mes menos esos días y los atrasos bajan el sueldo imponible); se pueden imprimir las liquidaciones del mes de una vez en PDF, con una o dos copias (empleador y trabajador) en la misma hoja o en hojas separadas, con un formato nuevo que incluye el monto en letras; y desde el contrato se genera el certificado de trabajo y un anexo de modificación (cargo, sueldo, jornada, plazo u otro cambio).
- **1.75.0**: en la ficha del trabajador, un pensionado puede marcar «cotiza la AFP de forma voluntaria»: la liquidación, el libro de remuneraciones y el archivo de Previred descuentan y declaran la AFP, sin SIS ni seguro de cesantía.
- **1.74.0**: en «Renta anual (F22)» hay una pestaña **F22 declarado**: guarda por año comercial el folio, la fecha de presentación y las cifras declaradas al SII (ingresos, egresos, base imponible, incentivo al ahorro, impuesto, PPM, capital propio y registros), las compara con el borrador calculado desde la contabilidad y se exporta a PDF, Excel y CSV. Va incluido en el respaldo.
- **1.73.0**: en «Datos de la empresa» hay un apartado de **socios o propietarios** (nombre, RUT, fecha de incorporación y % del capital y de las utilidades, con aviso si no suman 100 %), con botón para dejar a un representante legal en la ficha. Se incluye en el respaldo.
- **1.72.0**: bitácora por empresa. El botón «Bitácora» de la barra (con el número de pendientes) abre un panel lateral para anotar pendientes con vencimiento, características de la empresa, criterios acordados y notas, sin salir de la pantalla. Los pendientes pueden repetirse (cada mes, 3 meses, 6 meses o cada año): al marcarlos como hechos se crea el siguiente. Hay recordatorios habituales (patente, F29, Operación Renta, DJ 1887 y 1879). Al abrir una empresa aparece un aviso corto con lo vencido, lo que vence esta semana y las notas fijadas. También hay una pantalla completa (Administración → Bitácora) con búsqueda y exportación, y el Panel de clientes muestra los pendientes de cada empresa. Se guarda en empresas/{id}/bitacora, entra en los respaldos y no toca la contabilidad.
- **1.71.0**: el menú pasa a una barra superior fija: los grupos (Registro, Tributario, Gestión, Libros, Informes y Administración) son menús desplegables que no se mueven al desplazarse por la página, y el contenido usa todo el ancho. Con el mouse o el teclado (flechas y Esc); en el celular se pliega en un botón «Menú». En Apariencia se puede volver al menú lateral («Posición del menú»).
- **1.70.0**: el historial de borradores del F29 muestra el folio y la fecha de declaración (también en el PDF, Excel y CSV) y, en contabilidad simplificada, el estado del pago en el libro de caja; desde ahí, el botón «Registrar pago» de cada F29 declarado abre un panel con la fecha de pago (por defecto la de declaración) e intereses y multas, y deja el pago en el libro con el folio.
- **1.69.0**: en contabilidad simplificada, al marcar un F29 como declarado (con su folio y fecha) el programa ofrece registrar el pago en el libro de caja con esos datos (una línea por IVA, PPM, retención e impuesto único, y otra opcional por intereses y multas); no duplica pagos ya registrados. Un F29 con total a pagar $0 (remanente de crédito fiscal, mes sin ventas) se puede declarar sin pago: el programa lo indica, no ofrece registrar nada y el historial lo muestra como «declarado · sin pago».
- **1.68.0**: el Libro Mayor (pantalla, CSV y PDF) ya no muestra ninguna línea de «Saldo anterior»: solo los movimientos del libro diario del período y el saldo corrido.
- **1.67.0**: Libro Mayor (pantalla y PDF): cuando el período tiene un asiento de apertura que se hizo antes del primer movimiento de la cuenta, ya no se muestra el «Saldo anterior» del año pasado ni la línea «Apertura: el saldo anterior se reinicia», y las cuentas sin movimientos del período que la apertura deja en cero ya no aparecen (antes salían con saldo deudor del año anterior y totales en cero).
- **1.66.0**: al descargar cualquier archivo (PDF, Excel, CSV, planillas, respaldo) el programa pregunta el nombre; se propone el de siempre, se pueden quitar caracteres no válidos automáticamente y la extensión se mantiene. Enter descarga y Escape cancela.
- **1.65.0**: en el borrador del F29, los meses sin IVA en el RCV (actividad exenta) ya no comparan con las cuentas de IVA ni avisan «falta configurar la cuenta IVA débito/crédito».
- **1.64.0**: se puede crear una cuenta contable sin salir de donde se está: en el asiento (botón «+ Crear cuenta nueva» en la línea sin cuenta) y en Cuentas tributarias (opción «+ Crear cuenta nueva…» de cada lista). Se elige el grupo, el programa propone el siguiente código libre, y la cuenta queda asignada a esa línea o concepto. En Cuentas tributarias las demás selecciones sin guardar se conservan.
- **1.63.0**: en el RCV, junto a «Centralizar … pendientes», el botón «Vincular a un asiento ya hecho»: se elige un asiento del mes hecho a mano en el libro diario, el programa lo compara con el RCV (por cuenta, o por totales si falta alguna cuenta tributaria) y deja los documentos pendientes como centralizados en ese asiento, sin crear otro. Si el asiento se elimina, los documentos vuelven a quedar pendientes.
- **1.62.0**: el borrador del F29 se puede editar valor por valor («Editar valores del F29»): cada línea pasa a ser una celda editable, los totales se recalculan con lo escrito, las celdas editadas se marcan y se guardan con el borrador (vaciar una celda vuelve al cálculo automático; «Quitar valores editados» las restablece). Además, la base del PPM tomada de la contabilidad (mes sin RCV) ya no se duplica cuando las cuentas de ventas netas y exentas son la misma (antes Escuela de Piano mostraba el doble en octubre 2026).
- **1.61.0**: en el resumen mensual del RCV (y, por lo tanto, en el libro de caja generado desde él) una nota de crédito o de débito de venta va en la línea del documento que corrige: la NC de una factura exenta resta de las ventas exentas y ya no de las ventas afectas (antes dejaba las afectas en negativo y las exentas infladas).
- **1.59.0**: el Registro de Compras y Ventas se puede imprimir por rango de meses (PDF, Excel y CSV), en contabilidad completa y simplificada. El panel «Imprimir el registro por rango de meses» pregunta si se necesita el asiento de centralización: en contabilidad completa agrega, mes a mes, el asiento registrado o la propuesta marcada como no registrada; en simplificada no aplica (no hay asientos). Al final trae un resumen con los totales de cada mes y del período.
- **1.58.1**: la reimportación del RCV no reclama líneas cuando el libro del contador reparte las compras o ventas de otra forma pero el total y la base del mes coinciden con el RCV.
- **1.58.0**: reimportación del RCV al libro de caja. Si se elimina por error una línea del resumen mensual, en Libro de caja → Importar (y desde el Registro de Compras y Ventas) aparece «Reimportar las líneas que faltan»: compara las líneas del RCV con las del libro, muestra solo las que faltan (se puede elegir solo compras o solo ventas), con la misma vista previa editable, y las trae sin tocar ni duplicar las demás.
- **1.57.0**: el capital propio tributario inicial del año (valor al 31/12 del año anterior) se puede registrar y editar en la empresa, desde el control anual de resultados del libro de caja. Puede ser negativo; vacío, vuelve al del borrador de renta del año anterior. Lo usan el capital propio tributario simplificado del informe y la ficha de renta del año (lo que se escriba en la ficha sigue mandando).
- **1.56.0**: regla general de ajustes a la base imponible sin movimiento de efectivo. Además de la corrección monetaria del PPM, hay dos categorías nuevas, «Ajuste a la base imponible (aumenta)» y «(disminuye)», para cualquier partida que la ley suma o resta a la base sin que entre ni salga dinero. Van con monto $0 y la cifra en «monto que afecta la base»: no tocan el saldo de caja ni el flujo, solo el resultado tributario. Se reconocen por la glosa al importar, se agregan y editan con monto $0 y el revisor de datos informa cuántos hay y cuánto suman.
- **1.55.0**: nueva categoría del libro de caja «Corrección monetaria del PPM»: un movimiento que no mueve efectivo (monto $0) y cuyo reajuste por IPC del PPM pagado va en «monto que afecta la base». El revisor de datos ya no lo marca como inválido, el importador del libro del contador lo reconoce por su glosa y se puede agregar y editar con monto $0 (exige la base). Un movimiento normal con monto $0 sigue siendo inválido.
- **1.54.0**: la base del PPM (cód. 563) del borrador del F29 se calcula como el SII: total de débitos ÷ 0,19 más las ventas exentas, y no como suma de netos. Validado con el F29 de agosto de 2026 de Andrea: con las 4 facturas del RCV de ventas del SII, el borrador da exactamente los códigos 502, 538, 563, 089, 598, 062 y 091 del F29 declarado.
- **1.53.0**: el F29 se declara todos los meses desde el inicio de actividades, aunque no haya movimientos ni pagos. El revisor de datos avisa los meses sin declarar (con su fecha de vencimiento) en las empresas que usan el módulo de F29, y el panel de clientes considera presentado un mes cuyo borrador está marcado como declarado.
- **1.52.1**: el aviso de saldo de caja negativo del revisor de datos mira el saldo al cierre de cada día, para no alertar por el orden de operaciones del mismo día.
- **1.52.0**: el remanente de anticipo de IVA de meses anteriores (cód. 557) se reajusta en UTM, con dos decimales, igual que el remanente de crédito fiscal. Validado con el F29 de Andrea: diciembre de 2025 (cód. 114 $1.469 y 115 $698) y marzo de 2026 (cód. 114 $2.427 y 115 $2.097). El IVA de marzo a agosto queda a $7 o menos de lo pagado.
- **1.51.2**: el cotejo del F29 con el libro de caja tolera hasta $3 de diferencia por redondeo de los resúmenes.
- **1.51.1**: el cotejo del F29 con el libro de caja distingue un F29 «por pagar» (vence el 20 del mes siguiente) de uno que realmente difiere, e indica cuánto falta o sobra de IVA y de PPM.
- **1.51.0**: revisión del libro de caja. La pestaña Control anual detecta los movimientos que parecen pagos de F29 (por la glosa) pero no están clasificados —sin la categoría «Pago de impuestos», el concepto o el período, no entran al flujo por categoría ni al control de PPM— y propone corregirlos con un clic; además coteja cada F29 con lo pagado en el libro. La línea rápida del libro clasifica sola un «Pago F29 agosto 2026, PPM». No hace falta cerrar el mes para que los informes lean el libro.
- **1.50.0**: las líneas del libro de caja se mueven arriba o abajo con el mouse (se arrastra desde el asa ⠿ y una barra marca dónde caerá) o con los botones ▲▼. El orden se guarda; si la línea cae entre días distintos toma la fecha que mantiene el libro cronológico. Un mes cerrado no permite moverlas.
- **1.49.0**: libro de caja con línea nueva movible y cierre de mes. La fila «+ Agregar línea» se coloca en la tabla según su fecha y se reubica sin perder lo escrito al cambiar la fecha o pulsar 01, 10, 15 o fin de mes. Cada mes se puede cerrar y reabrir (avisa si hay documentos del RCV sin llevar al libro, carga sin aceptar, descuadre con el RCV o mes sin movimientos); un mes cerrado no admite agregar, editar, eliminar ni importar movimientos.
- **1.48.0**: botón «Llevar el RCV del mes al libro de caja» en el Registro de Compras y Ventas (contabilidad simplificada). Se habilita cuando compras y ventas del mes están aceptadas y el mes aún no está en el libro; abre en Libro de caja → Importar la vista previa editable (glosa, categoría, montos, fecha, quitar líneas) para aceptar o cancelar.
- **1.47.0**: aceptar por el libro de caja. Un apartado del Registro de Compras y Ventas compara cada carga sin aceptar con las líneas del RCV que el libro ya trae y acepta las que cuadran, sin traerlas otra vez (sería duplicar); la aceptación queda marcada «por el sistema». Los otros impuestos sin código ni tasa se pueden tratar como IVA anticipado mes a mes (`sin_detalle:AAAA-MM`) en vez de para toda la empresa. Corrige un error que rompía el desglose de otros impuestos en un mes con esa opción.
- **1.46.0**: traer el RCV aceptado al libro de caja con vista previa editable. El botón «Traer el resumen del mes al libro de caja» exige compras y ventas aceptadas, muestra las líneas del mes (glosa, categoría, monto y base editables, fecha y casilla para dejar fuera una línea) y solo guarda al confirmar; las líneas cambiadas quedan marcadas como editadas.
- **1.45.0**: gestión de la importación del RCV. Una sola entrada para CSV del SII y Excel; registro de cargas por mes (archivo, documentos, nuevos, quitados, si cuadró con la planilla); estado de la carga de compras y ventas del mes; detección de documentos que ya no vienen en el archivo nuevo (se listan y tú decides cuáles eliminar; los centralizados no se tocan); lista de revisión previa a «Aceptar la carga», con «Acepto igualmente» si hay puntos pendientes; y pantalla para asignar columnas cuando la planilla no tiene el formato del SII.
- **1.44.0**: importación del RCV desde el Excel del contador (una hoja por mes, con la centralización al pie). El total de control del registro suma «Proveedores» y «Acreedores» (los servicios exentos van a acreedores), así que el cuadre por hoja coincide mes a mes. Sin columna de código de otros impuestos, el código se infiere de la tasa (5 % → 18, 12 % → 19, 10 % → 27, 18 % → 271), marcado como inferido. La hoja «SIN MOVIMIENTOS» se reconoce y marca el mes sin compras (o sin ventas) al importar. En «Aceptar la carga», los otros impuestos sin código ni tasa pueden tratarse como IVA anticipado o como no recuperables. El cuadre con el libro de caja tolera 3 pesos de redondeo en la base.
- **1.43.0**: el historial del RCV pasa a ser el registro auténtico por mes: solo muestra los meses cuya carga fue aceptada (o centralizada, en contabilidad completa) y, por cada registro, solo lo confirmado; lo cargado sin aceptar queda listado aparte, sin cifras. El botón «Ver detalle» de cada mes abre el resumen mensual del RCV, la centralización agrupada (como en una contabilidad completa, solo para agrupar: por ejemplo mercaderías, IVA crédito y proveedores) o el asiento si ya está centralizado, y los documentos (compras; facturas de ventas y boletas por separado). En la centralización, el IVA anticipado de las compras con detalle del SII va al IVA crédito fiscal y los impuestos no recuperables a su cuenta o a la de compras.
- **1.42.1**: el estado de cada documento del RCV deja de decir «pendiente»: con asiento es «Centralizado»; en contabilidad simplificada (que no centraliza) pasa de «Por aceptar» a «Procesado» cuando se acepta la carga del mes; en contabilidad completa es «Por centralizar». El pie de la tabla y el CSV usan los mismos estados.
- **1.42.0**: el registro de ventas del RCV se separa en dos apartados: «Facturas de ventas» (una fila por cliente, con su botón para agregar facturas) y «Boletas, comprobantes de pago y otros ingresos» (los resúmenes del mes, con el formulario para agregarlos a mano), cada uno con su subtotal. La aceptación de la carga ahora es por registro: compras y ventas se aceptan por separado, con su propio resumen y aviso si cambia lo cargado (en ventas: facturas, boletas, neto, IVA y total). También se puede aceptar un mes sin compras o sin ventas.
- **1.41.0**: «Aceptar la carga» del mes en el RCV. Tras revisar que lo cargado coincide con el SII, el botón guarda un resumen de lo cargado (documentos, totales, anticipo de IVA e impuestos no recuperables) y fija el tratamiento de cada código de otros impuestos para esa empresa; las cargas de los meses siguientes lo usan. Si lo cargado cambia después, avisa para volver a aceptar; también se puede quitar la aceptación. La vista previa de la importación lista los códigos de la carga y avisa los que la tabla no reconoce.
- **1.40.0**: F29 con anticipo de IVA. Las compras con IVA anticipado (códigos 17, 18 y 19 del RCV) llenan el código 556; el remanente del mes anterior entra en el 557 (se toma del borrador anterior o se ingresa a mano); el total es el 543 y se imputa al IVA determinado en el 598, con tope en el código 89. Lo que no alcanza a imputarse queda como remanente de anticipo para el mes siguiente. El anticipo solo reduce el IVA a pagar: PPM, retención de segunda categoría e impuesto único no cambian. El pago de F29 en el libro de caja toma el IVA neto del anticipo y el resumen ejecutivo también. Los códigos 556, 557, 543 y 598 se basan en las instrucciones del F29 del SII (sin acceso directo a sii.cl): verifica con la propuesta del SII.
- **1.39.0**: los otros impuestos de las compras se desglosan en el sistema. La tabla del RCV agrega las columnas «Anticipo IVA» (códigos 17, 18 y 19, que se descuentan del IVA y no afectan la base) e «Imp. no recup.» (IVA no recuperable y demás impuestos, que son parte del gasto); debajo hay un panel por código con su nombre, tasa, tratamiento y monto; el informe y el CSV del RCV traen el mismo desglose. Tabla de códigos revisada con fuentes secundarias del SII (el sitio sii.cl no está accesible desde el entorno): 17 y 18 al 5 %, 19 al 12 %, 27 al 10 %; el 271 (18 % en el CSV de Andrea) y los combustibles (28 y 35) quedan por confirmar.
- **1.38.0**: el RCV guarda el detalle del SII que antes se perdía. Los «otros impuestos» de cada compra quedan por código, tasa y valor (también las líneas de continuación de una factura con varios impuestos), más la fecha de recepción, el acuse y el tipo de compra. El IVA anticipado (códigos 17, 18 y 19) se trata como anticipo de IVA, que no afecta la base, y el resto como impuesto no recuperable; el resumen mensual del RCV los separa en líneas («Impuestos no recuperables de las compras» y «Anticipo de IVA por compras afectas»), como las lleva el contador, y el cuadre con el libro de caja los considera. El documento muestra ese detalle. Al volver a cargar el CSV, los documentos ya registrados se completan con su detalle sin cambiar sus montos.
- **1.37.0**: sugerencias al escribir una línea del libro de caja. El tipo de documento y la glosa se ofrecen como lista (se puede escribir otro texto) según sea ingreso (1) o egreso (2): primero lo que la empresa ya usó y luego plantillas habituales. La glosa propone el mes de la fecha y los tres meses anteriores («Facturas de compras de agosto 2026 afectas a IVA, pagadas en septiembre 2026»), para lo que se devenga antes y se cobra o paga en el mes; las glosas ya usadas se reutilizan con el mes cambiado (los pagos de F29 apuntan al mes anterior). Aplica a la línea nueva, a la edición de la línea y al formulario «+ Nuevo movimiento».
- **1.36.1**: sumatorias del libro de caja (pantalla y PDF): el saldo inicial del «monto que afecta la base» se suma a los ingresos de la base cuando es positivo y a los egresos de la base cuando es negativo, como en el libro del contador (diciembre 2025 de Alimentos Andrea: egresos de la base $336.596). El resultado neto no cambia.
- **1.36.0**: el importador de RCV desde Excel lee registros sin la columna «Tipo Doc» (se asumen facturas) y reconoce las compras por la columna «RUT Proveedor». En contabilidad simplificada, las líneas centralizadas del libro de caja (Registro de Compras o de Ventas SII, también las cargadas desde el Excel del contador) cuentan como resumen del mes: los documentos del RCV de ese mes no quedan «por pagar» ni se pueden importar de nuevo. Nuevo cuadre mes a mes entre el RCV y el libro de caja (monto total y monto que afecta la base) en «Importar», y aviso del revisor cuando no coinciden.
- **1.35.0**: el mes de constitución (inicio de actividades) con aporte o apertura ya no se avisa como «sin movimientos» y el libro de caja lo explica. Los avisos de mes sin contabilizar y los avisos y datos informativos del revisor tienen la opción «Omitir este aviso» (por empresa, con «Restaurar» en el revisor de datos; los errores no se pueden omitir). En el libro de caja la línea nueva no se muestra hasta pulsar «+ Agregar línea».
- **1.34.0**: edición completa de la primera línea (saldo inicial) del libro de caja: N° de documento, tipo de documento, RUT, fecha, glosa, monto y monto que afecta la base. Solo se guardan los campos que se cambian (el resto sigue automático, con la marca «editada»), el monto ajusta el saldo inicial de caja del año, y la base editada se arrastra a los meses siguientes y a los totales. «Restaurar automático» devuelve la línea a su cálculo. El PDF respeta el N° editado.
- **1.33.1**: el botón «Editar» del saldo inicial aparece en la primera línea de cualquier mes del libro de caja. Si el mes no es el primero del año, el sistema ajusta el saldo inicial de caja del año para que ese mes parta con el monto indicado (los meses anteriores se recalculan). Bloqueado si alguno de esos meses está cerrado.
- **1.33.0**: el saldo inicial de la primera línea del libro de caja se puede editar directamente en la tabla (botón «Editar» en esa fila). Solo aparece en el primer mes del libro del año (el de inicio de actividades o enero); los demás meses heredan el saldo del cierre anterior. Cambia el saldo inicial de caja del año y no se puede usar en meses cerrados.
- **1.32.1**: el IVA nunca forma parte de los ingresos del resumen: en simplificada se suma la base (neta) de lo percibido por ventas.
- **1.32.0**: resumen ejecutivo con los montos completos sobre las barras (rotados, sin abreviar). Los ingresos del resumen son las ventas netas en contabilidad completa (cuentas de ventas con y sin IVA configuradas en Cuentas tributarias) y, en simplificada, lo percibido por ventas en el libro de caja (categoría Ventas, sin IVA). El resultado mantiene su base contable.
- **1.31.1**: los valores sobre los gráficos del resumen ejecutivo quedan activados por defecto (el interruptor «Mostrar valores en los gráficos» permite apagarlos).
- **1.31.0**: resumen ejecutivo renovado. «Lo más importante hoy» (puntos de atención ordenados de lo más grave a lo menos) pasa al inicio, en pantalla y PDF; nuevos avisos sobre calidad de la información (gastos casi nulos frente a los ingresos, tasa de PPM en 0 %); el titular habla de «resultado» (utilidad o pérdida) en vez de «ganó/perdió»; negativos con formato `-$1.234` y en rojo; el encabezado del PDF ya no se superpone con el nombre largo de la empresa; el gráfico de 12 meses agrega la serie de resultado, resalta el mes presentado, marca en rojo los meses con pérdida y rotula con el año (Oct 26); el F29 indica el mes de vencimiento (día 12, o 20 por internet). Interruptor «Mostrar valores en los gráficos» (apagado por defecto) que muestra montos abreviados sobre las barras y los montos de los mayores gastos.
- **1.30.1**: los meses anteriores al inicio de actividades no existen para efectos contables. El libro de caja no los ofrece en el selector ni en el rango de exportación, el PDF no genera sus hojas, un año anterior al inicio muestra un aviso, y no se pueden registrar movimientos, pagos de F29, importaciones de libros ni asientos con fecha de esos meses. Los registros que ya existan antes del inicio no se cuentan en el libro ni en los informes, y el revisor los lista como información. El mes del inicio de actividades sí cuenta completo.
- **1.9.1**: el revisor de datos avisa de las facturas cuyo total del RCV no coincide con neto + IVA + otros impuestos (combustibles) y muestra las observaciones de la migración desde Excel.
- **1.9.0**: «Panel de clientes» (estado de todas tus empresas respecto del F29 del mes, documentos sin registrar, mes cerrado y remuneraciones; marca de F29 presentado), calendario tributario con próximos vencimientos y recordatorios propios (fechas referenciales), y «Revisor de datos» que detecta asientos descuadrados, saldos contrarios, folios repetidos, IVA distinto del 19 %, RUT inválidos, movimientos de caja inconsistentes y más, con aviso en el inicio y exportación a PDF, Excel y CSV.
- **1.8.2**: el campo «Ejercicio vigente» pasa a llamarse «Año contable con el que trabajarás» y explica para qué sirve.
- **1.8.1**: el Libro de caja, el de ingresos y egresos y el resumen ejecutivo se exportan también a Excel y CSV.
- **1.8.0**: contabilidad simplificada. Cada empresa tiene un «Tipo de contabilidad» (completa o simplificada) en Datos de la empresa. Las simplificadas no usan asientos ni balances: llevan un **Libro de caja** (tipo de operación 0/1/2, monto total y monto que afecta la base imponible, con resumen diario opcional) y un **Libro de ingresos y egresos** (percibido y devengado, pagado y adeudado), con importación desde el RCV, las remuneraciones y las boletas de honorarios. El F29, la renta anual (base de caja) y el resumen ejecutivo se calculan desde esos libros. Basado en la Resolución Ex. SII N° 14 de 2021 y su complemento N° 31; confirma el formato vigente en sii.cl antes de usarlo como libro oficial.
- **1.7.0**: «Resumen ejecutivo» (menú Informes) para entregar al dueño de la empresa: titular en lenguaje simple, cuatro indicadores con semáforo y comparación con el mes anterior, gráfico de 12 meses, situación de la empresa, mayores gastos, pagos del mes siguiente (F29, cotizaciones, remuneraciones), puntos de atención, recomendaciones y comentarios del contador; en pantalla (con modo presentación) y en PDF.
- **1.6.0**: pantalla «Apariencia» (Administración) con 9 estilos predeterminados y estilos propios guardables, 7 temas (claro, oscuro, papel, nórdico, medianoche, carbón y alto contraste), 9 colores de acento más uno personalizado, 6 fuentes de texto y 4 de números, escala de texto, esquinas, densidad, ancho del contenido, menú, bordes, sombras, filas alternadas y animaciones reducidas, con vista previa. Botón rápido de tema en el menú.
- **1.5.0**: botón «Apariencia» en el menú: tema (sistema, claro, oscuro, papel), color de acento, tamaño de texto, densidad de tablas y tipografía; se recuerda en cada navegador.
- **1.4.1**: la DJ 1887 incluye los finiquitos (remuneración del mes e indemnizaciones).
- **1.4.0**: remuneraciones ampliadas: Ley 21.735 (cotización adicional del empleador con calendario), asignación familiar, comisiones y semana corrida, haberes y descuentos fijos, APV, trabajo pesado, costo de la empresa, planilla Previred, vacaciones y finiquitos con PDF y asiento. Valores referenciales (trabajo pesado, composición 2027-2032, asignación familiar): confírmalos con la Superintendencia de Pensiones y Previred.
- **1.3.0**: renta con capital propio tributario, registros de rentas empresariales (RAI, DDAN, REX y SAC), renta líquida imponible con ajustes automáticos, base de caja Pro Pyme y pérdida reajustada; depreciación tributaria por bien en las fichas de activo fijo.
- **1.2.0**: respaldo y restauración de la empresa (Datos de la empresa y Empresas e importación), protección de activos con depreciación contabilizada, aviso en pantalla ante errores inesperados, corrección del botón «Editar» de activo fijo y pruebas automáticas.
- **1.1.0**: activo fijo, personal y remuneraciones, renta anual y declaraciones juradas; número de versión visible.
- **1.0.0**: libros, informes, RCV, F29, sueldo empresarial y honorarios, con historiales y exportación a PDF y Excel.

## Probarlo desde GitHub (Codespaces)

Sin instalar nada en el PC:

1. En la página del repositorio en GitHub, pulsa **Code → Codespaces → Create codespace on main**.
2. Espera unos minutos mientras se prepara. La primera vez instala Python y las librerías.
3. El programa arranca solo y se abre en una pestaña nueva. Si no se abre, ve a la pestaña **Puertos**
   (Ports) y pulsa el ícono del globo en el puerto **5000**.

El Codespace parte con una base de datos vacía; los datos reales nunca están en GitHub. La dirección es privada:
solo entras tú, con tu sesión de GitHub. No cambies el puerto a «Public», porque el programa no tiene usuario ni
contraseña. Cuando termines, detén el Codespace (en github.com/codespaces: **⋯ → Stop codespace**) para no
gastar las horas gratuitas del mes. Si lo eliminas, se borra lo que hayas registrado en él.

## Empresas

- Cambia de empresa con el selector en la parte superior del menú.
- En **Empresas** ves todas las empresas y puedes crear una nueva, que parte con el plan de cuentas base.
- En **Datos de la empresa** editas la empresa activa: razón social, RUT (se valida el dígito verificador),
  giro, régimen y ejercicio vigente. Desde ahí también se elimina, con confirmación y copia automática previa.

## Primeros pasos con una empresa nueva

1. Revisa el **plan de cuentas**. Cada cuenta tiene un tipo (activo, pasivo, patrimonio, ingreso o gasto),
   que define en qué informe aparece. Puedes agregar subcuentas, renombrar o desactivar cuentas.
2. Registra el **asiento de apertura** con los saldos iniciales (caja, banco, capital…).
3. Registra tus operaciones con **+ Nuevo asiento**.

## Funciones

| Módulo | Detalle |
|---|---|
| Asientos | Numeración correlativa por fecha que se reinicia cada año: un asiento ingresado hacia el pasado toma su lugar y los siguientes se corren; al eliminar no quedan saltos. Validación de cuadre, edición y búsqueda |
| Libro Diario | Por período, exportable a CSV |
| Libro Mayor | Por cuenta, con saldo inicial y saldo acumulado; exportable a CSV |
| Balance de 8 columnas | Sumas, saldos, inventario y resultados con sumas iguales; exportable a CSV |
| Estado de Resultados | Por período, agrupado según el plan de cuentas |
| Balance General | A una fecha, con activo, pasivo y patrimonio |
| Cierre de ejercicio | Traspasa el resultado del año a la cuenta de patrimonio que elijas |
| Respaldos | Descarga y restauración de toda la base (todas las empresas), con copia automática previa |

## Exportar informes

Cada informe tiene botones **PDF**, **Excel** y **CSV**. Los informes son Libro Diario, Libro Mayor, Balance de
8 columnas, Estado de Resultados, Balance General, cada comprobante (PDF y Excel) y el plan de cuentas.

- **PDF** (papel carta): en cada página van razón social, R.U.T., giro, dirección y ciudad, más **FOLIO** y
  «PÁGINA X DE Y». La tabla tiene grilla completa y montos con $. Al final van la declaración del
  **Artículo 100 del Código Tributario** y las firmas de **CONTADOR GENERAL** (con imagen de firma, nombre y RUT)
  y **REPRESENTANTE LEGAL**. El Balance de 8 columnas sale en hoja horizontal.
  - **Libro Diario**: separado por mes, con la glosa y el TOTAL ASIENTO de cada asiento, y el total general.
  - **Libro Mayor**: una cuenta o **todas las cuentas** («Libro Mayor completo»), con el saldo deudor o acreedor
    de cada una y el total general «(CONCORDADO)».
  - **Estado de Situación Financiera** y **Estado de Resultados**: cuentas con saldo y su código.
- **Excel**: el mismo formato. Los montos son números reales (se pueden sumar y usar en fórmulas).
  La hoja queda lista para imprimir en carta, ajustada al ancho y con números de página.
- **CSV**: datos planos separados por «;», para importarlos en otros sistemas.

**Folios**: al pulsar **PDF** en el Diario, el Mayor, los Balances o el Estado de Resultados, el programa pregunta
el **folio inicial**. Sugiere el siguiente al último utilizado por la empresa y se puede cambiar. Cada página usa
el folio siguiente y, al terminar, el programa informa qué folios se usaron. Cada empresa lleva su propia
numeración. Si se reimprimen páginas antiguas con un folio menor, la numeración no retrocede. En **Datos de la
empresa** se ve y se ajusta el último folio utilizado. Los comprobantes, el plan de cuentas, el Excel y el CSV
no usan folios.

**Contador y firma** (menú Administración): nombre, RUT e imagen de la firma escaneada (PNG o JPG). Se usan en
los informes de todas las empresas. El representante legal se toma de los datos de cada empresa.

El nombre del archivo incluye la empresa, el informe y el período, por ejemplo
`pz_studio_spa_balance_general_2026-12-31.pdf`.

**Montos**: en pesos chilenos enteros. Se aceptan `1.234.567` o `1234567`; no se usan decimales.
**Atajo**: en el formulario de comprobante, escribe `=` en Debe o Haber para completar la diferencia.

## Cómo funcionan los saldos

Hay dos formas de llevar la contabilidad entre un año y otro, y el programa acepta las dos:

- **Libro continuo**: no se reabren cuentas. Las cuentas de balance acumulan saldo desde el primer movimiento.
  Si un año no se cerró, su resultado aparece como «Resultados anteriores no cerrados».
- **Apertura anual**: cada año se registra un comprobante marcado como **asiento de apertura**
  (casilla en el formulario). Desde la fecha de ese asiento, los saldos se calculan solo con los
  movimientos posteriores, así que no se duplican. El Libro Mayor muestra el reinicio del saldo.

Una cuenta de patrimonio puede marcarse con **«en el Balance de 8 columnas, mostrarla en Resultados»**
(por ejemplo, Utilidades acumuladas). En ese balance aparece en Pérdidas o Ganancias, y una nota separa el
resultado del ejercicio del monto que aportan esas cuentas. En el Balance General sigue en el patrimonio.

Las cuentas de resultado siempre se informan por período. El asiento de cierre se excluye de los informes de su
propio año, así que el Estado de Resultados no queda en cero después de cerrar.

## Tributario: RCV, centralización y borrador F29

**Cuentas tributarias**: indica qué cuentas usa la centralización (compras: neto, activo fijo, IVA crédito,
otros impuestos y proveedores; ventas: neto, exentas, IVA débito y clientes) y el F29 (remanente, retención
de honorarios e impuesto único). Aquí también va la **tasa de PPM**. Las cuentas se sugieren por nombre.

**Compras y ventas (RCV)**:
1. Descarga del SII el **detalle** del Registro de Compras y Ventas del mes, de compras o de ventas, en CSV.
2. Elige el período e importa el archivo. El programa reconoce si es de compras o de ventas, acepta archivos en
   UTF-8 o Latin-1 y no duplica documentos ya cargados.
3. Revisa los documentos. Si un documento debe ir a otra cuenta (por ejemplo, la factura del contador a
   Servicios contables), elígela: el programa la **recuerda para ese RUT** en los meses siguientes.
   Para **corregir un documento** (folio, fecha, RUT, montos, cuenta…), pulsa **✎** o haz doble clic en su fila:
   se abre una ventana para editarlo o eliminarlo. Con **+ Agregar compra** o **+ Agregar venta** ingresas a mano
   documentos que no vinieron en el CSV. El total se calcula como la suma de los montos. Los documentos ya
   centralizados solo se pueden ver; para modificarlos, elimina primero el asiento de centralización.
4. **Centralizar compras** o **Centralizar ventas** abre la propuesta del asiento en el formulario de
   comprobante, sin guardar nada todavía. Al guardar, los documentos quedan marcados como centralizados. Si se
   elimina el asiento, vuelven a quedar pendientes.

**Boletas y comprobantes de pago electrónico**: el CSV de detalle del SII no los trae, porque el SII los informa
resumidos por mes. Importa el **CSV de resumen de ventas** (por ejemplo `RCV_RESUMEN_VENTA_76086428_202609.csv`).
El programa registra las boletas y los comprobantes de pago con la cantidad y los montos exactos del SII, y omite
las facturas y notas del resumen, que ya vienen en el detalle. También puedes ingresarlos a mano en *Ventas con
boleta y comprobantes de pago electrónico*, con la cantidad y el monto total de cada tipo.

**Nombre del archivo**: si el nombre trae el RUT y el período, como lo descarga el SII, el programa importa en ese
período. Si el RUT no corresponde a la empresa activa, no importa el archivo.

Los tipos de documento resumidos son boleta electrónica 39, boleta exenta 41, comprobante de pago electrónico 48 y
boletas de papel 35 y 38. Si los ingresas a mano, el neto y el IVA se calculan desde el total, o se ingresan tal cual. Si vuelves a ingresar un tipo en el mismo mes, se
reemplaza. El total de estos resúmenes se centraliza en su propia cuenta (*Cuentas tributarias → Ventas con boleta
y comprobantes de pago*), por ejemplo Caja o Banco.

**Exportar el RCV del mes** (botones PDF, Excel y CSV en la página del RCV): incluye el registro de compras y el
de ventas, documento por documento y con totales (las notas de crédito en negativo), y los **asientos contables
del mes**. Son los asientos de centralización registrados y, si quedan documentos pendientes, la propuesta de su
asiento, marcada como «no registrada». En el PDF, cada asiento se mantiene completo en una misma página. Los
resúmenes de boletas y comprobantes de pago llevan el **RUT de la empresa emisora**.

Reglas de la centralización: las notas de crédito restan; las compras con monto de activo fijo van a la cuenta de
activo fijo; el IVA no recuperable se suma al costo; los impuestos adicionales (por ejemplo, el específico de
combustibles) van a su cuenta. La glosa sigue el formato «CENTRALIZACIÓN COMPRAS MAYO 2026».

**Borrador F29**: calcula débitos y créditos desde el RCV del mes, con cantidades por tipo de documento. Suma el
remanente del mes anterior reajustado como lo hace el SII, y calcula el PPM con la tasa de la empresa. El
reajuste divide el remanente (código 77 del F29 anterior) por la UTM del mes en que se presentó ese F29, lo deja
en UTM con dos decimales, aproximando desde 5 (0,255 → 0,26; 0,2533 → 0,25), y lo multiplica por la UTM del mes en
que se presenta el nuevo F29. El resultado en pesos también se aproxima desde 5. Por ejemplo:
$18.165 ÷ 71.721 = 0,25 UTM × 72.151 = $18.038.
Muestra además, como información, las **compras sin derecho a crédito**: afectas con IVA no recuperable
(códigos 564 y 521) y exentas o no gravadas (584 y 562). En el PDF y el Excel, el **total a pagar** va destacado
y al final hay un recuadro con el total a pagar y el remanente para el período siguiente.
Las retenciones de honorarios y el impuesto único salen de los abonos del mes a sus cuentas. **Compara el IVA
del RCV con el contabilizado** y avisa las diferencias, los documentos sin centralizar o los datos faltantes. Al
**guardar el borrador**, su remanente (código 77) se propone como remanente anterior del mes siguiente. Se
exporta a PDF y Excel. Es un borrador referencial: verifica siempre con la propuesta del SII.

## Sueldo empresarial y honorarios

**Sueldo empresarial** (*Tributario → Sueldo empresarial*):
- Registra a los socios que se asignan sueldo, con su RUT y su sueldo bruto habitual.
- Cada mes, el programa calcula la liquidación de cada socio: base (bruto menos AFP y salud, si cotiza),
  **Impuesto Único de Segunda Categoría** según la tabla mensual y la **UTM del mes**, y líquido.
- **Contabilizar sueldos del mes** abre la propuesta del asiento (Sueldo empresarial / Impuesto único por pagar /
  Banco, o las cuentas que configures) para revisarla antes de guardar. La glosa es «SUELDO EMPRESARIAL ENERO 2026».

**Honorarios** (*Tributario → Honorarios*):
- Registra las boletas de honorarios recibidas (BHE) y las boletas de prestación de servicios de terceros emitidas
  (BTE).
- Puedes ingresar el monto **bruto o líquido**. La retención se calcula con la tasa del año de la boleta (15,25 % en
  2026; 16 % en 2027; 17 % desde 2028). También acepta boletas sin retención.
- **Contabilizar honorarios del mes** abre la propuesta del asiento (Honorarios / Retención 2ª categoría / Banco).

Las cuentas se configuran en *Cuentas tributarias → Sueldo empresarial y honorarios*. Las UTM oficiales de 2026
vienen cargadas; si falta un mes, se ingresa en la página de sueldos y también se usa en el borrador F29. El
**borrador F29** compara la retención de honorarios (código 151) y el impuesto único (código 48) con lo registrado en
estos módulos.

## Apertura de ejercicio automática

En **Administración → Apertura de ejercicio** eliges:
- el año a abrir;
- la fecha del asiento (por defecto el 02/01);
- la cuenta de patrimonio que recibe la utilidad y la que recibe la pérdida del año anterior, ambas sugeridas.

La página muestra el resumen del balance al 31/12 anterior. Con **Ver propuesta** se abre el formulario de
comprobante ya completo, con cada cuenta de balance y su saldo y el resultado traspasado a patrimonio.
**Todavía no se ha guardado nada**: puedes cambiar cuentas, montos y glosa, o agregar y quitar líneas. Al
pulsar **Guardar** se registra como asiento de apertura, con las validaciones habituales. Si ese año ya tiene
una apertura, el programa lo advierte. También funciona si el año anterior no tuvo movimientos: arrastra los
saldos del último año con datos.

## Cierre de meses

En **Administración → Cierre de meses** se ven los 12 meses de cada año, con su cantidad de comprobantes y su
estado. Puedes cerrar o reabrir cada mes, o cerrar de una vez todos los meses hasta uno elegido.

Al **crear, modificar o eliminar** un comprobante de un mes cerrado, el programa no guarda directamente.
Muestra «Febrero 2026 está cerrado…» y pide confirmar, con un motivo opcional. También pide confirmación al
mover un comprobante desde o hacia un mes cerrado, y al cerrar el ejercicio si diciembre está cerrado.
Cada cambio confirmado queda registrado en la misma página: fecha y hora, acción, comprobante, mes y motivo.
Los comprobantes de meses cerrados llevan la etiqueta «mes cerrado».

## Importar desde CreandoGestion

```
.venv\Scripts\python -m contabilidad.importar_creandogestion datos\archivo.db
.venv\Scripts\python -m contabilidad.importar_creandogestion datos\archivo.db ID_EMPRESA [ID_EMPRESA ...]
```

El primer comando lista las empresas del archivo y el segundo importa las que indiques. Se importan los datos
de la empresa, el plan de cuentas y los asientos. Los asientos cuya glosa empieza con «APERTURA» se marcan como
asientos de apertura. Antes de importar se guarda una copia en `datos/respaldos/`. Cada empresa se verifica
contra el origen (cantidad de asientos y saldo de cada cuenta); si algo no coincide, esa empresa no se importa.
No se importan remuneraciones, RCV, libro de caja ni boletas de honorarios.

## Respaldos

En el menú **Respaldos**:

- **Descargar respaldo**: guarda una copia completa (todas las empresas) en un archivo `.db`. Hazlo con frecuencia.
- **Restaurar respaldo**: sube un `.db` de este programa, de cualquier versión. Primero se revisa que el archivo sea válido
  (integridad, tablas y comprobantes cuadrados). Después ves el contenido actual y el del respaldo,
  uno al lado del otro, y confirmas.
- **Copias automáticas**: antes de restaurar, importar o eliminar una empresa, los datos actuales se guardan en
  `datos/respaldos/`. Desde la misma página puedes descargarlas o restaurarlas para deshacer.

## Pruebas del artefacto

En `tests/artefacto` hay pruebas automáticas que abren `artefacto/contabilidad.html` en un navegador sin interfaz y revisan cálculos, flujos de contabilización, respaldo y restauración, todas las pantallas (escritorio y móvil) y la exportación a PDF y Excel:

```
cd tests/artefacto
npm install
npm test        # pruebas
npm run lint    # busca funciones o variables que no existen
```

Córrelas antes de publicar cada versión del artefacto.

## Para desarrolladores

```
contabilidad/
  nucleo.py                   lógica contable (sin dependencias web)
  plan_cuentas_chile.py       plan de cuentas inicial
  db.py                       esquema SQLite, migraciones y respaldos
  importar_creandogestion.py  importador
  exportacion.py              exportación a PDF (reportlab), Excel (openpyxl) y CSV
  __init__.py                 rutas Flask
  templates/, static/         interfaz
tests/                        pruebas
```

Para ejecutar las pruebas:

```
.venv\Scripts\python -m unittest discover tests
```

Para usar otra base de datos, define la variable de entorno `CONTABILIDAD_DB` con la ruta del archivo.

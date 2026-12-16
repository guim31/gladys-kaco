# KACO blueplanet

Lee un inversor solar **KACO blueplanet** en su red local por **Modbus TCP
(SunSpec)**: producción instantánea, de hoy y total, potencia, tensión y
corriente de los paneles por seguidor MPP, red, temperatura, estado de
funcionamiento y eventos. Sin nube, sin cuenta. Solo lectura: la integración
nunca escribe nada en el inversor.

> Desarrollada sin el hardware, a partir de la tabla de registros de un
> blueplanet 8.6 TL3 INT real (firmware V5.53): sus comentarios son
> bienvenidos.

## Requisitos

- Un inversor KACO blueplanet conectado a su red por Ethernet (o Wi-Fi), con
  **SunSpec por Modbus TCP**: las gamas blueplanet actuales (3.0 a 20.0 TL3,
  25 a 165 TL3, NX3, hybrid) lo hablan. Los inversores antiguos sin SunSpec
  (Powador, solo la página `/realtime.csv`) no son compatibles.
- **Modbus TCP activado** en la interfaz web del inversor (Configuración →
  Interfaces → Servicios de red, a veces en «Modbus/SunSpec»), puerto 502.
- Una **dirección IP fija** para el inversor (reserva DHCP en su router).
- El inversor solo acepta **un cliente Modbus a la vez**: detenga cualquier
  otro registrador o domótica que lo lea por Modbus.

## Configuración

1. Abra la pestaña **Configuración** de la integración.
2. Introduzca la **dirección IP** del inversor. Mantenga el puerto **502** y
   el identificador de unidad **1**, salvo detrás de una pasarela RS-485 a
   Modbus TCP.
3. Elija el **intervalo de actualización** (30 segundos por defecto, de 10
   segundos a 5 minutos) y el **idioma** de los textos del dispositivo
   (nombres, estado, eventos).
4. Guarde, abra la pestaña **Descubrir** y añada el inversor.

**Probar la conexión** (bajo el formulario) lee el inversor de inmediato y
muestra su modelo, firmware, seguidores, potencia y estado, o el motivo por
el que no se puede leer.

## Dispositivo

Un dispositivo por inversor, con el nombre de su modelo y los valores que
proporciona:

- **Potencia CA** (W), **Producción de hoy** y **Producción total** (kWh);
- **Corriente CA** y tensión de cada fase;
- **Potencia CC**, tensión y corriente de los paneles, y las mismas **por
  seguidor MPP** si tiene dos o más;
- **Temperatura del inversor**;
- **Estado del inversor** (Produciendo, En reposo, Fallo…) y **Eventos del
  inversor** (fallo a tierra, tensión de red, sobretemperatura…), como
  texto.

SunSpec proporciona el contador total, no la producción del día:
«Producción de hoy» es ese contador menos su valor al inicio del día. Instalada de día, aparece a la mañana siguiente, porque un día parcial
sería erróneo; instalada de noche o antes del amanecer, al momento. El inversor sigue accesible por Modbus de noche (solo
duerme): la potencia vale 0 y los demás valores conservan su último valor
del día.

## Escenas

Tarjetas del editor de escenas (Gladys 5.1 o posterior), en
**Integraciones**:

- **Inversor KACO: evento o fallo** (disparador) — aparece un nuevo evento,
  o el inversor entra en fallo. Filtre los eventos que le interesen; las
  acciones siguientes disponen de la clave del evento y de su descripción.
  Un mismo evento se dispara como mucho una vez cada 10 minutos. Con el inversor en reposo o apagado,
  solo un fallo lo dispara (las señales de la noche son habituales).
- **El inversor KACO deja de responder** (disparador) — el inversor no ha
  respondido tres lecturas seguidas (red, alimentación, otro cliente
  Modbus).
- **El inversor KACO responde de nuevo** (disparador) — vuelve a responder.
- **Leer el inversor KACO** (acción) — lo lee al momento y pasa a las
  acciones siguientes la potencia CA, la producción de hoy y total, el
  estado, «produciendo» y los eventos, por ejemplo para un mensaje de
  producción al atardecer.

## Panel de control

El widget **Inversor KACO** muestra la producción instantánea, de hoy y
total, la temperatura, un gráfico de producción de 24 horas y una lista de
estado: estado, eventos, paneles, seguidores MPP, tensiones y frecuencia de
la red, hora de la lectura. El gráfico y las líneas de detalle tienen cada
uno un ajuste para ocultarlos.

## Límites

- Solo lectura: ni limitación de potencia, ni ajustes escritos.
- Un inversor por instalación de la integración.
- Sin el hardware, los valores se comprobaron con capturas reales de
  registros, no con un inversor en funcionamiento.

## Solución de problemas

- **El inversor rechaza la conexión**: Modbus TCP está desactivado, o hay
  otro puerto configurado.
- **El inversor cerró la conexión**: hay otro cliente Modbus conectado
  (registrador, otra domótica).
- **Sin tabla SunSpec**: SunSpec está desactivado, o no es un inversor
  SunSpec.
- Registros detallados: registros de la integración en Gladys, con
  `LOG_LEVEL=debug`.

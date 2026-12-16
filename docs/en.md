# KACO blueplanet

Reads a **KACO blueplanet** solar inverter on your local network over
**Modbus TCP (SunSpec)**: production now, today and in total, the panels'
power, voltage and current per MPP tracker, the grid, the temperature, the
operating state and the events. No cloud, no account. Read-only: the
integration never writes to the inverter.

> Developed without the hardware, from the register map of a real blueplanet
> 8.6 TL3 INT (firmware V5.53): feedback welcome.

## Requirements

- A KACO blueplanet inverter connected to your network by Ethernet (or
  Wi-Fi), with **SunSpec over Modbus TCP**: the current blueplanet ranges
  (3.0 to 20.0 TL3, 25 to 165 TL3, NX3, hybrid) speak it. Older inverters
  without SunSpec (Powador, the `/realtime.csv` page only) are not supported.
- **Modbus TCP enabled** in the inverter's web interface (Settings →
  Interfaces → Network services, sometimes under "Modbus/SunSpec"), port 502.
- A **fixed IP address** for the inverter (a DHCP reservation in your router).
- The inverter accepts **one Modbus client at a time**: stop any other logger
  or home automation that reads it over Modbus.

## Configuration

1. Open the **Configuration** tab of the integration.
2. Enter the **IP address** of the inverter. Keep port **502** and unit id
   **1** unless the inverter sits behind an RS-485 to Modbus TCP gateway.
3. Pick the **refresh interval** (30 seconds by default, 10 seconds to
   5 minutes) and the **language** of the device texts (names, state,
   events).
4. Save, open the **Discovery** tab and add the inverter.

**Test the connection** (under the form) reads the inverter at once and shows
its model, firmware, trackers, power and state, or why it cannot be read.

## Device

One device per inverter, named after its model, with the values it reports:

- **AC power** (W), **Production today** and **Total production** (kWh);
- **AC current** and the voltage of each phase;
- **DC power**, voltage and current of the panels, and the same **per MPP
  tracker** when it has two or more;
- **Inverter temperature**;
- **Inverter state** (Producing, Asleep, Fault…) and **Inverter events**
  (ground fault, grid voltage, overtemperature…), as text.

SunSpec gives the lifetime counter, not the day's production: "Production
today" is that counter minus its value at the start of the day. Installed during the day, it shows up the next morning, as a partial day
would be wrong; installed at night or before sunrise, at once. The inverter stays on Modbus at night (it only sleeps): power reads 0
and the other values keep their last daytime value.

## Scenes

Cards in the scene editor (Gladys 5.1 or later), under **Integrations**:

- **KACO inverter: event or fault** (trigger) — a new event appears, or the
  inverter goes into fault. Filter on the events you care about; the next
  actions can use the event key and its description. The same event fires at
  most once every 10 minutes. While the inverter is asleep or off, only a
  fault fires it (the flags of the night are routine).
- **KACO inverter stops answering** (trigger) — the inverter stopped answering
  for three reads in a row (network, power supply, another Modbus client).
- **KACO inverter answers again** (trigger) — it answers again.
- **Read the KACO inverter** (action) — reads it now and hands AC power,
  today's and total production, state, "producing" and events to the next
  actions, e.g. for a production message at sunset.

## Dashboard

The **KACO inverter** widget shows production now, today and in total, the
temperature, a 24-hour production chart, and a status list: state, events,
panels, MPP trackers, grid voltages and frequency, time of the reading. The
chart and the detail rows each have a setting to hide them.

## Limits

- Read-only: no power limitation, no settings written.
- One inverter per installation of the integration.
- Without the hardware, the values were checked against real register
  captures, not against a running inverter.

## Troubleshooting

- **The inverter refuses the connection**: Modbus TCP is off, or another
  port is set.
- **The inverter closed the connection**: another Modbus client is
  connected (a logger, another home automation).
- **No SunSpec map**: SunSpec is off, or it is not a SunSpec inverter.
- Detailed logs: integration logs in Gladys, with `LOG_LEVEL=debug`.

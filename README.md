# KACO blueplanet for Gladys Assistant

An external integration for [Gladys Assistant](https://gladysassistant.com)
that reads **KACO blueplanet** solar inverters **on the local network**, over
**Modbus TCP (SunSpec)**. No cloud, no account. Read-only.

> **Developed without the hardware: feedback welcome.** The code is tested
> against the real register images of a KACO blueplanet 8.6 TL3 INT (firmware
> V5.53, by day and by night), served by a simulated Modbus TCP server, not
> yet on a real inverter. Please report what works and what does not in an
> issue.

Not affiliated with KACO new energy GmbH. KACO and blueplanet are trademarks
of their owners.

## What it does

- **One device per inverter**, named after its model: AC power, production
  today, total production (energy index), AC current and phase voltages, DC
  power, voltage and current, the same per MPP tracker (SunSpec model 160),
  cabinet temperature, operating state and active events (as texts).
- **Production today**, computed from the lifetime counter and its value at
  the start of the day (kept in `/data`).
- **Dashboard widget "KACO inverter"**: production now, today and in total,
  temperature, 24-hour chart, state, events, trackers, grid.
- **Scene triggers**: event or fault (one per new SunSpec event, filterable),
  inverter stops answering, inverter answers again.
- **Scene action** "Read the KACO inverter": fresh values for the next
  actions (a daily production message, for example).
- **Action**: test the connection (model, firmware, trackers, power, state).
- Feature names and texts in English, French, German or Spanish.

The user documentation is in [`docs/`](docs/en.md) (English, French, German,
Spanish); Gladys shows it from the Configuration screen.

## Supported hardware

KACO blueplanet inverters that serve **SunSpec over Modbus TCP** (models 1,
101 to 103 or 111 to 113, and 160 when present): the current 3.0 to 20.0 TL3,
25 to 165 TL3, NX3 and hybrid ranges. Modbus TCP must be enabled in the
inverter's web interface (port 502).

Not supported: the older inverters without SunSpec (Powador, the
`/realtime.csv` page of the first blueplanet models), RS-485 without a Modbus
TCP gateway, any control (power limitation, settings).

For another brand of SunSpec inverter, the generic Modbus TCP integration
(SunSpec profile) or the SMA integration suit better: this one is tuned to
KACO (single Modbus client, the blueplanet's night-time values, KACO-specific
help).

## Requirements

- Gladys **5.1.0** or later.
- The inverter on the same network as Gladys, with a fixed IP address.
- No other Modbus client on the inverter: it accepts one at a time.

## Installation

1. In Gladys, open **Integrations → Install from GitHub** and enter
   `https://github.com/guim31/gladys-kaco` (or install it from the store once
   it is listed).
2. In the **Configuration** tab, enter the IP address of the inverter and
   save. **Test the connection** shows what was found.
3. In the **Discovery** tab, add the inverter: only an added device is
   refreshed.
4. Add the **KACO inverter** widget to a dashboard, and use the triggers and
   the action in your scenes.

## How it works

- At start and on every configuration change, the SunSpec map is walked from
  register 40000 (then 0 and 50000) and kept in `/data`, so the device is
  published again after a restart even if the inverter is silent.
- Every refresh interval (10 s to 5 min, 30 s by default), the container's
  own timer reads two blocks: the inverter model and the MPPT model. Only the
  changed states are published, with a heartbeat every 6 hours.
- One Modbus connection, kept open; a busy answer or a reset is retried once.
- Local network only: KACO sets no quota on Modbus TCP.

## Limits

- One inverter per installation of the integration.
- Read-only.
- Production today shows up the morning after an installation made during
  the day.
- Scene events for SunSpec flags are not filtered beyond the night: report
  any spurious event in an issue.

## Development

```bash
npm ci
npm run format:check && npm run lint && npm test
npx -y github:GladysAssistant/integration-store --skip-image-check .
```

See [`CLAUDE.md`](CLAUDE.md) for the architecture and the pitfalls.

## Credits

- Register images of a real blueplanet 8.6 TL3 INT, and the expected values,
  from [g4bri3lDev/kaco-modbus](https://github.com/g4bri3lDev/kaco-modbus)
  (Apache-2.0).
- SunSpec information models: [SunSpec Alliance](https://sunspec.org/).
- Fake Modbus server from
  [guim31/gladys-modbus](https://github.com/guim31/gladys-modbus), day energy
  from [guim31/gladys-fronius](https://github.com/guim31/gladys-fronius).
- Logo on the cover: KACO new energy (trademark of its owner), from
  [Wikipedia](https://de.wikipedia.org/wiki/Datei:KACO_new_energy_logo.svg),
  originally published by KACO new energy.

## License

[Apache-2.0](LICENSE).

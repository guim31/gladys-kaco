# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-16

### Added

- KACO blueplanet inverters on the local network, over Modbus TCP (SunSpec):
  AC power, production today, total production, AC current and phase
  voltages, DC power, voltage and current, the same per MPP tracker,
  temperature, operating state and events.
- "KACO inverter" dashboard widget: production now, today and in total,
  temperature, 24-hour chart, state, events, trackers and grid (Gladys 5.1.0
  or later).
- Scene triggers: inverter event or fault, inverter stops answering, inverter
  answers again; scene action "Read the KACO inverter".
- "Test the connection" action.
- Texts and documentation in English, French, German and Spanish.

[Unreleased]: https://github.com/guim31/gladys-kaco/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-kaco/releases/tag/v1.0.0

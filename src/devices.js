// -----------------------------------------------------------------------------
// The Gladys device of the inverter, built from its SunSpec layout, and its
// states, built from a reading.
//
// One device: AC power, today's and lifetime production, AC current and the
// phase voltages, DC power, voltage and current, the same per MPP tracker
// (model 160), the cabinet temperature, the operating state and the active
// events. Every feature is a read-only measurement: the integration writes
// nothing to the inverter.
//
// A feature exists only for a value the inverter reports (layout.has). Its
// external id is built from the serial number of the inverter and a stable
// key: never rename a key.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as C,
  DEVICE_FEATURE_TYPES as T,
  DEVICE_FEATURE_UNITS as U,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { DEVICE_NAMES, FEATURE_NAMES, eventsLine, pick, stateText } from './i18n.js';
import { FAULT_STATE, OPERATING_STATES, activeEvents } from './sunspec.js';

export const INVERTER_TYPE = 'inverter';

export const FEATURES = {
  acPower: 'ac_power',
  productionToday: 'production_today',
  energyTotal: 'energy_total',
  acCurrent: 'ac_current',
  phaseVoltage: (n) => `ac_voltage_l${n}`,
  dcPower: 'dc_power',
  dcVoltage: 'dc_voltage',
  dcCurrent: 'dc_current',
  trackerPower: (n) => `mppt${n}_power`,
  trackerVoltage: (n) => `mppt${n}_voltage`,
  trackerCurrent: (n) => `mppt${n}_current`,
  temperature: 'temperature',
  state: 'state',
  events: 'events',
};

// Display bounds (the core never applies them to the values). The largest
// blueplanet is a 165 kW unit.
export const KIND = {
  power: { unit: U.WATT, min: 0, max: 200000 },
  dayEnergy: { unit: U.KILOWATT_HOUR, min: 0, max: 10000 },
  index: { unit: U.KILOWATT_HOUR, min: 0, max: 1000000000 },
  acVoltage: { unit: U.VOLT, min: 0, max: 500 },
  dcVoltage: { unit: U.VOLT, min: 0, max: 1500 },
  current: { unit: U.AMPERE, min: 0, max: 500 },
  temperature: { unit: U.CELSIUS, min: -40, max: 120 },
  text: { min: 0, max: 0 },
};

const COUPLES = {
  productionPower: [C.ENERGY_PRODUCTION_SENSOR, T.ENERGY_PRODUCTION_SENSOR.POWER],
  productionToday: [C.ENERGY_PRODUCTION_SENSOR, T.ENERGY_PRODUCTION_SENSOR.DAILY_PRODUCTION],
  productionIndex: [C.ENERGY_PRODUCTION_SENSOR, T.ENERGY_PRODUCTION_SENSOR.INDEX],
  voltage: [C.ENERGY_SENSOR, T.ENERGY_SENSOR.VOLTAGE],
  current: [C.ENERGY_SENSOR, T.ENERGY_SENSOR.CURRENT],
  temperature: [C.DEVICE_TEMPERATURE_SENSOR, T.SENSOR.DECIMAL],
  text: [C.TEXT, T.TEXT.TEXT],
};

/** The platform id of the inverter: its serial number, or where it is when it has none. */
export function platformId(layout, config) {
  const serial = layout.identity.serial.replace(/[^A-Za-z0-9._-]/g, '');
  return (
    serial || `${config.host}-${config.port}-${config.unitId}`.replace(/[^A-Za-z0-9._-]/g, '_')
  );
}

export const inverterIds = (gladys, layout, config) =>
  gladys.externalIds(INVERTER_TYPE, platformId(layout, config));

/** The device name: the model as the inverter gives it ("KACO blueplanet 8.6 TL3 INT"). */
export function deviceName(layout, language) {
  const { model } = layout.identity;
  if (!model) {
    return pick(DEVICE_NAMES.inverter, language);
  }
  return /kaco/i.test(model) ? model : `KACO ${model}`;
}

/** The core polls only at its fixed frequencies, 60 s at most. */
export function pollFields(config) {
  const frequencies = Object.values(DEVICE_POLL_FREQUENCIES);
  return frequencies.includes(config.pollIntervalMs)
    ? { should_poll: true, poll_frequency: config.pollIntervalMs }
    : { should_poll: false };
}

function feature(ids, key, name, language, [category, type], kind) {
  return {
    name: pick(name, language),
    external_id: ids.feature(key),
    category,
    type,
    ...(kind.unit ? { unit: kind.unit } : {}),
    min: kind.min,
    max: kind.max,
    read_only: true,
    has_feedback: false,
    keep_history: kind !== KIND.text,
  };
}

/** The tracker numbers, 1-based. */
export const trackerNumbers = (layout) =>
  [...Array(layout.mppt?.count ?? 0).keys()].map((index) => index + 1);

export function buildDevice(gladys, layout, config) {
  const ids = inverterIds(gladys, layout, config);
  const { language } = config;
  const F = FEATURES;
  const N = FEATURE_NAMES;
  const has = layout.has;
  const features = [];
  const add = (key, name, couple, kind) =>
    features.push(feature(ids, key, name, language, couple, kind));

  add(F.acPower, N.acPower, COUPLES.productionPower, KIND.power);
  if (has.energy) {
    add(F.productionToday, N.productionToday, COUPLES.productionToday, KIND.dayEnergy);
    add(F.energyTotal, N.energyTotal, COUPLES.productionIndex, KIND.index);
  }
  if (has.acCurrent) {
    add(F.acCurrent, N.acCurrent, COUPLES.current, KIND.current);
  }
  has.phaseVoltages.forEach((present, index) => {
    if (present) {
      const n = index + 1;
      add(F.phaseVoltage(n), N.phaseVoltage(n), COUPLES.voltage, KIND.acVoltage);
    }
  });
  if (has.dcPower) {
    add(F.dcPower, N.dcPower, COUPLES.productionPower, KIND.power);
  }
  if (has.dcVoltage) {
    add(F.dcVoltage, N.dcVoltage, COUPLES.voltage, KIND.dcVoltage);
  }
  if (has.dcCurrent) {
    add(F.dcCurrent, N.dcCurrent, COUPLES.current, KIND.current);
  }
  // One tracker only: its values are the DC values, no second set.
  if (trackerNumbers(layout).length > 1) {
    for (const n of trackerNumbers(layout)) {
      add(F.trackerPower(n), N.trackerPower(n), COUPLES.productionPower, KIND.power);
      if (has.trackerVoltage) {
        add(F.trackerVoltage(n), N.trackerVoltage(n), COUPLES.voltage, KIND.dcVoltage);
      }
      if (has.trackerCurrent) {
        add(F.trackerCurrent(n), N.trackerCurrent(n), COUPLES.current, KIND.current);
      }
    }
  }
  if (has.temperature) {
    add(F.temperature, N.temperature, COUPLES.temperature, KIND.temperature);
  }
  add(F.state, N.state, COUPLES.text, KIND.text);
  add(F.events, N.events, COUPLES.text, KIND.text);

  return {
    name: deviceName(layout, language),
    external_id: ids.device,
    ...pollFields(config),
    features,
  };
}

/** The name of an operating state ("producing"), null when unknown. */
export const stateName = (code) => (code === null ? null : (OPERATING_STATES[code] ?? null));

/**
 * The active event keys: the Evt1 flags, plus "fault" when the state says so.
 * @param {object} reading
 */
export function eventKeys(reading) {
  const keys = activeEvents(reading.events);
  if (reading.state === FAULT_STATE) {
    keys.unshift('fault');
  }
  return keys;
}

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor + 0; // + 0: no -0
}

/**
 * The states of the device, from a reading.
 * @param {object} gladys only for the external ids
 * @param {object} layout
 * @param {object} reading readValues()
 * @param {number|null} todayWh energy produced today, null while unknown
 * @param {object} config
 * @returns {Array<{ device_feature_external_id, state?, text? }>}
 */
export function inverterStates(gladys, layout, reading, todayWh, config) {
  const device = buildDevice(gladys, layout, config);
  const known = new Set(device.features.map((f) => f.external_id));
  const ids = inverterIds(gladys, layout, config);
  const F = FEATURES;
  const states = [];
  const number = (key, value, digits) => {
    const externalId = ids.feature(key);
    if (known.has(externalId) && value !== null && value !== undefined && Number.isFinite(value)) {
      states.push({ device_feature_external_id: externalId, state: round(value, digits) });
    }
  };
  const text = (key, value) => {
    const externalId = ids.feature(key);
    if (known.has(externalId) && typeof value === 'string' && value.trim() !== '') {
      states.push({ device_feature_external_id: externalId, text: value.slice(0, 255) });
    }
  };

  number(F.acPower, reading.acPower === null ? null : Math.max(reading.acPower, 0), 0);
  number(F.productionToday, todayWh === null ? null : todayWh / 1000, 3);
  // A lifetime counter never goes to 0: an index that drops breaks the
  // energy graphs (reading.energyTotalWh is null when not implemented).
  number(F.energyTotal, reading.energyTotalWh === null ? null : reading.energyTotalWh / 1000, 3);
  number(F.acCurrent, reading.acCurrent, 2);
  reading.phaseVoltages.forEach((value, index) => number(F.phaseVoltage(index + 1), value, 1));
  number(F.dcPower, reading.dcPower === null ? null : Math.max(reading.dcPower, 0), 0);
  number(F.dcVoltage, reading.dcVoltage, 1);
  number(F.dcCurrent, reading.dcCurrent, 2);
  for (const tracker of reading.trackers) {
    number(F.trackerPower(tracker.index), tracker.power, 0);
    number(F.trackerVoltage(tracker.index), tracker.voltage, 1);
    number(F.trackerCurrent(tracker.index), tracker.current, 2);
  }
  number(F.temperature, reading.temperature, 1);
  if (reading.state !== null) {
    text(F.state, pick(stateText(stateName(reading.state), reading.state), config.language));
  }
  text(F.events, eventsLine(eventKeys(reading), config.language));
  return states;
}

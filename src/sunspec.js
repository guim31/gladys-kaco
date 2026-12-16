// -----------------------------------------------------------------------------
// The SunSpec register map of a KACO blueplanet inverter, read over Modbus TCP.
//
// The inverter announces itself with the marker "SunS" at holding register
// 40000 (the specification also allows 0 and 50000), then lists its models one
// after the other, each starting with its id and length, until the id 0xFFFF.
// A blueplanet 8.6 TL3 INT on firmware V5.53 lists:
//   1, 103, 113, 120, 121, 122, 123, 126, 129, 130, 132, 135, 136, 160, 64204
// This integration reads three of them:
//   1        common: manufacturer, model, firmware, serial number
//   101-103  inverter, integers + scale factors (single, split, three phase);
//            111-113, the same in float32, only when no integer model exists
//            (KACO publishes 113 as a duplicate of 103)
//   160      multiple MPPT: power, voltage and current of each tracker
// 64204 is a KACO vendor block without public definition: never decoded. The
// curve and control models (12x, 13x) are grid-code settings: never read.
//
// Offsets are relative to the id register of the model (offset 0) and come
// from the SunSpec Information Model definitions (sunspec/models, Apache-2.0);
// test/sunspec.test.js pins them on a register image captured from a real
// blueplanet 8.6 TL3 (g4bri3lDev/kaco-modbus, Apache-2.0), and checks that the
// float model 113 decodes to the same values as 103.
//
// SunSpec marks what a device does not implement: 0x8000 (int16, scale
// factor), 0xFFFF (uint16, enum16), 0 (acc32), 0xFFFFFFFF (bitfield32), NaN
// (float32). Such a value reads as null.
//
// KACO quirk (kaco-modbus, docs/quirks.md): at night the inverter stays on
// Modbus in the "sleeping" state but parks the grid voltage, the frequency and
// the cabinet temperature at 0 instead of the sentinel. They read as null
// unless the inverter is converting power (states starting, producing,
// throttled). Power, current and energy really are 0 then, and stay.
// -----------------------------------------------------------------------------

import { ModbusException } from './modbus.js';

export const SUNSPEC_BASES = [40000, 0, 50000];
const MARKER = [0x5375, 0x6e53]; // "SunS"
const END = 0xffff;
const MAX_MODELS = 64;

export const COMMON_MODEL = 1;
export const INVERTER_INT = [103, 102, 101];
export const INVERTER_FLOAT = [113, 112, 111];
export const MPPT_MODEL = 160;

/** Phases by inverter model. */
const PHASES = { 101: 1, 102: 2, 103: 3, 111: 1, 112: 2, 113: 3 };

/** Offsets inside the integer inverter models 101-103. */
export const INT = {
  A: 2,
  AphA: 3,
  A_SF: 6,
  PhVphA: 10,
  V_SF: 13,
  W: 14,
  W_SF: 15,
  Hz: 16,
  Hz_SF: 17,
  WH: 24,
  WH_SF: 26,
  DCA: 27,
  DCA_SF: 28,
  DCV: 29,
  DCV_SF: 30,
  DCW: 31,
  DCW_SF: 32,
  TmpCab: 33,
  Tmp_SF: 37,
  St: 38,
  StVnd: 39,
  Evt1: 40,
};

/** Offsets inside the float inverter models 111-113 (two registers each). */
export const FLOAT = {
  A: 2,
  AphA: 4,
  PhVphA: 16,
  W: 22,
  Hz: 24,
  WH: 32,
  DCA: 34,
  DCV: 36,
  DCW: 38,
  TmpCab: 40,
  St: 48,
  StVnd: 49,
  Evt1: 50,
};

/** Model 160: fixed block, then one block of 20 registers per tracker. */
export const MPPT = {
  DCA_SF: 2,
  DCV_SF: 3,
  DCW_SF: 4,
  N: 8,
  first: 10,
  size: 20,
  // Inside a tracker block:
  IDStr: 1,
  DCA: 9,
  DCV: 10,
  DCW: 11,
};

/** Operating states (St) of SunSpec models 101-113. */
export const OPERATING_STATES = {
  1: 'off',
  2: 'sleeping',
  3: 'starting',
  4: 'producing',
  5: 'throttled',
  6: 'shutting_down',
  7: 'fault',
  8: 'standby',
};
export const FAULT_STATE = 7;
/** States in which the inverter converts power, and so measures the grid. */
export const RUNNING_STATES = new Set([3, 4, 5]);

/** Event flags (Evt1) of SunSpec models 101-113, by bit. Keys are stable (scene trigger). */
export const EVENT_BITS = [
  'ground_fault',
  'dc_over_voltage',
  'ac_disconnect',
  'dc_disconnect',
  'grid_disconnect',
  'cabinet_open',
  'manual_shutdown',
  'over_temperature',
  'over_frequency',
  'under_frequency',
  'ac_over_voltage',
  'ac_under_voltage',
  'blown_string_fuse',
  'under_temperature',
  'memory_loss',
  'hardware_test_failure',
];

/** The map is not SunSpec, or not a known inverter. */
export class SunSpecError extends Error {
  /** @param {'notSunSpec'|'noInverter'} code */
  constructor(code, message) {
    super(message);
    this.name = 'SunSpecError';
    this.code = code;
  }
}

// --- Decoding ------------------------------------------------------------------

const int16 = (word) => (word >= 0x8000 ? word - 0x10000 : word);

/** A scale factor, null when not implemented. */
function scaleFactor(word) {
  if (word === undefined || word === 0x8000) {
    return null;
  }
  const sf = int16(word);
  return sf >= -10 && sf <= 10 ? sf : null;
}

/** Apply a scale factor, rounding off the binary noise (12.3 rather than 12.299999). */
function scaled(raw, sf) {
  if (raw === null || sf === null) {
    return null;
  }
  const value = raw * 10 ** sf;
  return sf < 0 ? Number(value.toFixed(-sf)) : value;
}

const u16 = (word) => (word === undefined || word === 0xffff ? null : word);
const s16 = (word) => (word === undefined || word === 0x8000 ? null : int16(word));
const acc32 = (high, low) => {
  const value = high * 0x10000 + low;
  return value === 0 ? null : value;
};
const bits32 = (high, low) => {
  const value = high * 0x10000 + low;
  return value === 0xffffffff ? null : value;
};
function float32(high, low) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt16BE(high, 0);
  buffer.writeUInt16BE(low, 2);
  const value = buffer.readFloatBE(0);
  return Number.isFinite(value) ? value : null;
}

/** A SunSpec string: two characters per register, NUL-padded. */
export function decodeString(words) {
  const buffer = Buffer.alloc(words.length * 2);
  words.forEach((word, index) => buffer.writeUInt16BE(word, index * 2));
  const end = buffer.indexOf(0);
  return buffer
    .subarray(0, end === -1 ? buffer.length : end)
    .toString('latin1')
    .replace(/[^\x20-\x7e]/g, '')
    .trim();
}

/** The identity of the device, from the words of model 1 (id register included). */
export function decodeCommon(words) {
  return {
    manufacturer: decodeString(words.slice(2, 18)),
    model: decodeString(words.slice(18, 34)),
    options: decodeString(words.slice(34, 42)),
    version: decodeString(words.slice(42, 50)),
    serial: decodeString(words.slice(50, 66)),
  };
}

/** The active event names of an Evt1 bitfield (none when not implemented). */
export function activeEvents(evt1) {
  if (evt1 === null) {
    return [];
  }
  return EVENT_BITS.filter((_, bit) => Math.floor(evt1 / 2 ** bit) % 2 === 1);
}

/**
 * Decode an inverter model block, as the registers say.
 * @param {number} modelId 101-103 or 111-113
 * @param {number[]} words the block, id register included
 */
export function decodeInverterRaw(modelId, words) {
  const phases = PHASES[modelId];
  return modelId >= 111 ? decodeFloatInverter(words, phases) : decodeIntInverter(words, phases);
}

/**
 * Decode an inverter model block, without the values parked at 0 at night.
 * @param {number} modelId 101-103 or 111-113
 * @param {number[]} words the block, id register included
 */
export function decodeInverter(modelId, words) {
  return withoutParkedValues(decodeInverterRaw(modelId, words));
}

function withoutParkedValues(raw) {
  const running = RUNNING_STATES.has(raw.state);
  if (running) {
    return { ...raw, running };
  }
  // Parked at 0 at night (see the header): not a measurement.
  return {
    ...raw,
    running,
    frequency: null,
    phaseVoltages: raw.phaseVoltages.map(() => null),
    temperature: null,
  };
}

function decodeIntInverter(w, phases) {
  const aSf = scaleFactor(w[INT.A_SF]);
  const vSf = scaleFactor(w[INT.V_SF]);
  const tSf = scaleFactor(w[INT.Tmp_SF]);
  const range = [...Array(phases).keys()];
  return {
    acPower: scaled(s16(w[INT.W]), scaleFactor(w[INT.W_SF])),
    acCurrent: scaled(u16(w[INT.A]), aSf),
    phaseCurrents: range.map((i) => scaled(u16(w[INT.AphA + i]), aSf)),
    phaseVoltages: range.map((i) => scaled(u16(w[INT.PhVphA + i]), vSf)),
    frequency: scaled(u16(w[INT.Hz]), scaleFactor(w[INT.Hz_SF])),
    energyTotalWh: scaled(acc32(w[INT.WH], w[INT.WH + 1]), scaleFactor(w[INT.WH_SF])),
    dcCurrent: scaled(u16(w[INT.DCA]), scaleFactor(w[INT.DCA_SF])),
    dcVoltage: scaled(u16(w[INT.DCV]), scaleFactor(w[INT.DCV_SF])),
    dcPower: scaled(s16(w[INT.DCW]), scaleFactor(w[INT.DCW_SF])),
    temperature: scaled(s16(w[INT.TmpCab]), tSf),
    state: u16(w[INT.St]),
    vendorState: u16(w[INT.StVnd]),
    events: bits32(w[INT.Evt1], w[INT.Evt1 + 1]),
  };
}

function decodeFloatInverter(w, phases) {
  const f = (offset) => float32(w[offset], w[offset + 1]);
  const range = [...Array(phases).keys()];
  const energy = f(FLOAT.WH);
  return {
    acPower: f(FLOAT.W),
    acCurrent: f(FLOAT.A),
    phaseCurrents: range.map((i) => f(FLOAT.AphA + 2 * i)),
    phaseVoltages: range.map((i) => f(FLOAT.PhVphA + 2 * i)),
    frequency: f(FLOAT.Hz),
    energyTotalWh: energy === 0 ? null : energy,
    dcCurrent: f(FLOAT.DCA),
    dcVoltage: f(FLOAT.DCV),
    dcPower: f(FLOAT.DCW),
    temperature: f(FLOAT.TmpCab),
    state: u16(w[FLOAT.St]),
    vendorState: u16(w[FLOAT.StVnd]),
    events: bits32(w[FLOAT.Evt1], w[FLOAT.Evt1 + 1]),
  };
}

/**
 * Decode model 160: one entry per tracker.
 * @param {number[]} words the block, id register included
 */
export function decodeMppt(words) {
  const aSf = scaleFactor(words[MPPT.DCA_SF]);
  const vSf = scaleFactor(words[MPPT.DCV_SF]);
  const wSf = scaleFactor(words[MPPT.DCW_SF]);
  const declared = u16(words[MPPT.N]) ?? 0;
  // Never trust N beyond the length the block really has.
  const fits = Math.floor((words.length - MPPT.first) / MPPT.size);
  const trackers = [];
  for (let i = 0; i < Math.min(declared, fits); i += 1) {
    const at = MPPT.first + i * MPPT.size;
    trackers.push({
      index: i + 1,
      label: decodeString(words.slice(at + MPPT.IDStr, at + MPPT.IDStr + 8)),
      current: scaled(u16(words[at + MPPT.DCA]), aSf),
      voltage: scaled(u16(words[at + MPPT.DCV]), vSf),
      power: scaled(u16(words[at + MPPT.DCW]), wSf),
    });
  }
  return trackers;
}

// --- Discovery -------------------------------------------------------------------

/**
 * Walk the SunSpec model list and read the identity.
 * @param {import('./modbus.js').ModbusClient} client
 * @returns {Promise<object>} the layout
 * @throws {SunSpecError} when the map is not SunSpec or has no inverter model
 */
export async function scanLayout(client) {
  let base;
  for (const candidate of SUNSPEC_BASES) {
    try {
      const words = await client.read(candidate, 2);
      if (words[0] === MARKER[0] && words[1] === MARKER[1]) {
        base = candidate;
        break;
      }
    } catch (err) {
      // An address the device does not have: try the next one.
      if (!(err instanceof ModbusException) || err.code === 10 || err.code === 11) {
        throw err;
      }
    }
  }
  if (base === undefined) {
    throw new SunSpecError('notSunSpec', 'No SunSpec marker at 40000, 0 or 50000');
  }
  const models = [];
  let address = base + 2;
  while (models.length < MAX_MODELS && address + 1 <= 0xffff) {
    const [id, length] = await client.read(address, 2);
    if (id === END || length === 0) {
      break;
    }
    models.push({ id, address, length });
    address += 2 + length;
  }
  const find = (ids) =>
    ids.map((id) => models.find((model) => model.id === id)).find(Boolean) ?? null;

  const common = find([COMMON_MODEL]);
  const identity = common
    ? decodeCommon(await client.read(common.address, Math.min(common.length + 2, 68)))
    : { manufacturer: '', model: '', options: '', version: '', serial: '' };
  const inverter = find(INVERTER_INT) ?? find(INVERTER_FLOAT);
  if (!inverter) {
    throw new SunSpecError(
      'noInverter',
      `No SunSpec inverter model (models ${models.map((model) => model.id).join(', ')})`,
    );
  }
  const mpptModel = find([MPPT_MODEL]);
  const layout = {
    base,
    models: models.map((model) => model.id),
    identity,
    inverter: { id: inverter.id, address: inverter.address, length: inverter.length },
    phases: PHASES[inverter.id],
    mppt: mpptModel ? { address: mpptModel.address, length: mpptModel.length, count: 0 } : null,
  };
  // What the inverter really implements, from one reading: a feature is only
  // created for a value it reports.
  const reading = await readValues(client, layout);
  layout.mppt &&= { ...layout.mppt, count: reading.trackers.length };
  layout.has = {
    acCurrent: reading.raw.acCurrent !== null,
    phaseVoltages: reading.raw.phaseVoltages.map((value) => value !== null),
    dcPower: reading.raw.dcPower !== null,
    dcVoltage: reading.raw.dcVoltage !== null,
    dcCurrent: reading.raw.dcCurrent !== null,
    temperature: reading.raw.temperature !== null,
    energy: reading.raw.energyTotalWh !== null,
    trackerVoltage: reading.trackers.some((tracker) => tracker.voltage !== null),
    trackerCurrent: reading.trackers.some((tracker) => tracker.current !== null),
  };
  return { layout, reading };
}

/**
 * Read the measurements: one request for the inverter model, one for model 160.
 * @returns {Promise<object>} the reading, plus `raw` (before the night filter)
 */
export async function readValues(client, layout) {
  const { inverter } = layout;
  const words = await client.read(inverter.address, inverter.length + 2);
  if (words[0] !== inverter.id) {
    // The map moved (firmware update): the layout must be scanned again.
    throw new SunSpecError('noInverter', `Model ${inverter.id} no longer at ${inverter.address}`);
  }
  const raw = decodeInverterRaw(inverter.id, words);
  const reading = withoutParkedValues(raw);
  let trackers = [];
  if (layout.mppt) {
    const block = await client.read(layout.mppt.address, layout.mppt.length + 2);
    if (block[0] === MPPT_MODEL) {
      trackers = decodeMppt(block);
    }
  }
  return { ...reading, trackers, raw };
}

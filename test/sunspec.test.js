// -----------------------------------------------------------------------------
// The SunSpec map, decoded from the register images of a real KACO
// blueplanet 8.6 TL3 INT (firmware V5.53), by day and by night, served over
// TCP by the fake Modbus server. The expected values are those the
// kaco-modbus library pins on the same images (tests/test_readings.py and
// tests/test_asleep.py), recomputed by hand from the registers.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ModbusClient } from '../src/modbus.js';
import {
  EVENT_BITS,
  SunSpecError,
  activeEvents,
  decodeInverter,
  decodeInverterRaw,
  readValues,
  scanLayout,
} from '../src/sunspec.js';
import { createFakeModbusServer } from './helpers/fakeModbus.js';
import {
  loadImage,
  modelAddress,
  patch,
  unitFrom,
  withString,
  withoutModel,
} from './helpers/kaco.js';

async function withInverter(image, run) {
  const server = await createFakeModbusServer({
    units: { 1: unitFrom(typeof image === 'string' ? loadImage(image) : image) },
    maxConnections: 1,
    anyUnit: true,
  });
  const client = new ModbusClient({
    host: server.host,
    port: server.port,
    unitId: 1,
    timeoutMs: 500,
  });
  try {
    return await run(client, server);
  } finally {
    client.close();
    await server.close();
  }
}

const block = (image, id) => {
  const start = modelAddress(image, id);
  const words = [];
  for (let a = start; a < start + 2 + image.get(start + 1); a += 1) {
    words.push(image.get(a));
  }
  return words;
};

test('the layout of a real blueplanet 8.6 TL3: models, identity, what it implements', async () => {
  await withInverter('producing', async (client, server) => {
    const { layout } = await scanLayout(client);
    assert.equal(layout.base, 40000);
    assert.deepEqual(
      layout.models,
      [1, 103, 113, 120, 121, 122, 123, 126, 129, 130, 132, 135, 136, 160, 64204],
    );
    assert.deepEqual(layout.identity, {
      manufacturer: 'KACO new energy',
      model: 'blueplanet 8.6 TL3 INT',
      options: '086L32',
      version: 'V5.53',
      serial: '8.6TL00000000',
    });
    assert.deepEqual(layout.inverter, { id: 103, address: 40070, length: 50 });
    assert.equal(layout.phases, 3);
    assert.deepEqual(layout.mppt, { address: 40858, length: 48, count: 2 });
    assert.deepEqual(layout.has, {
      acCurrent: true,
      phaseVoltages: [true, true, true],
      dcPower: true,
      dcVoltage: true,
      dcCurrent: true,
      temperature: true,
      energy: true,
      trackerVoltage: true,
      trackerCurrent: true,
    });
    // Nothing but reads.
    assert.ok(server.requests.every((request) => request.functionCode === 3));
  });
});

test('a reading by day: every value as the registers say, scale factors applied', async () => {
  await withInverter('producing', async (client) => {
    const { layout } = await scanLayout(client);
    const reading = await readValues(client, layout);
    assert.equal(reading.acPower, 1000); // 100 × 10^1
    assert.equal(reading.acCurrent, 4.84);
    assert.deepEqual(reading.phaseCurrents, [1.64, 1.62, 1.57]);
    assert.deepEqual(reading.phaseVoltages, [226.5, 228.2, 227.8]);
    assert.equal(reading.frequency, 49.944); // read unsigned: 49944 > 0x8000
    assert.equal(reading.energyTotalWh, 12187169);
    assert.equal(reading.dcPower, 1020);
    assert.equal(reading.dcVoltage, 443.7);
    assert.equal(reading.dcCurrent, 2.3);
    assert.equal(reading.temperature, 46.9);
    assert.equal(reading.state, 4);
    assert.equal(reading.running, true);
    assert.equal(reading.events, 0);
    assert.deepEqual(reading.trackers, [
      { index: 1, label: 'MPPT 0', current: 1.02, voltage: 355.1, power: 360 },
      { index: 2, label: 'MPPT 1', current: 1.22, voltage: 533, power: 650 },
    ]);
  });
});

test('a reading at night: asleep, the parked zeros withheld, power and energy kept', async () => {
  await withInverter('asleep', async (client) => {
    const { layout } = await scanLayout(client);
    const reading = await readValues(client, layout);
    assert.equal(reading.state, 2);
    assert.equal(reading.running, false);
    // The registers say 0 Hz, 0 V and 0 °C: the grid is live, it is not freezing.
    assert.equal(reading.raw.frequency, 0);
    assert.deepEqual(reading.raw.phaseVoltages, [0, 0, 0]);
    assert.equal(reading.raw.temperature, 0);
    assert.equal(reading.frequency, null);
    assert.deepEqual(reading.phaseVoltages, [null, null, null]);
    assert.equal(reading.temperature, null);
    // Genuine zeros, and the meter that keeps counting.
    assert.equal(reading.acPower, 0);
    assert.equal(reading.dcPower, 0);
    assert.equal(reading.acCurrent, 0);
    assert.equal(reading.energyTotalWh, 12187710);
    assert.deepEqual(
      reading.trackers.map((tracker) => tracker.power),
      [0, 0],
    );
    // Model 160 says "cabinet open" every night: its event field is not read.
    assert.deepEqual(activeEvents(reading.events), []);
    // A night discovery still creates the night-parked features.
    assert.equal(layout.has.temperature, true);
    assert.deepEqual(layout.has.phaseVoltages, [true, true, true]);
  });
});

test('the float model 113 carries the same values as 103 on this inverter', () => {
  const image = loadImage('producing');
  const integer = decodeInverterRaw(103, block(image, 103));
  const float = decodeInverterRaw(113, block(image, 113));
  for (const key of [
    'acPower',
    'acCurrent',
    'energyTotalWh',
    'dcPower',
    'dcVoltage',
    'temperature',
  ]) {
    assert.ok(
      Math.abs(float[key] - integer[key]) <= Math.max(10, Math.abs(integer[key]) * 0.01),
      `${key}: ${float[key]} vs ${integer[key]}`,
    );
  }
  assert.equal(float.state, integer.state);
  float.phaseVoltages.forEach((value, i) =>
    assert.ok(Math.abs(value - integer.phaseVoltages[i]) < 1),
  );
});

test('without an integer model, the float model is read', async () => {
  await withInverter(withoutModel(loadImage('producing'), 103), async (client) => {
    const { layout } = await scanLayout(client);
    assert.equal(layout.inverter.id, 113);
    const reading = await readValues(client, layout);
    assert.ok(Math.abs(reading.acPower - 1000) <= 10);
    assert.equal(reading.state, 4);
  });
});

test('a single-phase inverter (model 101): one phase voltage', async () => {
  // 101, 102 and 103 share their layout: only the phases differ.
  const image = patch(withoutModel(loadImage('producing'), 113), 103, { 0: 101 });
  await withInverter(image, async (client) => {
    const { layout } = await scanLayout(client);
    assert.equal(layout.inverter.id, 101);
    assert.equal(layout.phases, 1);
    assert.deepEqual(layout.has.phaseVoltages, [true]);
    const reading = await readValues(client, layout);
    assert.deepEqual(reading.phaseVoltages, [226.5]);
  });
});

test('without model 160, no tracker', async () => {
  await withInverter(withoutModel(loadImage('producing'), 160), async (client) => {
    const { layout } = await scanLayout(client);
    assert.equal(layout.mppt, null);
    assert.deepEqual((await readValues(client, layout)).trackers, []);
  });
});

test('not implemented values read as null: sentinels and scale factors', () => {
  const image = loadImage('producing');
  const words = block(image, 103);
  words[33] = 0x8000; // TmpCab
  words[13] = 0x8000; // V_SF
  words[24] = 0;
  words[25] = 0; // WH acc32: 0 = not implemented
  words[40] = 0xffff;
  words[41] = 0xffff; // Evt1
  const reading = decodeInverter(103, words);
  assert.equal(reading.temperature, null);
  assert.deepEqual(reading.phaseVoltages, [null, null, null]);
  assert.equal(reading.energyTotalWh, null);
  assert.equal(reading.events, null);
  assert.deepEqual(activeEvents(reading.events), []);
});

test('event flags and the fault state', () => {
  assert.equal(EVENT_BITS.length, 16);
  assert.deepEqual(activeEvents(0), []);
  assert.deepEqual(activeEvents(2 ** 7 + 2 ** 10), ['over_temperature', 'ac_over_voltage']);
  assert.deepEqual(activeEvents(2 ** 15), ['hardware_test_failure']);
  const image = loadImage('producing');
  const words = block(image, 103);
  words[38] = 7; // St: fault
  words[41] = 1; // Evt1 bit 0: ground fault
  const reading = decodeInverter(103, words);
  assert.equal(reading.running, false);
  assert.deepEqual(activeEvents(reading.events), ['ground_fault']);
});

test('the identity of another manufacturer is read as it is', async () => {
  const image = withString(loadImage('producing'), 2, 16, 'SMA');
  await withInverter(image, async (client) => {
    const { layout } = await scanLayout(client);
    assert.equal(layout.identity.manufacturer, 'SMA');
  });
});

test('a Modbus device without SunSpec map, and a map without inverter', async () => {
  const notSunSpec = new Map(loadImage('producing'));
  notSunSpec.set(40000, 0);
  await withInverter(notSunSpec, async (client) => {
    await assert.rejects(
      scanLayout(client),
      (err) => err instanceof SunSpecError && err.code === 'notSunSpec',
    );
  });
  const noInverter = withoutModel(withoutModel(loadImage('producing'), 103), 113);
  await withInverter(noInverter, async (client) => {
    await assert.rejects(
      scanLayout(client),
      (err) => err instanceof SunSpecError && err.code === 'noInverter',
    );
  });
});

test('the map moved under a known layout (firmware update): noInverter', async () => {
  await withInverter('producing', async (client, server) => {
    const { layout } = await scanLayout(client);
    server.units[1].holding.set(40070, 0x1234);
    await assert.rejects(readValues(client, layout), (err) => err.code === 'noInverter');
  });
});

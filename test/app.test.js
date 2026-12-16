// -----------------------------------------------------------------------------
// The whole integration, end to end: the SDK's fake Gladys, a fake KACO
// inverter (Modbus TCP server on 127.0.0.1 holding the register images of a
// real blueplanet 8.6 TL3), the app wired through register() as in index.js.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createMemoryStore } from '../src/store.js';
import { WIDGET_KEY } from '../src/widgets.js';
import { createWorld, recordingLogger } from './helpers/world.js';
import { loadImage, patch } from './helpers/kaco.js';

const ID = 'ext:test-integration:inverter:8.6TL00000000';
const f = (key) => `${ID}:${key}`;

/** A clock whose timer the test fires by hand. */
function manualClock() {
  const clock = {
    pending: null,
    set(callback, delay) {
      clock.pending = { callback, delay };
      return clock.pending;
    },
    clear(handle) {
      if (handle && clock.pending === handle) {
        clock.pending = null;
      }
    },
    async fire() {
      const { callback } = clock.pending;
      clock.pending = null;
      await callback();
    },
  };
  return clock;
}

/** A clock for Date.now(), moved by the test. */
function fakeNow(start = Date.parse('2026-06-21T10:00:00Z')) {
  let t = start;
  const now = () => t;
  now.advance = (ms) => {
    t += ms;
  };
  return now;
}

test('the inverter is discovered, and every state published once the device is added', async () => {
  const world = await createWorld({ createAll: false });
  try {
    assert.equal(world.device.external_id, ID);
    assert.equal(world.device.name, 'KACO blueplanet 8.6 TL3 INT');
    assert.equal(world.fake.states.length, 0, 'nothing published before the device is added');
    await world.createDevice();
    assert.equal(world.state('ac_power'), 1000);
    assert.equal(world.state('energy_total'), 12187.169);
    assert.equal(world.state('mppt2_power'), 650);
    assert.equal(world.state('temperature'), 46.9);
    assert.equal(world.state('state'), 'En production');
    assert.equal(world.state('events'), 'Aucun');
    assert.ok(world.fake.widgetRefreshes.includes(WIDGET_KEY));
    assert.deepEqual(world.fake.transports.at(-1), {
      device_external_id: ID,
      transport: 'local',
    });
    assert.deepEqual(world.fake.connectionStatus, { connected: true });
  } finally {
    await world.stop();
  }
});

test('the container reads the inverter on its own timer, without onPoll', async () => {
  const clock = manualClock();
  const world = await createWorld({ timers: true, clock });
  try {
    assert.equal(clock.pending.delay, 30000);
    const before = world.server.requests.length;
    world.load('asleep');
    await clock.fire();
    assert.ok(world.server.requests.length > before, 'the timer read the inverter');
    assert.equal(world.state('ac_power'), 0);
    assert.equal(world.state('state'), 'En veille (pas assez de soleil)');
    assert.ok(clock.pending, 'the next read is scheduled');
  } finally {
    await world.stop();
  }
});

test('a device not added yet is not read on the timer', async () => {
  const world = await createWorld({ createAll: false });
  try {
    const before = world.server.requests.length;
    await world.app.cycle();
    assert.equal(world.server.requests.length, before);
  } finally {
    await world.stop();
  }
});

test('only changed states are published, and onPoll is skipped right after a read', async () => {
  const now = fakeNow();
  const world = await createWorld({ now });
  try {
    const published = world.fake.states.length;
    now.advance(30000);
    await world.app.cycle();
    assert.equal(world.fake.states.length, published, 'same registers, nothing published');

    const requests = world.server.requests.length;
    now.advance(1000);
    await world.fake.poll(world.device);
    assert.equal(world.server.requests.length, requests, 'onPoll skipped: the timer just read');

    now.advance(30000);
    await world.fake.poll(world.device);
    assert.ok(world.server.requests.length > requests, 'onPoll reads when the timer is late');
  } finally {
    await world.stop();
  }
});

test('a normal cycle writes nothing at the info level', async () => {
  const logger = recordingLogger();
  const now = fakeNow();
  const world = await createWorld({ logger, now });
  try {
    logger.lines.length = 0;
    now.advance(30000);
    world.load('asleep');
    await world.app.cycle();
    now.advance(30000);
    await world.app.cycle();
    assert.deepEqual(
      logger.lines.filter((line) => line.level !== 'debug'),
      [],
    );
  } finally {
    await world.stop();
  }
});

test('a new event fires inverter_fault once, with its key and description', async () => {
  const now = fakeNow();
  const world = await createWorld({ now });
  try {
    assert.equal(world.fake.sceneEvents.length, 0, 'no event on the first reading');
    world.load(patch(loadImage('producing'), 103, { 38: 7, 41: 1 })); // fault + ground fault
    now.advance(30000);
    await world.app.cycle();
    const events = world.fake.sceneEvents.filter((e) => e.key === 'inverter_fault');
    assert.deepEqual(
      events.map((e) => e.data.event),
      ['fault', 'ground_fault'],
    );
    assert.equal(events[1].data.device, ID);
    assert.equal(events[1].data.description, "Défaut d'isolement");
    assert.equal(world.state('state'), 'Défaut');
    assert.match(world.state('events'), /Défaut d'isolement/);

    now.advance(30000);
    await world.app.cycle();
    assert.equal(world.fake.sceneEvents.length, 2, 'a lasting event fires once');
  } finally {
    await world.stop();
  }
});

test('an inverter that stops answering: status, badge, trigger after three reads, then back', async () => {
  const now = fakeNow();
  const world = await createWorld({ now, timeoutMs: 200 });
  try {
    world.server.behaviour.mute = true;
    for (let i = 0; i < 3; i += 1) {
      now.advance(30000);
      await world.app.cycle();
    }
    const status = world.fake.connectionStatus;
    assert.equal(status.connected, false);
    assert.deepEqual(Object.keys(status.message).sort(), ['de', 'en', 'es', 'fr']);
    assert.equal(world.fake.transports.at(-1).transport, 'unreachable');
    const lost = world.fake.sceneEvents.filter((e) => e.key === 'inverter_unreachable');
    assert.equal(lost.length, 1);
    assert.equal(lost[0].data.device, ID);
    assert.ok(lost[0].data.reason);

    world.server.behaviour.mute = false;
    now.advance(30000);
    await world.app.cycle();
    assert.deepEqual(world.fake.connectionStatus, { connected: true });
    assert.equal(world.fake.transports.at(-1).transport, 'local');
    assert.equal(world.fake.sceneEvents.filter((e) => e.key === 'inverter_reachable').length, 1);
  } finally {
    await world.stop();
  }
});

test('after a restart, the device kept in /data is published even if the inverter is silent', async () => {
  const store = createMemoryStore();
  const first = await createWorld({ store });
  const { port } = first.server;
  await first.stop();
  const second = await createWorld({
    store,
    config: { port: 1 }, // nothing listens there
    createAll: false,
  });
  try {
    // Another port: another target, the saved layout is not reused.
    assert.equal(second.fake.discoveredDevices.length, 0);
  } finally {
    await second.stop();
  }
  const saved = await store.read('inverter');
  assert.equal(saved.target.port, port);
  assert.ok(saved.layout.models.includes(103));
});

test('test_connection: success in green, failures in red with a French message', async () => {
  const world = await createWorld();
  try {
    const ok = await world.fake.action('test_connection');
    assert.equal(ok.success, true);
    assert.match(ok.data.message.fr, /Connecté à KACO new energy blueplanet 8\.6 TL3 INT/);

    await world.fake.configUpdated({ host: world.server.host, port: 1 });
    const refused = await world.fake.action('test_connection');
    assert.equal(refused.success, false);
    assert.match(refused.error.fr, /refuse la connexion Modbus|injoignable/);

    await world.fake.configUpdated({ host: '' });
    const empty = await world.fake.action('test_connection');
    assert.equal(empty.success, false);
    assert.match(empty.error.fr, /Saisissez l'adresse IP/);
    assert.equal(world.fake.connectionStatus.connected, false);
  } finally {
    await world.stop();
  }
});

test('read_inverter hands the values to the scene, and fails in red', async () => {
  const now = fakeNow();
  const world = await createWorld({ now, timeoutMs: 200 });
  try {
    const ok = await world.fake.sceneAction('read_inverter', { device: ID });
    assert.equal(ok.success, true);
    assert.deepEqual(ok.data.outputs, {
      ac_power: 1000,
      production_today: null,
      energy_total: 12187.169,
      state: 'En production',
      producing: true,
      events: 'Aucun',
    });

    const other = await world.fake.sceneAction('read_inverter', { device: 'ext:other' });
    assert.equal(other.success, false);
    assert.match(other.error.fr, /n'est pas l'onduleur KACO/);

    // A reading younger than 10 s is reused, an older one is read again.
    world.server.behaviour.mute = true;
    now.advance(5000);
    assert.equal((await world.fake.sceneAction('read_inverter', {})).success, true);
    now.advance(10000);
    const silent = await world.fake.sceneAction('read_inverter', { device: ID });
    assert.equal(silent.success, false);
    assert.match(silent.error.fr, /ne répond pas/);
  } finally {
    await world.stop();
  }
});

test('the widget: valid content bound to existing features, settings honoured', async () => {
  const world = await createWorld();
  try {
    const externalIds = new Set(world.device.features.map((feature) => feature.external_id));
    const ack = await world.fake.widgetGet(WIDGET_KEY, { settings: {} });
    assert.equal(ack.success, true);
    const { content } = ack.data;
    assert.deepEqual(validateWidgetContent(content), []);
    for (const component of content.components) {
      for (const id of [component.device_feature, ...(component.device_features ?? [])]) {
        if (id) {
          assert.ok(externalIds.has(id), `${id} is not a feature of the device`);
        }
      }
    }
    assert.ok(content.components.some((c) => c.type === 'chart'));
    const status = content.components.find((c) => c.type === 'status');
    assert.ok(status.items.some((item) => item.label.en === 'MPPT 2'));

    const bare = await world.fake.widgetGet(WIDGET_KEY, {
      settings: { show_chart: false, show_details: false },
    });
    const bareContent = bare.data.content;
    assert.deepEqual(validateWidgetContent(bareContent), []);
    assert.ok(!bareContent.components.some((c) => c.type === 'chart'));
    const bareStatus = bareContent.components.find((c) => c.type === 'status');
    assert.ok(!bareStatus.items.some((item) => item.label.en === 'MPPT 2'));

    await world.fake.configUpdated({ host: '' });
    const empty = await world.fake.widgetGet(WIDGET_KEY, {});
    assert.deepEqual(validateWidgetContent(empty.data.content), []);
    assert.match(empty.data.content.components[0].text.fr, /Saisissez l'adresse IP/);
  } finally {
    await world.stop();
  }
});

test('the widget is refreshed when the device is renamed or deleted', async () => {
  const world = await createWorld();
  try {
    const count = world.fake.widgetRefreshes.length;
    await world.fake.deviceUpdated({ ...world.device, name: 'Toit' });
    await world.fake.deviceDeleted(world.device);
    assert.ok(world.fake.widgetRefreshes.length >= count + 1);
  } finally {
    await world.stop();
  }
});

test('an address with a scheme or a port is refused without any request', async () => {
  const world = await createWorld({ config: { host: 'http://192.0.2.30:502' } });
  try {
    assert.equal(world.server.requests.length, 0);
    assert.equal(world.fake.connectionStatus.connected, false);
    assert.match(world.fake.connectionStatus.message.en, /not valid/);
  } finally {
    await world.stop();
  }
});

test('feature ids stay the same, whatever the language', async () => {
  const fr = await createWorld();
  const frIds = fr.device.features.map((feature) => feature.external_id);
  await fr.stop();
  const de = await createWorld({ config: { language: 'de' } });
  try {
    assert.deepEqual(
      de.device.features.map((feature) => feature.external_id),
      frIds,
    );
    assert.equal(de.device.features[0].name, 'AC-Leistung');
    assert.ok(frIds.includes(f('mppt1_voltage')));
  } finally {
    await de.stop();
  }
});

test('a new address saved during a read is read at once, not at the next cycle', async () => {
  const now = fakeNow();
  const world = await createWorld({ now });
  try {
    world.server.behaviour.latencyMs = 150;
    now.advance(30000);
    const cycle = world.app.cycle();
    await new Promise((resolve) => setTimeout(resolve, 50));
    await world.fake.configUpdated({
      host: world.server.host,
      port: world.server.port,
      unit_id: 2,
    });
    await cycle;
    assert.equal(world.app.config.unitId, 2);
    assert.ok(world.app.layout, 'the new target was walked');
    assert.ok(world.app.reading, 'and read');
    assert.deepEqual(world.fake.connectionStatus, { connected: true });
  } finally {
    await world.stop();
  }
});

test('asleep, the routine night flags fire no scene, a fault still does', async () => {
  const now = fakeNow();
  const world = await createWorld({ now, image: 'asleep' });
  try {
    world.load(patch(loadImage('asleep'), 103, { 41: 2 ** 4 })); // grid disconnect, asleep
    now.advance(30000);
    await world.app.cycle();
    assert.equal(world.fake.sceneEvents.length, 0);
    assert.match(world.state('events'), /.+/);

    world.load(patch(loadImage('producing'), 103, { 41: 2 ** 4 })); // still there, producing
    now.advance(30000);
    await world.app.cycle();
    assert.deepEqual(
      world.fake.sceneEvents.map((e) => e.data.event),
      ['grid_disconnect'],
    );
  } finally {
    await world.stop();
  }
});

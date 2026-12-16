// -----------------------------------------------------------------------------
// The register images of a real KACO blueplanet 8.6 TL3 INT (firmware V5.53),
// by day and by night, loaded into the fake Modbus server, and variants built
// from them (another manufacturer, a single-phase inverter, a model missing).
//
// Captured by g4bri3lDev/kaco-modbus (Apache-2.0), serial number replaced
// there; stored in test/fixtures/kaco/ as { base, words }.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { createUnit } from './fakeModbus.js';

export const IMAGES = {
  producing: 'blueplanet-8.6-tl3-producing.json',
  asleep: 'blueplanet-8.6-tl3-asleep.json',
};

/** An image as a Map(address → word). */
export function loadImage(name) {
  const { base, words } = JSON.parse(
    readFileSync(new URL(`../fixtures/kaco/${IMAGES[name] ?? name}`, import.meta.url), 'utf8'),
  );
  return new Map(words.map((word, index) => [base + index, word]));
}

/** Where a model starts in an image (its id register). */
export function modelAddress(image, id) {
  let address = 40002;
  while (image.get(address) !== 0xffff) {
    if (image.get(address) === id) {
      return address;
    }
    address += 2 + image.get(address + 1);
  }
  throw new Error(`model ${id} not in the image`);
}

/** A copy of an image without a model: the chain stays contiguous. */
export function withoutModel(image, id) {
  const start = modelAddress(image, id);
  const span = 2 + image.get(start + 1);
  const next = new Map();
  for (const [address, word] of image) {
    if (address < start) {
      next.set(address, word);
    } else if (address >= start + span) {
      next.set(address - span, word);
    }
  }
  return next;
}

/** A copy with registers changed, by model and offset. */
export function patch(image, id, changes) {
  const start = modelAddress(image, id);
  const next = new Map(image);
  for (const [offset, word] of Object.entries(changes)) {
    next.set(start + Number(offset), word & 0xffff);
  }
  return next;
}

/** A copy with a string field of model 1 replaced (offset, registers). */
export function withString(image, offset, registers, text) {
  const buffer = Buffer.alloc(registers * 2);
  buffer.write(text, 'latin1');
  const changes = {};
  for (let i = 0; i < registers; i += 1) {
    changes[offset + i] = buffer.readUInt16BE(i * 2);
  }
  return patch(image, 1, changes);
}

/** A fake Modbus unit holding an image. */
export function unitFrom(image) {
  const unit = createUnit();
  for (const [address, word] of image) {
    unit.holding.set(address, word);
  }
  return unit;
}

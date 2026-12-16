// -----------------------------------------------------------------------------
// Scene action `read_inverter`: read the inverter now and hand its values to
// the next actions of the scene ({{...ac_power}}, {{...production_today}}...),
// e.g. for a daily production message at sunset. The device states hold the
// same values, but a scene cannot put a device state into a message text with
// the state in words, nor be sure it is fresh: this action can.
//
// A reading younger than 10 s is reused (no second request). Every failure
// throws an ActionFailure, shown in red by Gladys.
// -----------------------------------------------------------------------------

import { ActionFailure, SCENE_ERRORS, eventsLine, pick, stateText } from './i18n.js';
import { eventKeys, stateName } from './devices.js';

export const SCENE_ACTIONS_KEYS = { readInverter: 'read_inverter' };
export const FRESH_MS = 10 * 1000;

/**
 * @param {object} options
 * @param {() => object} options.config
 * @param {() => object} options.inverter the app's inverter access: { externalId(), fresh(maxAgeMs), todayWh() }
 */
export function createSceneActions({ config, inverter }) {
  return {
    async [SCENE_ACTIONS_KEYS.readInverter](fields = {}) {
      const { language } = config();
      const access = inverter();
      if (!access.configured()) {
        throw new ActionFailure(SCENE_ERRORS.notConfigured);
      }
      const externalId = access.externalId();
      if (fields.device && externalId && fields.device !== externalId) {
        throw new ActionFailure(SCENE_ERRORS.unknownDevice);
      }
      // Throws an ActionFailure with the reason when the inverter does not answer.
      const reading = await access.fresh(FRESH_MS);
      const todayWh = access.todayWh();
      const name = stateName(reading.state);
      return {
        ac_power: reading.acPower === null ? null : Math.max(Math.round(reading.acPower), 0),
        production_today: todayWh === null ? null : Math.round(todayWh) / 1000,
        energy_total:
          reading.energyTotalWh === null ? null : Math.round(reading.energyTotalWh) / 1000,
        state: reading.state === null ? '' : pick(stateText(name, reading.state), language),
        producing: name === 'producing' || name === 'throttled',
        events: eventsLine(eventKeys(reading), language),
      };
    },
  };
}

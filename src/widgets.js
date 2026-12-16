// -----------------------------------------------------------------------------
// The "KACO inverter" dashboard widget: production now, today and in total,
// the cabinet temperature, a 24 h production chart, and a status list (state,
// events, panels, MPP trackers, grid, time of the reading).
//
// A widget never costs a request to the inverter when the device is created:
// the content comes from the reading of the last cycle. Tiles and chart are
// bound to the published features when the device exists in Gladys (the core
// then animates them live from the states); otherwise the tiles carry the
// cached values.
//
// Budget of the core: 8 components, 6 tiles, 1 focal, 1 status. This content
// uses at most 4 tiles + 1 chart + 1 status = 6. The chart and the detail rows
// (panels, trackers, grid) each have a setting to hide them.
// -----------------------------------------------------------------------------

import {
  WIDGET_CHART_INTERVALS,
  WIDGET_CHART_TYPES,
  WIDGET_COLORS,
} from '@gladysassistant/integration-sdk';
import {
  WIDGET_MESSAGES,
  WIDGET_TEXT,
  eventsLine,
  formatNumber,
  localize,
  stateText,
} from './i18n.js';
import { FEATURES, eventKeys, inverterIds, stateName } from './devices.js';

export const WIDGET_KEY = 'kaco_inverter';
export const WIDGET_TTL_SECONDS = 60;

const PRODUCING = new Set(['producing', 'starting']);
const WARNING = new Set(['throttled', 'shutting_down', 'off']);

export function messageContent(message) {
  return {
    ttl_seconds: WIDGET_TTL_SECONDS,
    components: [{ type: 'text', variant: 'body', text: message }],
  };
}

export const notConfiguredContent = () => messageContent(WIDGET_MESSAGES.notConfigured);
export const noDataContent = () => messageContent(WIDGET_MESSAGES.noData);

/** A widget setting left empty (a widget placed before it existed) means "shown". */
const shown = (value) => value !== false && value !== 'false';

function clockText(ms, timeZone) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(ms));
}

/** kWh as a short text: tiles are narrow (12 characters). */
function energyText(kwh, language) {
  return formatNumber(kwh, kwh >= 1000 ? 0 : 1, language);
}

/** The lifetime production: kWh, or MWh past 100 000 kWh. */
function totalTile(totalKwh) {
  if (totalKwh === null) {
    return { value: null, unit: 'kWh' };
  }
  const mwh = totalKwh >= 100000;
  return {
    value: localize((language) => energyText(mwh ? totalKwh / 1000 : totalKwh, language)),
    unit: mwh ? 'MWh' : 'kWh',
  };
}

/** A tile bound to a feature when Gladys has it, the cached value otherwise. */
function tile(created, { label, icon, externalId, value, unit }) {
  if (created.has(externalId)) {
    return { type: 'value', label, icon, device_feature: externalId };
  }
  if (value === null || value === undefined) {
    return null;
  }
  return { type: 'value', label, icon, value, unit };
}

const watts = (value) =>
  value === null || value === undefined ? null : Math.max(Math.round(value), 0);

function powerText(value, language) {
  if (value === null) {
    return '?';
  }
  return value >= 10000
    ? `${formatNumber(value / 1000, 1, language)} kW`
    : `${Math.round(value)} W`;
}

/**
 * @param {object} input
 * @param {object} input.gladys only for the external ids
 * @param {object} input.layout
 * @param {object} input.reading the last reading
 * @param {number|null} input.todayWh
 * @param {boolean} input.reachable whether the last read succeeded
 * @param {Set<string>} input.created feature external ids of the device in Gladys
 * @param {object} input.config
 * @param {object} [input.settings] the widget settings
 * @param {string} [input.timeZone]
 */
export function buildContent({
  gladys,
  layout,
  reading,
  todayWh,
  reachable,
  created,
  config,
  settings = {},
  timeZone,
}) {
  const ids = inverterIds(gladys, layout, config);
  const id = (key) => ids.feature(key);
  const F = FEATURES;

  const totalKwh = reading.energyTotalWh === null ? null : reading.energyTotalWh / 1000;
  const tiles = [
    tile(created, {
      label: WIDGET_TEXT.acPower,
      icon: 'sun',
      externalId: id(F.acPower),
      value: watts(reading.acPower),
      unit: 'W',
    }),
    tile(created, {
      label: WIDGET_TEXT.today,
      icon: 'sunrise',
      externalId: id(F.productionToday),
      value: todayWh === null ? null : localize((language) => energyText(todayWh / 1000, language)),
      unit: 'kWh',
    }),
    // Not bound: a bound tile would show the raw kWh, 8 digits and more.
    tile(created, {
      label: WIDGET_TEXT.total,
      icon: 'bar-chart-2',
      externalId: null,
      ...totalTile(totalKwh),
    }),
  ];
  if (layout.has.temperature) {
    tiles.push(
      tile(created, {
        label: WIDGET_TEXT.temperature,
        icon: 'thermometer',
        externalId: id(F.temperature),
        value: reading.temperature === null ? null : Math.round(reading.temperature),
        unit: '°C',
      }),
    );
  }
  const components = tiles.filter(Boolean);

  if (shown(settings.show_chart) && created.has(id(F.acPower))) {
    components.push({
      type: 'chart',
      title: WIDGET_TEXT.chartTitle,
      device_features: [id(F.acPower)],
      interval: WIDGET_CHART_INTERVALS.LAST_DAY,
      chart_type: WIDGET_CHART_TYPES.AREA,
    });
  }

  components.push({
    type: 'status',
    items: statusItems({ reading, reachable, settings, timeZone }),
  });
  return { ttl_seconds: WIDGET_TTL_SECONDS, components };
}

function statusItems({ reading, reachable, settings, timeZone }) {
  const items = [];
  const name = stateName(reading.state);
  if (!reachable) {
    items.push({
      label: WIDGET_TEXT.state,
      value: WIDGET_TEXT.unreachable,
      icon: 'wifi-off',
      color: WIDGET_COLORS.DANGER,
    });
  } else if (reading.state !== null) {
    items.push({
      label: WIDGET_TEXT.state,
      value: stateText(name, reading.state),
      icon: 'cpu',
      color: PRODUCING.has(name)
        ? WIDGET_COLORS.SUCCESS
        : name === 'fault'
          ? WIDGET_COLORS.DANGER
          : WARNING.has(name)
            ? WIDGET_COLORS.WARNING
            : WIDGET_COLORS.NEUTRAL,
    });
  }
  const keys = eventKeys(reading);
  items.push({
    label: WIDGET_TEXT.events,
    value: localize((language) => eventsLine(keys, language).slice(0, 40)),
    icon: keys.length > 0 ? 'alert-triangle' : 'check-circle',
    color: keys.length > 0 ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
  });
  if (shown(settings.show_details)) {
    if (reading.dcPower !== null) {
      items.push({
        label: WIDGET_TEXT.dcPower,
        value: localize((language) => powerText(Math.max(reading.dcPower, 0), language)),
        icon: 'sun',
      });
    }
    if (reading.trackers.length > 1) {
      for (const tracker of reading.trackers.slice(0, 4)) {
        items.push({
          label: WIDGET_TEXT.tracker(tracker.index),
          value: localize((language) => {
            const power = powerText(tracker.power, language);
            return tracker.voltage === null ? power : `${power} · ${Math.round(tracker.voltage)} V`;
          }),
          icon: 'grid',
        });
      }
    }
    const voltages = reading.phaseVoltages.filter((value) => value !== null);
    if (voltages.length > 0 || reading.frequency !== null) {
      items.push({
        label: WIDGET_TEXT.grid,
        value: localize((language) =>
          [
            voltages.length > 0 ? voltages.map((v) => Math.round(v)).join(' / ') + ' V' : null,
            reading.frequency === null
              ? null
              : `${formatNumber(reading.frequency, 2, language)} Hz`,
          ]
            .filter(Boolean)
            .join(' · '),
        ),
        icon: 'zap',
      });
    }
  }
  return [
    ...items.slice(0, 9),
    { label: WIDGET_TEXT.updated, value: clockText(reading.fetchedAt, timeZone), icon: 'clock' },
  ];
}

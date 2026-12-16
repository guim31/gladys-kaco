// -----------------------------------------------------------------------------
// Every text the code shows to the user, in the four languages of the Gladys
// interface (en, fr, de, es). German says "du", Spanish says "usted".
// test/i18n.test.js checks that each one exists in all four, is not empty
// and fits where it is shown.
//
// Vocabulary of the Gladys interface (front/src/config/i18n): Puissance,
// Tension, Intensité; Leistung, Spannung, Strom; Potencia, Tensión,
// Corriente. Brand and product names (KACO, blueplanet) are not translated.
// -----------------------------------------------------------------------------

export const LANGUAGES = ['en', 'fr', 'de', 'es'];

/** The text of one language, English when it is missing. */
export function pick(text, language) {
  return text[language] ?? text.en;
}

/** A multi-language object built by one function per language. */
export function localize(build) {
  return Object.fromEntries(LANGUAGES.map((language) => [language, build(language)]));
}

/** Decimal number in the conventions of a language, without thousands separator. */
export function formatNumber(value, digits, language) {
  const text = Number(value).toFixed(digits);
  return language === 'en' ? text : text.replace('.', ',');
}

/** An error whose message is the multi-language object: Gladys shows it in red. */
export class ActionFailure extends Error {
  constructor(text) {
    super(text.en);
    this.message = text;
  }
}

// --- Device and feature names (frozen by Gladys when the device is created) ---

export const DEVICE_NAMES = {
  inverter: {
    en: 'KACO inverter',
    fr: 'Onduleur KACO',
    de: 'KACO-Wechselrichter',
    es: 'Inversor KACO',
  },
};

export const FEATURE_NAMES = {
  acPower: { en: 'AC power', fr: 'Puissance AC', de: 'AC-Leistung', es: 'Potencia CA' },
  productionToday: {
    en: 'Production today',
    fr: 'Production du jour',
    de: 'Produktion heute',
    es: 'Producción de hoy',
  },
  energyTotal: {
    en: 'Total production',
    fr: 'Production totale',
    de: 'Gesamtproduktion',
    es: 'Producción total',
  },
  acCurrent: { en: 'AC current', fr: 'Intensité AC', de: 'AC-Strom', es: 'Corriente CA' },
  phaseVoltage: (n) => ({
    en: `Voltage L${n}`,
    fr: `Tension L${n}`,
    de: `Spannung L${n}`,
    es: `Tensión L${n}`,
  }),
  dcPower: { en: 'DC power', fr: 'Puissance DC', de: 'DC-Leistung', es: 'Potencia CC' },
  dcVoltage: { en: 'DC voltage', fr: 'Tension DC', de: 'DC-Spannung', es: 'Tensión CC' },
  dcCurrent: { en: 'DC current', fr: 'Intensité DC', de: 'DC-Strom', es: 'Corriente CC' },
  trackerPower: (n) => ({
    en: `MPPT ${n} power`,
    fr: `Puissance MPPT ${n}`,
    de: `MPPT ${n} Leistung`,
    es: `Potencia MPPT ${n}`,
  }),
  trackerVoltage: (n) => ({
    en: `MPPT ${n} voltage`,
    fr: `Tension MPPT ${n}`,
    de: `MPPT ${n} Spannung`,
    es: `Tensión MPPT ${n}`,
  }),
  trackerCurrent: (n) => ({
    en: `MPPT ${n} current`,
    fr: `Intensité MPPT ${n}`,
    de: `MPPT ${n} Strom`,
    es: `Corriente MPPT ${n}`,
  }),
  temperature: {
    en: 'Inverter temperature',
    fr: "Température de l'onduleur",
    de: 'Wechselrichter-Temperatur',
    es: 'Temperatura del inversor',
  },
  state: {
    en: 'Inverter state',
    fr: "État de l'onduleur",
    de: 'Wechselrichter-Status',
    es: 'Estado del inversor',
  },
  events: {
    en: 'Inverter events',
    fr: "Événements de l'onduleur",
    de: 'Wechselrichter-Ereignisse',
    es: 'Eventos del inversor',
  },
};

// --- Operating states and events (SunSpec, src/sunspec.js) ---------------------

export const STATE_TEXTS = {
  off: { en: 'Off', fr: 'Éteint', de: 'Aus', es: 'Apagado' },
  sleeping: {
    en: 'Asleep (not enough sun)',
    fr: 'En veille (pas assez de soleil)',
    de: 'Ruhezustand (zu wenig Sonne)',
    es: 'En reposo (poco sol)',
  },
  starting: { en: 'Starting up', fr: 'Démarrage', de: 'Startet', es: 'Arrancando' },
  producing: { en: 'Producing', fr: 'En production', de: 'Produziert', es: 'Produciendo' },
  throttled: {
    en: 'Producing, limited',
    fr: 'En production, bridé',
    de: 'Produziert, begrenzt',
    es: 'Produciendo, limitado',
  },
  shutting_down: {
    en: 'Shutting down',
    fr: 'Arrêt en cours',
    de: 'Fährt herunter',
    es: 'Apagándose',
  },
  fault: { en: 'Fault', fr: 'Défaut', de: 'Störung', es: 'Fallo' },
  standby: { en: 'Standby', fr: 'En attente', de: 'Bereitschaft', es: 'En espera' },
};

export function stateText(name, code) {
  return (
    STATE_TEXTS[name] ?? {
      en: `State ${code}`,
      fr: `État ${code}`,
      de: `Status ${code}`,
      es: `Estado ${code}`,
    }
  );
}

export const EVENT_TEXTS = {
  ground_fault: {
    en: 'Ground fault',
    fr: "Défaut d'isolement",
    de: 'Erdschluss',
    es: 'Fallo a tierra',
  },
  dc_over_voltage: {
    en: 'DC overvoltage',
    fr: 'Surtension DC',
    de: 'DC-Überspannung',
    es: 'Sobretensión CC',
  },
  ac_disconnect: {
    en: 'AC disconnect open',
    fr: 'Sectionneur AC ouvert',
    de: 'AC-Trennschalter offen',
    es: 'Seccionador CA abierto',
  },
  dc_disconnect: {
    en: 'DC disconnect open',
    fr: 'Sectionneur DC ouvert',
    de: 'DC-Trennschalter offen',
    es: 'Seccionador CC abierto',
  },
  grid_disconnect: {
    en: 'Grid disconnected',
    fr: 'Réseau déconnecté',
    de: 'Netz getrennt',
    es: 'Red desconectada',
  },
  cabinet_open: {
    en: 'Cabinet open',
    fr: 'Boîtier ouvert',
    de: 'Gehäuse offen',
    es: 'Carcasa abierta',
  },
  manual_shutdown: {
    en: 'Manual shutdown',
    fr: 'Arrêt manuel',
    de: 'Manuell abgeschaltet',
    es: 'Apagado manual',
  },
  over_temperature: {
    en: 'Overtemperature',
    fr: 'Surchauffe',
    de: 'Übertemperatur',
    es: 'Sobretemperatura',
  },
  over_frequency: {
    en: 'Grid frequency too high',
    fr: 'Fréquence réseau trop haute',
    de: 'Netzfrequenz zu hoch',
    es: 'Frecuencia de red alta',
  },
  under_frequency: {
    en: 'Grid frequency too low',
    fr: 'Fréquence réseau trop basse',
    de: 'Netzfrequenz zu niedrig',
    es: 'Frecuencia de red baja',
  },
  ac_over_voltage: {
    en: 'Grid voltage too high',
    fr: 'Tension réseau trop haute',
    de: 'Netzspannung zu hoch',
    es: 'Tensión de red alta',
  },
  ac_under_voltage: {
    en: 'Grid voltage too low',
    fr: 'Tension réseau trop basse',
    de: 'Netzspannung zu niedrig',
    es: 'Tensión de red baja',
  },
  blown_string_fuse: {
    en: 'String fuse blown',
    fr: 'Fusible de chaîne grillé',
    de: 'Strangsicherung defekt',
    es: 'Fusible de cadena fundido',
  },
  under_temperature: {
    en: 'Temperature too low',
    fr: 'Température trop basse',
    de: 'Temperatur zu niedrig',
    es: 'Temperatura demasiado baja',
  },
  memory_loss: {
    en: 'Memory loss',
    fr: 'Perte de mémoire',
    de: 'Speicherverlust',
    es: 'Pérdida de memoria',
  },
  hardware_test_failure: {
    en: 'Hardware test failed',
    fr: 'Échec du test matériel',
    de: 'Hardwaretest fehlgeschlagen',
    es: 'Fallo de prueba de hardware',
  },
  // Not an Evt1 bit: the operating state turned to "fault".
  fault: {
    en: 'Inverter fault',
    fr: "Défaut de l'onduleur",
    de: 'Wechselrichter-Störung',
    es: 'Fallo del inversor',
  },
};

export const TEXTS = {
  noEvent: { en: 'None', fr: 'Aucun', de: 'Keine', es: 'Ninguno' },
};

/** The active events as one line, in a language ("None" when there is none). */
export function eventsLine(keys, language) {
  if (keys.length === 0) {
    return pick(TEXTS.noEvent, language);
  }
  return keys.map((key) => pick(EVENT_TEXTS[key], language)).join(', ');
}

// --- Connection status, action messages -----------------------------------------

export const MESSAGES = {
  notConfigured: {
    en: 'Enter the IP address of the inverter, then save.',
    fr: "Saisissez l'adresse IP de l'onduleur, puis enregistrez.",
    de: 'Gib die IP-Adresse des Wechselrichters ein und speichere.',
    es: 'Introduzca la dirección IP del inversor y guarde.',
  },
  invalidHost: {
    en: 'The address of the inverter is not valid: an IP address or a host name, without http:// nor port.',
    fr: "L'adresse de l'onduleur n'est pas valide : une adresse IP ou un nom d'hôte, sans http:// ni port.",
    de: 'Die Adresse des Wechselrichters ist ungültig: eine IP-Adresse oder ein Hostname, ohne http:// und ohne Port.',
    es: 'La dirección del inversor no es válida: una dirección IP o un nombre de host, sin http:// ni puerto.',
  },
  refused: {
    en: 'The inverter refuses the Modbus connection: check that "Modbus TCP" (SunSpec) is enabled in its web interface, and the port.',
    fr: "L'onduleur refuse la connexion Modbus : vérifiez que « Modbus TCP » (SunSpec) est activé dans son interface web, et le port.",
    de: 'Der Wechselrichter lehnt die Modbus-Verbindung ab: Prüfe, ob „Modbus TCP“ (SunSpec) in seiner Weboberfläche aktiviert ist, und den Port.',
    es: 'El inversor rechaza la conexión Modbus: compruebe que «Modbus TCP» (SunSpec) está activado en su interfaz web, y el puerto.',
  },
  timeout: {
    en: 'The inverter does not answer: check its IP address and that it is on the network.',
    fr: "L'onduleur ne répond pas : vérifiez son adresse IP et qu'il est bien sur le réseau.",
    de: 'Der Wechselrichter antwortet nicht: Prüfe seine IP-Adresse und ob er im Netz ist.',
    es: 'El inversor no responde: compruebe su dirección IP y que está en la red.',
  },
  reset: {
    en: 'The inverter closed the connection. It accepts one Modbus client at a time: stop any other logger or home automation reading it.',
    fr: "L'onduleur a coupé la connexion. Il n'accepte qu'un client Modbus à la fois : arrêtez tout autre enregistreur ou domotique qui le lit.",
    de: 'Der Wechselrichter hat die Verbindung getrennt. Er nimmt nur einen Modbus-Client gleichzeitig an: Beende jeden anderen Logger oder jede Hausautomation, die ihn liest.',
    es: 'El inversor cerró la conexión. Solo acepta un cliente Modbus a la vez: detenga cualquier otro registrador o domótica que lo lea.',
  },
  unreachable: (detail) => ({
    en: `The inverter cannot be reached (${detail}).`,
    fr: `L'onduleur est injoignable (${detail}).`,
    de: `Der Wechselrichter ist nicht erreichbar (${detail}).`,
    es: `No se puede contactar con el inversor (${detail}).`,
  }),
  garbled: {
    en: 'Something answers on that port, but not in Modbus TCP: check the port (502 on KACO inverters).',
    fr: 'Quelque chose répond sur ce port, mais pas en Modbus TCP : vérifiez le port (502 sur les onduleurs KACO).',
    de: 'Auf diesem Port antwortet etwas, aber nicht Modbus TCP: Prüfe den Port (502 bei KACO-Wechselrichtern).',
    es: 'Algo responde en ese puerto, pero no en Modbus TCP: compruebe el puerto (502 en los inversores KACO).',
  },
  modbusError: (detail) => ({
    en: `The inverter refused the request (${detail}): check the unit id (1 for a KACO on the network).`,
    fr: `L'onduleur a refusé la requête (${detail}) : vérifiez l'identifiant d'esclave (1 pour un KACO sur le réseau).`,
    de: `Der Wechselrichter hat die Anfrage abgelehnt (${detail}): Prüfe die Unit-ID (1 für einen KACO im Netz).`,
    es: `El inversor rechazó la petición (${detail}): compruebe el identificador de unidad (1 para un KACO en red).`,
  }),
  notSunSpec: {
    en: 'The device answers in Modbus but has no SunSpec map: it is not a KACO inverter with SunSpec, or SunSpec is off.',
    fr: "L'appareil répond en Modbus mais sans table SunSpec : ce n'est pas un onduleur KACO SunSpec, ou SunSpec est désactivé.",
    de: 'Das Gerät antwortet per Modbus, aber ohne SunSpec-Tabelle: Es ist kein KACO-Wechselrichter mit SunSpec, oder SunSpec ist aus.',
    es: 'El dispositivo responde en Modbus pero sin tabla SunSpec: no es un inversor KACO con SunSpec, o SunSpec está desactivado.',
  },
  noInverter: {
    en: 'The SunSpec map of the device has no inverter model (101-103, 111-113).',
    fr: "La table SunSpec de l'appareil n'a aucun modèle d'onduleur (101-103, 111-113).",
    de: 'Die SunSpec-Tabelle des Geräts hat kein Wechselrichter-Modell (101-103, 111-113).',
    es: 'La tabla SunSpec del dispositivo no tiene ningún modelo de inversor (101-103, 111-113).',
  },
  publishFailed: (detail) => ({
    en: `Gladys refused the inverter device (${detail}).`,
    fr: `Gladys a refusé l'appareil onduleur (${detail}).`,
    de: `Gladys hat das Wechselrichter-Gerät abgelehnt (${detail}).`,
    es: `Gladys rechazó el dispositivo inversor (${detail}).`,
  }),
  /**
   * The answer of "Test the connection".
   * @param {object} found
   */
  found: ({ manufacturer, model, version, trackers, acPower, state, kaco }) =>
    localize((language) => {
      const name = [manufacturer, model].filter(Boolean).join(' ') || 'SunSpec';
      const power = acPower === null ? '?' : `${Math.round(acPower)} W`;
      const status = pick(state, language);
      const firmware = version ? ` ${version}` : '';
      const lines = {
        en: `Connected to ${name} (firmware${firmware || ' ?'}), ${trackers} MPP tracker(s). Now: ${power}, ${status}.`,
        fr: `Connecté à ${name} (micrologiciel${firmware || ' ?'}), ${trackers} tracker(s) MPP. Actuellement : ${power}, ${status}.`,
        de: `Verbunden mit ${name} (Firmware${firmware || ' ?'}), ${trackers} MPP-Tracker. Jetzt: ${power}, ${status}.`,
        es: `Conectado a ${name} (firmware${firmware || ' ?'}), ${trackers} seguidor(es) MPP. Ahora: ${power}, ${status}.`,
      };
      const notKaco = {
        en: ' Not a KACO: the Modbus TCP integration (SunSpec profile) suits it better.',
        fr: " Ce n'est pas un KACO : l'intégration Modbus TCP (profil SunSpec) lui convient mieux.",
        de: ' Kein KACO: Die Modbus-TCP-Integration (SunSpec-Profil) passt besser.',
        es: ' No es un KACO: la integración Modbus TCP (perfil SunSpec) le conviene más.',
      };
      return lines[language] + (kaco ? '' : notKaco[language]);
    }),
};

export const SCENE_ERRORS = {
  notConfigured: MESSAGES.notConfigured,
  unknownDevice: {
    en: 'This device is not the KACO inverter configured in the integration.',
    fr: "Cet appareil n'est pas l'onduleur KACO configuré dans l'intégration.",
    de: 'Dieses Gerät ist nicht der in der Integration eingerichtete KACO-Wechselrichter.',
    es: 'Este dispositivo no es el inversor KACO configurado en la integración.',
  },
};

// --- Dashboard widget ---------------------------------------------------------------

export const WIDGET_TEXT = {
  acPower: { en: 'Production', fr: 'Production', de: 'Produktion', es: 'Producción' },
  today: { en: 'Today', fr: "Aujourd'hui", de: 'Heute', es: 'Hoy' },
  total: { en: 'Total', fr: 'Total', de: 'Gesamt', es: 'Total' },
  temperature: { en: 'Temperature', fr: 'Température', de: 'Temperatur', es: 'Temperatura' },
  chartTitle: {
    en: 'Production, last 24 hours',
    fr: 'Production, dernières 24 heures',
    de: 'Produktion, letzte 24 Stunden',
    es: 'Producción, últimas 24 horas',
  },
  state: { en: 'Inverter', fr: 'Onduleur', de: 'Wechselrichter', es: 'Inversor' },
  events: { en: 'Events', fr: 'Événements', de: 'Ereignisse', es: 'Eventos' },
  dcPower: { en: 'Panels (DC)', fr: 'Panneaux (DC)', de: 'Module (DC)', es: 'Paneles (CC)' },
  tracker: (n) => ({ en: `MPPT ${n}`, fr: `MPPT ${n}`, de: `MPPT ${n}`, es: `MPPT ${n}` }),
  grid: { en: 'Grid', fr: 'Réseau', de: 'Netz', es: 'Red' },
  updated: { en: 'Updated', fr: 'Mis à jour', de: 'Aktualisiert', es: 'Actualizado' },
  unreachable: { en: 'Unreachable', fr: 'Injoignable', de: 'Nicht erreichbar', es: 'Inaccesible' },
};

export const WIDGET_MESSAGES = {
  notConfigured: MESSAGES.notConfigured,
  noData: {
    en: 'No reading of the inverter yet: check the Configuration tab of the integration.',
    fr: "Aucune lecture de l'onduleur pour l'instant : vérifiez l'onglet Configuration de l'intégration.",
    de: 'Noch keine Messwerte vom Wechselrichter: Prüfe den Tab „Konfiguration“ der Integration.',
    es: 'Todavía no hay lecturas del inversor: compruebe la pestaña Configuración de la integración.',
  },
};

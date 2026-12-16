# KACO blueplanet

Liest einen **KACO-blueplanet**-Solarwechselrichter in deinem lokalen Netz
per **Modbus TCP (SunSpec)**: aktuelle, heutige und gesamte Produktion,
Leistung, Spannung und Strom der Module je MPP-Tracker, Netz, Temperatur,
Betriebszustand und Ereignisse. Ohne Cloud, ohne Konto. Nur lesend: Die
Integration schreibt nie etwas in den Wechselrichter.

> Ohne die Hardware entwickelt, anhand der Registertabelle eines echten
> blueplanet 8.6 TL3 INT (Firmware V5.53): Feedback willkommen.

## Voraussetzungen

- Ein KACO-blueplanet-Wechselrichter, per Ethernet (oder WLAN) mit deinem
  Netz verbunden, mit **SunSpec über Modbus TCP**: Die aktuellen
  blueplanet-Serien (3.0 bis 20.0 TL3, 25 bis 165 TL3, NX3, hybrid)
  sprechen es. Ältere Wechselrichter ohne SunSpec (Powador, nur die Seite
  `/realtime.csv`) werden nicht unterstützt.
- **Modbus TCP aktiviert** in der Weboberfläche des Wechselrichters
  (Konfiguration → Schnittstellen → Netzwerk-Dienste, manchmal unter
  „Modbus/SunSpec“), Port 502.
- Eine **feste IP-Adresse** für den Wechselrichter (DHCP-Reservierung im
  Router).
- Der Wechselrichter nimmt **nur einen Modbus-Client gleichzeitig** an:
  Beende jeden anderen Logger oder jede Hausautomation, die ihn per Modbus
  liest.

## Konfiguration

1. Öffne den Tab **Konfiguration** der Integration.
2. Gib die **IP-Adresse** des Wechselrichters ein. Behalte Port **502** und
   Unit-ID **1**, außer hinter einem RS-485-zu-Modbus-TCP-Gateway.
3. Wähle das **Aktualisierungsintervall** (standardmäßig 30 Sekunden, 10
   Sekunden bis 5 Minuten) und die **Sprache** der Gerätetexte (Namen,
   Status, Ereignisse).
4. Speichere, öffne den Tab **Entdecken** und füge den Wechselrichter hinzu.

**Verbindung testen** (unter dem Formular) liest den Wechselrichter sofort
und zeigt Modell, Firmware, Tracker, Leistung und Status an, oder warum er
nicht gelesen werden kann.

## Gerät

Ein Gerät pro Wechselrichter, nach seinem Modell benannt, mit den Werten,
die er liefert:

- **AC-Leistung** (W), **Produktion heute** und **Gesamtproduktion** (kWh);
- **AC-Strom** und die Spannung jeder Phase;
- **DC-Leistung**, Spannung und Strom der Module, und dieselben **je
  MPP-Tracker**, wenn er zwei oder mehr hat;
- **Wechselrichter-Temperatur**;
- **Wechselrichter-Status** (Produziert, Ruhezustand, Störung…) und
  **Wechselrichter-Ereignisse** (Erdschluss, Netzspannung,
  Übertemperatur…), als Text.

SunSpec liefert den Gesamtzähler, nicht die Tagesproduktion: „Produktion
heute“ ist dieser Zähler minus seinem Wert zu Tagesbeginn. Tagsüber installiert, erscheint sie am nächsten Morgen, denn ein
angebrochener Tag wäre falsch; nachts oder vor Sonnenaufgang installiert,
sofort. Der Wechselrichter bleibt nachts per Modbus erreichbar (er
schläft nur): Die Leistung ist 0, die anderen Werte behalten ihren letzten
Tageswert.

## Szenen

Karten im Szenen-Editor (Gladys 5.1 oder neuer), unter **Integrationen**:

- **KACO-Wechselrichter: Ereignis oder Störung** (Auslöser) — ein neues
  Ereignis tritt auf, oder der Wechselrichter geht in Störung. Filtere nach
  den Ereignissen, die dich interessieren; die folgenden Aktionen erhalten
  den Ereignis-Schlüssel und seine Beschreibung. Dasselbe Ereignis löst
  höchstens alle 10 Minuten einmal aus. Schläft der Wechselrichter oder ist
  er aus, löst nur eine Störung aus (die Meldungen der Nacht sind normal).
- **KACO-Wechselrichter antwortet nicht mehr** (Auslöser) — der
  Wechselrichter hat dreimal hintereinander nicht geantwortet (Netz,
  Stromversorgung, anderer Modbus-Client).
- **KACO-Wechselrichter antwortet wieder** (Auslöser) — er antwortet wieder.
- **KACO-Wechselrichter lesen** (Aktion) — liest ihn sofort und gibt
  AC-Leistung, heutige und gesamte Produktion, Status, „produziert“ und
  Ereignisse an die folgenden Aktionen weiter, z. B. für eine
  Produktionsnachricht bei Sonnenuntergang.

## Dashboard

Das Widget **KACO-Wechselrichter** zeigt die aktuelle, heutige und gesamte
Produktion, die Temperatur, ein Produktionsdiagramm über 24 Stunden und
eine Statusliste: Status, Ereignisse, Module, MPP-Tracker, Netzspannungen
und -frequenz, Uhrzeit der Messung. Diagramm und Detailzeilen haben je eine
Einstellung, um sie auszublenden.

## Grenzen

- Nur lesend: keine Leistungsbegrenzung, keine geschriebenen Einstellungen.
- Ein Wechselrichter pro Installation der Integration.
- Ohne die Hardware wurden die Werte an echten Registeraufzeichnungen
  geprüft, nicht an einem laufenden Wechselrichter.

## Fehlerbehebung

- **Der Wechselrichter lehnt die Verbindung ab**: Modbus TCP ist aus, oder
  ein anderer Port ist eingestellt.
- **Der Wechselrichter hat die Verbindung getrennt**: Ein anderer
  Modbus-Client ist verbunden (Logger, andere Hausautomation).
- **Keine SunSpec-Tabelle**: SunSpec ist aus, oder es ist kein
  SunSpec-Wechselrichter.
- Ausführliche Logs: Logs der Integration in Gladys, mit `LOG_LEVEL=debug`.

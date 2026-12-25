import { version } from '../package.json'
import { breadcrumbsIntegration, init, makeBrowserOfflineTransport, makeFetchTransport } from '@sentry/react'

// Nur der Build für GitHub Pages kennt die Adresse (.github/workflows/pages.yml). Entwicklung und Tests melden nichts.
const dsn = import.meta.env.VITE_SENTRY_DSN

if (dsn) {
  init({
    dsn,
    // Version aus package.json, dahinter der Commit des Builds.
    release: `boardgame-counter@${version}+${import.meta.env.VITE_SENTRY_RELEASE}`,
    dataCollection: { userInfo: false },
    integrations: (defaults) => [
      // Ohne Meldung je Seitenaufruf: Sie würde ohne Netz die Fehler aus der Warteschlange verdrängen.
      ...defaults.filter(({ name }) => name !== 'BrowserSession'),
      // Ohne Klicks: Die Beschriftungen der Knöpfe enthalten Spielernamen.
      breadcrumbsIntegration({ dom: false }),
    ],
    // Fehler ohne Netz bleiben auf dem Gerät, bis wieder eine Verbindung besteht.
    transport: (options) => makeBrowserOfflineTransport(makeFetchTransport)({ ...options, flushAtStartup: true }),
  })
}

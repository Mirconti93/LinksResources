# Ambiente PHP/WordPress di test

Solo per test: WordPress **6.3**, PHP **7.4** (compatibilità legacy), PHPUnit **9.6.33**, MariaDB **10.11**. Non usare queste versioni legacy in produzione. La matrice con versioni mantenute è prevista nel task 9.

## Preparazione esplicita

Con Podman installato, dopo autorizzazione all'avvio/installazione:

```sh
./scripts/test-environment.sh
```

Lo script crea/avvia la VM separata `links-resources-tests` senza cambiare la connessione predefinita. Il database `tests_links_resources` e il runtime PHP sono container dedicati, senza volumi persistenti del database né porte pubblicate. La cartella del plugin è montata in sola lettura. Composer installa gli strumenti nell'immagine, non nel repository. PHP 7.4 usa l'archivio Debian perché il suo sistema base non è più mantenuto.

Non viene avviato un sito HTTP: il runtime esegue la suite di integrazione WordPress con il DB reale. Il valore URL seguente è l'identità loopback riservata ai test, non un server in ascolto. E2E e sito navigabile saranno preparati separatamente quando necessari.

## Prove (non avviano servizi)

```sh
export LINKS_RESOURCES_TEST_ENV=1
export LINKS_RESOURCES_TEST_DB=tests_links_resources
export LINKS_RESOURCES_TEST_URL=http://localhost:8889
export LINKS_RESOURCES_PHP_BINARY="$PWD/scripts/php-test.sh"
node scripts/verify.mjs php render
node scripts/verify.mjs php library-db
node scripts/verify.mjs php library-rest
node scripts/verify.mjs php export-on-save
```

La suite WordPress ricrea le proprie tabelle nel solo database dedicato. I test `library-db` creano tabelle reali con prefisso casuale `wptests_lr_*`, poi le eliminano: la prova concorrente usa processi/connessioni distinti e verifica nel database che il secondo inserimento attenda il lock del primo. Il wrapper `scripts/php-test.sh` usa esclusivamente la connessione e il container di test e non avvia servizi. Non alterare i controlli del runner per puntare ad altri database.

Lint PHP, esempio:

```sh
LINKS_RESOURCES_TEST_ENV=1 LINKS_RESOURCES_TEST_DB=tests_links_resources ./scripts/php-test.sh -l includes/render-helpers.php
```

## Sito e prove browser (task 8)

Dopo autorizzazione, con l'ambiente PHP/DB già avviato:

```sh
node node_modules/@playwright/test/cli.js install chromium
node scripts/prepare-e2e.mjs
```

La preparazione crea il database distinto `tests_links_resources_e2e` e il container `links-resources-test-web`, pubblicato **solo su 127.0.0.1:8889**. Non modifica la connessione Podman predefinita. Il sito usa l'utente di test `lr-test-admin` e la password `disposable-browser-only`, esclusivamente per questo ambiente effimero. Browser e WP-CLI sono strumenti di sviluppo, non dipendenze del plugin sul sito.

La build viene prodotta fuori dal repository e copiata nel container. Ripetere la preparazione dopo modifiche ai sorgenti: la prova confronta gli hash dei sorgenti installati con quelli correnti e rifiuta una copia obsoleta. Non rigenera né avvia nulla durante la verifica.

Con le variabili PHP precedenti ancora impostate:

```sh
export LINKS_RESOURCES_E2E_TEST_DB=tests_links_resources_e2e
node scripts/verify.mjs e2e links-resources
walden verify links-resources
```

Il runner inoltra al solo processo Playwright il nome del database E2E, mantenendo quello PHPUnit per le altre prove. I test ricreano i propri contenuti e confrontano anche le righe nel DB; i guasti di rete/DB sono introdotti solo sull'ambiente dedicato. Report, build e artefatti restano in directory temporanee esterne al repository. Nessun test può avviare o fermare servizi.

## Matrice PHP e verifica dello ZIP (task 9)

Le coppie esatte sono in `versions.json`: WordPress 6.3/PHP 7.4.33 e WordPress 7.2/PHP 8.4.28. La coppia mantenuta è stata scelta verificando le fonti ufficiali:

- https://api.wordpress.org/core/version-check/1.7/
- https://www.php.net/releases/index.php?json&version=8.4

Non si usano alias WordPress `latest` né il plugin Gutenberg separato. Il Containerfile usa Composer 2.8.12; PHPUnit 9.6.33 e polyfills 2.0.2 sono fissati nel manifest; `composer.lock` e la piattaforma minima PHP 7.4.33 mantengono identiche le dipendenze transitive nei due runtime. L’aggiornamento da PHPUnit 9.6.23 risolve l’advisory CVE-2026-24765 del tool di test. Il profilo legacy usa gli archivi Debian soltanto per la compatibilità, non come ambiente di produzione.

Con VM, rete e database di test già pronti, dopo autorizzazione:

```sh
node scripts/prepare-compatibility.mjs legacy current
```

La preparazione crea i container PHP mancanti; non sostituisce silenziosamente container esistenti di versioni diverse. Le asserzioni di versione rifiutano un runtime obsoleto: se cambia `versions.json`, rimuovere esplicitamente il solo container PHP interessato e ripetere la preparazione. I profili condividono il DB PHPUnit effimero e vanno verificati in sequenza, non in parallelo sullo stesso DB. Il sito E2E usa un altro database.

Con le variabili PHP precedenti impostate e senza `LINKS_RESOURCES_TEST_PROFILE`:

```sh
node scripts/verify.mjs package
node scripts/verify.mjs php compatibility
node scripts/package.mjs --verify --output /tmp/links-resources-dist
```

La verifica di compatibilità prepara uno ZIP temporaneo per ciascun runtime, lo estrae nel container, esegue lint sui PHP distribuiti e 24 test di registrazione, rendering, REST e save/autosave. Nessun servizio viene avviato, nessun file del repository viene modificato e i pacchetti temporanei installati sono rimossi. Lo ZIP persistente è prodotto solo dal terzo comando, fuori dal repository.

`LINKS_RESOURCES_TEST_PROFILE=legacy` o `current` limita la prova a una coppia. In CI, i due job isolati usano Docker (`LINKS_RESOURCES_CONTAINER_ENGINE=docker`), MariaDB 10.11.20 e gli stessi script; Node 22.23.5 e npm 11.19.1 sono fissati nel workflow. La configurazione CI non costituisce un’esecuzione remota effettuata in questa sessione. Le prove browser sono eseguite sul sito E2E WordPress 6.3; le prove PHP/REST sono eseguite su entrambe le versioni.

## Arresto e pulizia espliciti

Solo su richiesta, senza toccare altre connessioni:

```sh
# Se è stato creato anche il sito browser:
podman --connection links-resources-tests stop links-resources-test-web
# Se è stato creato anche il runtime mantenuto:
podman --connection links-resources-tests stop links-resources-test-php-current
podman --connection links-resources-tests stop links-resources-test-php links-resources-test-db
podman machine stop links-resources-tests
```

La rimozione dei container elimina il database di test. Non rimuovere o arrestare altre VM/container per eseguire queste prove.

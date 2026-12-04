# Links Resources

Plugin WordPress con un blocco Gutenberg per liste di link con fonte.

## Stato

Implementato soltanto il **task 1**: registrazione, metadati, editor segnaposto,
modello dei dati e infrastruttura di verifica. L’inserimento/modifica della lista,
la precompilazione, il rendering pubblico e la libreria **non sono ancora implementati**.
Il renderer attuale non produce output. Non è un plugin pronto per produzione.

Specifiche approvate: `.walden/specs/links-resources/`.

## Sviluppo

- Node.js 22 (`nvm use`) e npm >=10; WordPress >=6.3, PHP >=7.4 per il plugin.
- PHP e WordPress non servono per la prova bootstrap.

```sh
npm ci --ignore-scripts
npm run verify:bootstrap
```

La verifica esegue test mirati, lint JS/CSS e build in una directory temporanea,
poi rimossa. Non avvia container e non genera `build/` nel repository.
Il runner rifiuta test assenti, falliti, skipped o todo.

```sh
npm run build       # genera esplicitamente build/ per l’installazione di sviluppo
npm run test:unit -- --runInBand --runTestsByPath tests/unit/bootstrap.test.js
```

Il bundle editor usa gli script WordPress nativi tramite asset manifest:
React e i pacchetti WordPress non vengono incorporati nel plugin.
L’override `@wordpress/private-apis` nel manifest mantiene un’unica istanza
nelle dipendenze di sviluppo: generazioni diverse della libreria non condividono
il registro lock/unlock. L’override non viene distribuito sul sito.
Jest trasforma anche i moduli ESM uuid/marked usati dalle dipendenze di test.

## Ambiente WordPress di test (non avviato automaticamente)

`.wp-env.json` definisce un’installazione isolata WordPress 6.3/PHP 7.4 sulle
porte 8888/8889. Richiede un motore compatibile con Docker. `npm run env:start`
e `npm run env:stop` sono operazioni **esplicite**: non sono chiamate dalle prove.
Non usare questo ambiente contro un database reale e non collegarlo alla stack Inlay.
La matrice di compatibilità completa è prevista dal task 9.

I runner PHP/E2E sono predisposti per i task successivi; finché non esistono
le relative suite e dipendenze terminano con errore, mai con un successo fittizio.
Le prove PHP richiedono PHPUnit (`composer install` in un runtime PHP dedicato),
la libreria test WordPress e un `wp-tests-config.php` isolato. Se il runtime è in
un container, eseguire il runner al suo interno, con gli stessi percorsi montati.

Variabili richieste per le prove di integrazione:

- `LINKS_RESOURCES_TEST_ENV=1` — consenso esplicito all’uso dell’ambiente effimero;
- `LINKS_RESOURCES_TEST_URL=http://127.0.0.1:8889` — solo loopback e porta dedicata;
- `LINKS_RESOURCES_TEST_DB=tests_links_resources` — nome test verificato anche dal bootstrap PHP;
- `WP_TESTS_DIR` — directory della libreria test WordPress con configurazione dedicata;
- `LINKS_RESOURCES_PHP_BINARY` — facoltativo, percorso PHP (default `php`).

Il database della libreria di test deve esistere con il nome dichiarato: il runner
non lo crea, non modifica il database di wp-env e non avvia servizi. Il bootstrap
PHP confronta DB_NAME reale con quello dichiarato prima di avviare i test.

```sh
node scripts/verify.mjs php render
node scripts/verify.mjs e2e links-resources
```

Report, screenshot e cache delle prove sono temporanei, esterni al repository.
I test di integrazione possono scrivere soltanto sul database effimero predisposto.

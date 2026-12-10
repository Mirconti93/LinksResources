# Links Resources

Plugin WordPress con un blocco Gutenberg per liste di link con titolo, testo, URL e fonte. Il frontend mostra `testo (fonte)` con il solo testo cliccabile.

## Funzioni

- Aggiunta/rimozione delle voci, titolo e apertura nella stessa o in una nuova scheda.
- Precompilazione esplicita da URL, senza contattare il sito remoto.
- Dati incompleti conservati nell’editor ed esclusi dal rendering pubblico.
- Libreria condivisa nel singolo sito: flag persistente per voce, esportazione solo dopo il salvataggio esplicito riuscito della pagina. Autosalvataggi e revisioni non esportano autonomamente.
- Ricerca paginata e riuso come **copia indipendente**, senza sincronizzazione delle altre pagine.
- Errori della libreria distinti dall’esito del salvataggio della pagina, con possibilità di salvare nuovamente per riprovare.

La libreria richiede i permessi nativi di modifica dei contenuti. Non sono presenti endpoint per esportare immediatamente, modificare o cancellare le copie salvate. La disattivazione/disinstallazione non elimina automaticamente i dati; l’attivazione network-wide non è supportata.

## Compatibilità verificata

Le coppie esatte sono in `tests/environment/versions.json`:

| Profilo | WordPress / Gutenberg incluso | PHP |
| --- | --- | --- |
| Legacy | 6.3 | 7.4.33 |
| Mantenuto | 7.2 | 8.4.28 |

Le versioni legacy sono soltanto un obiettivo di compatibilità: **non sono consigliate per produzione**. Non viene installato un plugin Gutenberg separato nelle prove.

Il sito non richiede Node.js: lo ZIP contiene PHP e asset compilati. Il bundle editor usa gli script WordPress nativi; nessun JavaScript del plugin è caricato sul frontend. La trasformazione JSX classica usa `wp.element` per compatibilità con WordPress 6.3, che non registra l’handle più recente `react-jsx-runtime`.

## Sviluppo e prove

Node.js >=22 e npm >=10; in CI sono fissati Node 22.23.5 e npm 11.19.1. Installazione esplicita:

```sh
npm ci
node scripts/verify.mjs bootstrap
```

Il bootstrap esegue test mirati, lint JS/CSS e una build temporanea, senza avviare servizi né generare `build/` nel repository. Per una build di sviluppo esplicita: `npm run build`.

Le prove PHP e browser richiedono ambienti effimeri dedicati. Preparazione, variabili e comandi sono descritti in **[tests/environment/README.md](tests/environment/README.md)**. Non collegarli a siti reali o alla stack Inlay.

```sh
node scripts/verify.mjs php render
node scripts/verify.mjs php library-db
node scripts/verify.mjs php library-rest
node scripts/verify.mjs php export-on-save
node scripts/verify.mjs e2e links-resources
```

Le prove non avviano/arrestano servizi. Falliscono per runtime mancanti, selezioni vuote, errori o test saltati; build, report, screenshot e cache sono esterni al repository.

## ZIP installabile

Con l’ambiente di test configurato:

```sh
node scripts/package.mjs --verify --output /tmp/links-resources-dist
```

Il risultato è `/tmp/links-resources-dist/links-resources.zip`. Il percorso di output deve essere esplicitamente **fuori dal repository**.

Il packager usa una allowlist: `links-resources.php`, `includes/*.php` e `build/*`. Esclude sorgenti editor, test, dipendenze di sviluppo, credenziali, dati dell’ambiente e `.walden`. Controlla contenuto/percorso delle voci ZIP e metadati, estrae il pacchetto in un runtime WordPress di test, esegue PHP lint e verifica la registrazione e il rendering senza Node sul sito.

```sh
node scripts/verify.mjs package
node scripts/verify.mjs php compatibility
```

La seconda prova ricostruisce e carica lo ZIP su entrambe le coppie locali ed esegue registrazione, rendering, REST e distinzione salvataggio esplicito/autosave. `LINKS_RESOURCES_TEST_PROFILE=legacy` o `current` seleziona una sola coppia, come nei job CI.

## CI e rilascio

`.github/workflows/plugin-ci.yml` configura controlli JavaScript e matrice Docker sulle versioni esatte. Questi job non sono una pubblicazione: non creano tag, release o deploy. La pipeline remota viene eseguita solo quando attivata su GitHub; la verifica locale non ne certifica l’esecuzione remota.

Le specifiche approvate e le evidenze sono in `.walden/`. Prima di un rilascio o consegna finale, committare codice, specifiche ed evidenze, quindi eseguire:

```sh
walden verify links-resources
walden release check links-resources --strict
```

Il completamento dei task e la creazione di uno ZIP **non equivalgono a una certificazione di rilascio**. Le segnalazioni `npm audit` delle dipendenze di sviluppo richiedono una valutazione separata; non vengono applicati aggiornamenti massivi automatici.

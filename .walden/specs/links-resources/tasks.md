---
walden_schema_version: v1alpha1
status: approved
approved_at: 2026-12-04T16:21:26Z
last_modified: 2026-12-04T16:32:09Z
approved_fingerprint: sha256:f639c1669d9245da0e55f8fec3017bf6484222f2e8c0170358bafeb5d0e88b23
source_design_approved_at: 2026-12-04T16:16:30Z
source_design_fingerprint: sha256:56125e1670834b55cbea06ad0cc9bacb185fd88dcff654fc77bb974fc91c0a7e
---

# Implementation Plan — Links Resources

## Contratto di esecuzione e verifica

Eseguire in ordine. Questo documento pianifica modifiche al codice: non autorizza installazione di dipendenze, avvio di ambienti o implementazione prima di una richiesta esplicita dell’utente. Nessun intervento sulla stack Inlay.

Il task 1 crea gli strumenti di verifica citati nei task successivi. Le prove falliscono se i test selezionati sono assenti, saltati integralmente o se mancano runtime/servizi necessari; mai convertire questi casi in successi. Il task 1 può essere completato con test JS e build; prima dei task PHP è richiesto un ambiente WordPress/DB di test dedicato, da avviare solo nell’esecuzione autorizzata. Se non disponibile, fermarsi senza marcare il task completato.

I runner PHP/E2E puntano esclusivamente a un database effimero e a un’installazione WordPress di test, con controlli che rifiutano URL/database reali o non esplicitamente marcati come test. Il comando di prova non avvia né arresta servizi. Preparazione dell’ambiente e installazione dipendenze sono operazioni esplicite dell’esecuzione, non side effect nascosti delle prove.

Build, cache, report e screenshot vengono scritti in directory temporanee esterne al repository. I test possono modificare il database di test e ripulirlo; non devono modificare i file del repository. I runner producono i messaggi di successo sotto indicati solo dopo avere verificato exit code, test effettivamente eseguiti e assenza di suite saltate interamente.

## Tasks

- [x] 1. Creare plugin minimo, metadati e infrastruttura di test/build
  - Implementare bootstrap `links-resources.php`, `src/block.json`, registrazione client, scheletro Edit e `save: () => null`, senza introdurre funzionalità simulate come definitive.
  - Dichiarare titolo, items e openInNewTab con default approvati; preservare nel modello items il booleano saveToLibrary con default false. Header WordPress 6.3/PHP 7.4, guardia ABSPATH e dipendenze native WordPress esternalizzate.
  - Aggiungere package manifest/lockfile compatibili con Node 22, configurazioni lint/Jest, runner PHP/E2E e configurazione del solo ambiente WordPress di test. Non presumere PHP locale: prevedere esecuzione nel runtime dedicato.
  - Implementare `scripts/verify.mjs`: subcomandi bootstrap, php, e2e, package; test/report in directory temporanee, controlli ambiente e conteggi anti-vacuità. Il bootstrap prova schema attributi, registrazione client, default e build in una copia temporanea, non genera build nel repository durante la prova.
  - Aggiungere dichiarazioni dei probe Walden per Node/npm e runtime di test usati, con output di versione stabile; nessun probe deve avviare container.
  - Requirements: `R1.AC1`, `R9.AC2`, `R10.AC2`, `NFR3`.
  - Design: Architecture; Registrazione e metadati; Data Models; Verification Plan.
  - Verification:
    - command: ["node", "scripts/verify.mjs", "bootstrap"]
      timeout: 10m
      expect_output: "BOOTSTRAP VERIFIED"
      covers: ["R1.AC1", "R9.AC2", "R10.AC2"]

- [ ] 2. Implementare parsing URL e precompilazione con fixture condivise
  - Scrivere `src/url.js` con parseResourceUrl, prefillFromUrl e validateItem; nessuna richiesta remota e nessuna mutazione del campo URL originale.
  - Coprire estrazione hostname senza www., ultimo segmento non vuoto, decodifica percentuale con fallback, sostituzione trattini, primo carattere Unicode maiuscolo, query/frammento ignorati e percorso assente.
  - Creare corpus JSON condiviso con PHP per validità HTTP/HTTPS, URL relativi, protocolli ostili, spazi esterni, credenziali, porte, IP, sottodomini e separatori insoliti. Testare la conservazione dei campi in caso di errore.
  - Requirements: `R3.AC3`, `R3.AC4`, `R3.AC5`, `R3.AC6`, `R4.AC2`, `R4.AC3`, `R4.AC7`, `R7.AC3`, `NFR4`.
  - Design: Funzioni URL lato editor; Error Handling; Testing Strategy.
  - Verification:
    - command: ["npm", "run", "test:unit", "--", "--runInBand", "--runTestsByPath", "tests/unit/url.test.js"]
      expect_output: "Tests:"
      covers: ["R3.AC3", "R3.AC4", "R3.AC5", "R3.AC6", "R4.AC2", "R4.AC3", "R4.AC7", "R7.AC3"]

- [ ] 3. Implementare l’editor della lista e i controlli accessibili
  - Aggiungere titolo, lista, tre campi per voce, Aggiungi/Rimuovi, precompilazione visibile solo con URL non vuoto, toggle apertura e flag di esportazione per voce.
  - Usare aggiornamenti immutabili, mantenere ordine e isolamento fra istanze. Modificare URL non precompila automaticamente testo/fonte e modificare i campi non azzera il flag.
  - Integrare validazione inline, avvisi per percorso assente, gestione focus dopo aggiunta/rimozione e annunci screen reader. Il flag modifica soltanto gli attributi, senza richieste di esportazione.
  - Test React Testing Library con interazioni reali di tastiera e nomi accessibili; verificare che nessuna istanza modifichi altre istanze e che i campi restino modificabili dopo la precompilazione.
  - Requirements: `R1.AC1`, `R1.AC2`, `R1.AC3`, `R2.AC1`, `R2.AC2`, `R2.AC3`, `R2.AC4`, `R3.AC1`, `R3.AC2`, `R3.AC7`, `R3.AC8`, `R4.AC1`, `R4.AC4`, `R4.AC5`, `R8.AC1`, `R8.AC2`, `R8.AC3`, `R9.AC1`, `R9.AC2`, `R9.AC3`, `R9.AC9`, `R10.AC1`, `R10.AC2`, `R10.AC14`, `R10.AC19`, `NFR2`, `NFR7`.
  - Design: Editor Edit; Persistenza; Data Models; Error Handling.
  - Verification:
    - command: ["npm", "run", "test:unit", "--", "--runInBand", "--runTestsByPath", "tests/unit/edit.test.js"]
      expect_output: "Tests:"
      covers: ["R1.AC1", "R1.AC2", "R1.AC3", "R2.AC1", "R2.AC2", "R2.AC3", "R2.AC4", "R3.AC1", "R3.AC2", "R3.AC7", "R3.AC8", "R4.AC1", "R4.AC4", "R4.AC5", "R8.AC1", "R8.AC2", "R8.AC3", "R9.AC1", "R9.AC2", "R9.AC3", "R9.AC9", "R10.AC1", "R10.AC2", "R10.AC14", "R10.AC19"]

- [ ] 4. Implementare rendering PHP sicuro e stili minimi
  - Aggiungere validazione server e renderer dinamico: titolo facoltativo, lista semantica, testo collegato e fonte fra parentesi; filtro delle voci incomplete e nessun output se la lista è vuota.
  - Verificare tipi annidati, HTTP/HTTPS e href sicuri; applicare escaping all’emissione. Eseguire il corpus URL comune nei due linguaggi e correggere eventuali divergenze, senza cambiare il perimetro approvato.
  - Toggle disattivato senza target; attivato con _blank, noopener/noreferrer e avviso accessibile. CSS essenziale e nessuno script frontend.
  - Testare payload XSS, attributi corrotti, ordine, titolo assente, lista vuota e assenza di query alla libreria nel renderer.
  - Requirements: `R4.AC6`, `R6.AC1`, `R6.AC2`, `R6.AC3`, `R6.AC4`, `R6.AC5`, `R6.AC6`, `R7.AC1`, `R7.AC2`, `R8.AC4`, `R8.AC5`, `R9.AC4`, `R9.AC7`, `R9.AC8`, `R11.AC6`, `NFR1`, `NFR2`, `NFR5`.
  - Design: Rendering pubblico; Security Considerations; Testing Strategy.
  - Verification:
    - command: ["node", "scripts/verify.mjs", "php", "render"]
      timeout: 10m
      expect_output: "PHP render VERIFIED"
      covers: ["R4.AC6", "R6.AC1", "R6.AC2", "R6.AC3", "R6.AC4", "R6.AC5", "R6.AC6", "R7.AC1", "R7.AC2", "R8.AC4", "R8.AC5", "R9.AC4", "R9.AC7", "R9.AC8", "R11.AC6"]

- [ ] 5. Implementare schema, repository e deduplicazione della libreria
  - Creare tabella per sito, migrazione versionata con dbDelta e opzione interna schema; mantenere i dati alla disattivazione/disinstallazione e rifiutare l’attivazione network-wide non supportata.
  - Implementare validazione delle terne complete, trim coerente, fingerprint SHA-256 con indice univoco e gestione dei conflitti confrontando i valori effettivi; nessun aggiornamento distruttivo di copie esistenti.
  - Implementare ricerca sui tre campi, paginazione a 20, ordine ID decrescente e conteggi, con query preparate ed escaping LIKE.
  - Testare migrazione ripetuta, prefisso DB personalizzato, Unicode/case, duplicati esatti concorrenti, stesso URL con testo/fonte diversi, SQL injection e guasti DB. Usare connessioni distinte per provare realmente la concorrenza.
  - Requirements: `R10.AC11`, `R10.AC12`, `R11.AC2`, `R11.AC3`, `R12.AC3`, `R12.AC4`, `NFR6`.
  - Design: Tabella della libreria; API di lettura libreria; Failure Modes And Tradeoffs.
  - Verification:
    - command: ["node", "scripts/verify.mjs", "php", "library-db"]
      timeout: 10m
      expect_output: "PHP library-db VERIFIED"
      covers: ["R10.AC11", "R10.AC12", "R11.AC2", "R11.AC3", "R12.AC3", "R12.AC4"]

- [ ] 6. Implementare API di lettura e selettore della libreria
  - Aggiungere endpoint GET autenticato con validazione parametri, capability edit_posts, gestione errori DB e risultati come testo semplice; nessun endpoint per esportazione immediata o modifica/cancellazione della libreria.
  - Implementare Modal, ricerca con debounce, gestione risposte fuori ordine, paginazione e Riprova. Controllare focus, tastiera e annunci di errore/assenza risultati.
  - Copiare solo testo/URL/fonte in una nuova voce con flag false; nessun ID libreria nel blocco e nessun cambiamento dell’opzione di apertura del destinatario.
  - Testare accessi anonimi/non autorizzati, ricerca vuota, più di 20 risultati, errore DB, input ostili e indipendenza delle copie.
  - Requirements: `R11.AC1`, `R11.AC2`, `R11.AC3`, `R11.AC4`, `R11.AC5`, `R11.AC7`, `R11.AC8`, `R11.AC9`, `R11.AC10`, `R11.AC11`, `R12.AC1`, `R12.AC4`, `NFR5`, `NFR6`, `NFR7`.
  - Design: Editor Edit; API di lettura libreria; Security Considerations.
  - Verification:
    - command: ["node", "scripts/verify.mjs", "php", "library-rest"]
      expect_output: "PHP library-rest VERIFIED"
      covers: ["R11.AC2", "R11.AC3", "R11.AC8", "R11.AC9", "R12.AC1", "R12.AC4"]
    - command: ["npm", "run", "test:unit", "--", "--runInBand", "--runTestsByPath", "tests/unit/library-picker.test.js"]
      expect_output: "Tests:"
      covers: ["R11.AC1", "R11.AC2", "R11.AC3", "R11.AC4", "R11.AC5", "R11.AC7", "R11.AC8", "R11.AC9", "R11.AC10", "R11.AC11"]

- [ ] 7. Integrare l’esportazione con il solo salvataggio esplicito riuscito
  - Implementare il middleware apiFetch unico e il marker per la sola route nativa del documento corrente durante isSavingPost non-autosave; escludere richieste GET, altre entità, media, autosave e revisioni.
  - Nel hook REST dopo persistenza verificare autenticazione, nonce/capability native e permesso sul documento; acquisire lo snapshot immutabile salvato, analizzare ricorsivamente i blocchi diretti ed esportare soltanto voci valide con flag attivo.
  - Restituire rapporto per richiesta con inseriti/riusati/esclusi/falliti, senza renderlo persistente o corrompere la risposta nativa. Pagina salvata e libreria fallita devono essere distinguibili.
  - Conservare dati/flag in tutti gli errori; disattivare il flag o modificare una copia non cancella/modifica voci già in libreria. Consentire un nuovo salvataggio esplicito per riprovare anche senza modifiche, senza retry nascosti.
  - Aggiungere prove JS e integrazione PHP per salvataggi esclusi, errori parziali, nonce/permessi, duplicati, snapshot mentre l’autore continua a scrivere e più istanze. Un fallimento della distinzione autosave/save impone di fermarsi e correggere l’adattatore, non di esportare da save_post indiscriminatamente.
  - Requirements: `R7.AC4`, `R10.AC3`, `R10.AC4`, `R10.AC5`, `R10.AC6`, `R10.AC7`, `R10.AC8`, `R10.AC9`, `R10.AC10`, `R10.AC11`, `R10.AC12`, `R10.AC13`, `R10.AC14`, `R10.AC15`, `R10.AC16`, `R10.AC20`, `R11.AC11`, `R12.AC1`, `R12.AC2`, `R12.AC3`, `NFR3`, `NFR5`, `NFR6`.
  - Design: Integrazione con il salvataggio esplicito; Persistenza; Error Handling; Security Considerations.
  - Verification:
    - command: ["npm", "run", "test:unit", "--", "--runInBand", "--runTestsByPath", "tests/unit/save-integration.test.js"]
      expect_output: "Tests:"
      covers: ["R10.AC4", "R10.AC6", "R10.AC14", "R10.AC15", "R11.AC11"]
    - command: ["node", "scripts/verify.mjs", "php", "export-on-save"]
      timeout: 10m
      expect_output: "PHP export-on-save VERIFIED"
      covers: ["R7.AC4", "R10.AC3", "R10.AC4", "R10.AC5", "R10.AC6", "R10.AC7", "R10.AC8", "R10.AC9", "R10.AC10", "R10.AC11", "R10.AC12", "R10.AC13", "R10.AC14", "R10.AC15", "R10.AC16", "R10.AC20", "R12.AC1", "R12.AC2", "R12.AC3"]

- [ ] 8. Scrivere test end-to-end di persistenza, navigazione e riutilizzo
  - Usare WordPress reale dedicato e Playwright con fixture isolate: due blocchi e due pagine, salvataggio/riapertura con voci incomplete, ordine, toggle e flag differenti.
  - Provare Salva bozza/Pubblica/Aggiorna, autosave, chiusura senza salvataggio, revisione, errore documento, guasto libreria, retry senza modifiche e digitazione durante salvataggio; confrontare il database, non solo i messaggi UI.
  - Salvare una risorsa dalla pagina A, copiarla in B e modificarla con flag spento/acceso verificando le copie preesistenti. Provare pubblico funzionante con tabella indisponibile.
  - Controllare click normale nella stessa scheda, nuova scheda, rel protettivi, assenza di script frontend e precompilazione con rete destinazione bloccata. Intercettare le destinazioni nei test invece di dipendere da siti esterni.
  - Aggiungere asserzioni di tastiera, focus, ruoli e nomi accessibili; verificare gli annunci con test di integrazione delle API assistive. Il controllo manuale con lettore di schermo resta una verifica complementare, non una task non-coding.
  - Requirements: `R1.AC3`, `R2.AC4`, `R5.AC1`, `R5.AC2`, `R6.AC4`, `R7.AC3`, `R7.AC4`, `R8.AC1`, `R8.AC3`, `R8.AC5`, `R9.AC4`, `R9.AC5`, `R9.AC6`, `R9.AC7`, `R9.AC8`, `R10.AC3`, `R10.AC13`, `R10.AC14`, `R10.AC15`, `R10.AC16`, `R10.AC17`, `R10.AC18`, `R10.AC19`, `R11.AC5`, `R11.AC6`, `NFR1`, `NFR2`, `NFR3`, `NFR4`, `NFR5`, `NFR7`.
  - Design: Testing Strategy; Verification Plan; Failure Modes And Tradeoffs.
  - Verification:
    - command: ["node", "scripts/verify.mjs", "e2e", "links-resources"]
      timeout: 20m
      expect_output: "E2E links-resources VERIFIED"
      covers: ["R1.AC3", "R2.AC4", "R5.AC1", "R5.AC2", "R6.AC4", "R7.AC3", "R7.AC4", "R8.AC1", "R8.AC3", "R8.AC5", "R9.AC4", "R9.AC5", "R9.AC6", "R9.AC7", "R9.AC8", "R10.AC3", "R10.AC13", "R10.AC14", "R10.AC15", "R10.AC16", "R10.AC17", "R10.AC18", "R10.AC19", "R11.AC5", "R11.AC6"]

- [ ] 9. Implementare packaging e controlli di compatibilità in CI
  - Aggiungere script di ZIP installabile con bootstrap, includes e build, escludendo node_modules, sorgenti di test, credenziali e dati dell’ambiente; controllare percorsi relativi e asset manifest.
  - Implementare verifica di build/installazione in directory temporanee e test automatico che il sito non richieda Node né carichi JavaScript frontend del plugin. Eseguire PHP lint sui file distribuiti.
  - Configurare CI separata per WordPress 6.3/PHP 7.4 e per una coppia WordPress/PHP mantenuta e scelta con versioni esatte all’implementazione. Usare la versione Gutenberg incorporata in ciascun WordPress; non sostituirla silenziosamente con l’ultima.
  - Eseguire nelle due matrici i test di registrazione, rendering, REST e distinzione save/autosave; i job non saltano le prove per incompatibilità. Versioni di toolchain e dipendenze vengono fissate e dichiarate dai probe.
  - Il completamento non pubblica né distribuisce il plugin: rilascio, tag e deploy richiedono richiesta separata e gate di certificazione Walden.
  - Requirements: `R1.AC1`, `R7.AC1`, `R10.AC3`, `R10.AC15`, `NFR1`, `NFR3`, `NFR5`.
  - Design: Registrazione e metadati; Architecture; Testing Strategy; Verification Plan.
  - Verification:
    - command: ["node", "scripts/verify.mjs", "package"]
      timeout: 10m
      expect_output: "PACKAGE VERIFIED"
      covers: ["R1.AC1", "R7.AC1"]
    - command: ["node", "scripts/verify.mjs", "php", "compatibility"]
      timeout: 10m
      expect_output: "PHP compatibility VERIFIED"
      covers: ["R1.AC1", "R10.AC3", "R10.AC15"]

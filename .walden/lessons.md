# Walden Lessons

Review this file before non-trivial work when the current request matches past mistakes, rejections, or validation failures.

## Lessons

<!-- Append entries with: walden lesson log --feature <name> --phase <phase> --trigger "..." --lesson "..." --guardrail "..." -->
### 2026-12-04T15:48:01Z | links-resources | requirements
- Trigger: L’utente richiede di rendere configurabile l’apertura dei link, inizialmente proposta come fissa nella stessa scheda
- Lesson: Una preferenza di navigazione proposta come assunzione può diventare un requisito configurabile durante la revisione
- Guardrail: Quando cambia una preferenza, aggiornare insieme comportamento pubblico, persistenza, accessibilità e fuori ambito

### 2026-12-04T16:00:04Z | links-resources | requirements
- Trigger: Aggiunta della libreria link con tabella dedicata durante la revisione del design; scelta esplicita di copie indipendenti
- Lesson: Il riutilizzo introduce un nuovo confine di persistenza, autorizzazioni ed errori anche se il frontend resta identico
- Guardrail: Tornare ai requisiti, invalidare il design e specificare isolamento delle copie, momento del salvataggio, duplicati e indisponibilità della libreria prima di progettare gli endpoint

### 2026-12-04T16:02:40Z | links-resources | requirements
- Trigger: L’utente richiede che il flag alimenti la libreria solo al salvataggio della pagina, non immediatamente
- Lesson: Il flag esprime un’intenzione da persistere col documento e non un comando di esportazione immediata
- Guardrail: Collegare l’esportazione al salvataggio esplicito riuscito, escludere autosalvataggi e revisioni, mantenere il flag e prevedere retry senza duplicati

### 2026-12-04T16:26:15Z | links-resources | execute
- Trigger: Primo lint fallito: globals Jest mancanti e formattazione non allineata al preset WordPress
- Lesson: Lo scaffold dei test richiede un override ESLint Jest esplicito e import supportati dal runtime di test
- Guardrail: Validare lint e configurazione del runner sullo scaffold prima della prova di completamento

### 2026-12-04T16:31:40Z | links-resources | execute
- Trigger: Bootstrap Jest bloccato da generazioni diverse di private-apis WordPress, moduli ESM e mancato caricamento implicito di jest.config.cjs
- Lesson: Il registro lock/unlock WordPress deve essere singleton nei test; wp-scripts 30 richiede --config esplicito per file cjs e trasformazione delle dipendenze ESM
- Guardrail: Bloccare dipendenze e override nel lockfile, specificare il config Jest nel runner e testare registrazione WordPress reale senza sostituirla con mock

### 2026-12-10T13:24:02Z | links-resources | execute
- Trigger: Lint task 2 fallito dopo formattazione con Prettier senza preset WordPress
- Lesson: Il formatter generico usa convenzioni incompatibili con il preset ESLint WordPress del progetto
- Guardrail: Formattare il codice JS tramite ESLint --fix del progetto; includere parametri JSDoc completi prima del lint

### 2026-12-10T13:28:55Z | links-resources | execute
- Trigger: Task 3: bootstrap Jest interrotto da moduli mjs WordPress e test di focus con ordine tab assunto
- Lesson: I componenti WordPress reali aggiungono dipendenze ESM e controlli tastiera propri, incluso il pulsante del pannello
- Guardrail: Trasformare esplicitamente i moduli ESM richiesti in Jest e verificare l’ordine tab dei controlli reali senza sostituirli con mock

### 2026-12-10T13:54:06Z | links-resources | execute
- Trigger: Provisioning PHP 7.4 bloccato dai pacchetti Debian Bullseye non più presenti nei mirror attivi
- Lesson: Una baseline legacy richiede repository di sistema archiviati, oltre all’immagine del runtime
- Guardrail: Isolare le prove legacy e dichiarare esplicitamente le fonti archiviate senza cambiare versione o usare il runtime in produzione

### 2026-12-10T13:55:44Z | links-resources | execute
- Trigger: Prima prova renderer PHP fallita per wrapper fuori contesto e registrazione sorgenti senza manifest asset
- Lesson: Il wrapper dipende dal contesto render WordPress; i test dei sorgenti non devono assumere asset generati presenti
- Guardrail: Comporre il wrapper nel template, verificare separatamente HTML e template reale, e mantenere la prova build per gli asset senza sopprimere avvisi

### 2026-12-10T14:03:59Z | links-resources | execute
- Trigger: Task 5: query Unicode rifiutate da wpdb su schema ASCII/UTF-8; test concorrenti condizionati da tabelle temporanee e snapshot repeatable-read
- Lesson: wpdb valida le query grezze sul charset complessivo della tabella; i test WordPress nascondono isolamento e visibilità delle connessioni
- Guardrail: Usare inserimenti per colonna e parametri Unicode codificati con collation esplicita; provare concorrenza su tabelle effimere reali verificando lock e lettura finale da connessione fresca

### 2026-12-10T14:12:53Z | links-resources | execute
- Trigger: Task 6: api-fetch assente e test Modal con focus iniziale/ritorno errato, anche dopo la scomparsa del pulsante Riprova
- Lesson: La Modal monta contenuti tramite portal e può sovrascrivere il focus; un controllo rimosso durante il caricamento può lasciare il focus sul body
- Guardrail: Dichiarare api-fetch con versione fissata; impostare il focus dentro il contenuto montato, disabilitare il focus automatico concorrente e ripristinare esplicitamente focus su ricerca e pulsante di apertura usando componenti reali nei test

### 2026-12-10T14:22:45Z | links-resources | execute
- Trigger: Task 7: lint del nuovo middleware rifiuta una selezione di severità con ternari annidati
- Lesson: La gestione delle notifiche deve rispettare il preset del progetto senza comprimere i rami successo, parziale ed errore
- Guardrail: Usare rami espliciti per la severità ed eseguire il lint prima delle prove Walden; mantenere distinti esito pagina ed esito libreria

### 2026-12-10T15:03:26Z | links-resources | execute
- Trigger: Prima E2E WordPress 6.3: blocco non caricato per handle react-jsx-runtime assente; wp-scripts ignorava babel.config.cjs
- Lesson: Una build riuscita non garantisce la compatibilità degli handle esterni con la baseline WordPress; i nomi config supportati dalla toolchain sono parte del contratto
- Guardrail: Usare babel.config.js rilevato da wp-scripts e JSX classico su wp.element, vietare react-jsx-runtime nel manifest della baseline e verificare il caricamento su WordPress reale prima della consegna

### 2026-12-10T15:03:26Z | links-resources | execute
- Trigger: E2E: fixture assumeva assenza di blocchi whitespace, solo PUT sul trasporto e HTTP 401 anche per nonce contraffatto
- Lesson: Il parser WordPress preserva blocchi liberi, apiFetch può trasportare un update come POST e la validazione nonce restituisce 403 prima dei permessi
- Guardrail: Selezionare i blocchi per blockName, intercettare il trasporto effettivo senza modificare il protocollo nativo e asserire codice errore REST oltre allo status HTTP

### 2026-12-10T15:23:31Z | links-resources | execute
- Trigger: Matrice PHP: Composer risolve transitive diverse sui due runtime e audit segnala CVE-2026-24765 in PHPUnit 9.6.23
- Lesson: Fissare soltanto le dipendenze dirette non rende riproducibili gli strumenti della matrice né impedisce di conservare un tool vulnerabile
- Guardrail: Condividere composer.lock con piattaforma minima PHP, fissare PHPUnit corretto, verificare versione e hash del lock nei runtime ed eseguire composer audit --locked in CI senza deroghe silenziose


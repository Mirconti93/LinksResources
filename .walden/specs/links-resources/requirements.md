---
walden_schema_version: v1alpha1
status: approved
approved_at: 2026-12-04T16:07:09Z
last_modified: 2026-12-04T16:07:09Z
approved_fingerprint: sha256:b3036ba3919cd06b18c9446c727eae456e411e45e87ca5ef838fa8afd8656512
---

# Requisiti — Links Resources

## Introduction

Plugin WordPress per inserire nell’editor Gutenberg un blocco con titolo e lista di link con fonte. Ogni voce contiene testo, URL e fonte; sul sito il testo è cliccabile e la fonte è affiancata tra parentesi. Un comando esplicito nell’editor può ricavare testo e fonte dall’URL, senza consultare il sito remoto.

Una libreria opzionale conserva testo, URL e fonte in una tabella dedicata del database WordPress. L’inserimento dalla libreria crea una copia indipendente nel blocco: nessun collegamento vivo e nessun aggiornamento automatico delle altre pagine. Questa modalità di riutilizzo è stata scelta esplicitamente dall’utente.

Esempio confermato dall’utente: `https://www.example.com/titolo-contenuto` produce testo `Titolo contenuto` e fonte `example.com`.

I criteri usano le parole chiave EARS in inglese e le descrizioni in italiano. Le assunzioni esplicitate sono proposte da confermare in questa revisione, non decisioni già approvate.

## Requirements

### R1 Inserimento e configurazione del blocco

**User Story:** Come autore voglio inserire il blocco e assegnargli un titolo per organizzare le risorse della pagina.

#### Acceptance Criteria

1. `R1.AC1` WHEN l’autore seleziona Links Resources nell’inseritore Gutenberg, the system SHALL aggiungere un’istanza del blocco al contenuto corrente.
2. `R1.AC2` WHEN l’autore modifica il campo titolo del blocco, the system SHALL aggiornare il titolo della sola istanza selezionata.
3. `R1.AC3` The system SHALL mantenere indipendenti i contenuti di istanze diverse del blocco nello stesso documento.

### R2 Gestione della lista

**User Story:** Come autore voglio gestire una lista di voci per collegare più risorse con le rispettive fonti.

<!-- assumed: lista ordinata secondo l’inserimento; riordinamento esplicito escluso dalla prima versione. -->

#### Acceptance Criteria

1. `R2.AC1` WHEN l’autore preme Aggiungi link, the system SHALL aggiungere in fondo alla lista una voce con campi testo, URL e fonte vuoti.
2. `R2.AC2` WHEN l’autore modifica uno dei campi testo, URL o fonte, the system SHALL aggiornare il valore del campo nella voce interessata.
3. `R2.AC3` WHEN l’autore preme Rimuovi sulla voce, the system SHALL eliminare soltanto la voce selezionata dalla lista.
4. `R2.AC4` The system SHALL mantenere l’ordine di inserimento delle voci non rimosse.

### R3 Precompilazione da URL

**User Story:** Come autore voglio ricavare testo e fonte dall’URL con un pulsante per ridurre l’inserimento manuale.

<!-- assumed: quando l’URL è vuoto il pulsante non compare; quando non è vuoto compare. La precompilazione è esplicita e sostituisce i valori esistenti, che restano modificabili. -->

#### Acceptance Criteria

1. `R3.AC1` WHILE il campo URL di una voce contiene caratteri diversi da spazi, the system SHALL mostrare per quella voce il pulsante Precompila da URL.
2. `R3.AC2` WHILE il campo URL di una voce è vuoto o contiene soltanto spazi, the system SHALL nascondere per quella voce il pulsante Precompila da URL.
3. `R3.AC3` WHEN l’autore preme Precompila da URL su un URL valido, the system SHALL sostituire la fonte con l’hostname dell’URL privato dell’eventuale prefisso iniziale `www.`.
4. `R3.AC4` WHEN l’autore preme Precompila da URL su un URL valido con un segmento di percorso utilizzabile, the system SHALL sostituire il testo con l’ultimo segmento non vuoto del percorso, decodificato dagli escape percentuali, con ogni trattino `-` sostituito da uno spazio e il primo carattere convertito in maiuscolo senza alterare gli altri caratteri.
5. `R3.AC5` The system SHALL escludere query string e frammento dall’estrazione del testo.
6. `R3.AC6` The system SHALL lasciare invariato il campo URL durante la precompilazione.
7. `R3.AC7` WHEN l’autore modifica manualmente testo o fonte dopo la precompilazione, the system SHALL accettare il valore manuale del campo modificato.
8. `R3.AC8` WHEN l’autore modifica il solo URL dopo avere compilato testo o fonte, the system SHALL conservare testo e fonte fino a una modifica manuale o a una nuova pressione di Precompila da URL.

### R4 Validazione e casi limite

**User Story:** Come autore voglio messaggi chiari per URL non validi e percorsi assenti per correggere la voce senza perdere il lavoro.

<!-- assumed: sono ammessi URL assoluti HTTP/HTTPS con hostname; spazi esterni ignorati nella validazione. Senza percorso utilizzabile la fonte viene compilata ma il testo resta invariato. -->
<!-- assumed: una voce completa richiede testo e fonte non vuoti e URL valido. Le voci incomplete restano salvabili come dati del blocco ma non sono pubblicamente visualizzate. Non si blocca il salvataggio dell’intero documento. -->

#### Acceptance Criteria

1. `R4.AC1` IF l’autore preme Precompila da URL con un URL non valido, THEN the system SHALL segnalare l’errore accanto alla voce interessata.
2. `R4.AC2` IF l’autore preme Precompila da URL con un URL non valido, THEN the system SHALL conservare i valori correnti di testo e fonte.
3. `R4.AC3` IF l’autore preme Precompila da URL con un URL valido privo di segmento di percorso utilizzabile, THEN the system SHALL conservare il testo corrente della voce.
4. `R4.AC4` IF l’autore preme Precompila da URL con un URL valido privo di segmento di percorso utilizzabile, THEN the system SHALL mostrare un avviso che richiede la compilazione manuale del testo.
5. `R4.AC5` IF una voce ha testo o fonte vuoti oppure un URL non valido, THEN the system SHALL indicare nell’editor i campi da correggere per rendere la voce visualizzabile sul sito.
6. `R4.AC6` IF una voce ha testo o fonte vuoti oppure un URL non valido, THEN the system SHALL escludere la voce dalla lista pubblica.
7. `R4.AC7` IF il segmento finale contiene escape percentuali non decodificabili, THEN the system SHALL utilizzare quel segmento senza decodifica per la trasformazione descritta in `R3.AC4`.

Per R3/R4: una barra finale non costituisce un segmento; `https://example.com/articolo/` produce `Articolo`. Un percorso vuoto o `/` non fornisce testo. L’hostname non include porta, credenziali, percorso o protocollo; eventuali sottodomini diversi dal solo prefisso iniziale `www.` sono conservati. Testo e fonte sono testo semplice, non HTML.

### R5 Salvataggio e riapertura

**User Story:** Come autore voglio ritrovare il blocco dopo il salvataggio per proseguire le modifiche senza perdere informazioni.

#### Acceptance Criteria

1. `R5.AC1` WHEN l’autore salva il documento con esito positivo tramite WordPress, the system SHALL persistere titolo e valori di tutte le voci del blocco nel relativo ordine, incluse le voci incomplete.
2. `R5.AC2` WHEN l’autore riapre nell’editor un documento salvato, the system SHALL ripristinare titolo e valori delle voci del blocco nel relativo ordine.

### R6 Visualizzazione pubblica

**User Story:** Come lettore voglio vedere link e fonti per consultare le risorse citate nella pagina.

<!-- assumed: titolo facoltativo; lista non numerata; fonte non cliccabile. Se non ci sono voci visualizzabili non viene mostrato alcun contenuto del blocco, incluso il titolo. L’apertura dei link è regolata da R9. -->

#### Acceptance Criteria

1. `R6.AC1` WHILE il blocco contiene almeno una voce visualizzabile e un titolo non vuoto, the system SHALL mostrare il titolo prima della lista nella pagina pubblica.
2. `R6.AC2` The system SHALL rappresentare le voci visualizzabili come una lista non numerata nello stesso ordine configurato nell’editor.
3. `R6.AC3` The system SHALL rappresentare ogni voce visualizzabile nel formato `testo (fonte)` con il solo testo collegato all’URL della voce.
4. `R6.AC4` WHILE l’opzione Apri i link in una nuova scheda è disattivata, WHEN il lettore attiva normalmente il link di una voce, the system SHALL navigare all’URL configurato nella stessa scheda.
5. `R6.AC5` IF il blocco non contiene voci visualizzabili, THEN the system SHALL omettere il contenuto pubblico del blocco.
6. `R6.AC6` IF il titolo è vuoto e il blocco contiene voci visualizzabili, THEN the system SHALL mostrare la lista senza titolo.

### R7 Sicurezza e assenza di richieste remote

**User Story:** Come gestore del sito voglio che i dati del blocco siano trattati come contenuto non attendibile per evitare link pericolosi o esecuzione di codice.

#### Acceptance Criteria

1. `R7.AC1` The system SHALL trattare titolo, testo e fonte come testo semplice senza eseguire eventuale markup o script fornito come valore.
2. `R7.AC2` IF un URL usa un protocollo diverso da HTTP o HTTPS, THEN the system SHALL considerare la voce non valida secondo `R4.AC5` e `R4.AC6`.
3. `R7.AC3` The system SHALL eseguire la precompilazione senza effettuare richieste di rete al sito dell’URL.
4. `R7.AC4` The system SHALL applicare i permessi di modifica del documento previsti da WordPress anche ai dati del blocco.

### R8 Accessibilità

**User Story:** Come autore o lettore che usa tecnologie assistive voglio controlli e contenuti comprensibili e utilizzabili.

#### Acceptance Criteria

1. `R8.AC1` The system SHALL rendere utilizzabili da tastiera i campi e i pulsanti del blocco nell’editor.
2. `R8.AC2` The system SHALL associare a ogni campo e pulsante nell’editor un nome accessibile che ne identifichi la funzione nella voce interessata.
3. `R8.AC3` WHEN l’editor mostra un errore o un avviso del blocco, the system SHALL renderne il messaggio annunciabile dai lettori di schermo.
4. `R8.AC4` The system SHALL esporre la lista pubblica con semantica di lista riconoscibile dai lettori di schermo.
5. `R8.AC5` The system SHALL rendere i link pubblici attivabili da tastiera.

### R9 Scelta della scheda di apertura

**User Story:** Come autore voglio scegliere se i link della lista si aprono nella stessa scheda o in una nuova scheda per controllare la navigazione dei lettori.

<!-- assumed: una sola opzione per istanza del blocco, applicata a tutte le sue voci; apertura nella stessa scheda come impostazione predefinita. Il browser e le preferenze del lettore determinano l’effettiva apertura in scheda o finestra; i criteri riguardano il comportamento richiesto dal link in un’attivazione normale, senza modificatori o menu contestuale. -->

#### Acceptance Criteria

1. `R9.AC1` The system SHALL mostrare nelle impostazioni del blocco il controllo Apri i link in una nuova scheda.
2. `R9.AC2` WHEN l’autore inserisce un nuovo blocco, the system SHALL inizializzare l’opzione Apri i link in una nuova scheda come disattivata.
3. `R9.AC3` WHEN l’autore attiva o disattiva l’opzione, the system SHALL applicare la scelta a tutte le voci della sola istanza selezionata del blocco.
4. `R9.AC4` WHILE l’opzione Apri i link in una nuova scheda è attivata, WHEN il lettore attiva normalmente il link di una voce, the system SHALL richiedere al browser l’apertura dell’URL configurato in una nuova scheda.
5. `R9.AC5` WHEN l’autore salva il documento con esito positivo tramite WordPress, the system SHALL persistere il valore dell’opzione per ogni istanza del blocco.
6. `R9.AC6` WHEN l’autore riapre nell’editor un documento salvato, the system SHALL ripristinare il valore salvato dell’opzione per ogni istanza del blocco.
7. `R9.AC7` WHILE l’opzione Apri i link in una nuova scheda è attivata, the system SHALL impedire alla pagina di destinazione l’accesso alla finestra di origine tramite `window.opener`.
8. `R9.AC8` WHILE l’opzione Apri i link in una nuova scheda è attivata, the system SHALL includere nel nome accessibile dei link pubblici un avviso dell’apertura in una nuova scheda.
9. `R9.AC9` The system SHALL rendere l’opzione di apertura utilizzabile da tastiera con un nome accessibile descrittivo.

### R10 Salvataggio opzionale nella libreria

**User Story:** Come autore voglio salvare una voce nella libreria per riutilizzarla in altri blocchi o pagine senza riscriverla.

Il flag indica l’intenzione di salvare la voce nella libreria soltanto al salvataggio della pagina, come richiesto dall’utente: attivarlo non scrive nella tabella.

<!-- assumed: flag per singola voce, inizialmente disattivato e persistito nel documento; resta attivo dopo salvataggi e modifiche ai campi. Ogni salvataggio esplicito riuscito (Salva bozza, Pubblica o Aggiorna) esporta i valori effettivamente salvati delle voci selezionate. Autosalvataggi e scrittura di revisioni non sono eventi autonomi di esportazione. Disattivare il flag non elimina copie già salvate. -->
<!-- assumed: libreria condivisa nel singolo sito WordPress fra utenti autorizzati a modificare contenuti; non è una libreria privata per autore o condivisa fra siti multisite. Duplicati esatti dei tre campi, dopo trim degli spazi esterni, riutilizzano la stessa voce; URL uguali con testo o fonte diversi sono voci distinte. -->

#### Acceptance Criteria

1. `R10.AC1` The system SHALL mostrare per ciascuna voce del blocco il flag accessibile Salva nella libreria link con descrizione del salvataggio differito al salvataggio esplicito della pagina.
2. `R10.AC2` WHEN l’autore aggiunge una nuova voce al blocco, the system SHALL inizializzare il flag Salva nella libreria link come disattivato.
3. `R10.AC3` WHEN l’autore salva esplicitamente il documento con esito positivo tramite Salva bozza, Pubblica o Aggiorna, the system SHALL salvare nella tabella dedicata della libreria una copia dei valori testo, URL e fonte effettivamente persistiti di ciascuna voce completa e valida con flag attivo.
4. `R10.AC4` WHEN il salvataggio nella libreria termina con successo, the system SHALL confermare all’autore la disponibilità delle voci selezionate per il riutilizzo.
5. `R10.AC5` IF una voce selezionata per la libreria è incompleta o ha URL non valido al salvataggio esplicito del documento, THEN the system SHALL escluderla dall’esportazione indicando i campi da correggere.
6. `R10.AC6` IF il salvataggio nella libreria fallisce dopo il salvataggio riuscito del documento, THEN the system SHALL mostrare un errore che distingue la pagina salvata dalla mancata esportazione e indica di riprovare con un nuovo salvataggio esplicito della pagina.
7. `R10.AC7` IF il salvataggio nella libreria fallisce o viene rifiutato, THEN the system SHALL conservare il flag attivo delle voci interessate per il tentativo al successivo salvataggio esplicito.
8. `R10.AC8` The system SHALL conservare i campi della voce nel blocco anche quando il salvataggio nella libreria fallisce o viene rifiutato.
9. `R10.AC9` WHEN l’autore modifica testo, URL o fonte di una voce precedentemente salvata nella libreria, the system SHALL conservare la copia già presente nella libreria senza aggiornarla automaticamente.
10. `R10.AC10` WHEN l’autore disattiva il flag di una voce già salvata, the system SHALL conservare la copia presente nella libreria.
11. `R10.AC11` IF la libreria contiene già una voce con gli stessi testo, URL e fonte dopo la rimozione degli spazi esterni, THEN the system SHALL riutilizzare la voce esistente senza crearne un duplicato anche in caso di tentativi ripetuti o concorrenti.
12. `R10.AC12` WHEN un salvataggio esplicito riuscito del documento esporta una voce selezionata con URL già presente ma testo o fonte differenti, the system SHALL salvare una nuova voce distinta nella libreria.
13. `R10.AC13` The system SHALL mantenere utilizzabili il blocco e il suo salvataggio nativo nel documento anche quando la libreria non è disponibile.
14. `R10.AC14` WHEN l’autore attiva o disattiva il flag senza salvare esplicitamente il documento, the system SHALL lasciare invariata la libreria.
15. `R10.AC15` WHEN WordPress esegue un autosalvataggio o registra una revisione, the system SHALL lasciare invariata la libreria per quell’evento.
16. `R10.AC16` IF il salvataggio esplicito del documento fallisce, THEN the system SHALL lasciare invariata la libreria per quel tentativo.
17. `R10.AC17` WHEN l’autore salva il documento con esito positivo, the system SHALL persistere il valore del flag di ciascuna voce insieme ai dati del blocco.
18. `R10.AC18` WHEN l’autore riapre nell’editor un documento salvato, the system SHALL ripristinare il valore salvato del flag di ciascuna voce.
19. `R10.AC19` WHEN l’autore modifica testo, URL o fonte di una voce, the system SHALL mantenere il valore corrente del flag fino a una sua modifica esplicita.
20. `R10.AC20` WHILE il flag di una voce è disattivato al salvataggio esplicito del documento, the system SHALL escludere quella voce dall’esportazione nella libreria.

Il flag è una preferenza persistente di esportazione, non un collegamento vivo alla libreria. Non viene azzerato dopo il salvataggio. Modificare una voce con flag attivo e salvare nuovamente crea una nuova copia dei valori aggiornati, senza cambiare quella precedente; salvare valori già presenti non crea duplicati. Chiudere senza salvare esplicitamente non esporta le modifiche, anche se WordPress le ha autosalvate. Se durante il salvataggio l’autore continua a digitare, vengono esportati soltanto i valori persistiti da quel salvataggio, non quelli locali successivi.

### R11 Riutilizzo come copia indipendente

**User Story:** Come autore voglio cercare nella libreria e inserire una risorsa esistente per riutilizzarne i dati senza collegare le modifiche fra pagine.

<!-- assumed: selettore all’interno dell’editor del blocco con ricerca su testo, URL e fonte, risultati paginati da 20 voci, nessun pannello di gestione separato. La selezione aggiunge una nuova voce in fondo alla lista. -->

#### Acceptance Criteria

1. `R11.AC1` WHEN l’autore preme Aggiungi dalla libreria, the system SHALL aprire un selettore delle voci salvate nel sito con testo, URL e fonte riconoscibili.
2. `R11.AC2` WHEN l’autore digita un termine nel campo di ricerca della libreria, the system SHALL mostrare le voci corrispondenti per testo, URL o fonte in pagine da massimo 20 risultati.
3. `R11.AC3` WHEN l’autore seleziona una pagina dei risultati della libreria, the system SHALL mostrare i risultati relativi alla pagina selezionata.
4. `R11.AC4` WHEN l’autore seleziona una voce della libreria, the system SHALL aggiungerne una copia di testo, URL e fonte in fondo alla lista del blocco corrente con flag Salva nella libreria link disattivato.
5. `R11.AC5` The system SHALL mantenere indipendenti i valori della copia nel blocco dai dati della libreria e dalle copie presenti in altre pagine.
6. `R11.AC6` The system SHALL utilizzare i dati salvati nel blocco per il rendering pubblico senza leggere la libreria.
7. `R11.AC7` The system SHALL conservare l’opzione di apertura dei link del blocco destinatario quando vi viene inserita una copia dalla libreria.
8. `R11.AC8` IF la ricerca non restituisce voci, THEN the system SHALL mostrare un messaggio di assenza di risultati.
9. `R11.AC9` IF la lettura della libreria fallisce, THEN the system SHALL mostrare un errore con un comando Riprova senza modificare le voci del blocco.
10. `R11.AC10` The system SHALL rendere utilizzabili da tastiera ricerca, risultati e selezione delle voci della libreria con nomi accessibili descrittivi.
11. `R11.AC11` WHEN il salvataggio o la ricerca nella libreria termina con conferma, errore o assenza di risultati, the system SHALL renderne il messaggio annunciabile dai lettori di schermo.

### R12 Accesso sicuro alla libreria

**User Story:** Come gestore del sito voglio limitare l’accesso alla libreria agli autori autorizzati per evitare letture e inserimenti non consentiti.

#### Acceptance Criteria

1. `R12.AC1` IF una richiesta di lettura o scrittura della libreria proviene da un utente non autenticato o privo del permesso WordPress di modificare contenuti, THEN the system SHALL negare l’operazione senza restituire o alterare voci della libreria.
2. `R12.AC2` IF una richiesta di scrittura autenticata non supera i controlli anti-CSRF previsti da WordPress, THEN the system SHALL rifiutare il salvataggio nella libreria.
3. `R12.AC3` The system SHALL applicare alle voci della libreria la validazione di testo, URL e fonte prevista per le voci complete del blocco anche quando la richiesta non proviene dall’editor.
4. `R12.AC4` The system SHALL trattare i termini di ricerca e i valori della libreria come dati non eseguibili sia nell’accesso al database sia nella visualizzazione dei risultati.

## Non-Functional Requirements

- `NFR1` Sicurezza: nessuna esecuzione di contenuti immessi nei campi e nessun protocollo attivo non ammesso; verificabile con `R7.AC1`, `R7.AC2`, `R9.AC7` e le esclusioni di `R4.AC6`.
- `NFR2` Accessibilità: controlli editor e link pubblici utilizzabili da tastiera e contenuti identificabili dalle tecnologie assistive; verificabile con `R8.AC1`–`R8.AC5`, `R9.AC8` e `R9.AC9`.
- `NFR3` Integrità dei dati: un ciclo salvataggio/riapertura riuscito conserva titolo, campi, ordine, opzione di apertura e flag di esportazione; verificabile con `R5.AC1`, `R5.AC2`, `R9.AC5`, `R9.AC6`, `R10.AC17` e `R10.AC18`.
- `NFR4` Indipendenza dai siti esterni: la precompilazione dipende solo dall’URL inserito, non dalla disponibilità della destinazione; verificabile con `R7.AC3` anche con rete indisponibile.
- `NFR5` Isolamento dei guasti: indisponibilità della libreria senza perdita dei campi locali o blocco del salvataggio nativo; verificabile con `R10.AC8`, `R10.AC13`, `R11.AC6` e `R11.AC9`.
- `NFR6` Sicurezza della libreria: dati e operazioni accessibili solo agli utenti autorizzati e protetti da input ostili; verificabile con `R12.AC1`–`R12.AC4`.
- `NFR7` Accessibilità della libreria: salvataggio e selezione utilizzabili con tastiera e tecnologie assistive; verificabile con `R10.AC1`, `R11.AC10` e `R11.AC11`.

## Constraints And Dependencies

- `C1` Plugin per WordPress con editor Gutenberg; versioni minime supportate da scegliere nel design. Gli errori del salvataggio WordPress seguono la gestione nativa della piattaforma; la persistenza è garantita solo dopo un salvataggio riuscito.
- `C2` L’autore dispone dei permessi WordPress per modificare il documento; il plugin non introduce ruoli o autorizzazioni autonome (`R7.AC4`).
- `C3` URL assoluti HTTP/HTTPS con hostname; protocolli differenti, percorsi relativi e valori non analizzabili non sono ammessi (`R4`, `R7.AC2`).
- `C4` Nessuna API esterna per estrarre dominio e percorso; indisponibilità o contenuti del sito remoto non influenzano il risultato (`R7.AC3`). Le operazioni di libreria comunicano soltanto con il proprio WordPress.
- `C5` La libreria richiede una tabella dedicata nel database dello stesso sito WordPress. Il rendering resta basato sui dati locali al blocco; gli errori di accesso alla tabella seguono `R10.AC6`–`R10.AC8`, `R10.AC13` e `R11.AC9`.
- `C6` La libreria è condivisa nel singolo sito fra utenti autenticati autorizzati a modificare contenuti tramite i permessi nativi WordPress, senza nuovi ruoli custom (`R12.AC1`).

## Out Of Scope

- Implementazione durante la redazione e approvazione delle specifiche.
- Recupero del titolo HTML, metadati, anteprime o favicon dal sito collegato.
- Verifica dell’esistenza o dello stato HTTP della destinazione.
- Precompilazione automatica alla digitazione senza pressione del pulsante.
- Riordinamento dedicato e import/export massivo della libreria.
- Sincronizzazione delle copie, aggiornamenti centralizzati o riferimenti vivi alla libreria.
- Pannello di amministrazione separato per modifica/cancellazione delle voci della libreria, librerie private per autore e condivisione fra siti diversi.
- Fonte cliccabile, scelta della scheda di apertura diversa per singola voce e opzioni SEO per ogni link.
- Pannelli di configurazione globale, stili avanzati e integrazione con editor diversi da Gutenberg.

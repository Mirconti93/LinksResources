---
walden_schema_version: v1alpha1
status: approved
approved_at: 2026-12-04T16:16:30Z
last_modified: 2026-12-04T16:16:30Z
approved_fingerprint: sha256:56125e1670834b55cbea06ad0cc9bacb185fd88dcff654fc77bb974fc91c0a7e
source_requirements_approved_at: 2026-12-04T16:07:09Z
source_requirements_fingerprint: sha256:b3036ba3919cd06b18c9446c727eae456e411e45e87ca5ef838fa8afd8656512
---

# Feature Design — Links Resources

## Overview

Un solo plugin, un solo blocco `links-resources/list`, nessun servizio esterno. L’editor usa i componenti Gutenberg; WordPress conserva gli attributi nel contenuto del documento e PHP genera l’HTML pubblico. Nessuno script JavaScript del plugin sul frontend.

La fonte è un valore testuale indipendente dal dominio dopo la precompilazione: l’autore può modificarla. L’opzione di apertura è unica per istanza del blocco, non per voce.

La libreria opzionale è condivisa nel singolo sito WordPress e usa una tabella dedicata. Il flag per voce è persistente: selezionarlo non effettua richieste o scritture. Solo Salva bozza, Pubblica o Aggiorna riusciti esportano i dati selezionati. L’inserimento dalla libreria crea una copia senza riferimenti vivi; nessuna query alla libreria nel rendering pubblico.

<!-- assumed: baseline minima WordPress 6.3 (Block API v3), PHP 7.4; per produzione usare versioni ancora mantenute. Toolchain di sviluppo Node.js 22 LTS, npm e una versione compatibile di @wordpress/scripts bloccata dal lockfile. Queste sono proposte di compatibilità da verificare nella matrice CI, non affermazioni sulla presenza degli strumenti locali. -->

## Architecture

```text
Autore → Gutenberg Edit → attributi del blocco → salvataggio WordPress
                    ↓                                  ↓
              precompilazione locale             contenuto del documento
                                                       ↓
Lettore ← HTML accessibile e sottoposto a escaping ← render PHP

Salvataggio REST esplicito riuscito → snapshot persistito → esportazione → tabella libreria
Editor → GET libreria (ricerca e paginazione) → copia indipendente negli attributi
```

Struttura prevista:

```text
links-resources.php          bootstrap e registrazione del blocco
src/block.json              identità, attributi, editorScript, stile e render
src/index.js                registrazione client; save restituisce null
src/edit.js                 campi, lista, controlli, messaggi
src/url.js                  funzioni pure di validazione e precompilazione
src/style.scss              stili condivisi minimi e testo screen-reader
src/render.php              template pubblico dinamico
includes/render-helpers.php validazione server e composizione sicura
includes/library-db.php     schema, migrazioni, deduplicazione e ricerca
includes/library-rest.php   lettura REST autenticata e permessi
includes/export-on-save.php snapshot del salvataggio e rapporto esportazione
src/library-picker.js       selettore accessibile e ricerca
src/save-integration.js     integrazione unica col salvataggio Gutenberg
build/                      artefatti distribuibili generati
tests/                      unit test JS/PHP, fixture e scenari end-to-end
```

Il bootstrap registra `build/block.json` durante `init`. La build copia i file necessari al rendering; lo ZIP installabile contiene bootstrap, helper PHP e build, senza richiedere Node.js sul sito. I pacchetti `@wordpress/*` disponibili nella piattaforma sono dipendenze esterne dichiarate dall’asset manifest, non copie di React incorporate.

Gli attributi senza `source` sono serializzati da Gutenberg nel commento del blocco. La tabella della libreria contiene soltanto le copie esportate; una piccola opzione interna conserva la versione dello schema. Nessun post meta e nessuna configurazione globale utente. Il salvataggio del documento e le autorizzazioni restano quelli nativi di WordPress; la sola API custom legge la libreria.

## Options Considered

### A — Blocco dinamico con renderer PHP (scelta)

- Validazione ed escaping pubblici sono applicati anche ad attributi manipolati fuori dall’editor.
- Cambiare il markup del renderer non richiede risalvare ogni documento.
- Nessun JavaScript frontend; la piccola API libreria è caricata solo nell’editor.
- Costo: piccola duplicazione della validazione HTTP/HTTPS fra JavaScript e PHP, coperta da fixture comuni.

### B — Blocco statico con HTML generato da save

- Alternativa valida e più piccola: nessun renderer PHP oltre al bootstrap.
- Non scelta perché la forma salvata è più sensibile a migrazioni del markup e non offre la stessa validazione del renderer a ogni visualizzazione.
- Vantaggio rinunciato: HTML di fallback disponibile anche disattivando il plugin.

### Libreria: tabella dedicata e esportazione server sul salvataggio (scelta)

- Tabella dedicata richiesta dall’utente: ricerca semplice e indice univoco dei duplicati, senza post e metadati aggiuntivi per ogni link.
- Alternativa praticabile: custom post type privato con ricerca REST nativa. Non scelta perché non rispetta la richiesta di tabella separata e introduce strutture editoriali non necessarie.
- Esportazione server dalla copia del contenuto effettivamente salvato: non si legge lo stato locale mutabile dopo il click.
- Alternativa: POST libreria separato dal browser dopo il salvataggio. Non scelta perché chiudere la scheda o perdere rete tra le due richieste può perdere l’esportazione e rende più fragile la correlazione con la versione salvata.

## Simplicity And Elegance Review

- Riesame della prima scelta: il blocco statico ridurrebbe il codice PHP, ma il renderer dinamico mantiene in un punto la sicurezza dell’output pubblico e la gestione delle voci incomplete. Il vantaggio giustifica il piccolo componente aggiuntivo.
- Nessuno store custom, backend dedicato, recupero di metadati remoti o libreria per il parsing URL. Una sola integrazione di salvataggio per editor, non un listener per ogni blocco.
- Editor con normali campi e pulsanti Gutenberg; niente InnerBlocks o un blocco separato per ciascun link.
- Un unico entry point/bundle editor; nessuna suddivisione preventiva del bundle.
- Stili essenziali che ereditano tipografia e colori dal tema; personalizzazione grafica e riordinamento rinviati.

## Components And Interfaces

### Registrazione e metadati

- `block.json`: API v3, titolo Links Resources, categoria widgets, text domain `links-resources`, `editorScript`, stile condiviso e `render`.
- `supports.html: false`: niente editing HTML arbitrario del blocco nell’editor.
- Bootstrap con header WordPress (versioni minime incluse), guardia `ABSPATH`, registrazione tramite metadati e caricamento degli helper.
- Localizzazione tramite API native JS/PHP; interfaccia iniziale in italiano.
- Requisiti: `R1`, `C1`, `C2`.

### Editor Edit

- `TextControl` per titolo e per i tre campi di ciascuna voce, senza formattazione rich text.
- Pulsanti Aggiungi link, Rimuovi e Precompila da URL; quest’ultimo compare solo con URL non vuoto dopo trim.
- `InspectorControls` con `ToggleControl` Apri i link in una nuova scheda, inizialmente disattivato.
- Aggiornamenti immutabili via `setAttributes`; nessuna mutazione di altre istanze.
- Etichette con numero della voce per distinguere campi e pulsanti ripetuti. Il toggle ha etichetta propria.
- Errori inline collegati ai campi con `aria-describedby`; annunci tramite API di accessibilità WordPress in risposta alle interazioni, senza ripeterli a ogni render.
- Dopo aggiunta, focus sul primo campo della nuova voce; dopo rimozione, focus su una voce adiacente o su Aggiungi link.
- Messaggi di incompletezza non impediscono il salvataggio nativo del documento.
- `CheckboxControl` per voce: Salva nella libreria link, con testo che chiarisce l’esportazione al salvataggio esplicito. Mantiene il valore durante modifiche, salvataggi e riapertura.
- Aggiungi dalla libreria apre una Modal Gutenberg con ricerca e paginazione; selezionare un risultato aggiunge i suoi tre campi in fondo, con flag disattivato. Non copia l’ID di libreria né modifica il toggle del blocco.
- Ricerca con debounce e cancellazione/ignoramento delle risposte obsolete; tabella risultati da massimo 20 voci, controlli Precedente/Successiva. Focus gestito dalla Modal e ripristinato alla chiusura.
- Errori, assenza di risultati e rapporto di esportazione annunciati con API accessibilità WordPress; nessuna notifica ripetuta a ogni render.
- Requisiti: `R1`, `R2`, `R3`, `R4`, `R8`, `R9`, `R10`, `R11`.

### Funzioni URL lato editor

Contratti di funzioni pure:

- `parseResourceUrl(raw) -> { valid, normalizedUrl?, hostname?, pathname?, reason? }`.
- `prefillFromUrl(raw, currentText) -> { ok, text?, source?, warning?, error? }`.
- `validateItem(item) -> { valid, fieldErrors }`.

Si analizza una copia dell’URL privata dei soli spazi esterni usando `URL`, senza base relativa. Sono validi solo URL assoluti HTTP/HTTPS con hostname non vuoto. L’URL originale nell’attributo non viene cambiato dalla precompilazione.

Precompilazione come unico aggiornamento della voce:

1. URL non valido: restituzione dell’errore, nessuna modifica a testo o fonte.
2. Fonte: `hostname` senza il solo prefisso iniziale `www.`; porta, credenziali e protocollo non fanno parte del valore. Nessuna risoluzione di dominio registrabile: `news.example.com` resta invariato.
3. Percorso: selezione dell’ultimo segmento non vuoto del pathname, prima della decodifica; query e frammento sono esclusi.
4. Tentativo `decodeURIComponent`; in caso di errore si usa il segmento originale.
5. Sostituzione di ogni `-` con spazio; primo carattere Unicode convertito in maiuscolo, resto conservato. Non si trasformano underscore o estensioni, non si applica title case.
6. Se non esiste un segmento utilizzabile: fonte aggiornata, testo invariato, avviso di compilazione manuale.

La nuova pressione del pulsante sovrascrive i campi derivabili. Digitare un nuovo URL non modifica automaticamente testo e fonte. Nessun `fetch`, richiesta HTTP o lettura del titolo della pagina.

| URL | Testo proposto | Fonte |
| --- | --- | --- |
| `https://www.example.com/titolo-contenuto` | `Titolo contenuto` | `example.com` |
| `https://news.example.com/a/ultimo-path/?x=1#parte` | `Ultimo path` | `news.example.com` |
| `https://example.com/caff%C3%A8-letterario` | `Caffè letterario` | `example.com` |
| `https://example.com/` | invariato, con avviso | `example.com` |
| `https://example.com/%ZZ-test` | `%ZZ test` | `example.com` |

Requisiti: `R3`, `R4`, `R7.AC3`, `NFR4`.

### Persistenza

Nel documento si usano esclusivamente attributi Gutenberg. Testo, fonte e URL incompleti non vengono cancellati durante salvataggio o rendering. Il renderer filtra una copia per la sola visualizzazione pubblica e ignora il flag di esportazione.

Il toggle e il flag per voce sono serializzati con gli altri attributi. Valori mancanti assumono i default; valori strutturalmente errati non producono errori PHP e sono gestiti con fallback sicuri. La libreria conserva copie separate, non è la fonte dei dati dei blocchi già inseriti.

Requisiti: `R5`, `R9.AC2`, `R9.AC5`, `R9.AC6`, `R10.AC17`, `R10.AC18`, `R11.AC5`, `R11.AC6`, `NFR3`.

### Integrazione con il salvataggio esplicito

1. Un middleware `apiFetch` installato una sola volta aggiunge l’header `X-Links-Resources-Export: 1` esclusivamente alla richiesta POST/PUT di creazione/aggiornamento del documento corrente mentre `core/editor` segnala `isSavingPost()` e non `isAutosavingPost()`. Si riconoscono esattamente le route native del post type corrente: mai `/autosaves`, `/revisions`, richieste GET, salvataggi di altre entità o caricamenti media. Il marker non è un’autorizzazione.
2. Il server intercetta `rest_after_insert_{post_type}` per post e pagine e solo per richiesta marcata, autenticata e autorizzata. Esclude autosave e revisioni anche lato server. Il hook è eseguito dopo la persistenza nativa: un errore precedente del documento non esporta nulla.
3. Il server acquisisce una copia immutabile del `post_content` persistito da quel salvataggio, con `parse_blocks` e visita degli `innerBlocks` diretti. Nessuna espansione di pattern sincronizzati o riferimenti ad altri documenti. Seleziona solo `links-resources/list`, flag booleano vero, dati completi e validi.
4. La scrittura libreria usa esclusivamente quello snapshot, mai dati aggiunti successivamente nello stato editor o inviati come elenco parallelo. Le voci incomplete vengono contate e segnalate senza bloccare le altre.
5. L’esito viene mantenuto solo per la richiesta corrente e aggiunto alla risposta REST finale del documento mediante filtro `rest_post_dispatch`: `links_resources_export: { status, inserted, reused, skipped, failed, issues }`. Il rapporto non diventa post meta o attributo. Il filtro serializza il rapporto, non avvia esportazioni su risposte di errore.
6. Il middleware legge il rapporto, mostra e annuncia successo o esito parziale senza trasformare il salvataggio riuscito della pagina in un errore del documento. Voci con errore restano selezionate. Il nuovo salvataggio esplicito riprova e la deduplicazione evita copie ripetute.
7. Deve essere possibile riprovare salvando esplicitamente anche se i campi non sono cambiati: se Gutenberg non offre il comando in tale stato, una notifica del plugin offre Salva di nuovo la pagina, che richiama il salvataggio nativo non-autosave. Nessun pulsante di esportazione immediata e nessun retry in background.

Nessuna transazione comune fra documento e tabella: la pagina salvata non viene annullata se la libreria fallisce. In caso di successo parziale il rapporto distingue inseriti, già presenti, esclusi e falliti. Il hook non deve sollevare errori non gestiti né scrivere output che corrompa la risposta nativa. L’indice univoco gestisce concorrenza e ripetizioni.

La correttezza dell’identificazione del salvataggio è una prova bloccante della matrice Gutenberg: se la combinazione di stato e route non distingue gli autosave nella versione supportata, si corregge l’adattatore prima di procedere, senza esportare da un generico `save_post`.

Requisiti: `R10`, `R12`, `NFR3`, `NFR5`.

### API di lettura libreria

`GET /wp-json/links-resources/v1/links?search=...&page=1` restituisce `{ items: [{ id, text, url, source }], page, perPage: 20, total, totalPages }`, ordinato per ID decrescente. Ricerca per sottostringa su testo, URL e fonte; pagina positiva, termine stringa, ordinamento non controllabile dal client. Senza ricerca mostra le voci più recenti.

Cookie WordPress e nonce REST tramite `apiFetch`; `permission_callback` richiede utente autenticato con `edit_posts`. La scrittura passa dal salvataggio nativo, con verifica aggiuntiva di `edit_post` sul documento e `edit_posts`. Nessun endpoint POST/PUT/DELETE per modificare direttamente la libreria.

L’endpoint restituisce errore controllato se la tabella è indisponibile, non una lista vuota ingannevole. I risultati sono resi come testo, mai HTML. Il selettore copia solo i tre campi della voce già ricevuta, senza introdurre riferimenti al suo ID.

Requisiti: `R11`, `R12`, `C6`.

### Rendering pubblico

- Riceve gli attributi, verifica i tipi e seleziona le voci con testo/fonte non vuoti dopo trim e URL HTTP/HTTPS valido.
- Validazione server con parsing dello schema/host e funzioni WordPress; `esc_url` con protocolli HTTP/HTTPS espliciti all’emissione dell’href. Un URL senza href sicuro esclude la voce.
- Lista vuota dopo filtro: restituisce stringa vuota, senza wrapper o titolo.
- Altrimenti: wrapper con `get_block_wrapper_attributes`, eventuale titolo `h2`, `ul` e un `li` per voce nell’ordine originale.
- `esc_html` per titolo, testo e fonte; markup letterale nei campi viene mostrato come testo, non eseguito.
- Voce: `<a href="…">testo</a> (fonte)`; solo il testo è cliccabile.
- Toggle disattivato: nessun `target`, comportamento normale nella stessa scheda.
- Toggle attivato: `target="_blank"`, `rel="noopener noreferrer"` e testo nascosto accessibile dentro il link “(si apre in una nuova scheda)”. Non si forza l’apertura con JavaScript.
- Il browser può applicare le preferenze del lettore; click con modificatori e menu contestuale non sono sovrascritti.

Requisiti: `R4.AC6`, `R6`, `R7`, `R8.AC4`, `R8.AC5`, `R9.AC4`, `R9.AC7`, `R9.AC8`.

## Data Models

Attributi dichiarati in `block.json`:

```json
{
  "title": { "type": "string", "default": "" },
  "items": { "type": "array", "default": [] },
  "openInNewTab": { "type": "boolean", "default": false }
}
```

Ogni elemento di `items` è `{ "text": "", "url": "", "source": "", "saveToLibrary": false }`. Il codice editor valida questa forma; PHP verifica nuovamente ciascun elemento, poiché l’array dichiarato nei metadati non sostituisce la validazione delle proprietà annidate. L’ordine dell’array è quello di visualizzazione. Non servono identificativi persistenti delle voci: non esistono riordino, sincronizzazione o riferimenti esterni alle righe.

Errori, focus e avvisi sono stato locale dell’editor e non vengono salvati. Il flag `saveToLibrary` invece persiste. L’URL può conservare spazi esterni nei dati, ma parsing e href usano il valore trimmed. La fonte resta liberamente modificabile.

### Tabella della libreria

Nome `${wpdb->prefix}links_resources_library`, charset/collation del sito; nessun prefisso `wp_` hardcoded.

| Campo | Tipo logico | Funzione |
| --- | --- | --- |
| id | BIGINT UNSIGNED AUTO_INCREMENT, PK | Identità interna per ricerca e risultati |
| text | LONGTEXT NOT NULL | Testo semplice della risorsa |
| url | LONGTEXT NOT NULL | URL assoluto HTTP/HTTPS |
| source | LONGTEXT NOT NULL | Fonte testuale |
| fingerprint | CHAR(64), ASCII binario, UNIQUE | SHA-256 della terna canonica |

La terna viene privata soltanto degli spazi esterni con una definizione condivisa di whitespace in JS e PHP e serializzata come array JSON con ordine fisso prima dell’hash. Mai deduplicare soltanto per URL o per confronto case-insensitive. L’indice univoco rende idempotenti anche inserimenti concorrenti: un conflitto previsto viene risolto leggendo la voce esistente e confrontando i tre valori. Una collisione hash con contenuti differenti viene segnalata come errore, non come successo. Nessun aggiornamento distruttivo della copia precedente.

Creazione/versionamento con `dbDelta` all’attivazione e controllo della versione schema in contesto amministrativo autenticato. Una sola opzione interna `links_resources_db_version`; niente DDL nel rendering frontend. Migrazione fallita: blocco ancora funzionante, libreria in errore controllato. Disattivazione e disinstallazione non cancellano automaticamente i dati in questa prima versione. L’attivazione network-wide non è supportata: installazione e tabella per singolo sito.

Le query usano `$wpdb->prepare` e `esc_like` per il termine di ricerca; nessuna porzione SQL fornita dal client. La ricerca LIKE su LONGTEXT è sufficiente per la prima versione ma non equivale a un indice full-text: monitorare i tempi su cataloghi grandi prima di aggiungere infrastruttura.

## Error Handling

- Campi incompleti: evidenza nell’editor; nessun blocco del salvataggio; esclusione della sola voce sul sito.
- URL non valido: messaggio associato alla voce; precompilazione senza perdita dei campi esistenti.
- Nessun percorso: fonte compilata e avviso, senza derivare il testo dal dominio.
- Escape percentuali malformati: fallback al segmento originale, nessuna eccezione non gestita.
- Attributi corrotti o tipi inattesi: normalizzazione difensiva; voce malformata ignorata, senza interrompere le altre.
- Errore di salvataggio WordPress: nessuna falsa conferma del plugin; gestione e tentativo successivo nell’interfaccia nativa, senza esportazione.
- Libreria non disponibile: pagina salvata normalmente, rapporto distinto con errore e nuovo salvataggio esplicito per riprovare. Nessuna perdita di valori o flag.
- Ricerca libreria fallita: errore nella Modal con Riprova; la lista del blocco resta intatta.
- Risposta del salvataggio persa per rete: il server potrebbe aver completato pagina ed esportazione; al tentativo successivo la deduplicazione evita doppioni.

## Security Considerations

Il rendering non si fida degli attributi serializzati. Escaping al punto di emissione, whitelist degli schemi e verifica dei tipi proteggono anche contro valori manipolati. L’editor usa componenti testuali senza `dangerouslySetInnerHTML`.

L’endpoint di lettura è autenticato; nessun accesso pubblico al catalogo, che può contenere anche risorse di pagine in bozza. La condivisione fra autori autorizzati è intenzionale e documentata. Cookie/nonce REST e capability native proteggono lettura e salvataggio; il marker di esportazione da solo non concede permessi. Le richieste non valide non leggono né alterano la libreria. Query preparate, escaping LIKE e controllo dei tipi impediscono di interpretare i dati come SQL o HTML.

Nessun URL remoto viene richiesto, evitando un vettore SSRF nella precompilazione. La nuova scheda non riceve accesso a `window.opener`; `noreferrer` comporta anche la rinuncia al referrer verso il sito di destinazione.

## Failure Modes And Tradeoffs

| Rischio | Contenimento | Compromesso |
| --- | --- | --- |
| Plugin disattivato | Gli attributi restano nel documento e tornano disponibili riattivandolo | Il blocco dinamico non mostra una lista di fallback senza plugin |
| Differenze tra parser JS e PHP | Corpus condiviso di URL normali, non validi e limite; test di parità sull’ammissibilità | Due piccole validazioni necessarie per non fidarsi del client |
| Tema con stili invasivi | HTML semantico, classi del blocco, CSS minimo | Nessuna promessa di identità visiva fra temi |
| Valori incompleti pubblicati | Messaggi nell’editor e filtro server | Parte della lista può non essere visibile finché non viene completata |
| Browser apre una finestra anziché una scheda | Uso dello standard `target="_blank"` | La preferenza finale appartiene al browser/lettore |
| Minimo WordPress/PHP non rispettato | Header del plugin e CI sulle versioni dichiarate | Supporto non promesso a versioni inferiori |
| Libreria non disponibile o esportazione parziale | Rapporto separato, flag mantenuti, retry al salvataggio | Nessuna atomicità con il salvataggio pagina |
| Modifiche mentre la pagina si salva | Snapshot immutabile del contenuto persistito | Le modifiche successive attendono il salvataggio successivo |
| Duplicati e richieste concorrenti | Fingerprint univoco e confronto della terna | Stesso URL con testo/fonte diversi resta distinto |
| Catalogo grande | Risposte paginate a 20, query preparate | Ricerca iniziale LIKE senza full-text |
| Risorsa rimossa dal blocco | Nessuna cancellazione in cascata | La libreria può contenere risorse non più usate |

## Testing Strategy

- Unit JS: parsing e precompilazione tabellari, sostituzione valori, percorso assente, Unicode, URL invalidi, porta, sottodominio, query, frammento ed escape errati.
- Test editor con React Testing Library: aggiunta/rimozione, isolamento istanze, visibilità pulsante, errori, focus, assenza di precompilazione implicita e toggle accessibile.
- Unit/integration PHP: HTML semantico, escaping, URL ostili, attributi malformati, filtro voci incomplete, ordine, titolo facoltativo e apertura con/senza nuova scheda.
- Fixture JSON comuni per ammissibilità URL nei due linguaggi, incluse credenziali, indirizzi IP, spazi e separatori insoliti. Ogni divergenza si risolve nella validazione prima della consegna, senza allargare silenziosamente i requisiti.
- End-to-end Playwright su WordPress reale: inserimento, salvataggio, riapertura, rendering pubblico e cambio opzione; controllo navigazione/popup senza dipendere dal sito di destinazione (intercettazione rete).
- Tastiera e lettori di schermo: test automatici di ruolo/nome più controllo manuale degli annunci e del focus; audit automatico accessibilità come supporto, non prova sostitutiva.
- Integrazione WordPress/PHP con DB reale: creazione e migrazione tabella, ricerca/paginazione, deduplicazione concorrente, dati con Unicode e case differenti, errore DB e accessi anonimi/non autorizzati/nonce non valido.
- Test salvataggio: flag attivato senza salvataggio, autosave, revisione, Salva bozza, Pubblica, Aggiorna, fallimento documento, errore libreria, successo parziale, retry senza modifiche e due salvataggi ravvicinati. Verificare che non esistano scritture libreria dagli eventi esclusi.
- E2E libreria: esportare da pagina A, inserire in B, modificare B e verificare invariati A e catalogo; con flag attivo verificare la creazione della nuova terna al successivo salvataggio. Rendere indisponibile la tabella e verificare che la pagina pubblica continui a funzionare.

## Verification Plan

1. Qualità e build: `npm ci`, lint JavaScript/CSS, test unit JS e `npm run build`; PHP lint e suite PHP su ambiente dotato di runtime. Lo ZIP viene installato su un WordPress di test, senza Node.js sul sito.
2. `R1`/`R2`: inserire due blocchi, modificare uno, aggiungere/rimuovere righe e verificare isolamento e ordine.
3. `R3`/`R4`: eseguire il corpus URL e controllare esattamente i campi derivati, quelli conservati e i messaggi. Precompilazione riuscita anche senza rete verso la destinazione.
4. `R5`/`R9`: salvare e riaprire un documento con due istanze, voci incomplete e toggle differenti; confronto dei valori prima/dopo.
5. `R6`/`R7`: verificare l’HTML effettivo con payload script/HTML, schemi non ammessi, lista vuota e titolo assente; assicurare che nessun codice immesso sia eseguito.
6. `R8`/`R9`: percorrere l’editor da tastiera, verificare nomi e annunci, attivare link pubblici con toggle spento/acceso e controllare target, rel e avviso accessibile.
7. `R10`: verificare tramite conteggio righe e dati DB esatti il confine del salvataggio esplicito, l’esclusione di autosave/revisioni/errori e l’esportazione dello snapshot corretto, mantenendo flag e dati in caso di guasto.
8. `R11`/`R12`: provare paginazione oltre 20 voci, ricerca, copie indipendenti, isolamento dal frontend, controlli di autorizzazione/CSRF e input ostili nei valori e nella ricerca.
9. Le prove di completamento dei task saranno comandi ripetibili con asserzioni e conteggi test; output di build temporanei fuori dal repository nelle prove che richiedono riesecuzione in sola lettura. I test che scrivono sul DB useranno esclusivamente un database effimero dedicato, mai il sito reale.

Stato attuale: Node.js/npm disponibili; PHP non trovato nel PATH di questa sessione. Prima delle prove PHP/E2E occorre un ambiente di test dedicato (runtime locale o container). Questo documento non installa strumenti né avvia o modifica la stack Inlay.

Le prove automatiche e la matrice WordPress/PHP saranno definite nei task; in questa fase è stata verificata solo la specifica, non il comportamento di codice non ancora scritto.

## Requirement Coverage

| Requirement | Covered By |
| --- | --- |
| `R1` | Registrazione, Edit e prova a due istanze |
| `R2` | Array items, controlli lista e test editor |
| `R3` | Funzioni URL pure e corpus di precompilazione |
| `R4` | Validazione editor/server, fallback e test degli errori |
| `R5` | Attributi Gutenberg e ciclo E2E salvataggio/riapertura |
| `R6` | Renderer PHP e test DOM/navigazione |
| `R7` | Escaping, whitelist schemi, permessi nativi e assenza di rete |
| `R8` | Componenti accessibili, annunci, focus, semantica e verifica tastiera |
| `R9` | Toggle, attributo openInNewTab, target/rel e prove di persistenza/navigazione |
| `R10` | Flag persistente, middleware di salvataggio, snapshot PHP, deduplicazione e matrice salvataggi/errori |
| `R11` | GET libreria, Modal accessibile, paginazione e copie senza ID condivisi |
| `R12` | Capability/nonce WordPress, validazione server e query preparate |
| `NFR1` | Controlli server, payload ostili e noopener |
| `NFR2` | Test ruoli/nomi, tastiera e verifica assistiva manuale |
| `NFR3` | Confronto dati prima/dopo salvataggio e riapertura |
| `NFR4` | URL parser locale e test con rete di destinazione indisponibile |
| `NFR5` | Errori libreria separati dal salvataggio e rendering senza query al catalogo |
| `NFR6` | Test accessi anonimi/non autorizzati, CSRF, SQL injection e output ostili |
| `NFR7` | Test tastiera/nomi/annunci del flag e del selettore |
| `C1` | Header plugin e matrice compatibilità WordPress/PHP |
| `C2` | Nessun canale di modifica oltre a quelli autorizzati WordPress |
| `C3` | Validatori HTTP/HTTPS e fixture condivise |
| `C4` | Nessuna richiesta remota nel percorso di precompilazione |
| `C5` | Schema versionato per sito, errori controllati e assenza di dipendenze frontend |
| `C6` | Libreria per sito condivisa fra utenti con edit_posts |

## Sources

Documentazione ufficiale consultata per la scelta del rendering e della build:

- https://developer.wordpress.org/block-editor/reference-guides/block-api/block-metadata/ — registrazione tramite block.json, API v3, asset e render PHP.
- https://developer.wordpress.org/block-editor/getting-started/fundamentals/static-dynamic-rendering/ — confronto rendering statico/dinamico e contratto del template PHP.
- https://developer.wordpress.org/block-editor/reference-guides/packages/packages-scripts/ — toolchain standard per build, lint e test dei blocchi.
- https://developer.wordpress.org/reference/hooks/rest_after_insert_this-post_type/ — hook successivo alla persistenza REST del documento.
- https://developer.wordpress.org/block-editor/reference-guides/data/data-core-editor/ — distinzione fra stato di salvataggio e autosalvataggio.
- https://developer.wordpress.org/block-editor/reference-guides/packages/packages-api-fetch/ — middleware per richieste e risposte REST nell’editor.
- https://developer.wordpress.org/plugins/creating-tables-with-plugins/ — creazione e aggiornamento della tabella con dbDelta.
- https://raw.githubusercontent.com/WordPress/WordPress/6.3/wp-includes/rest-api/endpoints/class-wp-rest-posts-controller.php — ordine dei hook e preparazione delle risposte native verificato sulla baseline proposta.

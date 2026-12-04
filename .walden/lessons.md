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


# Project Constitution

This file captures stable project-wide context that applies across all features. It is optional and does not participate in the approval workflow.

## Project Summary

Links Resources è un plugin WordPress che consente agli autori di inserire nell’editor un blocco con titolo e lista di link corredati dalla fonte. Ogni voce contiene testo, URL e fonte. Un pulsante nell’editor precompila fonte e testo dall’URL secondo la regola confermata dall’utente. È prevista una libreria opzionale in tabella dedicata per riutilizzare i link: l’inserimento in un’altra pagina crea una copia indipendente, come scelto dall’utente, senza sincronizzazione delle modifiche. Il flag di esportazione per voce è persistente: la libreria viene alimentata soltanto dopo un salvataggio esplicito riuscito della pagina, mai alla selezione del flag o tramite autosalvataggio.

## Tech Stack

WordPress con editor a blocchi Gutenberg. Versioni minime, linguaggi di implementazione e strumenti di build/test saranno proposti nella fase Design, dopo l’approvazione dei requisiti.

## Conventions

Specifiche in italiano in `.walden/specs/links-resources/`, con identificativi stabili e criteri EARS. Convenzioni del codice da definire nel design. Nessuna implementazione senza richiesta esplicita dell’utente.

## Sanity Checks

Verifica delle specifiche: `walden validate links-resources --json`. Comandi di build e test da definire nel design; al momento non esiste codice applicativo.

## Key Files

`.walden/specs/links-resources/requirements.md`, `design.md`, `tasks.md`. Il README esistente contiene solo il titolo “Fediblog” e non costituisce una specifica del plugin.

## Hard Rules

Flusso Requirements → Design → Tasks con approvazione esplicita a ogni fase. Il click sul testo porta all’URL; la fonte compare accanto tra parentesi. Precompilazione confermata: `https://www.example.com/titolo-contenuto` → testo `Titolo contenuto`, fonte `example.com`.

# Zebra etichette

[English](README.md)

Editor di etichette per stampanti Zebra. Si usa dal browser, funziona senza internet e invia i comandi ZPL direttamente alla stampante: per le stampanti in rete **non serve alcun driver**.

![Editor](docs/editor.png)

## Cosa fa

- Galleria iniziale con i modelli pronti e le etichette salvate.
- Etichette a mano libera: testi, codici a barre (Code 128), QR, linee, riquadri e immagini. Doppio clic per scrivere sull'etichetta, tasto destro per copiare, incollare, ruotare e centrare.
- Design salvati, esportabili e importabili come file.
- Etichette dei corrieri da PDF o immagine, ritagliate e adattate al formato.
- Talloncino staccabile compilato con i dati letti dal PDF (destinatario, città, ordine, tracking). Se non riconosce nulla, resta vuoto.
- Formati pronti e personalizzati, con un'etichetta di prova per controllare i bordi.
- Impostazioni e calibrazione della stampante dall'editor.
- Interfaccia in italiano e inglese.

## Avvio

1. Installa [Node.js](https://nodejs.org) 18 o successivo.
2. Scarica questa repo (**Code → Download ZIP**) ed estraila.
3. Fai doppio clic su `Start.command` (Mac) o `Start.bat` (Windows). In alternativa, da terminale: `npm start`, poi apri <http://localhost:8420>.

Non serve `npm install`. Se il Mac blocca `Start.command` perché scaricato da internet, usa `npm start` oppure autorizzalo in Impostazioni di Sistema → Privacy e sicurezza.

## Collegare la stampante

Apri un'etichetta e nel riquadro **Stampante** scegli:

- **In rete:** indirizzo IP e porta, di solito `9100`. Vale per le Zebra con scheda di rete, per i print server e per i router che condividono una stampante USB sulla porta 9100 (in quel caso l'indirizzo è quello del router).
- **Installata su questo computer** (Mac e Linux): usa una stampante USB già aggiunta al sistema.

Su Windows, per una stampante collegata via USB, usa **Stampa dal browser, con il driver installato**. Calibrazione e impostazioni dall'editor richiedono invece il collegamento in rete.

## Rotolo nuovo o formato diverso

1. Scegli il formato.
2. In **Stampante** premi **Invia impostazioni**. Sostituisce quelle salvate nella stampante e disattiva l'avanzamento automatico all'accensione e alla chiusura della testina.
3. Premi **Calibra rotolo**: escono alcune etichette vuote.
4. Premi **Stampa etichetta di prova**: la cornice deve essere intera.

**Con o senza ribbon?** Gratta l'etichetta con un'unghia. Se resta un segno scuro è termica diretta: usa **Senza ribbon** e togli il nastro.

Se la stampa esce capovolta rispetto al talloncino, cambia **Esce per primo il lato alto**.

## Usarlo da più computer

`npm start -- --lan` rende l'editor raggiungibile dagli altri computer della rete locale. Chi lo apre può stampare e modificare o eliminare i design, perché **non c'è una password**: usalo solo su una rete fidata, o dietro una VPN, e non esporre su internet né l'editor né la porta 9100. Il collegamento alla stampante si cambia solo dal computer su cui gira il programma.

Variabili facoltative: `PORT` per la porta, `ZEBRA_HOST` per ammettere altri nomi host, separati da virgola.

Design e collegamento stanno nella cartella `dati/`, esclusa da git.

## Compatibilità

Sviluppato su Mac con una Zebra ZM400 (203 dpi). Dovrebbe funzionare con le altre stampanti ZPL a 203 o 300 dpi. L'avvio su Windows non è ancora stato provato.

Controlla sempre i dati estratti dai PDF e verifica che i codici a barre si leggano prima di spedire.

## Sviluppo

`npm test` esegue i test. `npm install && npm run vendor` ricrea le librerie in `public/vendor`.

Licenza MIT. Le librerie incluse mantengono le proprie licenze: vedi `public/vendor/LICENZE.txt`.

Progetto indipendente, non affiliato a Zebra Technologies.

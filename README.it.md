<img src="docs/icon.png" alt="" width="96">

# Etichettando

[English](README.md)

Editor di etichette per stampanti Zebra. Si usa dal browser, funziona senza internet e invia i comandi ZPL direttamente alla stampante: per le stampanti in rete **non serve alcun driver**.

![Editor](docs/editor.png)

È stato creato per la **Zebra ZM400**.

## Cosa fa

- Galleria iniziale con i modelli pronti e le etichette salvate.
- Etichette a mano libera: testi, codici a barre (Code 128), QR, linee, riquadri e immagini. Doppio clic per scrivere sull'etichetta, tasto destro per copiare, incollare, ruotare e centrare.
- Design salvati, esportabili e importabili come file.
- Etichette dei corrieri da PDF, foto o scansione, ritagliate e adattate al formato.
- Gruppi: carica insieme molti file o PDF con più pagine, dividi i fogli che contengono più etichette, controlla tutto in una schermata e stampa. [Come funziona](#molte-etichette-insieme).
- Cronologia delle stampe con il peso di ogni voce, per rivedere e ristampare le etichette.
- Talloncino staccabile compilato con i dati letti dall'etichetta (corriere, destinatario, città, ordine, tracking). Se non riconosce nulla, resta vuoto. [Vedi gli esempi](#esempi).
- Formati pronti e personalizzati, con un'etichetta di prova per controllare i bordi.
- Impostazioni e calibrazione della stampante dall'editor.
- Interfaccia in italiano e inglese.
- App facoltativa per il Dock del Mac.

## Avvio

### Installer

Scarica il file per il tuo computer dalla [pagina delle release](https://github.com/giacomograzia/etichettando/releases). Node.js è già incluso.

| Computer | File |
|---|---|
| Mac con Apple Silicon (M1 e successivi) | `-mac-arm64.dmg` |
| Mac Intel | `-mac-intel.dmg` |
| Windows 10 o successivo, 64 bit | `-windows.exe` |

Su Linux usa la [cartella del progetto](#dalla-cartella-del-progetto).

**Mac.** Apri il `.dmg` e trascina **Etichettando** su Applications. La prima volta macOS blocca l'app, perché non è firmata con un account Apple a pagamento: premi **Fine**, poi vai in Impostazioni di Sistema → Privacy e sicurezza e premi **Apri comunque**. Per chiuderla: tasto destro sull'icona nel Dock → **Esci**.

**Windows.** Apri il file `.exe`; non servono permessi di amministratore. Non è firmato, quindi può comparire SmartScreen: premi **Ulteriori informazioni → Esegui comunque**. Quando il programma è aperto c'è una finestra ridotta a icona nella barra delle applicazioni: chiudila per chiudere il programma.

L'editor si apre nel browser, su <http://localhost:8421>. Design e collegamento della stampante restano quando aggiorni il programma: stanno in `~/Library/Application Support/Etichettando` (Mac) o `%APPDATA%\Etichettando` (Windows).

**Aggiornamenti.** Quando esce una nuova versione compare un avviso nella schermata iniziale: premi **Aggiorna** e il programma la scarica da GitHub, la controlla, si sostituisce e si riapre. Le versioni fino alla 1.4.0 non hanno questa funzione: la successiva va installata a mano, una volta sola. Per cercare gli aggiornamenti il programma contatta GitHub al massimo una volta al giorno mentre lo usi; senza internet tutto il resto funziona lo stesso.

### Dalla cartella del progetto

1. Installa [Node.js](https://nodejs.org) 18 o successivo.
2. Scarica questa repo (**Code → Download ZIP**) ed estraila.
3. Fai doppio clic su `Start.command` (Mac) o `Start.bat` (Windows). In alternativa, da terminale: `npm start`, poi apri <http://localhost:8420>.

Non serve `npm install`. Se il Mac blocca `Start.command` perché scaricato da internet, usa `npm start` oppure autorizzalo in Impostazioni di Sistema → Privacy e sicurezza.

### App per il Dock del Mac

Fai doppio clic su `Create Mac app.command`. Crea **Etichettando** nella cartella Applicazioni del tuo utente; trascinala nel Dock.

- Con un clic avvia il programma e apre l'editor nel browser. Se l'editor è già aperto, torna a quella scheda (Safari, Chrome, Brave, Edge, Vivaldi e Opera). macOS chiede una volta il permesso di controllare il browser.
- Con il tasto destro e **Esci** chiudi il programma.
- macOS può chiedere l'accesso alla cartella in cui si trova il progetto: serve all'app per avviarsi.
- Se sposti la cartella del progetto, ricrea l'app.

### Un solo programma, una sola scheda

Il programma si apre una volta sola. Se apri l'editor in una seconda scheda dello stesso browser, la nuova prende il posto della vecchia, compreso il lavoro non salvato, e la vecchia viene messa da parte.

## Molte etichette insieme

Premi **Da PDF del corriere** e seleziona più file, oppure trascinali sulla schermata iniziale. Con più file, o con un PDF di più pagine, tutte le etichette compaiono in una sola schermata.

- Se ogni foglio contiene più etichette, indica colonne e righe. Gli spazi vuoti vengono saltati. Per un singolo foglio di una pagina, premi **Più etichette in questo foglio** nella finestra di ritaglio.
- Clicca un'etichetta per modificarla. Dal menu **⋯** puoi correggere il ritaglio, duplicarla, salvarla o toglierla.
- **Stampa** invia le etichette selezionate una alla volta. Se ti fermi, o se la stampante non risponde, quelle già inviate sono segnate e deselezionate: premi di nuovo Stampa per continuare.

Un gruppo contiene al massimo 300 etichette e resta aperto finché non esci.

### Contenuto degli ordini da Shopify

Esporta gli ordini da Shopify in CSV e premi **Ordini Shopify (CSV)** nel gruppo, oppure trascina il file insieme alle etichette. Ogni etichetta viene abbinata al suo ordine con numero, destinatario e luogo, e i prodotti sono stampati sul talloncino. Un secondo nome o cognome in più non è un problema, se corrisponde un solo cliente. Se gli ordini possibili sono più di uno, o un altro cliente ha lo stesso cognome, l'etichetta viene segnalata e scegli tu l'ordine.

## Cronologia delle stampe

Ogni etichetta stampata compare in fondo alla schermata iniziale, con lo spazio che occupa su disco. Apri una voce per vedere le sue etichette e ristamparne una o tutte. Si conserva solo l'immagine stampata, compressa, mai il file originale. Niente viene eliminato in automatico: togli le singole voci, oppure premi **Svuota**.

La cronologia contiene nomi e indirizzi dei destinatari. Resta sul tuo computer, in `dati/stampe/`, ma con `--lan` anche gli altri computer della rete possono vederla ed eliminarla.

## Esempi

Nella schermata iniziale scegli **Da PDF del corriere**, seleziona l'etichetta ricevuta e premi **Usa questa etichetta**. L'editor la ritaglia, la adatta al rotolo e compila il talloncino. Poi puoi modificare tutto e stampare.

I file di prova sono in [`examples/`](examples). Nomi, indirizzi e codici sono inventati; i nomi dei corrieri servono solo a mostrare il riconoscimento.

**Etichetta per armadietto.** Il nome del corriere è solo nel logo e il codice a barre è verticale.
[`locker.pdf`](examples/locker.pdf)

![Etichetta InPost ed etichetta stampabile con talloncino](docs/example-locker.png)

**Etichetta girata di lato su un foglio A4.** La parte vuota del foglio viene tolta. Il talloncino mostra sia il corriere sia la piattaforma.
[`returns-a4.pdf`](examples/returns-a4.pdf)

![Etichetta di lato su A4 ed etichetta stampabile con talloncino](docs/example-returns-a4.png)

**Un corriere che il programma non conosce.** Il nome viene preso dall'intestazione.
[`unlisted-carrier.pdf`](examples/unlisted-carrier.pdf)

![Etichetta di un corriere fuori elenco ed etichetta stampabile con talloncino](docs/example-unlisted-carrier.png)

**Un'immagine al posto del PDF.** Tutto il testo viene letto con l'OCR.
[`scan.jpg`](examples/scan.jpg)

![Immagine di un'etichetta ed etichetta stampabile con talloncino](docs/example-scan.png)

## Come funziona l'estrazione dei dati

Tutto avviene nel browser: l'etichetta non viene caricata da nessuna parte e non si usano servizi di intelligenza artificiale.

1. **Testo.** Il testo contenuto nel PDF viene letto con posizione, dimensione e direzione, poi raggruppato in righe. Foto e scansioni non contengono testo, quindi lo legge l'OCR.
2. **Codici a barre.** Vengono decodificati dall'immagine, anche se verticali.
3. **Loghi.** Testo e codici vengono cancellati e l'OCR legge quello che resta. Così si trovano i nomi presenti solo come logo, anche bianchi su nero.
4. **Campi.** Alcune regole cercano parole come *Destinatario*, *Ship to*, *Empfänger*, *Ordine* o *Lettera di vettura* e prendono il valore accanto o sotto. Il formato del CAP individua la riga della città. Se manca la parola "destinatario", l'indirizzo viene usato solo se ce n'è uno solo.
5. **Tracking.** Prima i formati noti (UPS `1Z…`, codici postali internazionali come `RR…IT`, DPD e altri), poi i numeri preceduti da una voce, infine il codice a barre più largo.
6. **Corriere.** Circa 100 corrieri vengono riconosciuti dal nome o dalla forma del codice. Se sono più di uno, viene prima quello scritto più grande. La piattaforma di vendita, come Vinted Go, si aggiunge dopo. Per gli altri si cerca un nome in evidenza che contenga una parola come *Express*, *Corriere* o *Logistics*.

Nessun programma può riconoscere tutti i corrieri. Se ne manca uno, scrivilo a mano sul talloncino oppure aggiungi una riga in [`public/vettori.js`](public/vettori.js).

## Formati dei file

| | Formato | Note |
|---|---|---|
| Importare l'etichetta di un corriere | PDF, JPG, PNG, WebP | Entra nell'etichetta come immagine; più file o più pagine si aprono come gruppo |
| Aggiungere un'immagine o un logo | JPG, PNG, WebP | Convertiti in bianco e nero per la stampa |
| Salvare, esportare e importare i design | JSON (`.json`) | Restano modificabili; le immagini sono incluse nel file |
| Stampare | ZPL | Inviato alla stampante come immagine, quindi esce come nell'anteprima |
| Stampare dal browser | Qualsiasi stampante installata | Dalla finestra di stampa puoi anche scegliere **Salva come PDF** |

I design salvati sono file JSON in `dati/design/`. Per farne una copia o spostarli su un altro computer usa **Esporta file** e **Importa file**, oppure copia quella cartella.

I file di ZebraDesigner (`.lbl`, `.nlbl`) e i file `.zpl` non si possono importare.

Un design è un file di testo con le misure in millimetri. `taglio` è l'altezza del talloncino, `inverti` indica che esce per primo il lato alto:

```json
{
  "nome": "Esempio",
  "formato": { "w": 102, "h": 173, "taglio": 18, "inverti": true },
  "elementi": [
    { "t": "testo", "x": 6, "y": 30, "w": 60, "h": 8, "corpo": 5, "testo": "Ciao" },
    { "t": "barre", "x": 6, "y": 45, "w": 80, "h": 20, "testo": "12345678" }
  ]
}
```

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

**Testina della stampante:** lascia **203 dpi**, a meno che la stampante abbia una testina a 300 dpi. È una caratteristica della stampante, non un livello di qualità: con il valore sbagliato la stampa esce più grande o più piccola dell'etichetta.

## Usarlo da più computer

`npm start -- --lan` rende l'editor raggiungibile dagli altri computer della rete locale. Chi lo apre può stampare, vedere la cronologia delle stampe e modificare o eliminare i design, perché **non c'è una password**: usalo solo su una rete fidata, o dietro una VPN, e non esporre su internet né l'editor né la porta 9100. Il collegamento alla stampante si cambia solo dal computer su cui gira il programma.

Variabili facoltative: `PORT` per la porta, `ZEBRA_HOST` per ammettere altri nomi host, separati da virgola.

Design, cronologia delle stampe e collegamento stanno nella cartella `dati/`, esclusa da git. `ETICHETTANDO_DATI` permette di scegliere un'altra cartella.

## Compatibilità

Sviluppato su Mac con una Zebra ZM400 (203 dpi). Dovrebbe funzionare con le altre stampanti ZPL a 203 o 300 dpi. Le versioni per Windows e per Mac Intel non sono ancora state provate su computer reali.

<img src="docs/zebra-zm400.png" alt="Stampante di etichette Zebra ZM400" width="300">

Controlla sempre i dati estratti e verifica che i codici a barre si leggano prima di spedire.

## Sviluppo

`npm run installer:mac` crea il `.dmg` in `dist/`, per l'architettura del Node.js usato. Serve quello ufficiale di nodejs.org, non quello di Homebrew; `NODE_BIN=/percorso/di/node` ne sceglie un altro, per esempio quello x64 per i Mac Intel.

`npm run installer:windows -- node-v…-win-x64.zip` crea l'installer per Windows da Mac o Linux. Servono NSIS (`brew install makensis` o `apt install nsis`) e lo zip di Node.js per Windows scaricato da nodejs.org.

`npm test` esegue i test. `npm install && npm run vendor` ricrea le librerie in `public/vendor`.

Licenza MIT. Le librerie incluse mantengono le proprie licenze: vedi `public/vendor/LICENZE.txt`.

Progetto indipendente, non affiliato a Zebra Technologies.

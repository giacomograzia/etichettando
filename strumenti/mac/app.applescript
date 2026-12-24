-- L'app resta aperta nel Dock: un clic apre l'editor nel browser, Esci chiude il programma che ha avviato.
-- Se "cartella" è vuota l'app è quella dell'installer: programma e Node.js sono al suo interno, i dati in Application Support.
property cartella : "@CARTELLA@"
property nodo : "@NODE@"
property porta : "@PORTA@"
global pid

on run
	set pid to ""
	apri()
end run

on reopen
	apri()
end reopen

on apri()
	try
		set {radice, eseguibile, dati} to {cartella, nodo, ""}
		if cartella is "" then
			set interno to POSIX path of (path to me) & "Contents/"
			set {radice, eseguibile} to {interno & "Resources/programma", interno & "MacOS/node"}
			set dati to POSIX path of (path to application support folder from user domain) & "Etichettando"
		end if
		set esito to do shell script "/bin/zsh " & quoted form of (POSIX path of (path to resource "avvia.sh")) & " " & quoted form of radice & " " & quoted form of eseguibile & " " & porta & " " & quoted form of dati
		if esito is not "attivo" then set pid to esito
		set indirizzo to "http://localhost:" & porta
		set scheda to "no"
		try
			set scheda to do shell script "/usr/bin/osascript -l JavaScript " & quoted form of (radice & "/strumenti/mac/scheda.js") & " " & indirizzo
		end try
		if scheda is not "trovata" then open location indirizzo
	on error messaggio
		activate
		display alert "Etichettando" message messaggio as critical
	end try
end apri

on quit
	try
		if pid is not "" then do shell script "ps -p " & pid & " -o command= | grep -q 'server.js' && kill " & pid
	end try
	set pid to ""
	continue quit
end quit

# Supermarkt Chaos • Online
https://super-kashata-11c6d3.netlify.app
(das spiel in es auszutesten)
Im GitHub-Repository ist der Ordner game in game.zip komprimiert. Render entpackt ihn automatisch. Für lokale Tests zuerst python3 -m zipfile -e game.zip . ausführen.

Das hier ist das Serverprojekt. Die ZIP für CrazyGames entsteht erst nach dem Hosting.

## Einmalig mit GitHub und Render einrichten

1. ZIP entpacken. Auf https://github.com/new ein privates Repository anlegen. Über „uploading an existing file“ den gesamten Inhalt einschließlich Ordner game hochladen und „Commit changes“ wählen. Die Datei render.yaml muss ganz oben neben server.py stehen.
2. Auf https://dashboard.render.com „New“ → „Blueprint“ wählen, GitHub verbinden und nur dieses Repository freigeben. Namen vergeben, Plan Free prüfen und bereitstellen. Keine kostenpflichtigen Extras nötig. Wenn der Name belegt ist, in render.yaml einen eigenen Dienstnamen wählen.
3. Sobald der Dienst „Live“ meldet, seine HTTPS-Adresse aufrufen. Auf einem Gerät einen Raum erstellen. Auf einem zweiten Gerät dieselbe Adresse öffnen und den sechsstelligen Code eingeben. Der Laden öffnet ab zwei Spielern.
4. An die öffentliche Adresse /crazygames.zip anhängen. Der Server erzeugt Supermarkt-CrazyGames.zip mit seiner eigenen Adresse. Nur diese neue ZIP bei CrazyGames unter HTML5 hochladen. Im Preview mit zwei Geräten testen, bevor du veröffentlichst. Ändert sich die Serveradresse, die ZIP erneut herunterladen und hochladen.
5. Falls der Blueprint nicht verfügbar ist, als Python Web Service einrichten. Build Command `pip install -r requirements.txt`, Start Command `python server.py`, Health Check `/health`, Free, eine Instanz. Render setzt RENDER_EXTERNAL_URL automatisch. Andere Anbieter benötigen PUBLIC_URL mit der öffentlichen HTTPS-Adresse ohne Pfad und WebSocket-Unterstützung auf /ws.

## Grenzen

- Ein privater Raum pro Code, 2 bis 4 Personen. Der erste Spieler simuliert den Laden im Browser. Den Tab offen und aktiv lassen. Wenn der Host geht, die Verbindung verliert oder der Server neu startet, endet die Runde. Gäste können mit demselben Code wieder beitreten, solange der Host verbunden ist. Kein dauerhafter Spielstand.
- Render Free eignet sich zum Ausprobieren. Nach 15 Minuten ohne Verkehr kann das Aufwachen etwa eine Minute dauern. Für den Livebetrieb Verfügbarkeit und Datenverkehr beobachten. Kein automatisches Hochskalieren auf mehrere Prozesse, alle Räume liegen im Arbeitsspeicher eines Prozesses.
- Das Spiel liegt wie in der Vorlage als gebündeltes JavaScript vor. Solo und Online nutzen dieselbe Version. Keine Anmeldung für Spieler. Der Raumcode ist kein Passwort. Die Simulation vertraut dem Host. Für öffentliche Wettbewerbe wäre eine serverseitige Spielsimulation sinnvoll.
- CrazyGames-Raumstatus und Einladungsparameter sind eingebaut. Die Freigabe und das Verhalten im echten Portal müssen im Developer Preview geprüft werden.

## Lokal mit Python 3.12 testen

Im entpackten Ordner ausführen

    python3 -m pip install -r requirements.txt
    PUBLIC_URL=http://127.0.0.1:8787 python3 server.py

http://127.0.0.1:8787/ öffnen. In einem zweiten Terminal mit python3 test_rooms.py die Servertests starten. Der lokale Export enthält eine lokale Testadresse.

Für den zusätzlichen Browsertest die lokale /crazygames.zip in einen Testordner entpacken und dort python3 -m http.server 8800 starten. Im Projektordner npm install playwright und npx playwright install chromium ausführen. Mit Node.js 22 oder neuer node browser.cjs und danach node solo.cjs starten. Der Test ersetzt das externe SDK durch eine Testversion und nutzt zwei isolierte Browserkontexte.

Dokumentation
- https://render.com/docs/free
- https://render.com/docs/infrastructure-as-code
- https://docs.crazygames.com/requirements/multiplayer/

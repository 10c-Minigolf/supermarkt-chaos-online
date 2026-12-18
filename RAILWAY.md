# Kostenloser Betrieb mit Railway
Nur Free verwenden. Keine Karte hinzufügen und keine kostenpflichtigen Upgrades aktivieren. Wenn das Kontingent erschöpft ist, kann der Server pausieren.

Das Repository nutzt das Dockerfile und railway.toml. Nur eine Instanz starten, da der Raumserver seinen Zustand im Arbeitsspeicher hält. Eine öffentliche Railway-Domain erzeugen. Falls diese erst nach dem Start bereitsteht, den Dienst erneut starten bzw. neu deployen. Der Dienst übernimmt die Adresse beim Start aus RAILWAY_PUBLIC_DOMAIN.

- / öffnet das Spiel.
- /health liefert den Serverstatus.
- /crazygames.zip erzeugt das Upload-Paket mit der Serveradresse. Nur dieses Paket für CrazyGames verwenden.

Die Anleitung zu Render ist eine Alternative, die eine Kartenprüfung verlangen kann.

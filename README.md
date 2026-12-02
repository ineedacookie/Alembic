# Alembic Brew on LAN

Requires Node.js 24+ and npm. From this directory, run:

```sh
./run
```

The first run installs dependencies and needs internet access. The command stops the Alembic instance launched from this checkout, builds the game, and starts it in the foreground. Press Ctrl+C to stop it. The server detects the computer’s LAN IPv4 address at startup and prints the player and TV links. If several adapters are available, you can choose one with `ALEMBIC_HOST=192.168.1.25 ./run`. Run `./run` again if the computer’s IP changes. With no LAN address, it uses loopback.

Open the printed TV link in your LG TV’s web browser. The display opens a lobby and shows a four-digit code and QR invite. On a phone or laptop, scan the QR code or open the server address, select **Play on LAN**, and enter the code. Each player enters a name and chooses a potion color.

The first player to join becomes host and can start once 2–30 players are connected. The TV shows the current stage and leaderboard, then the winner. A new lobby opens ten seconds after the game ends. A TV refresh reconnects to its current lobby using the same browser session. Players can reload the same invite in their own browser to reclaim their seat.

For a game without a TV, select **Play on LAN** and create a room manually. The lobby locks when the host starts.

LAN matches use the original Alembic workbench. The host can choose Apprentice or Grandmaster in the lobby. Each player takes their own actions in the workbench while the TV follows the shared round, stage, and standings.

- If another device cannot connect, verify the address and port, allow incoming Node connections through the host firewall, and check that Wi-Fi client isolation is off. Guest networks often isolate devices even on the same Wi-Fi.
- Use `ALEMBIC_PORT` to change the port if 8080 is occupied. Keep the server running during play. Rooms and scores live in memory and are lost on restart.
- This release uses local HTTP on trusted Wi-Fi. For an untrusted network, add browser-trusted HTTPS and configure the server for that deployment before exposing it. The room code is a lobby invite. The browser session identifies the player.

Run `npm run typecheck` and `npm test` to verify the build and rules. Integration tests open an ephemeral loopback port.

# Custom 5e Beacon Sheet

By SuspiciousSheet · Dungeons and Dragons 5.5e

The interface retains the Parthas campaign branding.

An unofficial, fifth-edition-compatible homebrew sheet for characters and NPCs. This request is for limited testing. A separate campaign Mod suite provides the dashboard data. Basic character editing and rolling do not require the dashboard.

## Build

Run from this directory with Node.js 22 or newer and npm. Local testing used Node.js 24.

    npm ci --ignore-scripts
    npm run build
    npm test

The build produces dist/sheet.js, dist/sheet.css and dist/worker.js. The HTML file is a build input. The JavaScript mounts the shell and starts the Beacon relay. Chat cards use inline styles. The API worker shares the browser action and computed definitions through build.cjs. Keep the extraction markers in sync with main.js. The automated test runs the compiled worker against a simulated API host with Web Crypto. No external data is required.

The Atlas uses a neutral grid until a GM sets a campaign map. Calendar backgrounds use CSS. No campaign database, Mod scripts, optional browser userscript or private map is bundled in this folder.

## Rules and credits

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd.

License for SRD content — [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/legalcode). Changes include abbreviated action descriptions, automation and homebrew options. This attribution concerns SRD material only.

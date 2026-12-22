# Retro Timer

Un Pomodoro Timer stile Retro computer in Pixel Art

![La stanza](docs/stanza.png)

## Avvio

Non c'è niente da installare o compilare: apri `index.html` nel browser.

## Cosa fa

- **Timer**: ritmi pronti (25/5, 50/10, 15/3) o durate a scelta, con pausa lunga ogni tot giri.
- **Computer**: clicca sul monitor per aprire un desktop con timer, TO-DO List, suoni, cielo e raccolto dei pomodori.
- **Suoni**: lo-fi, pioggia, vento e vinile, generati nel browser con Web Audio, senza file audio.
- **Stanza**: quasi tutto è cliccabile. Gatto, tv, lampada lava, tende, cassetti, etc...

![Il computer](docs/computer.png)

Se il sistema chiede di ridurre il movimento, le animazioni di sfondo partono spente. Si riattivano con la spunta "Animazioni della stanza" nella finestra delle durate.

## File

| File | Contenuto |
| --- | --- |
| `index.html` | Struttura della pagina e zone cliccabili della stanza |
| `css/stile.css` | Stile |
| `css/font.css` | Font incorporati in base64 |
| `js/app.js` | Timer, finestre, compiti, interazioni |
| `js/luce.js` | Disegno della stanza, luci e animazioni |
| `js/suoni.js` | Suoni sintetizzati |
| `js/risorse.js` | Immagini in base64 |

## Font

Jersey 10, Jersey 15 e VT323, con licenza SIL Open Font License 1.1. I testi sono in [`licenze/`](licenze/).

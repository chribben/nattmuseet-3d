# Ludvigs nattmuseum 3D

Konsthistoria från renässans till impressionism – i 3D. Museet har stängt för kvällen och du har det för dig själv: gå genom sju salar och sexhundra år, gå fram till mästerverken och hitta hemligheterna i dem. I Studiesalen mitt i museet finns tidslinjen, quiz och begrepp att öva på.

**Spela:** https://randomaccessedmemories.com/nattmuseet-3d/

## Styrning

- **W A S D** eller **piltangenterna** – gå och vrid (håll **Shift** för att springa)
- **Dra med musen** – titta runt · **R F** eller **scrollhjulet** – titta upp och ner
- **Klicka på en tavla** – gå fram och titta närmare · **klicka på golvet** eller kartan – gå dit
- **L** – ficklampa · **M** – karta · **Esc** – tillbaka

På mobilen går du med styrspaken och tittar runt genom att dra med fingret.

## Köra lokalt

```sh
npm install
npm run dev
```

`npm run build` bygger sajten till `dist/`. Varje push till `main` publiceras automatiskt på GitHub Pages.

Urvalet av verk och begrepp följer kursmaterialet ”Konsthistoria – från renässans till impressionism” (Fredrik Svanteson) och ordlistan ”Ord och begrepp”. Texterna är egna formuleringar.

Byggt med [three.js](https://threejs.org/) och [Vite](https://vite.dev/).

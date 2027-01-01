# Cyber Riddle Challenge

**A riddle game where a sarcastic AI boss leans over your keyboard and smashes it when you are wrong.** Ten riddles, three worlds, in English and Russian.

![The forge boss takes eight letters to the face and explodes](docs/forge-boss-down.webp)

## Play

1. Download or clone this repository.
2. Open `CyberRiddleChallenge/index.html` in a browser. Nothing needs installing or building.
3. Type the answer on your keyboard, or tap the keys on screen.

The game needs a browser with WebGL. Turn the sound on.

## The three worlds

| Scrap yard | Forge | Cloud nine |
| --- | --- | --- |
| ![Robot boss in a scrap yard](docs/scrap-yard.webp) | ![Lava golem in a forge](docs/forge.webp) | ![Storm beast above the clouds](docs/cloud-nine.webp) |
| 3 riddles, 90 seconds each. The boss leans closer as time runs out. | 3 riddles, 75 seconds each. Letters melt if you stop typing for four seconds. | 4 riddles, 60 seconds each. Fog hides the riddle, with a bonus for answering early. |

## What happens when you answer

**Wrong:** the boss hits the keyboard and the keys shatter. Each boss has its own attack.

| Press hammer | Lightning |
| --- | --- |
| ![A press hammer smashes the keyboard](docs/scrap-yard-hammer.webp) | ![Lightning strikes the keyboard](docs/cloud-nine-lightning.webp) |

**Right:** your letters fly at the boss and leave wounds. The last riddle of each world finishes it off.

## Rules

- You have three lives per riddle. If you lose, you retry the same riddle.
- A hint costs ten seconds. The first one explains, and later ones also place a letter.
- You score 10 points for each second left and 50 for each life left. In Cloud nine, answering in the fog adds up to 200.
- Progress, language, sound setting and best score are saved in your browser.

## On a phone

<img src="docs/phone-russian.webp" alt="The forge in Russian on a phone" width="280">

The layout adapts to phones and narrow windows. The game also respects the device's reduced motion setting.

## Project structure

```
CyberRiddleChallenge/
├── index.html
├── css/styles.css       interface: signs, buttons, layout
├── js/
│   ├── riddles.js       riddles, labels and the AI's lines, in both languages
│   ├── game.js          rules, score, saving and input
│   ├── scene.js         3D keyboard, monsters, attacks and explosions
│   ├── sound.js         sound effects, triggered by the scene
│   ├── assets.js        loads one world at a time
│   └── vendor/          Three.js r160
└── assets/
    ├── worlds/          monster textures and sounds, one file per world
    ├── backdrops/       scenery
    ├── ui/              sign frames and key shapes
    └── fonts/           Unbounded and Rubik
docs/                    pictures and animations for this page
```

To change a riddle, edit `js/riddles.js`. Answers can use only the letters on the game's keyboard, without spaces.

## Built with

- Plain HTML, CSS and JavaScript, with [Three.js](https://threejs.org/) (MIT) for the 3D scene.
- [Unbounded](https://fonts.google.com/specimen/Unbounded) and [Rubik](https://fonts.google.com/specimen/Rubik) fonts, under the [Open Font License](CyberRiddleChallenge/assets/fonts/OFL.txt).
- Monster artwork generated with Canva's AI, then cut, lit and animated in code. All sound effects are synthesised.

## License

[MIT](LICENSE)

# lamplight

A card game for one to five people who win or lose together. Everybody has a
hand of cards on their phone, and a tablet or a TV shows the lane in front of
the house. It runs on the [tapis](https://github.com/tapisvert/tapis) engine.

![The lane on a tablet, between two phones with their hands](docs/screenshot.png)

Shapes come out of the woods in the fog, one every turn, and push the ones in
front down the lane. Nobody knows what they are. Light shows you one, for
yourself or for everybody, and enough push drives it off, bit by bit if need be.
Some are friends. What is pushed onto the doorstep shows itself, and there is
one turn left to deal with it before it does its harm to the hearth. When the
hearth goes out the night has won. You win when the woods are empty and the
lane is clear.

The shapes get worse as the night goes on, and somewhere in every night is one
fox out of seven, each with a trick of its own. A game lasts 5 to 16 rounds.
Talk to each other: only you know what you have looked at.

## Play

One computer runs the game. It needs [Node.js](https://nodejs.org) 22.18 or
later and [git](https://git-scm.com). In a terminal:

```
git clone https://github.com/tapisvert/lamplight.git
cd lamplight
npm install
npm start
```

It prints a QR code and an address like `http://192.168.1.20:8080/`, and stops
with Ctrl-C. Each player scans the code, or types the address into the phone's
browser, and enters a name. When everybody is in, anyone picks the night, calm,
dark or moonless, and taps Start. After the game you can play again or go back
to the lobby, where others can sit down. Everybody has to be on the same network
as the computer. "How to play" in the menu has the rules, and tapping a card, or
pointing at it with a mouse, says what it does.

- On the tablet, open the address, then "Use this device as the table" in the
  menu. The phones then show little more than the hand; "Whole table" brings the
  rest back, for somebody in another room. It works without a tablet, too.
- A phone stays on while it shows the game. Chrome does; Firefox on Android
  goes dark as its settings say.
- A phone that locks gets its hand back when the page is opened again. One that
  has forgotten its seat can ask for it, and the others let it in.
- A computer that is stopped in the middle goes on with the game at the next
  `npm start`.

## The code

[`src/cards.ts`](src/cards.ts) lists the cards and [`src/game.ts`](src/game.ts)
says what they do, as effects on a stack. It was written to try out what a big
co-operative card game needs from the engine:
[the work-up](https://github.com/tapisvert/tapis/blob/main/docs/deck-builder.md)
goes through it point by point. The page is [`src/web.ts`](src/web.ts).

`npm test` checks the rules and plays whole games in which no phone may know a
card it was not shown. `npx playwright install chromium` once, then
`npm run test:browser`, plays in real browsers.

MIT licensed.

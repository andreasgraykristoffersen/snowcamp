# The Lounge

A 3D hangout in the browser. Friends who use the same lobby name meet in the same place.

There is a lobby with a sofa pit, a stage with a piano, a garden, a football pitch, a beach, a snow village and an ice rink. You can chat, talk with your mic, draw, play four in a row, kick a ball and throw snowballs.

## Run it

    npm install
    npm start

Open http://localhost:3000. `npm test` checks the server.

## Put it online with Render

1. On render.com choose New, then Blueprint, and pick this repository. `render.yaml` holds the settings.
2. Send friends the link Render gives you, with `?room=yourlobby` at the end.

## Where things are

- `server.js` passes messages between people and keeps the games, score and drawing.
- `public/js/main.js` is the game itself: moving, chat, buttons.
- `public/js/lobby.js`, `park.js` and `snow.js` build the places. `avatar.js` builds the characters.

## Good to know

- The mic only works on https links and on localhost.
- Voice goes straight between browsers. Some school and mobile networks block that; text chat still works there.
- Nothing is stored on a server disk. An empty lobby loses its drawing, game and score after 10 minutes.
- Lobby names are not passwords. Anyone who knows or guesses the name can come in.
- A lobby holds 16 people.

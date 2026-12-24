# The Lounge

A 3D hangout in the browser. Friends who use the same lobby name meet in the same place.

There is a lobby with a sofa pit, a stage with a piano, a garden, a football pitch, a beach, a pier, beach huts, a snow village with cabins, an ice rink, a maze, an obstacle course and quiet rooms. A door in the lobby leads to the neon plaza, which has gates to twelve more places: playground, castle, moon base, candy land, farm, desert, pirate cove, jungle temple, volcano, mushroom forest, crystal fields and blossom garden. You can chat, talk with your mic, draw, play four in a row, kick a ball and throw snowballs.

Make as many emotes as you like in the emote editor, or press Random for a new one. Emotes can have extra parts (wings, stars, eyes and more) and their own colors, and you can sort them into your own emote wheels. Your character can also be your own 3D file (GLB, GLTF, OBJ, FBX, STL or PLY).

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
- `public/js/lobby.js`, `park.js`, `snow.js`, `play.js` and `quiet.js` build the first places. `town.js`, `wild.js` and `dream.js` build the ones behind the neon plaza with the tools in `land.js`; each is made the first time you go there. `world.js` ties them together. `pose.js` and `maker.js` are the emotes, and `model.js` opens 3D files. `avatar.js` builds the characters.

## Good to know

- The mic only works on https links and on localhost.
- Voice goes straight between browsers. Some school and mobile networks block that; text chat still works there.
- 3D files are shrunk to at most 60,000 triangles. The server keeps them in memory only, and your browser sends yours again when needed.
- Nothing is stored on a server disk. An empty lobby loses its drawing, game and score after 10 minutes.
- Lobby names are not passwords. Anyone who knows or guesses the name can come in.
- A lobby holds 16 people.

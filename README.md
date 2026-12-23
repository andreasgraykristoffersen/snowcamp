# Snowcamp

A 3D snow camp in the browser. Friends who use the same camp name meet in the same place, where they can chat, talk, throw snowballs, slide, draw and play four in a row.

## Run it

    npm install
    npm start

Open http://localhost:3000. `npm test` checks the server.

## Put it online with Render

1. Put this folder in a GitHub repository.
2. On render.com choose New, then Blueprint, and pick the repository. `render.yaml` holds the settings.
3. Send friends the link Render gives you, with `?camp=yourcamp` at the end.

## Good to know

- The mic only works on https links and on localhost.
- Voice goes straight between browsers. Some school and mobile networks block that; text chat still works there.
- Nothing is stored on a server disk. An empty camp loses its drawing and game after 10 minutes.
- Camp names are not passwords. Anyone who knows or guesses the name can come in.
- A camp holds 16 people.

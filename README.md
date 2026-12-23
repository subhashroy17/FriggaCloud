# Issue Tracker

A small issue tracker for student project teams. It gives the team a place to report bugs, see their priority, and follow each issue from open to resolved.

The current milestone connects the React client to the Express API. The health check exercises that connection. Issue storage in MongoDB and issue management are the next milestone.

## Run locally

Use Node.js 22.12 or later and npm. From the repository root, install the dependencies for both npm workspaces.

```powershell
npm.cmd install
```

Start Express in one terminal and Vite in a second terminal, both from the repository root.

```powershell
# Terminal 1
npm.cmd run dev:server
```

```powershell
# Terminal 2
npm.cmd run dev:client
```

Open [the React app](http://127.0.0.1:5173). On macOS or Linux, use `npm` in place of `npm.cmd`.

## Verify the setup

1. Open [the Express endpoint](http://127.0.0.1:3001/api/health). Expect HTTP `200` and `{"status":"ok"}`.
2. Open the React app. Expect **API connected**. Inspect the `/api/health` request under **Network** in browser developer tools to see the same response through Vite.
3. Stop Express with `Ctrl+C` in the server terminal and reload the React page. Expect **API unavailable**. Restart Express and select **Retry**. Expect **API connected** again.
4. Run `npm.cmd run build` from the root. Vite should write the production client files to `client/dist/`.

## How the request works

`server/src/server.js` starts Express on port `3001` and defines `GET /api/health`. `client/src/main.jsx` mounts React. On mount, `client/src/App.jsx` requests the relative URL `/api/health` and renders its result. During development, `client/vite.config.js` forwards requests starting with `/api` from port `5173` to port `3001`.

## Code0 activity log

For the first activity, open `client/vite.config.js`, `client/src/App.jsx`, and `server/src/server.js` in VS Code. Ask Code0 to trace `GET /api/health` and predict the browser behavior if Express stops. Run the verification steps above and record the prompt, what you confirmed yourself, and whether anything in the implementation changed. Add entries here as you complete each activity.

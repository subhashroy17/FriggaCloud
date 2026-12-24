# Issue Tracker

Bug reports are easy to lose in a group chat. This small MERN app gives a project team one place to report bugs, see what needs attention, and track the fixes.

![Issue Tracker showing open, in-progress, and resolved issues alongside the issue form](docs/issue-tracker.jpg)

The screenshot uses sample issues.

## Using the app

1. Enter a title in the **New issue** form. Add a description if it helps, choose low, medium, or high priority, and click **Create issue**.
2. Click **Edit** to change the details or move the issue from **Open** to **In progress** or **Resolved**.
3. Use the status filters to find issues. To remove one, click **Delete**, then confirm.

Issues are saved in MongoDB, so they’re still there after you reload the page or restart the server.

## How it works

React handles the form and issue list. During development, Vite forwards `/api` requests to Express. Express runs on Node.js, checks the input, and uses one MongoDB client to read and write issues. After a production build, Express also serves the React app.

| Location | Responsibility |
| --- | --- |
| `client/src/App.jsx` | Issue form, list, filters, and loading and error states |
| `client/vite.config.js` | Development server and API proxy |
| `server/src/server.js` | Express setup, MongoDB connection, and error responses |
| `server/src/issues.js` | Input validation and issue operations |
| `server/test/issues.test.js` | API integration test against MongoDB |

## Run locally

You’ll need Node.js 22.12 or later, npm, and [MongoDB Community Server](https://www.mongodb.com/docs/manual/administration/install-community/). Start MongoDB on `127.0.0.1:27017`. From the repository root, install the dependencies.

```sh
npm ci
```

Start the API and the client in separate terminals.

```sh
# Terminal 1
npm run dev:server

# Terminal 2
npm run dev:client
```

Open [the app](http://127.0.0.1:5173). If PowerShell blocks `npm`, use `npm.cmd` in the commands above.

The first saved issue creates the `issues` collection in `frigga_issue_tracker`. If you’re using a different MongoDB instance, copy `server/.env.example` to `server/.env` and set `MONGODB_URI` and `MONGODB_DATABASE`. Keep any credentials in that ignored file or in environment variables.

For a single local server, run `npm run build` and then `npm start`. Open [the production build](http://127.0.0.1:3001).

## API

| Method and path | Success response |
| --- | --- |
| `GET /api/health` | `200` with the Express process status |
| `GET /api/issues` | `200` with issues ordered newest first. Optionally use `?status=open`, `?status=in-progress`, or `?status=resolved`. |
| `POST /api/issues` | `201` with the saved issue and its ID. Send `title` and optionally `description` and `priority`. New issues start as `open`. |
| `PATCH /api/issues/:id` | `200` with the updated issue. Send one or more of `title`, `description`, `priority`, and `status`. |
| `DELETE /api/issues/:id` | `204` after deletion |

Invalid input returns `400`, missing issues return `404`, and a database outage returns `503`. Request bodies use JSON. The title limit is 120 characters and the description limit is 2,000.

## Testing

With MongoDB running, run `npm test`. The test saves an issue, restarts Express, and looks up the same issue again. It also checks status changes, filters, deletion, and how the API responds to bad input or a missing issue. The test creates and drops its own database. To point it at a separate MongoDB instance, set `MONGODB_TEST_URI` and use a database account that can create and drop the test database.

For a quick browser check, create an issue, reload, and make sure it’s still there. Then resolve it, find it under **Resolved**, and delete it. The browser checks also covered edits and confirmed that deletions persisted after a reload. A separate check showed that issue requests recovered once MongoDB was available again.

## Code0 development log

1. **Tracing a request.** I asked Code0 Chat what happens when the starter React screen calls `/api/health`. It showed how the relative URL reaches Vite and gets forwarded to Express. The HTTP checks matched that explanation. Both URLs returned the same response, the proxy request failed when Express stopped, and it worked again after restart.

2. **Checking how the files fit together.** The Code0 file graph helped locate `App.jsx`, `server.js`, and `issues.js` during the final review. The imports and request code confirmed the split shown above. Express loads the issue routes from `issues.js`, and React reaches them over HTTP.

3. **Checking what was pushed.** Code0 Git Tree showed the starter commit and the completed MongoDB app on `main`. The local commit was checked against GitHub with Git to confirm the finished version was on the remote branch.

## Known limitations

The app uses one shared queue for a small local team. Accounts, permissions, pagination, and separate project queues are outside its current scope.

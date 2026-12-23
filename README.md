# Issue Tracker

A MERN issue tracker for small project teams. Bug reports in chat can get buried. This app gives the team one queue for reporting bugs, setting priorities, and moving issues from open to resolved.

![Issue Tracker showing open, in-progress, and resolved issues alongside the issue form](docs/issue-tracker.jpg)

## Features

- Create issues with a title, optional description, and low, medium, or high priority.
- Edit details and move an issue through **Open**, **In progress**, and **Resolved**.
- Filter the queue by status and confirm before deleting an issue.
- Store issues in MongoDB across page reloads and server restarts.

## Stack and architecture

React renders the issue form and queue. Vite serves the client during development and forwards `/api` requests to Express. Node.js runs Express, which validates requests, reuses a MongoDB client, and returns JSON. The official MongoDB driver stores documents in the `issues` collection. In a production build, Express also serves the compiled React assets.

| Location | Responsibility |
| --- | --- |
| `client/src/App.jsx` | Issue form, list, filters, and loading and error states |
| `client/vite.config.js` | Development server and API proxy |
| `server/src/server.js` | Express setup, MongoDB connection, and error responses |
| `server/src/issues.js` | Input validation and issue operations |
| `server/test/issues.test.js` | API integration test against MongoDB |

## Run locally

Install Node.js 22.12 or later, npm, and [MongoDB Community Server](https://www.mongodb.com/docs/manual/administration/install-community/). Start MongoDB on `127.0.0.1:27017` and run these commands from the repository root.

```sh
npm ci
```

```sh
# Terminal 1
npm run dev:server

# Terminal 2
npm run dev:client
```

Open [the app](http://127.0.0.1:5173). On Windows PowerShell, use `npm.cmd` if `npm` is blocked by the shell's execution policy.

The app defaults to the `frigga_issue_tracker` database and creates the collection on the first write. For a different MongoDB deployment, copy `server/.env.example` to `server/.env` and set `MONGODB_URI` and `MONGODB_DATABASE`. Keep database credentials in that ignored file or in environment variables.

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

## Verification

With MongoDB running, execute `npm test`. The test creates and removes an isolated database. It checks invalid input, MongoDB persistence across an Express restart, status transitions, filtering, deletion, and missing IDs. Set `MONGODB_TEST_URI` to use a dedicated test server. The MongoDB account used for that test needs permission to create and drop its temporary database.

To verify the browser workflow, create an issue, reload the page, edit its status to **In progress**, and check the matching filter. Resolve it, check the **Resolved** filter, then delete it and confirm the deletion. The demo also checked that edits and deletions persisted after reload. An isolated development check confirmed that issue requests recover when MongoDB becomes available after an outage.

## Code0 development log

**1. Trace the health request.** The developer asked Code0 Chat to trace `GET /api/health` from the React setup screen through Vite to Express. Code0 explained the relative URL, proxy, and when the setup screen would show an outage. Local HTTP checks independently confirmed matching direct and proxied responses, the proxy error with Express stopped, and recovery after restart. This walkthrough informed the frontend's API connection checks.

**2. Review file dependencies.** During the final review, the Code0 Files graph showed `App.jsx`, `server.js`, and `issues.js` as indexed nodes with their incoming and outgoing dependency counts. Reading the imports independently confirmed that `server.js` mounts the router from `issues.js` and the browser sends requests over HTTP. The architecture table reflects that split between the client, server setup, and route logic.

**3. Review the implementation history.** Code0 Git Tree showed the React and Express setup commit and the completed MongoDB-backed application commit on `main`. The commit was independently checked with Git and the GitHub remote. This confirmed that the implementation being reviewed was committed and pushed.

## Known limitations

The app is designed for a small, local workspace. It uses a shared issue queue and has no accounts, permissions, pagination, or per-project separation. The screenshot uses sample issues in an isolated demo database.

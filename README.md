# sketchroom

[![CI](https://github.com/vovaddk/sketchroom/actions/workflows/ci.yml/badge.svg)](https://github.com/vovaddk/sketchroom/actions/workflows/ci.yml)

A real-time collaborative whiteboard. Open a board, send the link, and sketch together: strokes, shapes, arrows and text sync instantly between everyone in the room, survive server restarts, and merge cleanly after you lose your connection.

![A sketchroom board: a checkout flow diagram, with a collaborator's live cursor and in-progress stroke](docs/screenshot.png)

| Landing | Keyboard shortcuts |
| --- | --- |
| ![Landing page](docs/landing.png) | ![Shortcut overlay](docs/help.png) |

## Features

- **Rooms by URL.** `/r/<id>` is a board; "New board" creates a random id. "Share link" copies it.
- **Tools.** Select/move (click, shift-click, marquee), smoothed freehand pen, rectangle, ellipse, line, arrow, text (double-click to edit) and eraser. Six risograph inks and three stroke widths; changing style restyles the selection.
- **Infinite canvas.** Wheel or pinch to zoom at the pointer, space+drag or middle mouse to pan, two-finger pinch on touch screens.
- **Live collaboration.** Yjs CRDT over WebSocket. Collaborators' cursors, names and *in-progress* strokes are visible as they draw.
- **Presence.** Random name and colour per browser (remembered), editable in the top bar.
- **Per-user undo/redo.** Undo only ever reverts your own edits, never a collaborator's.
- **Offline tolerant.** A status pill shows Live / Connecting / Offline. Keep drawing offline; edits merge when the connection returns.
- **Persistence.** The server stores every room in SQLite, so boards survive restarts.
- **Export** the board to PNG (2x) or SVG, cropped to the content.
- **Keyboard first.** Every tool has a single-key shortcut engraved on its key; press `?` for the full list.

## Stack

| Piece | Choice | Why |
| --- | --- | --- |
| UI | React 19 + Vite 8 + TypeScript (strict) | Fast dev loop; `useSyncExternalStore` maps cleanly onto Yjs events. |
| Rendering | **SVG** | Whiteboards hold hundreds, not millions, of objects. SVG gives resolution-independent zoom for free, real text, trivial SVG export (the exporter renders the *same* `ShapeView` component to static markup), and native accessibility hooks. Hit-testing is done with pure geometry functions rather than DOM events, so the model stays renderer-agnostic. Off-screen shapes are culled. |
| Sync | [Yjs](https://yjs.dev) + [Hocuspocus](https://tiptap.dev/docs/hocuspocus) v4 | Hocuspocus is the actively maintained Yjs WebSocket backend (sync, awareness, debounced persistence hooks). `@y/websocket-server` currently targets the Yjs 14 prerelease, which is not compatible with the stable Yjs 13 ecosystem. |
| Persistence | SQLite via Node's built-in `node:sqlite` | Durable, single file, zero native addons to compile. |
| Server runtime | Node 24, TypeScript run directly (type stripping) | No server build step; `erasableSyntaxOnly` keeps the code strippable. |
| Strokes | [perfect-freehand](https://github.com/steveruizok/perfect-freehand) | Pressure-simulated, smoothed pen outlines. |
| Font | Bricolage Grotesque (self-hosted via Fontsource) | Its narrow width axis gives the condensed wordmark and keycap legends; no third-party font requests. |
| Quality | ESLint flat config (`typescript-eslint` strict type-checked, React Hooks), Vitest | |

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (each participant)"]
    UI["React UI<br/>toolbar, canvas, presence"]
    Model["Document model<br/>pure geometry + Y.Map ops"]
    YDoc[("Y.Doc<br/>shapes: Y.Map")]
    Aw["Awareness<br/>cursor, name, draft"]
    UI --> Model --> YDoc
    UI <--> Aw
  end
  YDoc <-->|"Yjs sync over WebSocket /collab"| HP
  Aw <-->|"awareness (ephemeral)"| HP
  subgraph Server["Node 24 server"]
    HP["Hocuspocus<br/>rooms, fan-out,<br/>room-id + size limits"]
    Static["Static client<br/>(production)"]
    HP -->|"debounced store<br/>(2s, max 10s)"| DB
    DB[("SQLite<br/>one state blob per room")]
  end
```

**How the CRDT keeps everyone consistent.** Each board is a `Y.Doc` holding one `Y.Map` from shape id to an immutable shape record. Yjs is a CRDT: every client applies edits locally at once and broadcasts small binary updates, and any two replicas that have received the same set of updates are guaranteed to be identical, whatever order the updates arrived in and however long a client was offline. Concurrent edits to *different* shapes therefore always merge; two people moving the *same* shape resolve last-writer-wins, deterministically on every peer. Ephemeral state (cursors, names, the stroke you are still drawing) travels over Yjs *awareness* instead, so it is never persisted and disappears when you leave. The server is just another replica: it relays updates between peers and periodically snapshots the merged state to SQLite.

**Untrusted peers.** Any client can write raw Yjs updates, and the server persists them, so nothing from the network is trusted by type alone. Every shape record passes a runtime guard (`isShape`: known kind, finite numbers, hex colours, at most 10,000 pen points and 10,000 text characters) before it is rendered, so a malformed record is skipped instead of breaking the board for everyone. Awareness states are validated the same way, and an error boundary turns any remaining render crash into a recovery screen. The server closes connections that send a WebSocket message over **2 MB** and refuses to persist a room snapshot over **10 MB** (it logs a warning and keeps the room in memory only).

**Layering.** `client/src/model` has no React and no DOM: shape types, hit-testing, bounds, transforms, camera (pan/zoom) math and the Y.Map operations, all unit-tested. `client/src/collab` wires Yjs/Hocuspocus to React through `useSyncExternalStore`. `client/src/ui` is presentation and input handling. A gesture (a stroke, a drag, an erase pass) stays local, shared via awareness as a live draft, and is committed to the document in one transaction on pointer-up, which is also exactly one undo step.

## Getting started

Requires **Node 24+**.

```bash
npm install
npm run dev
```

Open <http://localhost:5173>, click **New board**, then open the same URL in a second window (or another browser) to collaborate. Vite proxies `/collab` to the server on port 1234.

Production build, served by the Node server on one port:

```bash
npm run build
npm start        # http://localhost:1234
```

Environment variables: `PORT` (default `1234`), `HOST`, `DATABASE_FILE` (default `server/data/sketchroom.sqlite`), `STATIC_DIR` (default `client/dist`).

### Docker

```bash
docker build -t sketchroom .
docker run -p 1234:1234 -v sketchroom-data:/data sketchroom
```

CI builds the image, starts a container with a named volume and checks that it serves the app and can write its database to `/data` (the `docker` job in `.github/workflows/ci.yml`).

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Server (`node --watch`) and Vite dev server together |
| `npm run build` | Production client build into `client/dist` |
| `npm start` | Server, serving the built client and the WebSocket endpoint |
| `npm run lint` | ESLint over the whole repo |
| `npm run typecheck` | `tsc --noEmit` for client and server |
| `npm test` | Vitest (client and server projects) |

## Testing

`npm test` runs 85 tests across both workspaces:

- **Geometry and hit-testing** (`client/src/model/geometry.test.ts`): segment distance, outline-only hits for rectangles and ellipses, stroke width, z-order, marquee, translation.
- **Camera** (`camera.test.ts`): screen/world round trips, zoom anchored at the pointer, clamping, pinch.
- **Document model** (`doc.test.ts`): paint order, replace/delete, skipping malformed records, per-user undo that leaves collaborators' edits alone, and **two `Y.Doc`s edited concurrently while disconnected converging** to the same board (plus order-independent delivery).
- **Peer-data validation** (`validate.test.ts`, `presence.test.ts`): every shape kind is accepted, malformed records (missing points, unknown kind, NaN, unsafe colours, oversized text) are rejected, and malformed or hostile awareness states are ignored.
- **Export** (`exportBoard.test.tsx`): cropping and XML escaping of the SVG output.
- **Server** (`server/src/*.test.ts`): SQLite round trip, room isolation through a real Hocuspocus server and provider, **persistence across a full server restart**, rejection of invalid room names, oversized messages not being relayed, static serving with SPA fallback and path-traversal protection.

## Project structure

```
sketchroom/
├── client/
│   ├── index.html
│   ├── public/favicon.svg
│   └── src/
│       ├── model/      # pure: types, geometry, camera, doc ops, freehand, tools
│       ├── collab/     # Yjs + Hocuspocus wiring, identity, React hooks
│       ├── ui/         # Board, Canvas, Toolbar, StyleDock, TopBar, export, ...
│       ├── App.tsx     # routing: / and /r/<id>
│       └── styles.css
├── server/
│   └── src/            # app (Hocuspocus), storage (SQLite), static, room-id
├── docs/               # screenshots
├── .github/workflows/ci.yml
├── Dockerfile
└── eslint.config.js, vitest.config.ts, package.json (npm workspaces)
```

## Roadmap

- Resize and rotate handles for selected shapes (today shapes can be moved and restyled, not resized).
- Access control: boards are public to anyone with the link; add optional per-board tokens via Hocuspocus `onAuthenticate`.
- Local persistence with `y-indexeddb`, so offline edits also survive a page reload, not just a dropped connection.
- Store pen strokes as nested `Y.Array`s to sync long strokes incrementally instead of as whole records.

## License

[MIT](LICENSE) © 2026 Vova Dudnyk

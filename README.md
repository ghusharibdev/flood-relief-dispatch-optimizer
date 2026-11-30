# Flood Relief Dispatch Optimizer

Relief Dispatch is a single-coordinator tool for assigning relief kits to loaded vans and updating their routes when a road closes. The default demo uses OpenStreetMap roads around **Lakshmi Chowk, Lahore** with simulated deliveries, van loads, and closures. The **Test road network** remains available for the known regression. Both run client-side and save their progress separately.

[Open the live demo](https://flood-relief-dispatch-optimizer.pages.dev/) · [View the hackathon slides](https://docs.google.com/presentation/d/1btZNdMudwNY-bbUmYqncnHHPHeR292Y_/edit?slide=id.p1) · [Follow the Lahore walkthrough](#judge-demo-on-the-lahore-network)

In the Lahore demo, generate a plan, complete Site C, close the demo road, and replan. Van B switches from **F → A** to **A → F**. The remaining distance increases from **1,784 m** to **2,097 m** while Site C stays completed. No sign-in is needed.

The Lahore District Disaster Management Plan identifies urban flooding as a district hazard and describes the local bodies' role in supplying relief camps. It also lists a stormwater drainage project through Laxmi Chowk, written as Lakshmi Chowk in this project brief. This is a desk-validated prototype for The Big Build's Sustainability & Resilience track. The seeded workflow verifies the routing and stock logic. Field validation is a later step. [DDMA Lahore District Disaster Management Plan 2022, pp. 14–15, 20, 26–27](https://pdma.punjab.gov.pk/system/files/DDMP%20Lahore.pdf)

## Run locally

Use Node.js 26 LTS (26.13.1 or newer in the 26.x line) and npm 12.2.3. The repository pins the tested Node.js version in `.nvmrc`.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, normally http://localhost:5173. The map uses bundled GeoJSON, so no tile server, API key, or backend is needed. It uses WebGL. The keyboard-accessible **Road list** also works when map rendering is unavailable.

```sh
npm test           # Run the Vitest suite once
npm run test:watch # Watch tests during development
npm run build      # Type-check and build static files in dist/
npm run preview    # Serve the production build locally
```

## Verify the production preview

From this project folder in PowerShell, run:

```powershell
npm ci
npm test
npm run build
npm run preview -- --host 127.0.0.1 --strictPort
```

Leave the preview running. Open the exact **Local** URL it prints in a private browser window, normally `http://127.0.0.1:4173/`. Run the Lahore judge demo below. Use the same production preview for these checks:

- **MapLibre** — Confirm that the Lahore roads, site markers, and OpenStreetMap credit appear. After replanning, confirm the red closure marker and dashed segment remain visible and neither van's solid route follows the closed road.
- **Keyboard** — Open **Road list**, select the demo segment, and activate **Close road** using only the keyboard. Confirm the plan goes stale and **Replan** is reachable.
- **Mobile** — Use browser device emulation at about 390 px wide. Confirm the map stacks above the van panel and the page has no horizontal scrolling. Check that road selection and **Replan** remain usable.
- **Print** — After the revised plan, open **Vans → Print driver sheets**. Inspect the preview for two sheets, Van A with B → D and Van B with A → F. Confirm each has its starting location, onboard kits, and quantities per stop. Cancel the dialog when done.

For a fresh public replay, use a new private browser session with the exact deployed URL and repeat the Lahore judge steps.

## Judge demo on the Lahore network

| Step | Expected result |
| --- | --- |
| Select **Lakshmi Chowk, Lahore** and click **Reset → Generate Plan**. | Van A: C → B → D. Van B: F → A. Site E is unserved. Planned distance is **2,325 m**. |
| Click **Complete Site C** in Van A's card. | Van A moves to Site C with **8 kits**. Van B still has **8 kits** at the simulated depot. The remaining distance is **1,784 m**. |
| Open **Road list** and select the first option, **Unnamed road · Demo closure**. Click **Close road**. | A red marker with a halo highlights OSM segment `osm-572134180-4`. The segment is dashed, and delivery completion is disabled until replanning. |
| Click **Replan**. | The summary above the vans says **Van B now visits A before F · +313 m remaining**. Van A keeps B → D, Site C stays completed, and Site E stays unserved. The detailed comparison below shows **1,784 m → 2,097 m**. The header shows a **Plan ready** badge. |
| Click **Reopen road**, then **Replan**. | Van B returns to F → A and the remaining distance returns to **1,784 m**. |
| Reload, then switch to **Test road network** and back. | The Lahore plan, deliveries, and van stock are restored. The test scenario has separate progress. |

To check the road action with a keyboard, tab to **Road list**, press Enter, then tab to **Select a road segment**. Select the first option and tab to **Close road**. Then tab to **Replan** or use Shift+Tab to return to the header.

## Regression demo on the test network

| Step | Expected result |
| --- | --- |
| Click **Reset**, then **Generate Plan**. | Van A serves A → C → E. Van B serves B → D. Five deliveries are planned, F is unserved, and the planned distance is **730 m**. |
| In the Van A card, click **Complete Site A**. | Site A is completed. Van A is now at Site A with **6 kits**. Van B still has **8 kits** at Depot. The remaining distance is **530 m**. |
| Use **Road list** to select **Junction – Site B**, or select the segment on the map. Click **Close road**. | The segment becomes dashed and closed in both directions. The plan is marked out of date and completion controls are disabled. |
| Click **Replan**. | Van A keeps C → E. Van B switches to D → B. F remains unserved. The comparison shows **530 m → 800 m (+270 m)**. Site A stays completed. |
| Click **Reopen road**, then **Replan**. | Van B returns to B → D and remaining distance returns to **530 m**. |
| Open **Requests**. Edit Site F and try entering zero kits, then save a valid quantity and a different priority. | Zero is rejected. A valid change makes the plan stale. **Replan** updates assignments and unserved reasons. |
| Reload, then use **Reset**. | Reload restores local progress. Reset restores both loaded vans, all six pending requests, and open roads. |

### Print, move, and import

1. After the 800 m replan, select **Vans → Print driver sheets**. The print view has a sheet per van with remaining work, its start, onboard stock, ordered stops, kit quantities, and remaining distance. Van A starts at Site A and lists C → E. Van B lists D → B. Use the browser print dialog to print or save a PDF.
2. For a stock rejection, reset and generate the 730 m plan. Open **Requests**, select **Assign Site A manually**, choose **Van B**, and apply. This requires 14 kits and Van B carries 8. The plan stays unchanged.
3. For a successful move, reset, edit **Site A** from 6 kits to **1 kit**, and generate. Assign **Site D** to **Van A**. Van A switches from A → C → E → F to D → A → C → E → F. Van B keeps Site B. The comparison uses the same onboard stock and starting nodes.
4. Open **Requests → Import CSV**, then download the template or paste the example below and select **Preview import**. Change the quantity to zero to see the error on line 2. Restore it to 2, preview again, import, and select **Replan**. Import is atomic and never completes deliveries.

```csv
site_id,label,kits,priority
a,Extra relief request,2,medium
```

Site IDs must match a node in the active network. Open **Sample site IDs** in the import form for IDs in the scenario. Use a unique label, a positive whole kit count, and priority `high`, `medium`, or `low`. Quoted fields, UTF-8 files with a BOM, and both LF and CRLF line endings are supported. The exact solver accepts up to 10 concurrent pending requests, including the seeds.

## Prepare the Lakshmi Chowk demo

The versioned Lahore bundle is already included. To regenerate it, run the importer where OpenStreetMap is reachable or supply an OpenStreetMap API or Overpass JSON snapshot containing way node IDs and node coordinates. A refreshed extract can change site choices, closures, and exact distances. Review the printed demo details and update the regression expectations when accepting a new snapshot.

```sh
npm run prepare:lahore
npm run prepare:lahore -- path/to/snapshot.json
npm run prepare:lahore -- --verify
```

Use either of the first two commands to create `src/scenario/lahore.bundle.json`. The third command replays the same route-change demo from the saved bundle. Preparation prints the exact road segment ID, first delivery, distances, and stop orders. Restart Vite or rebuild once to include a newly generated bundle.

The supplied OpenStreetMap API snapshot was clipped to `74.3208,31.5641,74.3284,31.5703`, ordered west, south, east, north. The bundle has **442 nodes, 498 road segments, and 81 one-way segments**. The converter retains shared OSM node connections, individual segments, and supported one-way directions. It restricts the graph to motor-road classes and skips ways with explicitly restricted access. Bundle metadata records attribution, the source endpoint, license, input hash, and preparation time. The map displays OpenStreetMap credit and labels deliveries, loads, and closures as simulated. [OpenStreetMap API source bounds](https://api.openstreetmap.org/api/0.6/map.json?bbox=74.317,31.56,74.334,31.574) · [OpenStreetMap attribution and license](https://www.openstreetmap.org/copyright)

## Solver and assumptions

- Roads are directed edges with a cost in meters, geometry, and a physical segment ID. Closing a segment removes all its directed edges from routing. The fixture has two directions for each segment. Its coordinates are illustrative and its edge weights define distance.
- Dijkstra finds the shortest usable path between a van's current node and delivery sites, and between delivery sites. Every leg retains its edge IDs for the map.
- The solver explores feasible stop orders within each van's onboard stock. When two partial routes end at the same node and serve the same requests, the longer one can be skipped. The solver combines the shortest orders for disjoint subsets and maximizes high, medium, then low priority counts before minimizing distance. Stable IDs determine remaining ties. Each route ends at its final stop.
- A request is indivisible. Completing the next stop records completion, deducts its kits, moves the van to the delivery node, and removes the traveled leg. Kits stay with their van and there is no replenishment. A stale plan must be revised before another stop can be completed.
- An unserved request is **unreachable** if no van can get there. It has **insufficient onboard stock** if reachable vans each carry too few kits. It is **deferred** if at least one van could serve it individually and the solver chooses a different combination.
- Both sides of the comparison use the same current van positions and stock. The comparison flags changes to stop orders, road paths, unserved reasons, and remaining distance. Each scenario stores its progress separately in localStorage for the current browser and origin.
- Manual reassignment keeps other requests with their assigned vans and reorders the affected van routes as needed. Replan runs the optimizer again using the current scenario.
- The planner models a van at a road node. It uses the fixture weights or rounded geographic segment lengths. The Lahore conversion handles supported way-level directions and access tags. OSM turn-restriction relations, conditional restrictions, traffic, and travel times are outside the demo model.

## Project layout

- `src/dispatch/` contains the domain types, shortest paths, exact solver, and solver tests. The routing code has no React or MapLibre dependency.
- `src/scenario/` contains the Lahore road bundle, synthetic fixture, scenario actions, local persistence, and workflow tests. Both networks use the same `RoadNetwork` shape of nodes, physical segments, and directed edges.
- `src/map/` contains MapLibre layers, the bundled synthetic backdrop, and road controls. `src/ui/` and `src/styles/` contain the dashboard and responsive styles.

## Hosting

The public demo is hosted on Cloudflare Pages. To reproduce the deployment, run `npm ci`, `npm test`, and `npm run build`. Upload the contents of `dist/` to the Cloudflare Pages project, with `index.html` and `assets/` at the root. Run the Lahore judge demo on the published URL in a fresh browser session.

### Optional Firebase Hosting

The checked-in `firebase.json` serves Vite's `dist/` directory. After verifying the app and identifying the authorized project, use an authenticated Firebase CLI to publish only Hosting. Open the URL printed by Firebase in a fresh browser session and rerun the judge loop. [Firebase Hosting quickstart](https://firebase.google.com/docs/hosting/quickstart)

To hand off deployment, provide the Firebase **project ID**, the **Hosting site ID** if it differs from the default site, and authorization to publish to that site's live channel. For CLI deployment, sign in with an identity that has Firebase Hosting Admin and API Keys Viewer on the project. A non-default site also requires configuring its deploy target before using the CLI. [Firebase IAM roles](https://firebase.google.com/docs/projects/iam/roles-predefined-product#hosting) · [Firebase deploy targets](https://firebase.google.com/docs/cli/targets)

```sh
npm test
npm run build
firebase deploy --only hosting --project YOUR_PROJECT_ID
```

## Verification

The production build and Cloudflare Pages demo were verified on 30 November 2026.

| Check | Verified result |
| --- | --- |
| Dispatch, persistence, manual assignment, CSV, OSM conversion, map data, and replan summary | All 26 Vitest cases passed. Coverage includes both bundled demos, removal of closed geometry from the revised route, placement and removal of the closure marker, and the signed replan summary. |
| TypeScript | The project type check passed under TypeScript 7.0.2. |
| Driver-sheet content | Markup check passed for stop order, kit counts, and source credit. Browser print preview is pending. |
| Production build and preview | Passed with Node.js 26.13.1 LTS and npm 12.2.3 using the standard scripts. The preview returned HTTP 200 for the page, application bundle, and MapLibre worker. |
| Production browser verification | The desktop Lahore flow passed in the production preview. The map, scenario controls, and van panel also rendered in a stacked layout at 414 px in Floorp responsive mode. |
| Real Lahore detour | `npm run prepare:lahore -- --verify` passed again. The local replay confirmed 2,325 m → 1,784 m → 2,097 m, Van B's revised order, and avoidance of the closed segment. The source tests confirmed Site C stays completed. |
| Cloudflare Pages and public replay | The live URL returned HTTP 200 over HTTPS. In a fresh browser session, the Lahore map rendered, keyboard road selection worked, and the closure replay changed Van B from F → A to A → F. Site C remained completed and the remaining distance increased from 1,784 m to 2,097 m. |
| Gemini-assisted entry | A future feature that depends on an approved integration. |

Request removal and an interactive site picker remain follow-up work.

# Canon.Projects

The Projects Department's system (قسم المشروعات), formerly Canon.Contractors. It tracks contractor sites, the four payments per site (60 / 80 / 90 / 100%, one cheque each) and epoxy stock. It replaces `Contractors.xlsx`.

- `src/Domain`, `src/Application`, `src/Infrastructure`, `src/Web`: Clean Architecture on .NET 11, EF Core with SQLite, and ASP.NET Core Identity.
- `src/Web/ClientApp`: React 19, Vite, TanStack Router and Query, Tailwind, ui-sdk, Sileo toasts and the Rubik font (served with the app). The .NET host serves it.
- `src/AppHost`, `src/ServiceDefaults`: Aspire. The AppHost runs the app locally and publishes it as Docker Compose files for the server.

## How payments work

Each site has a final invoice (المستخلص النهائي) paid in four stages, in order. A stage moves **Not requested → Requested (cheque awaited) → Paid**. Only the latest stage that has started can be undone.

The amounts come from two papers of the contractor's:

- **60%** is a share of the preliminary estimate (المقايسة الابتدائية), its total *before* tax.
- **80%, 90% and 100%** each bring what was paid up to that percentage of the final invoice's *net*: its total plus 14% VAT, less 1% commercial profits tax.

For example, with an estimate of 289,270 and a final invoice of 340,096 net, the 60% cheque is 173,562 and the 80% cheque is 340,096 × 80% − 173,562 = 98,514. Cheques are rounded down to whole pounds, and the last one takes what is left. A site with no estimate entered takes every stage as a plain share of the final invoice.

A stage's cheque can be requested only once the stage is due:

| Stage | Falls due |
|-------|-----------|
| 60%   | when the executive drawing is done, the site is received and the contractor and the estimate are recorded; the preparation does not wait for it to be paid |
| 80%   | when the site is marked handed over |
| 90%   | two months after the hand-over |
| 100%  | when the day the contract dues were received is recorded |

The air conditioning supplier has two cheques of its own: 90% once the units are supplied and installed, and the remaining 10% at the hand-over. A site handed over before the app kept the day counts its 90% from the 80% cheque, as before.

A site whose next stage is due and not yet requested carries the **Cheque due** alert. The withholding tax rate is in Settings. The in-app guide (the **?** in the header) explains this to users.

## Today: the app's home

The home page lists the day's tasks, worked out from the sites' own facts by `TodayTasks` (`src/Application/Today`): cheques due to request, cheques overdue or awaited, inspections, drawings, preparations and installations to record, hand-overs and contract dues to confirm, missing facts and epoxy stock. Each task says why it is there, and its button opens a short guided flow (`ClientApp/src/features/flows`). A new site needs only its name, engineer and device model (its contractor and estimate are asked for once the drawings are done and the site received, for the 60% cheque); every other fact is asked for when its step comes, from the site's journey (Inspection → Drawings and site receipt → Contractor and estimate → Site preparation → Device and third-party entry → Installation → Final hand-over → Contract dues → Settled). The figures are under Reports.

The site's page opens with a *Now* card (`site-now.tsx`): the one thing to do, why, and the button that does it. Under it are three tabs: Steps (`journey-stepper.tsx`: the current step open, preparation items ticked off with today's date, each step beside the cheques it opens), Money and Documents. History and editing everything at once are in the ⋯ menu.

### The order of the steps

Each step can be recorded only once the one before it is finished (`Site.EnsureStepOrder`):

- **Inspection** (المعاينة): its day; the power cable (with notes on the cable and breaker when it is there) and the earthing cable, each there or not (when either is not, the electricity and earthing letter is offered); a storage place, with the day the device was stored there, or none while it is not; the air conditioning (acceptable, or not, with the reason); and whether structural changes are needed.
- **Drawings and site receipt** (الرسم الهندسي واستلام الموقع): the preliminary and executive drawings, ticked without a day, and the client's approval from the General Administration of Radiology or the facility (الجهة), with its day: one is enough, and both can be recorded. Last comes the day the site was received, which the 60% cheque and the preparation wait for. The step says which of these it is waiting for.
- **Contractor and estimate** (المقاول والمقايسة): the contractor, and the day the preliminary estimate was submitted and its amount. The 60% cheque and the preparation wait for these; the numbers of the contract and the estimate are asked for here too, but are optional.
- **Site preparation** (تجهيز الموقع): the start of the works; lead glass (and its value), epoxy, electricity, the earthing certificate, keys and air conditioning, each with its day; and the desk, which is optional, with a note. Epoxy from our stores offers its store issue request (طلب صرف بضاعة) to print as soon as the quantity is in. The air conditioning is left out when the inspection accepted what is there and the site has no supplier. Its supplier is named here, and its value can be entered as soon as it is known; it is asked for once the units are installed, when its first cheque falls due. Last comes the day the whole site was finished, once every other item is in.
- **Device and third-party entry** (دخول الجهاز و3rd party): the day the device entered, and the site's third-party items: the usual ones (ECG, UPS, Injector, Vitrea) or any other typed by name. An item has no day and nothing waits for it; the step is finished once the device is in.
- **Installation** (التركيب): model, serial number and warranty period. The training and leakage certificates are optional.
- **Final hand-over** (التسليم النهائي): one day, on which the device was installed and operating and the site handed over. The contractor's 80% and the air conditioning's 10% fall due on it, and the two-month wait for the 90% and the warranty start from it. Today then asks for the final invoice. Sites that recorded the two days separately before keep both. A site handed over without a day counts its warranty from the installation.

Sites that already had a cheque, or were installed or handed over, when these steps were added (or when they are imported from the workbook) are exempt from the steps before the installation (`Site.PreparationWaived`).

## Learning the app, and installing it

- The first time someone signs in, a short tour explains Today, the guided steps, the site journey and the work rules, and ends on their own day. The Guide page shows it again.
- After an update, "What's new" lists the changes once. To announce a change, add a release at the top of `ClientApp/src/features/onboarding/releases.ts`.
- The app installs to the home screen (`public/manifest.webmanifest`, `public/sw.js`). On an iPhone, Today and the More menu show Safari's steps (Share, then Add to Home Screen). The service worker keeps nothing offline, so figures are always fresh.
- A device model fills in its usual cable, breaker and warranty, learned from the other sites with that model (`features/sites/device-profile.ts`), else from the models in `features/print/site-documents.ts`.

## Run

```bash
dotnet run --project src/Web
```

The SPA proxy starts Vite on http://localhost:5173, and the API listens on http://localhost:5100.

Or, with the Aspire dashboard (logs, traces and metrics):

```bash
aspire run   # from src/AppHost
```

On first start the app:

1. creates `src/Web/App_Data/projects.db` and applies the migrations;
2. creates the first administrator, `admin` unless `Seed:AdminUserName` names another (`Seed:AdminDisplayName` sets the name the app shows). In Development the password comes from `Seed:AdminPassword` in `appsettings.Development.json`. Elsewhere it comes from the `Seed__AdminPassword` environment variable, or is generated and printed once in the log. The first sign-in asks for a new password;
3. imports the workbook named in `Seed:ImportFile` (`Contractors.xlsx` in the repository root, which git ignores), but only if the database has no sites yet.

Neither the workbook nor the database (`App_Data`) is in the repository.

## Import again

```bash
dotnet run --project src/Web -- import ../../Contractors.xlsx --replace
```

`import` must be the first argument. `--replace` deletes all sites, contractors and engineers, then imports the file again.

## Roles

| Role   | Can |
|--------|-----|
| Admin  | Everything, including users, settings and deleting |
| Editor | Add and edit sites, payments and epoxy receipts |
| Viewer | Read only |

An Editor or Viewer account can be tied to an engineer (Settings → Users → *Sites it sees*). It then sees and works on only that engineer's sites, adds new sites to that engineer, and does not see contractors, epoxy or settings. Its role still decides whether it can edit.

## After changing the API

```bash
dotnet build src/Web                         # regenerates wwwroot/openapi/v1.json
cd src/Web/ClientApp && npm run generate-api # regenerates src/web-api-client.ts
```

## Database changes

```bash
dotnet ef migrations add <Name> --project src/Infrastructure --startup-project src/Web --output-dir Data/Migrations
```

## Deploy

The app runs on the same server as Chillax, at https://projects.chillax.site, in its own folder and Compose project (`canon-projects`). Chillax's Caddy, which owns ports 80/443, ends TLS and proxies to `projects-web:8080` over its Docker network.

- **Build image** (`.github/workflows/docker-build.yml`) runs on every push to `main`. It builds `src/Web/Dockerfile` (the React client and the .NET app in one image) and pushes `ghcr.io/achmstein/canon-projects:latest`.
- **Deploy to Server** (`.github/workflows/deploy.yml`) is started by hand from the Actions tab. It runs `aspire publish` on `src/AppHost`, adds `deploy/docker-compose.proxy.yml`, copies the result to the server, pulls the image, copies the database to `backups/` in the deploy folder, and starts the new version. It then checks `/health` from inside Caddy's container.

The database and the sign-in keys live in the `canon-projects_projects-data` Docker volume and survive redeploys.

### One-time setup

1. **Repository secrets** (Settings → Secrets and variables → Actions):

   | Secret | Value |
   |--------|-------|
   | `SERVER_HOST`, `SERVER_USER`, `SERVER_SSH_KEY` | the same as Chillax's |
   | `PROJECTS_DEPLOY_PATH` | a folder of its own on the server, e.g. `/opt/canon-projects`. Never Chillax's folder; the workflow refuses it. |
   | `PROJECTS_ADMIN_PASSWORD` | the first `admin` password, at least 8 characters with a digit, used only when the database is created. The first sign-in asks for a new one. |
   | `GHCR_TOKEN` *(optional)* | a token with `read:packages`. Without it, the run's own token pulls the image. |

2. **DNS:** add an `A` record for `projects.chillax.site` pointing to the server.

3. **Caddy:** add this site to Chillax's `deploy/Caddyfile` and deploy Chillax once:

   ```caddyfile
   projects.chillax.site {
   	reverse_proxy projects-web:8080
   }
   ```

4. Run **Build image**, then **Deploy to Server**.

5. **Import the workbook once,** on the server, from the deploy folder:

   ```bash
   docker compose -p canon-projects cp Contractors.xlsx projects-web:/app/App_Data/Contractors.xlsx
   docker compose -p canon-projects exec projects-web dotnet Canon.Projects.Web.dll import /app/App_Data/Contractors.xlsx
   ```

   Add `--replace` to the second command to discard what is already there.

### Moving from the old name (canon-contractors)

The app used to be called Canon.Contractors. Its image, Compose project, service, volume, web address and secrets were renamed, so a deploy under the new name starts a second, empty app beside the old one. The old app and its data are untouched until the last step. Do this once:

1. **Secrets:** add `PROJECTS_DEPLOY_PATH` (a new folder, e.g. `/opt/canon-projects`) and `PROJECTS_ADMIN_PASSWORD`. The `CONTRACTORS_…` secrets are no longer read.
2. **DNS and Caddy:** add the `projects.chillax.site` record and Caddy site as in the one-time setup above. Keep the old Caddy site for now.
3. Run **Build image**, then **Deploy to Server**. The new app comes up with an empty database.
4. **Copy the data across,** on the server. Both apps are stopped while the files are copied, and the database file takes its new name:

   ```bash
   docker compose -p canon-contractors stop
   docker compose -p canon-projects stop
   docker run --rm \
     -v canon-contractors_contractors-data:/from:ro \
     -v canon-projects_projects-data:/to \
     alpine sh -c 'rm -rf /to/* && cp -a /from/. /to/ && cd /to && for f in contractors.db*; do mv "$f" "projects${f#contractors}"; done && ls -la /to'
   docker compose -p canon-projects start
   ```

   The listing must show `projects.db`. Everyone signs in again, with the passwords they already have.
5. **Check** https://projects.chillax.site: the sites and payments are all there.
6. **Retire the old app,** only after the check. In Caddy, replace the old site with a redirect:

   ```caddyfile
   contractors.chillax.site {
   	redir https://projects.chillax.site{uri} permanent
   }
   ```

   Then, from the old deploy folder, `docker compose -p canon-contractors down`. Keep the `canon-contractors_contractors-data` volume as a backup until you are sure, then remove it with `docker volume rm`.

The GitHub repository can be renamed in its Settings (GitHub redirects the old address); afterwards run `git remote set-url origin <new address>` in each clone.

### Build the image locally

```bash
docker build -f src/Web/Dockerfile -t canon-projects .
docker run -p 8080:8080 -e Seed__AdminPassword=<password> -v canon-projects-data:/app/App_Data canon-projects
```

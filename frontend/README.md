# Campus Code frontend

The React 18 app uses Vite and React Router. Follow the [local setup guide](../README.md#local-development) to start the Express API first.

Run these commands from `frontend/`.

| Command | Result |
| --- | --- |
| `npm ci` | Install dependencies from the lockfile |
| `npm run dev` | Start Vite on port 5173 by default |
| `npm run build` | Create the production site in `dist/` |
| `npm run preview` | Serve the latest local build |

[The API client](src/lib/api.js) defaults to `http://localhost:5000/api`. To change it, set `VITE_API_URL` in `frontend/.env.local` to the complete API base including `/api`. Restart Vite or rebuild after changes. Keep private keys in the backend. Vite exposes client settings in the browser bundle.

For a separate frontend origin, add it to `FRONTEND_URL` on the API server. This also applies to the local preview server. On Vercel, deploy from `frontend/` and keep [the route rewrites](vercel.json) so direct links to student profiles work.

## Logos and page previews

| Asset | Where to use it |
| --- | --- |
| [Full wordmark](public/campus-code-logo.png) | The [navigation bar](src/components/Navbar.jsx) and repository README. Preserve its aspect ratio. The website uses a white version via [dark theme CSS](src/styles/global.css). |
| [Square mark](public/apple-touch-icon.png) | Home screen icon. Keep the compact C and blue dot for small spaces. |
| [16 px](public/favicon-16x16.png), [32 px](public/favicon-32x32.png) and [ICO](public/favicon.ico) | Browser tabs. Check the icon links in [index.html](index.html). |

The animated introduction uses [separate letter assets](public/splash_elements/). Replacing the navigation logo alone leaves that animation unchanged.

Before publishing a branding update, check both themes, a narrow phone viewport and the tab icon. Confirm that the README still displays the same wordmark as the homepage and that the page description names all five platforms.

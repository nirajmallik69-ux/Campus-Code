# Contributing to Campus Code

Thanks for helping improve Campus Code. A small fix, a clear bug report or a correction to the docs is a good place to start.

> [!NOTE]
> Campus Code reads public coding profiles from five platforms. Their data can change between syncs. See the [disclaimer](#disclaimer) for details.

## Getting set up

- Install Node.js 20 or later and npm. Use a separate MongoDB database for development.
- Fork the repository, clone your fork and follow the [development guide](../docs/DEVELOPMENT.md) to configure the API.
- From the repository root, start each service in its own terminal.

```sh
# Terminal 1
cd backend
npm ci
npm run dev
```

```sh
# Terminal 2
cd frontend
npm ci
npm run dev
```

Open [Campus Code](http://localhost:5173) and check the [API health endpoint](http://localhost:5000/api/health).

## Making a change

1. **Create a branch.** Start from the latest `main` and use a short name like `fix/year-filter`.
2. **Keep it focused.** Address one issue per pull request.
3. **Match the surrounding code.** Keep unrelated formatting changes out of the diff.
4. **Check the layout.** For interface changes, try both themes on desktop and mobile.
5. **Measure performance changes.** Compare the same action before and after the change using the same data and device.
6. **Test the affected feature.** For frontend changes, run `npm run build` from `frontend/`. For ranking changes, compare sample results against the [scoring guide](../docs/SCORING.md).
7. **Open a pull request.** Link the issue, describe your checks and include before and after screenshots for visual changes.

Keep commit messages short and specific. For example, `Keep the year filter when changing pages` tells reviewers which behavior changed.

## Reporting bugs

Open an [issue](https://github.com/nirajmallik69-ux/Campus-Code/issues) and include the following details.

- Your device, operating system, browser version and the affected page
- Steps to reproduce the issue, the expected result and what happened
- The platform, filters and last sync time if a score or rank looks wrong
- A screenshot, recording or relevant console message with private information removed

For example, a CodeChef profile rated 1100 with 19 solves should earn 4 points. Include the observed score and whether a sync has completed.

Remove names, SIC IDs, email addresses, phone numbers, sign-in codes and tokens from public examples. Use fictional profiles for screenshots.

## Third-party services and content

- Keep API keys, tokens, cookies and credentials out of commits and reports.
- Respect platform terms and rate limits. Test integrations with small sample responses.
- Check how your change handles missing fields and temporary service outages.

## Licensing

Contributions use the [GNU General Public License v3.0](../LICENSE). Preserve existing copyright notices, credit the original authors and confirm that any code you bring in has a compatible license.

## LLM usage

**Direct pushes by AI agents are not allowed.** You may use AI tools to draft code, tests or documentation. Review the full diff, run the relevant checks and push the changes to your branch yourself. Open a pull request and explain what changed and which checks you ran.

You are responsible for every change you submit. Mention any checks you could not run. Keep student records and credentials out of prompts.

## How we write comments in the code

We use `//` in JavaScript and TypeScript. Tell us why the rule exists.

```js
// For CodeChef ratings of 700–1599, Campus Code counts complete groups of four solves.
const points = Math.floor(solved / 4);
```

We skip `/* ... */` and `/** ... */`. If you need a grand opening and a closing ceremony to explain division by four, the comment might be getting a little carried away. 😁

Using an LLM? You have to tell it the `//` rule too. Left unsupervised, it’ll thank you for the feedback and write a three-line apology inside `/** ... */`.

```js
/**
 * This line divides the number of solved problems by four
 * and then rounds the result down to the nearest integer.
 */
const points = Math.floor(solved / 4);
```

## Disclaimer

Campus Code is independent of LeetCode, Codeforces, HackerRank, CodeChef, GeeksforGeeks and every other third-party service it connects to. We have no affiliation with these providers, and none of them sponsors or endorses Campus Code.

Campus Code displays the most recently synced data. A coding platform may change its profile format or delay an update, so scores can differ from the source temporarily. Check the original profile when investigating a discrepancy.

Third-party names and logos belong to their respective owners. See the [license](../LICENSE) for warranty terms.

---

Thanks for contributing to Campus Code!

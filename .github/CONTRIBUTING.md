# Contributing to Campus Code

## Getting set up

Fork the repository, clone your fork and follow the [development guide](../docs/DEVELOPMENT.md). Use a development database and sample accounts. Keep credentials and local configuration out of commits.

## Making a change

1. Create a branch from the latest `main` and keep the change focused on one issue.
2. Run the affected feature locally. For frontend changes, run `npm run build` from `frontend/` and check both themes on desktop and mobile.
3. For a scoring change, include a sample input, expected points and actual result. Check the [scoring guide](../docs/SCORING.md) and update it if the rules change.
4. Open a pull request with the reason for the change, steps to verify it and any related issue. Include before and after screenshots for visible changes.

## Reporting bugs

[Open an issue](https://github.com/nirajmallik69-ux/Campus-Code/issues/new) with the page, browser, device and steps to reproduce the problem. Describe what happened and what you expected.

For example, a CodeChef profile rated 1100 with 19 solves should earn 4 points. Include the observed score and whether a sync has completed.

Remove names, SIC IDs, email addresses, phone numbers, sign-in codes and tokens from public examples. Use fictional profiles for screenshots.

## Third-party services and content

Use public profile data and respect each platform’s terms and rate limits. Test integrations with small sample responses. Credit third-party code and assets and check that their licenses permit the proposed use.

## AI-assisted contributions

Review generated changes, remove unrelated edits and test the result. Explain any checks you could not run.

## Code comments

Use `//` in JavaScript and TypeScript. Explain decisions that a reader cannot infer from the code, such as a platform-specific scoring exception. Follow the surrounding style in JSX and CSS.

## Licensing

Contributions are submitted under the [GNU General Public License v3.0](../LICENSE). Preserve copyright notices and attribution when modifying existing files.

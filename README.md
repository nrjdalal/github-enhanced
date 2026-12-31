# GitHub Enhanced

Flash-free tweaks for github.com, as a browser extension. Every tweak lands as the page parses, before its first paint, so nothing flashes or shifts.

## Tweaks

### Dashboard sidebar

Home and Feed side by side, then two sections above "Top repositories": Pull Requests, linking to your open pull requests in your chosen repos (their Authored by me list), or to all their pull requests when you are signed out, and All Repositories, linking to your chosen users' and orgs' repositories. The same two sections sit above "Top repositories" in the menu the ☰ button opens on every page. Pull Requests also sits at the bottom of a repo's pull request sidebar when you are signed in, without its title and with the repo you are in among its rows. A click on the avatar at the top of the dashboard's left sidebar opens your repositories. The parts GitHub loads after the page (the Copilot box, Pull requests and Issues, "Top repositories" and the changelog) show as they were on your last visit at first paint, under a thin blue line across the top; when GitHub's own arrive, rows that moved slide to their place, new rows fade in, gone rows fade out, and the line runs to the right edge and fades.

<img src="assets/dashboard.png" alt="Dashboard sidebar with Home and Feed side by side, three repos under Pull Requests and a user and an org under All Repositories" width="330">

### Navbar

The GitHub mark becomes a home button styled like the menu button.

<img src="assets/navbar.png" alt="Navbar with the menu button and a home button side by side" width="440">

### Switch owner

A repo's owner in the header gets a ▾, as GitHub gives the repo, for a jump to another owner. Its menu lists the owners you pinned, the ones in `sidebar.allRepositories`, then the 7 users and orgs whose repos or profile you visited last. A row opens that owner's repository you visited last, other than the one you are in and the hidden ones, or the owner's page when there is none. With nothing pinned, you come first. It is hidden on a window under 544 px wide, where the row has little room.

<img src="assets/switch-owner.png" alt="The menu beside a repo's owner, light and dark: two pinned owners, a line, and the owners visited last" width="680">

### Switch repository

GitHub's own menu beside a repo's name shows up to 10 repositories: the 3 of this owner you visited last, a line, then the first ones from A to Z, the repo you are in among them unless you hid it. A to Z covers the repositories GitHub loads into the menu, which may not be all of them; a search finds the rest. The eye at the end of a row, which shows on the row under the mouse or the arrow keys and always on a touch screen, hides that repository: it moves into Hidden, a group at the bottom that stays closed until you click it, where the eye shows it again. A search finds hidden repositories too, under Hidden. From the keyboard, the arrow keys go through the rows as they read, Tab goes from a row to its eye, and Enter on Hidden opens it.

<img src="assets/switch-repository.png" alt="The Switch repository menu, light and dark: the two repositories visited last, a line, two more from A to Z, an eye on the row in use, and the closed Hidden group" width="680">

### Repo tabs

Off until you list tabs in `repository.tabs`. The tabs you list stay in the bar, in your order; the rest move under More at every width. Here `repository.tabs` is `["code", "actions", "issues", "pull-requests"]`.

![Repo tab bar with Code, Actions, Issues and Pull requests, and More on the right](assets/repo-tabs.png)

### Pull requests page

The "All pull requests" heading becomes four icon tabs with GitHub-style tooltips: Pull requests, Authored by me (your open pull requests), Merged by me (your pull requests that were merged) and Review • 5/5 (open pull requests labelled `Review • 5/5`). Merged by me and Review • 5/5 also join the page's sidebar under Authored by me. They read your username from the page, so they show only when you are signed in. A repo's pull request lists open sorted by last update, so a pull request with a new comment or push comes first; a search that names its own `sort:` keeps it.

<img src="assets/pull-requests.png" alt="Pull requests page with three icon tabs, the Merged by me tooltip, and Merged by me in the sidebar" width="660">

### Copy a run's URL

An Actions run or job page gets a copy button after its title's number, which copies the page's URL and shows a check for two seconds.

### Recent pushes

The "had recent pushes" banner with its Compare & pull request button shows only for a branch you would merge into another one. It stays hidden for canary, dev, develop, main, master, prod, production and staging.

### Dates

A time under 8 days old shows how long ago it was, such as "just now", "3 minutes ago", "5 hours ago", "2 days ago" or "1 week ago". An older one shows its date and time in your time zone, such as "01 Dec 25, 17:30". In a repository's file list times are also colored by age: orange when new, fading to gray over about three weeks, and dimmed after 4 and 12 months. The colors are those of [Refined GitHub](https://github.com/refined-github/refined-github) ([credits](CREDITS.md)). Hovering shows the date and time. Durations, such as a workflow run's "3m 20s", stay as they are.

<img src="assets/dates.png" alt="Commit list where the newest commits read relative and older ones show a date and time, such as 18 Dec 26, 15:22" width="640">

### Commit types

In a repo's commit list, a pull request's Commits tab, pull request lists and a pull request's own heading, a title that starts with a [Conventional Commits](https://www.conventionalcommits.org) type shows the type as a colored label and its scope as a gray outline: `fix(scripts): clean records` reads as **fix** (scripts) clean records. The types are build, chore, ci, docs, feat, fix, perf, refactor, revert, style and test; a `!` for a breaking change stays on the label. A title that starts with a ticket key, such as `PLAT-2660: allow next-day viewings`, shows the key as a gray outline the same way. Labels are in place from the first paint, so titles do not shift when the page finishes loading. Any other title is left as it is.

<img src="assets/commit-types.png" alt="Commit list with ci, fix, refactor, feat and build labels and gray scope outlines before each title" width="830">

### Pull request sidebar

A box with nothing in it shows only its title: "No reviews", "No one assigned", "None yet" and "No milestone" are hidden, and so is Development's "Successfully merging this pull request may close these issues." while no issue is linked. Its gear still opens the box to fill it.

<img src="assets/pr-sidebar.png" alt="A pull request's sidebar before, with an empty line under Reviewers, Assignees, Labels, Projects and Milestone, and after, with only their titles" width="680">

### Squash and merge title

Squash and merge fills its commit title with the pull request's title and number, as GitHub already does for a pull request of two or more commits; for one commit, GitHub would use that commit's message. Edit it before you confirm and your edit stays.

<img src="assets/squash-title.png" alt="Squash and merge form with the commit message set to the pull request title and number" width="560">

### Tab to indent

In any text box, such as a comment, an issue or a pull request description, Tab indents the line, or every selected line, by 2 spaces, and Shift+Tab takes 2 spaces off. Undo reverts an indent in one step. Press Esc first and Tab leaves the box as before, so keyboard navigation still works.

<img src="assets/tab-indent.png" alt="A comment box with a nested list, its third item indented with Tab" width="680">

### Fold a file from its header

On a pull request's Files changed tab, a click on any empty part of a file's header bar folds or opens that file, as the arrow at its left does. Buttons and links in the bar, the file name included, work as before.

<img src="assets/fold-file.png" alt="Files changed with the first file folded to its header bar and the second file open" width="680">

### Mark many files as viewed

Click Viewed on one file, then shift-click Viewed on another: every file between them gets the same mark and folds. A shift-click on a viewed file unmarks the range; a plain click works as before.

<img src="assets/viewed-range.png" alt="Files changed with four files marked Viewed and folded after one click and one shift-click" width="680">

## Install

1. Clone or download this repo.
2. Open `chrome://extensions`, turn on **Developer mode** and click **Load unpacked**.
3. Pick the repo's folder.

It works in Chrome and other Chromium browsers, such as Helium, Arc, Brave and Edge.

## Settings

Click the extension's toolbar button, or its **Options**, to edit its config, one JSON object; `//` comments are allowed and kept. An empty config starts with commented-out examples. Open github.com tabs update as soon as you save.

Or write it to `config.jsonc` in the extension's folder, which git ignores: with **Developer mode** on, the extension reloads, takes the file as its config and shows it under Options. It takes the file again only once its text changes, so edits saved under Options stay until then.

<img src="assets/settings.png" alt="Settings with the config as JSON: sidebar and repository" width="512">

```json
{
  "sidebar": {
    "pullRequests": ["nrjdalal/zerostarter", { "vercel/next.js": "Next.js" }],
    "allRepositories": ["octocat", { "github": "GitHub" }]
  },
  "repository": {
    "tabs": ["code", "actions", "issues", "pull-requests"]
  },
  "tickets": {
    "PROJ": "https://linear.app/your-team/issue/{key}",
    "GH": "https://github.com/owner/repo/issues/{n}"
  }
}
```

- `sidebar.pullRequests` lists `owner/repo`, in order; each links to your open pull requests there (Authored by me), or to all its pull requests when you are signed out, and shows as the repo's name, or as the label you give it with `{ "owner/repo": "Label" }`.
- `sidebar.allRepositories` lists users and orgs, in order, and pins them in the owner menu too; each links to its repositories and shows as its name, or as the label you give it with `{ "name": "Label" }`. Whether a name is an org is learned once, from whether its `github.com/orgs/<name>` page exists, and kept in github.com's localStorage.
- `tickets` maps a ticket key's project to the URL its outline links to, `{key}` standing for the whole key (`PROJ-123`) and `{n}` for its number. A key in a title's scope (`fix(proj-123): …`) or at its start (`PROJ-123: …`) shows uppercased either way, and links, in a new tab, once its project is listed.
- `repository.tabs` lists the repo tabs kept in the bar, in order, by their ids: `code`, `issues`, `pull-requests`, `agents`, `discussions`, `actions`, `projects`, `wiki`, `security-and-quality`, `insights`, `settings`. Leave it out to keep GitHub's own tab bar.

The config syncs through your browser profile. Avatars are kept in github.com's localStorage and refreshed after each dashboard load, so from the second visit on they paint with the page. The dashboard's last-visit copy is kept there too, as the page showed it when you left, tagged with your username: a copy saved by another account, or older than a week, is never shown. So are the names of the last 20 owners you visited, for the owner menu, and of the repositories you visited last, 10 for an owner and 200 in all, for both menus, and they stay after you sign out. A repository that is gone or has a new name leaves that list once you click it in a menu. The repositories you hide in the Switch repository menu are kept there as well, for every tab of this browser, and are not part of the config.

## Updates

With **Developer mode** on, the extension reloads itself once its folder changes, so `git pull` is all an update takes; the next github.com page load picks it up.

## License

MIT

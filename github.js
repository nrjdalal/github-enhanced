// Keeps a repo's tabs listed in repository.tabs in the bar, in that order, moving the rest under More; puts Home and Feed side by side, opens the signed-in account's repositories on a click on the sidebar's account avatar and adds Pull Requests (each repo in sidebar.pullRequests, linking to its Authored by me list, or to its pull requests when signed out) and All Repositories (each user or org in sidebar.allRepositories, linking to its repositories, an org found by whether its /orgs page exists) above "Top repositories" on the dashboard and in the ☰ menu, in static markup with avatars kept in localStorage, so they render at first paint, shows the Copilot box, Pull requests and Issues, Top repositories and the changelog from the last visit until GitHub's own load, then animates rows that moved, came or went under a blue progress line, swaps a repo's "All pull requests" heading for Pull requests, Authored by me, Merged by me and Review • 5/5 icon tabs, adding Merged by me and Review • 5/5 to its sidebar too, with the Pull Requests repos at its bottom, opens a repo's pull request lists sorted by last update unless the search names a sort, adds a copy URL button after an Actions run's title, puts a ▾ beside a repo's owner in the header whose menu links the pinned owners and the 7 visited last, each to its repository visited last, cuts GitHub's Switch repository menu to 10 rows, up to 3 visited last, then A to Z, and moves each repository hidden there into a closed Hidden group, hides the recent pushes banner for a base branch such as main, staging or canary, shows every relative time under 8 days old as minutes, hours, days or 1 week ago and an older one as its date and time, coloring by age those in a repo's file list, shows a commit or pull request title's Conventional Commits type as a colored label and its scope, or a leading ticket key, as an outline (a ticket key uppercased, and a link when tickets names its project) in commit lists, pull request lists and on a pull request, and on a pull request hides each sidebar box's "None yet" style line, keeping its title, fills Squash and merge's commit title with the pull request's title and number, indents a text box's line or selected lines on Tab and outdents them on Shift+Tab until Esc, folds or opens a changed file when its header bar is clicked anywhere but a button or link, and gives every file between the last Viewed click and a shift-clicked Viewed the same mark.
;(() => {
  const sortedUrl = (href) => {
    const url = new URL(href, location.href)
    const [, owner, repo, page, login, extra] = url.pathname.split("/")
    if (url.origin !== location.origin || !repo || page !== "pulls" || extra !== undefined || (login && url.searchParams.has("q"))) return null
    const q = url.searchParams.get("q") ?? (login ? `is:pr is:open author:${login}` : "is:pr is:open")
    if (/(^|\s)sort:/.test(q)) return null
    url.pathname = `/${owner}/${repo}/pulls`
    url.searchParams.set("q", `${q} sort:updated-desc`)
    return url.href
  }
  const start = sortedUrl(location.href)
  if (start) return location.replace(start)
  addEventListener(
    "click",
    (event) => {
      const a = event.target.closest?.("a[href]")
      const url = a && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && a.target !== "_blank" && sortedUrl(a.href)
      if (!url) return
      event.preventDefault()
      event.stopImmediatePropagation()
      location.assign(url)
    },
    true,
  )
  document.addEventListener("click", (event) => {
    const path = event.composedPath().filter((node) => node instanceof Element)
    const header = path.find((node) => node.matches("[class*='diff-file-header']"))
    if (!header || event.button !== 0 || path.some((node) => node.matches("a, button, input, label, select, summary, textarea, [role='button'], [role='checkbox']")) || getSelection().toString()) return
    const label = (button) => (button.getAttribute("aria-label") ?? document.getElementById(button.getAttribute("aria-labelledby"))?.textContent ?? "").trim()
    ;[...header.querySelectorAll("button")].find((button) => /^(Collapse|Expand) file$/.test(label(button)))?.click()
  })
  const escaped = new WeakSet()
  document.addEventListener(
    "keydown",
    (event) => {
      const box = event.target
      if (!(box instanceof HTMLTextAreaElement)) return
      if (event.key === "Escape") return escaped.add(box)
      if (event.key !== "Tab" || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || escaped.has(box) || box.getAttribute("aria-expanded") === "true") return
      event.preventDefault()
      const { selectionStart, selectionEnd, value } = box
      const start = value.lastIndexOf("\n", selectionStart - 1) + 1
      const newline = value.indexOf("\n", selectionEnd - (selectionEnd > selectionStart && value[selectionEnd - 1] === "\n" ? 1 : 0))
      const end = newline < 0 ? value.length : newline
      const lines = value.slice(start, end).split("\n")
      const changed = lines.map((line) => (event.shiftKey ? line.replace(/^ {1,2}/, "") : `  ${line}`))
      const first = changed[0].length - lines[0].length
      const total = changed.join("\n").length - (end - start)
      if (!total) return
      box.setSelectionRange(start, end)
      document.execCommand("insertText", false, changed.join("\n"))
      box.setSelectionRange(selectionStart === start && selectionEnd > selectionStart ? start : Math.max(start, selectionStart + first), Math.max(start, selectionEnd + total))
    },
    true,
  )
  document.addEventListener("input", (event) => escaped.delete(event.target), true)
  document.addEventListener("focusout", (event) => escaped.delete(event.target), true)

  const VIEWED = "[class*='diff-file-header'] button:is([aria-label='Viewed'], [aria-label='Not Viewed'])"
  let lastViewed = -1
  document.addEventListener(
    "click",
    (event) => {
      const button = event.composedPath().find((node) => node instanceof Element && node.matches(VIEWED))
      if (!button) return
      const buttons = [...document.querySelectorAll(VIEWED)]
      const index = buttons.indexOf(button)
      if (event.shiftKey && lastViewed >= 0 && lastViewed !== index) {
        getSelection().removeAllRanges()
        const viewed = button.getAttribute("aria-pressed") !== "true"
        const range = buttons.slice(Math.min(lastViewed, index), Math.max(lastViewed, index) + 1)
        for (const other of range) if (other !== button && (other.getAttribute("aria-pressed") === "true") !== viewed) other.click()
      }
      lastViewed = index
    },
    true,
  )
  const ICONS = {
    check: '<path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"></path>',
    copy: '<path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"></path><path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"></path>',
    eye: '<path d="M8 2c1.981 0 3.671.992 4.933 2.078 1.27 1.091 2.187 2.345 2.637 3.023a1.62 1.62 0 0 1 0 1.798c-.45.678-1.367 1.932-2.637 3.023C11.67 13.008 9.981 14 8 14c-1.981 0-3.671-.992-4.933-2.078C1.797 10.83.88 9.576.43 8.898a1.62 1.62 0 0 1 0-1.798c.45-.677 1.367-1.931 2.637-3.022C4.33 2.992 6.019 2 8 2ZM1.679 7.932a.12.12 0 0 0 0 .136c.411.622 1.241 1.75 2.366 2.717C5.176 11.758 6.527 12.5 8 12.5c1.473 0 2.825-.742 3.955-1.715 1.124-.967 1.954-2.096 2.366-2.717a.12.12 0 0 0 0-.136c-.412-.621-1.242-1.75-2.366-2.717C10.824 4.242 9.473 3.5 8 3.5c-1.473 0-2.825.742-3.955 1.715-1.124.967-1.954 2.096-2.366 2.717ZM8 10a2 2 0 1 1-.001-3.999A2 2 0 0 1 8 10Z"/>',
    "eye-closed": '<path d="M.143 2.31a.75.75 0 0 1 1.047-.167l14.5 10.5a.75.75 0 1 1-.88 1.214l-2.248-1.628C11.346 13.19 9.792 14 8 14c-1.981 0-3.67-.992-4.933-2.078C1.797 10.832.88 9.577.43 8.9a1.619 1.619 0 0 1 0-1.797c.353-.533.995-1.42 1.868-2.305L.31 3.357A.75.75 0 0 1 .143 2.31Zm1.536 5.622A.12.12 0 0 0 1.657 8c0 .021.006.045.022.068.412.621 1.242 1.75 2.366 2.717C5.175 11.758 6.527 12.5 8 12.5c1.195 0 2.31-.488 3.29-1.191L9.063 9.695A2 2 0 0 1 6.058 7.52L3.529 5.688a14.207 14.207 0 0 0-1.85 2.244ZM8 3.5c-.516 0-1.017.09-1.499.251a.75.75 0 1 1-.473-1.423A6.207 6.207 0 0 1 8 2c1.981 0 3.67.992 4.933 2.078 1.27 1.091 2.187 2.345 2.637 3.023a1.62 1.62 0 0 1 0 1.798c-.11.166-.248.365-.41.587a.75.75 0 1 1-1.21-.887c.148-.201.272-.382.371-.53a.119.119 0 0 0 0-.137c-.412-.621-1.242-1.75-2.366-2.717C10.825 4.242 9.473 3.5 8 3.5Z"/>',
    "git-merge": '<path d="M5.45 5.154A4.25 4.25 0 0 0 9.25 7.5h1.378a2.251 2.251 0 1 1 0 1.5H9.25A5.734 5.734 0 0 1 5 7.123v3.505a2.25 2.25 0 1 1-1.5 0V5.372a2.25 2.25 0 1 1 1.95-.218ZM4.25 13.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm8.5-4.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5ZM5 3.25a.75.75 0 1 0 0 .005V3.25Z"/>',
    inbox: '<path d="M2.8 2.06A1.75 1.75 0 0 1 4.41 1h7.18c.7 0 1.333.417 1.61 1.06l2.74 6.395c.04.093.06.194.06.295v4.5A1.75 1.75 0 0 1 14.25 15H1.75A1.75 1.75 0 0 1 0 13.25v-4.5c0-.101.02-.202.06-.295Zm1.61.44a.25.25 0 0 0-.23.152L1.887 8H4.75a.75.75 0 0 1 .6.3L6.625 10h2.75l1.275-1.7a.75.75 0 0 1 .6-.3h2.863L11.82 2.652a.25.25 0 0 0-.23-.152Zm10.09 7h-2.875l-1.275 1.7a.75.75 0 0 1-.6.3h-3.5a.75.75 0 0 1-.6-.3L4.375 9.5H1.5v3.75c0 .138.112.25.25.25h12.5a.25.25 0 0 0 .25-.25Z"/>',
    repo: '<path d="M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z"/>',
    "repo-forked": '<path d="M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75v-.878a2.25 2.25 0 1 1 1.5 0v.878a2.25 2.25 0 0 1-2.25 2.25h-1.5v2.128a2.251 2.251 0 1 1-1.5 0V8.5h-1.5A2.25 2.25 0 0 1 3.5 6.25v-.878a2.25 2.25 0 1 1 1.5 0ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Zm6.75.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm-3 8.75a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z"/>',
    "repo-locked": '<path d="M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0V1.5h-8a1 1 0 0 0-1 1v6.708A2.492 2.492 0 0 1 4.5 9h1.75a.75.75 0 0 1 0 1.5H4.5a1 1 0 1 0 0 2h1.75a.75.75 0 0 1 0 1.5H4.5A2.5 2.5 0 0 1 2 11.5v-9Z"/><path d="M9 10.168V9a3 3 0 1 1 6 0v1.168c.591.281 1 .884 1 1.582v2.5A1.75 1.75 0 0 1 14.25 16h-4.5A1.75 1.75 0 0 1 8 14.25v-2.5c0-.698.409-1.3 1-1.582ZM13.5 10V9a1.5 1.5 0 0 0-3 0v1Z"/>',
    smiley: '<path d="M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Zm3.82 1.636a.75.75 0 0 1 1.038.175l.007.009c.103.118.22.222.35.31.264.178.683.37 1.285.37.602 0 1.02-.192 1.285-.371.13-.088.247-.192.35-.31l.007-.008a.75.75 0 0 1 1.222.87l-.022-.015c.02.013.021.015.021.015v.001l-.001.002-.002.003-.005.007-.014.019a2.066 2.066 0 0 1-.184.213c-.16.166-.338.316-.53.445-.63.418-1.37.638-2.127.629-.946 0-1.652-.308-2.126-.63a3.331 3.331 0 0 1-.715-.657l-.014-.02-.005-.006-.002-.003v-.002h-.001l.613-.432-.614.43a.75.75 0 0 1 .183-1.044ZM12 7a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM5 8a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm5.25 2.25.592.416a97.71 97.71 0 0 0-.592-.416Z"/>',
    verified: '<path d="m9.585.52.929.68c.153.112.331.186.518.215l1.138.175a2.678 2.678 0 0 1 2.24 2.24l.174 1.139c.029.187.103.365.215.518l.68.928a2.677 2.677 0 0 1 0 3.17l-.68.928a1.174 1.174 0 0 0-.215.518l-.175 1.138a2.678 2.678 0 0 1-2.241 2.241l-1.138.175a1.17 1.17 0 0 0-.518.215l-.928.68a2.677 2.677 0 0 1-3.17 0l-.928-.68a1.174 1.174 0 0 0-.518-.215L3.83 14.41a2.678 2.678 0 0 1-2.24-2.24l-.175-1.138a1.17 1.17 0 0 0-.215-.518l-.68-.928a2.677 2.677 0 0 1 0-3.17l.68-.928c.112-.153.186-.331.215-.518l.175-1.14a2.678 2.678 0 0 1 2.24-2.24l1.139-.175c.187-.029.365-.103.518-.215l.928-.68a2.677 2.677 0 0 1 3.17 0ZM7.303 1.728l-.927.68a2.67 2.67 0 0 1-1.18.489l-1.137.174a1.179 1.179 0 0 0-.987.987l-.174 1.136a2.677 2.677 0 0 1-.489 1.18l-.68.928a1.18 1.18 0 0 0 0 1.394l.68.927c.256.348.424.753.489 1.18l.174 1.137c.078.509.478.909.987.987l1.136.174a2.67 2.67 0 0 1 1.18.489l.928.68c.414.305.979.305 1.394 0l.927-.68a2.67 2.67 0 0 1 1.18-.489l1.137-.174a1.18 1.18 0 0 0 .987-.987l.174-1.136a2.67 2.67 0 0 1 .489-1.18l.68-.928a1.176 1.176 0 0 0 0-1.394l-.68-.927a2.686 2.686 0 0 1-.489-1.18l-.174-1.137a1.179 1.179 0 0 0-.987-.987l-1.136-.174a2.677 2.677 0 0 1-1.18-.489l-.928-.68a1.176 1.176 0 0 0-1.394 0ZM11.28 6.78l-3.75 3.75a.75.75 0 0 1-1.06 0L4.72 8.78a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L7 8.94l3.22-3.22a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042Z"/>',
  }
  const octicon = (name) => `<svg class="octicon octicon-${name}" viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">${ICONS[name]}</svg>`
  const AVATARS = "ujc-avatars"
  const avatarUrl = (owner) => `https://github.com/${owner}.png?size=32`
  const avatars = JSON.parse(localStorage.getItem(AVATARS) ?? "{}")
  const entries = (list) => (list ?? []).flatMap((item) => (typeof item === "string" ? [[item]] : Object.entries(item ?? {})))
  const ORGS = "ujc-orgs"
  const orgs = JSON.parse(localStorage.getItem(ORGS) ?? "{}")
  const avatar = (owner) => {
    const img = document.createElement("img")
    img.src = avatars[owner] ?? avatarUrl(owner)
    img.alt = ""
    return img
  }
  const CONFIG = "github-enhanced-config"
  let config = JSON.parse(localStorage.getItem(CONFIG) ?? "{}")
  const repoTabs = () => {
    document.getElementById("ujc-repo-tabs")?.remove()
    const tabs = config.repository?.tabs ?? []
    if (!tabs.length) return
    const nav = 'nav[aria-label="Repository"]'
    const style = document.createElement("style")
    style.id = "ujc-repo-tabs"
    style.textContent = [
      `${nav}[data-overflow-mode="wrap"] { --UnderlineNav_moreButton-display: flex; }`,
      `${nav} > ul > li:has(> a[data-tab-item]) { order: ${tabs.length + 2}; }`,
      ...tabs.map((tab, i) => `${nav} > ul > li:has(> a[data-tab-item="${CSS.escape(tab)}"]) { order: ${i + 1}; }`),
      `${nav} > ul::after { content: ""; order: ${tabs.length + 1}; flex-basis: 100%; }`,
    ].join("\n")
    document.documentElement.append(style)
  }
  repoTabs()
  const hydrated = (el) => Object.keys(el).some((key) => key.startsWith("__reactFiber$"))

  const sidebarRows = () => [
    ["Pull Requests", entries(config.sidebar?.pullRequests).map(([repo, label]) => [login() ? `/${repo}/pulls?q=${encodeURIComponent(`is:pr is:open author:${login()}`)}` : `/${repo}/pulls`, label ?? repo.split("/")[1], repo.split("/")[0]])],
    ["All Repositories", entries(config.sidebar?.allRepositories).map(([owner, label]) => [orgs[owner] ? `/orgs/${owner}/repositories` : `/${owner}?tab=repositories`, label ?? owner, owner])],
  ].filter(([, rows]) => rows.length)

  const sections = () => {
    for (const partial of document.querySelectorAll("react-partial[partial-name='dashboard-repositories']")) {
      if (partial.previousElementSibling?.hasAttribute("data-ujc-sections")) continue
      for (const [title, rows] of sidebarRows()) {
        const box = document.createElement("div")
        box.setAttribute("data-ujc-sections", "")
        const head = document.createElement("h2")
        head.textContent = title
        const list = document.createElement("ul")
        for (const [href, text, owner] of rows) {
          const li = document.createElement("li")
          const a = document.createElement("a")
          a.href = href
          const label = document.createElement("span")
          label.textContent = text
          a.append(avatar(owner), label)
          li.append(a)
          list.append(li)
        }
        box.append(head, list)
        partial.before(box)
      }
    }
  }

  const drawerSections = () => {
    const heading = [...document.querySelectorAll("[role='dialog'] h3")].find((h3) => h3.firstElementChild?.textContent === "Top repositories")
    const top = heading?.closest("li[data-component='ActionList.Group']")
    const item = top?.querySelector("ul > li")
    if (!item || top.previousElementSibling?.hasAttribute("data-ujc-drawer")) return
    for (const [title, rows] of sidebarRows()) {
      const group = top.cloneNode(false)
      group.setAttribute("data-ujc-drawer", "")
      const head = top.firstElementChild.cloneNode(true)
      head.querySelector("h3").removeAttribute("id")
      head.querySelector("h3").replaceChildren(Object.assign(document.createElement("div"), { textContent: title }))
      const list = top.querySelector("ul").cloneNode(false)
      list.removeAttribute("aria-labelledby")
      for (const [href, text, owner] of rows) {
        const li = item.cloneNode(true)
        const a = li.querySelector("a")
        a.href = href
        for (const attr of ["id", "aria-labelledby", "data-discover"]) a.removeAttribute(attr)
        const label = li.querySelector("[data-component='ActionList.Item.Label']")
        label.removeAttribute("id")
        label.textContent = text
        const img = li.querySelector("img")
        if (img) img.src = avatars[owner] ?? avatarUrl(owner)
        list.append(li)
      }
      group.append(head, list)
      top.before(group)
    }
    const divider = top.previousElementSibling?.hasAttribute("data-ujc-drawer") && [...top.parentElement.children].find((li) => li.getAttribute("data-component") === "ActionList.Divider")
    if (divider) top.before(Object.assign(divider.cloneNode(true), { className: divider.className }))
    top.previousElementSibling?.setAttribute("data-ujc-drawer", "")
  }

  const SKELETON = "[class*='keleton'], [aria-busy='true']"
  const repoRows = (el) => [...el.querySelectorAll("li[data-component='ActionList.Item']")].filter((li) => li.querySelector(":scope > a[href]"))
  const reactRoot = (name) => document.querySelector(`react-partial[partial-name='${name}'] [data-target='react-partial.reactRoot']`)
  const CACHE = "ujc-dashboard-"
  // github.com's home page is / or, where it redirects there, /feed
  const home = () => location.pathname === "/" || location.pathname === "/feed"
  const login = () => document.querySelector("meta[name='user-login']")?.content
  const cached = (key) => {
    try {
      const entry = JSON.parse(localStorage.getItem(CACHE + key))
      if (entry.login === login() && Date.now() - entry.savedAt < 7 * 864e5) return entry.html
    } catch {}
  }
  const REGIONS = [
    ["copilot", () => reactRoot("copilot-chat-input-partial"), (root) => root.querySelector("textarea") && (root.querySelector("[class*='menuButton']") || !cached("copilot")?.includes("menuButton"))],
    ["lists", () => reactRoot("dashboard-lists"), (root) => root.querySelector("li a[href]") && !root.querySelector(SKELETON)],
    ["repositories", () => reactRoot("dashboard-repositories"), (root) => repoRows(root).length],
    ["changelog", () => document.querySelector("aside.feed-right-column"), (root) => !root.querySelector("include-fragment") && root.querySelector(".dashboard-changelog a")],
  ]
  const saved = new Set()
  const rows = (el) => [...el.querySelectorAll("li")].filter((li) => !li.querySelector("li") && li.querySelector("a[href]"))
  const rowKey = (li) => li.querySelector("a[href]").getAttribute("href")
  const motion = { duration: 300, easing: "ease-out" }
  let bar
  const progress = (done) => {
    if (!bar && !done) {
      bar = document.createElement("div")
      bar.setAttribute("data-ujc-progress", "")
      document.documentElement.append(bar)
      bar.animate([{ width: "0%" }, { width: "80%" }], { duration: 1500, easing: "ease-out", fill: "forwards" })
    } else if (bar && done) {
      const line = bar
      bar = undefined
      line.animate([{ width: getComputedStyle(line).width, opacity: 1 }, { width: "100%", opacity: 1, offset: 0.6 }, { width: "100%", opacity: 0 }], { duration: 500, easing: "ease-out", fill: "forwards" }).finished.then(() => line.remove())
    }
  }
  const swap = (node, live) => {
    const cached = rows(node)
    const before = new Map(cached.map((li) => [rowKey(li), li.getBoundingClientRect().top]))
    live.removeAttribute("data-ujc-loading")
    live.style.removeProperty("width")
    const fresh = rows(live)
    const keys = new Set(fresh.map(rowKey))
    const leaving = cached.filter((li) => !keys.has(rowKey(li))).map((li) => [li, li.getBoundingClientRect()])
    node.remove()
    for (const li of fresh) {
      const from = before.get(rowKey(li))
      const top = li.getBoundingClientRect().top
      if (from === undefined) li.animate([{ opacity: 0 }, { opacity: 1 }], motion)
      else if (from !== top) li.animate([{ transform: `translateY(${from - top}px)` }, { transform: "none" }], motion)
    }
    for (const [li, rect] of leaving) {
      li.style.cssText = `position: absolute; top: ${rect.top + scrollY}px; left: ${rect.left + scrollX}px; width: ${rect.width}px; margin: 0; list-style: none; pointer-events: none`
      document.body.append(li)
      li.animate([{ opacity: 1 }, { opacity: 0 }], motion).finished.then(() => li.remove())
    }
    if (!document.querySelector("[data-ujc-cache]")) progress(true)
  }
  const dashboard = () => {
    for (const [key, find, ready] of REGIONS) {
      const root = find()
      if (!root) continue
      const live = root.closest("react-partial") ?? root
      const node = document.querySelector(`[data-ujc-cache='${key}']`)
      if (!ready(root)) {
        const html = cached(key)
        if (node || saved.has(key) || !html) continue
        const copy = document.createElement(live.tagName === "ASIDE" ? "aside" : "div")
        copy.className = live.className
        copy.setAttribute("data-ujc-cache", key)
        copy.innerHTML = html
        for (const el of copy.querySelectorAll("[id]")) el.removeAttribute("id")
        live.style.width = `${live.offsetWidth}px`
        live.after(copy)
        live.setAttribute("data-ujc-loading", "")
        document.documentElement.setAttribute("data-ujc-shown", "")
        progress(false)
        const fallback = () => setTimeout(() => copy.isConnected && swap(copy, live), 5000)
        if (document.readyState === "complete") fallback()
        else addEventListener("load", fallback, { once: true })
        continue
      }
      saved.add(key)
      if (node) swap(node, live)
    }
  }

  const snapshot = () => {
    if (!home()) return
    const user = login()
    for (const [key, find, ready] of REGIONS) {
      if (!user) {
        localStorage.removeItem(CACHE + key)
        continue
      }
      const root = find()
      if (!root || !ready(root) || document.querySelector(`[data-ujc-cache='${key}']`)) continue
      const copy = root.cloneNode(true)
      const shown = [...root.querySelectorAll("relative-time")].map((el) => el.getAttribute("data-ujc-text") ?? (el.shadowRoot?.textContent || el.textContent))
      copy.querySelectorAll("relative-time").forEach((el, i) => el.replaceWith(shown[i]))
      if (copy.innerHTML.length > 2e5) continue
      try {
        localStorage.setItem(CACHE + key, JSON.stringify({ login: user, savedAt: Date.now(), html: copy.innerHTML }))
      } catch {}
    }
  }
  addEventListener("pagehide", snapshot)
  addEventListener("visibilitychange", () => document.visibilityState === "hidden" && snapshot())

  const terms = (q) => (q ?? "").trim().split(/\s+/).filter((term) => term && !term.startsWith("sort:")).sort().join(" ")
  const REVIEWED = 'label:"Review • 5/5"'
  const DEFAULT_PR_QUERIES = ["", terms("is:pr state:open"), terms("is:pr is:open")]

  const ctx = document.createElement("canvas").getContext("2d")
  const alignTip = ({ currentTarget: a }) => {
    ctx.font = getComputedStyle(a, "::after").font
    const half = (ctx.measureText(a.getAttribute("aria-label")).width + 16) / 2
    const { left, width } = a.getBoundingClientRect()
    const mid = left + width / 2
    a.dataset.tip = mid - half < a.parentElement.getBoundingClientRect().left ? "start" : mid + half > innerWidth - 8 ? "end" : "center"
  }

  let pending = false
  const overlay = (node, top, left) => {
    if (node.parentElement !== document.body) document.body.append(node)
    node.style.cssText = `position: absolute; top: ${top + scrollY}px; left: ${left + scrollX}px; margin: 0`
    pending = true
  }

  const extras = []
  const prSidebar = (authoredHref, authoredActive, tabs) => {
    const authored = document.querySelector(`aside a[href='${authoredHref}']`)?.closest("li")
    if (!authored) return
    tabs.forEach(([label, icon, href], i) => {
      if (extras[i]) return
      const li = authored.cloneNode(true)
      li.setAttribute("data-ujc-merged", "")
      const a = li.querySelector("a")
      li.querySelector(`[id='${a.getAttribute("aria-labelledby")}']`)?.removeAttribute("id")
      a.removeAttribute("id")
      a.removeAttribute("aria-labelledby")
      a.href = href
      const svg = li.querySelector("svg")
      svg.setAttribute("class", `octicon octicon-${icon}`)
      svg.innerHTML = ICONS[icon]
      const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) if (walker.currentNode.nodeValue.trim() === "Authored by me") walker.currentNode.nodeValue = label
      li.querySelector("[title]")?.setAttribute("title", label)
      extras[i] = li
    })
    if (hydrated(authored)) {
      if (authored.nextElementSibling !== extras[0] || extras.some((li, i) => i && li.previousElementSibling !== extras[i - 1])) {
        for (const li of extras) li.style.cssText = ""
        authored.after(...extras)
      }
    } else {
      const { bottom, left, width } = authored.getBoundingClientRect()
      extras.forEach((li, i) => {
        overlay(li, bottom + i * authored.offsetHeight, left)
        li.style.width = `${width}px`
        li.style.listStyle = "none"
      })
      document.documentElement.style.setProperty("--ujc-merged-row", `${extras.length * authored.offsetHeight}px`)
    }
    for (const [li, on] of [[authored, authoredActive], ...extras.map((li, i) => [li, tabs[i][3]])]) {
      if (li !== authored) li.querySelector("a").setAttribute("aria-current", on ? "page" : "false")
      if (on) {
        li.setAttribute("data-active", "true")
        li.setAttribute("data-ujc-active", "")
      } else if (li.hasAttribute("data-ujc-active")) {
        li.removeAttribute("data-active")
        li.removeAttribute("data-ujc-active")
      }
    }
  }

  const prRepos = () => {
    const rows = sidebarRows().find(([title]) => title === "Pull Requests")?.[1]
    const navs = document.querySelectorAll("aside[aria-label='Pull requests navigation'] nav[data-component='NavList']:not([data-ujc-pr-repos])")
    const last = navs[navs.length - 1]
    const item = last?.querySelector("li[data-component='ActionList.Item']")
    if (!rows || navs.length < 2 || !item || !hydrated(last) || document.querySelector("nav[data-ujc-pr-repos]")) return
    const hr = last.previousElementSibling?.tagName === "HR" ? last.previousElementSibling.cloneNode(true) : document.createElement("hr")
    hr.setAttribute("data-ujc-pr-repos", "")
    const group = last.cloneNode(false)
    group.setAttribute("data-ujc-pr-repos", "")
    group.setAttribute("aria-label", "Pull Requests")
    const here = location.pathname.split("/").slice(0, 4).join("/")
    const list = item.parentElement.cloneNode(false)
    for (const [href, text, owner] of rows.filter(([href]) => href !== here)) {
      const li = item.cloneNode(true)
      li.removeAttribute("data-active")
      const a = li.querySelector("a")
      a.href = href
      for (const attr of ["id", "aria-labelledby", "aria-current"]) a.removeAttribute(attr)
      const label = li.querySelector("[data-component='ActionList.Item.Label']")
      label.removeAttribute("id")
      label.replaceChildren(text)
      li.querySelector("[data-component='ActionList.LeadingVisual']")?.replaceChildren(avatar(owner))
      list.append(li)
    }
    group.append(list)
    last.after(hr, group)
  }

  let nav
  const prTabs = () => {
    const [, owner, repo, page, rest] = location.pathname.split("/")
    const login = document.querySelector("meta[name='user-login']")?.content
    const list = page === "pulls" && !!login && (!rest || rest === login)
    document.documentElement.toggleAttribute("data-ujc-pr-list", list)
    const title = list && document.querySelector("h1[data-testid='header-title']")
    if (!title) return
    const pulls = `/${owner}/${repo}/pulls`
    const q = terms(new URLSearchParams(location.search).get("q"))
    const tabs = [
      ["Pull requests", "inbox", pulls, !rest && DEFAULT_PR_QUERIES.includes(q)],
      ["Authored by me", "smiley", `${pulls}/${login}`, rest === login || q === terms(`is:pr is:open author:${login}`)],
      ["Merged by me", "git-merge", `${pulls}?q=${encodeURIComponent(`is:pr state:merged author:${login}`)}`, !rest && q === terms(`is:pr state:merged author:${login}`)],
      ["Review • 5/5", "verified", `${pulls}?q=${encodeURIComponent(`is:pr is:open sort:updated-desc ${REVIEWED}`)}`, !rest && q === terms(`is:pr is:open ${REVIEWED}`)],
    ]
    prSidebar(`${pulls}/${login}`, tabs[1][3], tabs.slice(2))
    if (!nav) {
      nav = document.createElement("nav")
      nav.setAttribute("data-ujc-pr-tabs", "")
      nav.setAttribute("aria-label", "Pull request filters")
      for (const [label, icon, href] of tabs) {
        const a = document.createElement("a")
        a.href = href
        a.setAttribute("aria-label", label)
        a.addEventListener("pointerenter", alignTip)
        a.addEventListener("focus", alignTip)
        a.innerHTML = octicon(icon)
        nav.append(a)
      }
    }
    if (hydrated(title)) {
      if (title.previousElementSibling !== nav) {
        nav.style.cssText = ""
        title.before(nav)
      }
    } else {
      const { top, left, height } = title.getBoundingClientRect()
      overlay(nav, top + (height - 32) / 2, left)
    }
    tabs.forEach(([, , , active], i) => {
      if (active) nav.children[i].setAttribute("aria-current", "page")
      else nav.children[i].removeAttribute("aria-current")
    })
  }

  const EMPTY = new Set(["No reviews", "No one—", "No one assigned", "None yet", "No milestone"])
  const hide = (node) => {
    if (node.nodeType === Node.ELEMENT_NODE) return node.setAttribute("data-ujc-empty", "")
    const span = document.createElement("span")
    span.setAttribute("data-ujc-empty", "")
    node.replaceWith(span)
    span.append(node)
  }
  const emptySidebar = () => {
    for (const item of document.querySelectorAll(".discussion-sidebar-item")) {
      const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT)
      const found = []
      while (walker.nextNode()) {
        const node = walker.currentNode
        if (EMPTY.has(node.nodeValue.trim()) && !node.parentElement.closest("[data-ujc-empty], summary, details-menu, h3")) found.push(node)
      }
      for (const node of found) {
        const assign = node.nodeValue.trim() === "No one—" && node.nextElementSibling
        const line = node.parentElement.matches("p") && node.parentElement.textContent.trim() === node.nodeValue.trim()
        hide(line ? node.parentElement : node)
        if (assign?.matches?.(".js-issue-assign-self")) hide(assign)
        const merging = node.parentElement?.closest("form")?.querySelector(":scope > p")
        if (merging?.textContent.startsWith("Successfully merging")) hide(merging)
      }
    }
  }

  const titled = new WeakSet()
  const squashTitle = () => {
    const confirm = [...document.querySelectorAll("button")].find((button) => button.textContent.trim() === "Confirm squash and merge")
    const label = confirm && [...document.querySelectorAll("label")].find((label) => label.textContent.trim() === "Commit message")
    const input = label && document.getElementById(label.htmlFor)
    const [, title, number] = document.title.match(/^(.*) by \S+ · Pull Request #(\d+) · /) ?? []
    if (!input || !title || titled.has(input)) return
    titled.add(input)
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, `${title} (#${number})`)
    input.dispatchEvent(new Event("input", { bubbles: true }))
  }

  const TYPES = new Set(["build", "chore", "ci", "docs", "feat", "fix", "perf", "refactor", "revert", "style", "test"])
  const TYPE = /^(\w+)(?:\(([^)]+)\))?(!)?:\s+/
  const TICKET = /^()([A-Z][A-Z0-9]*-\d+)():\s+/
  // A title's texts, its labels aside
  const texts = (title) => {
    const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT, { acceptNode: (node) => (node.parentElement.closest("[data-ujc-type]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) })
    const found = []
    while (walker.nextNode()) found.push(walker.currentNode)
    return found
  }
  const titleText = (title) => {
    const [text] = texts(title)
    return [text, ...(text?.nodeValue.match(TYPE) ?? text?.nodeValue.match(TICKET) ?? [])]
  }
  const typeLabel = (title) => {
    const [text, prefix, type, scope, breaking] = titleText(title)
    const shown = title.querySelector("[data-ujc-type]")
    if (!prefix || (type && !TYPES.has(type)) || (shown && shown.getAttribute("data-ujc-type") !== type)) return
    text.nodeValue = text.nodeValue.slice(prefix.length)
    if (shown) return
    const labels = []
    if (type) {
      const label = document.createElement("span")
      label.setAttribute("data-ujc-type", type)
      label.textContent = type + (breaking ?? "")
      labels.push(label)
    }
    if (scope) {
      const parts = scope.split(/,\s*/)
      labels.push(...(parts.every((part) => KEY.test(part)) ? parts : [scope]).map(outline))
    }
    title.prepend(...labels)
  }
  const KEY = /^([a-z][a-z0-9]*)-(\d+)$/i
  const outline = (scope) => {
    const [, project, n] = scope.match(KEY) ?? []
    const key = project && `${project.toUpperCase()}-${n}`
    const url = key && config.tickets?.[project.toUpperCase()]
    const label = document.createElement(url ? "a" : "span")
    label.setAttribute("data-ujc-type", "")
    label.textContent = key ?? scope
    if (url) Object.assign(label, { href: url.replaceAll("{key}", key).replaceAll("{n}", n), target: "_blank", rel: "noopener" })
    return label
  }
  const TITLES = [
    "h4:has(a[href*='/commit/'], a[href*='/commits/'], a[href*='/changes/'])",
    ":is(h3, h4):has(> a[data-testid='listitem-title-link'][href*='/pull/'])",
    "h1 > .markdown-title",
    "h1:is([class*='prc-Heading-Heading'], [class*='inlineTitle__']) > [class*='markdownTitle__']",
  ].join(", ")
  const covers = new Map()
  let anchors = 0
  const commitTypes = () => {
    for (const [title, cover] of covers) {
      if (title.isConnected && !hydrated(title)) continue
      cover.remove()
      covers.delete(title)
      title.removeAttribute("data-ujc-covered")
      title.style.removeProperty("anchor-name")
      title.style.removeProperty("margin-inline-start")
    }
    for (const title of document.querySelectorAll(TITLES)) {
      if (title.hasAttribute("data-ujc-cover")) continue
      if (hydrated(title)) {
        typeLabel(title)
        continue
      }
      pending = true
      if (covers.has(title)) {
        fit(title, covers.get(title))
        continue
      }
      const cover = title.cloneNode(true)
      const anchor = `--ujc-cover-${++anchors}`
      const { font, color } = getComputedStyle(title)
      cover.setAttribute("data-ujc-cover", "")
      typeLabel(cover)
      title.style.setProperty("anchor-name", anchor)
      cover.style.cssText = `position: absolute; position-anchor: ${anchor}; position-visibility: always; top: anchor(top); left: anchor(left); width: anchor-size(width); margin: 0`
      Object.assign(cover.style, { font, color })
      document.body.append(cover)
      covers.set(title, cover)
      title.setAttribute("data-ujc-covered", "")
      fit(title, cover)
    }
  }
  const textTop = (box, node) => {
    const range = document.createRange()
    range.selectNodeContents(node)
    return range.getClientRects()[0]?.top - box.getBoundingClientRect().top
  }
  const fit = (title, cover) => {
    const [text, prefix] = titleText(title)
    const shown = texts(title)
    // The cover is the title's clone, so their texts pair up; each is measured in its own box, since a new cover has no place on the page yet. A text the label left empty has no box, and a gap of half a line or more means the two wrap differently
    const dy = texts(cover).values().map((node, i) => shown[i] && textTop(title, shown[i]) - textTop(cover, node)).find((gap) => Math.abs(gap) < 12)
    cover.style.setProperty("margin-top", `${dy ?? 0}px`)
    const labels = [...cover.querySelectorAll("[data-ujc-type]")]
    if (!prefix || !labels.length) return
    const range = document.createRange()
    range.setStart(text, 0)
    range.setEnd(text, prefix.length)
    const width = labels.reduce((sum, label) => sum + label.getBoundingClientRect().width + parseFloat(getComputedStyle(label).marginRight), 0)
    const shift = width - range.getBoundingClientRect().width
    const wrapped = title.getClientRects().length > 1
    title.style.setProperty("margin-inline-start", `${shift}px`)
    cover.style.setProperty("margin-inline-start", wrapped ? "0" : `${-shift}px`)
    cover.style.setProperty("width", wrapped ? "anchor-size(width)" : `calc(anchor-size(width) + ${shift}px)`)
  }

  const runCopy = () => {
    const number = document.querySelector("h1.PageHeader-title > span > span.color-fg-muted")
    if (!number || number.nextElementSibling?.hasAttribute("data-ujc-copy")) return
    const button = document.createElement("button")
    button.type = "button"
    button.setAttribute("data-ujc-copy", "")
    button.setAttribute("aria-label", "Copy URL")
    const show = (icon) => (button.innerHTML = octicon(icon))
    show("copy")
    button.addEventListener("click", async () => {
      await navigator.clipboard.writeText(location.origin + location.pathname)
      show("check")
      setTimeout(() => show("copy"), 2000)
    })
    number.after(button)
  }

  const BASES = /\/tree\/(canary|dev|develop|main|master|prod|production|staging)$/
  const recentPushes = () => {
    for (const flash of document.querySelectorAll("[data-component='Flash']:not([data-ujc-base]):has(a[href*='/compare/'])")) {
      if ([...flash.querySelectorAll("a[href*='/tree/']")].some((a) => BASES.test(a.getAttribute("href")))) flash.setAttribute("data-ujc-base", "")
    }
  }

  // en-AE writes "01 Sep 26, 17:30"; en-GB and most others write "Sept"
  const STAMP = new Intl.DateTimeFormat("en-AE", { day: "2-digit", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
  const MINUTE = 6e4
  const HOUR = 60 * MINUTE
  const DAY = 24 * HOUR
  const ago = (count, unit) => `${count} ${unit}${count === 1 ? "" : "s"} ago`
  const shownAs = (date, age) => {
    if (age >= 8 * DAY) return STAMP.format(date)
    if (age >= 7 * DAY) return "1 week ago"
    if (age >= DAY) return ago(Math.floor(age / DAY), "day")
    if (age >= HOUR) return ago(Math.floor(age / HOUR), "hour")
    if (age >= MINUTE) return ago(Math.floor(age / MINUTE), "minute")
    return "just now"
  }
  const MONTH = 30 * 864e5
  // Age colors from Refined GitHub's file-age-color, see CREDITS.md
  const heat = (time, age) => {
    const old = age > 4 * MONTH
    time.style.opacity = old ? (age > 12 * MONTH ? "0.6" : "0.8") : ""
    time.toggleAttribute("data-ujc-heat", !old)
    const step = Math.max(1, 10 - Math.floor(Math.max(0, 1 - age / 2e9) * 10))
    time.style.setProperty("--ujc-heat", `${step === 10 ? 0 : (11 - step) * 10}%`)
  }
  const showTimes = () => {
    for (const time of document.querySelectorAll("relative-time:is(:not([format]), [format='auto'], [format='relative'])")) {
      const date = new Date(Date.parse(time.getAttribute("datetime")))
      const age = Date.now() - date
      // A future time, or one with no datetime yet, is left to GitHub
      if (!(age > -MINUTE)) {
        time.removeAttribute("data-ujc-text")
        continue
      }
      if (time.closest(".react-directory-commit-age")) heat(time, age)
      const text = shownAs(date, age)
      const title = STAMP.format(date)
      if (time.getAttribute("data-ujc-text") === text && time.getAttribute("title") === title) continue
      if (!time.hasAttribute("data-ujc-text")) time.style.setProperty("--ujc-size", getComputedStyle(time).fontSize)
      time.setAttribute("data-ujc-text", text)
      time.setAttribute("title", title)
    }
  }

  // The avatar of the dashboard's account switcher opens your repositories; every other click there, its menu's avatars too, is left to GitHub
  const SWITCHER = "[id^='switch_dashboard_context']"
  // The account row is the avatar, maybe in a link or button, beside the block that holds the switcher
  const switcherAvatar = (node) => node.matches("img, [data-component='Avatar']") && Boolean((node.closest("a, button") ?? node).parentElement?.querySelector(`:scope > ${SWITCHER}, :scope > * > ${SWITCHER}`))
  addEventListener(
    "click",
    (event) => {
      const user = login()
      if (!user || event.button !== 0 || event.altKey || !event.composedPath().some((node) => node instanceof Element && switcherAvatar(node))) return
      event.preventDefault()
      event.stopImmediatePropagation()
      const url = `/${user}?tab=repositories`
      if (event.metaKey || event.ctrlKey || event.shiftKey) window.open(url, "_blank")
      else location.assign(url)
    },
    true,
  )

  // A repo's owner in the header gets the ▾ GitHub gives the repo; its menu links the owners pinned in sidebar.allRepositories, you when none is, then the 7 others visited last, each to its repository visited last
  const RECENT = "ujc-owners"
  const recent = () => JSON.parse(localStorage.getItem(RECENT) ?? "[]")
  const pinned = () => (config.sidebar?.allRepositories?.length ? entries(config.sidebar.allRepositories) : [[login()]])
  const isPinned = (owner) => pinned().some(([name]) => name.toLowerCase() === owner.toLowerCase())
  const visit = (owner) => {
    if (recent()[0] === owner || isPinned(owner)) return
    try {
      localStorage.setItem(RECENT, JSON.stringify([owner, ...recent().filter((name) => name !== owner)].slice(0, 20)))
    } catch {}
  }

  // Each owner/name visited, the last one first, with its icon, for both menus: 10 for an owner, 200 in all
  const VISITED = "ujc-repositories"
  const visited = () => JSON.parse(localStorage.getItem(VISITED) ?? "[]")
  const keepVisited = (repos) => {
    try {
      localStorage.setItem(VISITED, JSON.stringify(repos))
    } catch {}
  }
  const visitRepo = (id, icon) => {
    const repos = visited()
    if (repos[0]?.[0] === id) return
    const owner = id.slice(0, id.indexOf("/") + 1)
    let count = 1
    keepVisited([[id, icon], ...repos.filter(([other]) => other !== id && (!other.startsWith(owner) || ++count <= 10))].slice(0, 200))
  }
  const forgetRepo = (id) => {
    const repos = visited()
    const rest = repos.filter(([other]) => other !== id)
    if (rest.length < repos.length) keepVisited(rest)
  }
  // An owner's visited ones but the one open now and the hidden ones
  const recentRepos = (owner, open) => {
    const kept = hidden()
    return visited().filter(([id]) => id !== open && !(id in kept) && id.toLowerCase().startsWith(`${owner}/`.toLowerCase()))
  }

  const owners = document.createElement("div")
  owners.setAttribute("data-ujc-owners", "")
  owners.setAttribute("aria-label", "Switch owner")
  owners.setAttribute("role", "group")
  owners.popover = "auto"
  owners.addEventListener("beforetoggle", (event) => {
    const button = document.querySelector("[data-ujc-switch]")
    const opening = event.newState === "open"
    button?.setAttribute("aria-expanded", opening)
    if (!opening) return
    const current = button.previousSibling.getAttribute("href").slice(1)
    const open = repoLink(button.parentElement).getAttribute("href").slice(1)
    const pins = pinned()
    const others = recent().filter((owner) => !isPinned(owner)).slice(0, 7)
    const rows = [...pins, ...others.map((owner) => [owner])].map(([owner, label]) => {
      const row = document.createElement("a")
      const [[repo] = []] = recentRepos(owner, open)
      row.href = `/${repo ?? owner}`
      if (repo) row.setAttribute("aria-label", `${label ?? owner}: ${repo.split("/")[1]}`)
      row.append(avatar(owner), label ?? owner)
      if (owner.toLowerCase() === current.toLowerCase()) {
        row.setAttribute("aria-current", "true")
        row.insertAdjacentHTML("beforeend", octicon("check"))
      }
      return row
    })
    if (others.length) rows.splice(pins.length, 0, document.createElement("hr"))
    owners.replaceChildren(...rows)
  })
  // The browser's Back shows the page as it was left, so a pick closes the menu. The page it opens puts the repository back, under its new name when it has one
  owners.addEventListener("click", (event) => {
    forgetRepo(event.target.closest("a")?.getAttribute("href").slice(1))
    owners.hidePopover()
  })

  const repoLink = (li) => li.nextElementSibling?.querySelector("a")
  let hydration
  const ownerSwitch = () => {
    if (!login()) return
    const [page] = performance.getEntriesByType("navigation")
    if (page?.responseStatus === 404) forgetRepo(new URL(page.name).pathname.slice(1))
    const profile = document.querySelector("meta[property='profile:username']")?.content
    if (profile && location.pathname.toLowerCase() === `/${profile}`.toLowerCase()) visit(profile)
    const li = document.querySelector(".GlobalNav nav[aria-label='Breadcrumbs'] li:first-child")
    if (!li) return
    const link = li.querySelector(":scope > a")
    const owner = link?.getAttribute("href")
    const repo = repoLink(li)?.getAttribute("href")
    const shown = Boolean(/^\/[^/]+$/.test(owner) && repo?.startsWith(`${owner}/`))
    li.toggleAttribute("data-ujc-owner", shown)
    const button = li.querySelector("[data-ujc-switch]")
    if (!shown) return button?.remove()
    visit(owner.slice(1))
    const has = (icon) => repoLink(li).querySelector(`.octicon-${icon}`)
    visitRepo(repo.slice(1), has("lock") ? "repo-locked" : has("repo-forked") ? "repo-forked" : "repo")
    if (button) {
      if (button.previousSibling !== link) link.after(button)
      return
    }
    // React rebuilds the whole header when it finds a node it did not render, so until it has taken over the row, CSS alone draws the ▾
    clearTimeout(hydration)
    if (!hydrated(li)) return (hydration = setTimeout(schedule, 200))
    if (!owners.isConnected) document.body.append(owners)
    const caret = document.createElement("button")
    caret.type = "button"
    caret.setAttribute("data-ujc-switch", "")
    caret.setAttribute("aria-label", "Switch owner")
    caret.popoverTargetElement = owners
    link.after(caret)
  }

  // GitHub's Switch repository menu shows up to 10 rows, the 3 visited last, then A to Z; a search shows all it finds. Each row gets an eye that moves it into Hidden, a group at the bottom, closed until opened or searched
  const HIDDEN = "ujc-hidden"
  const REPO = "li[role='option'][data-id*='/']"
  // Each hidden owner/name with its icon, for a row GitHub does not load
  const hidden = () => JSON.parse(localStorage.getItem(HIDDEN) ?? "{}")
  const idOf = (row) => row.getAttribute("data-id")
  const nameOf = (row) => idOf(row).split("/")[1]
  const labelOf = (row) => row.querySelector("[data-component='ActionList.Item.Label']")
  const iconOf = (row) => row.querySelector("[data-component='ActionList.LeadingVisual']")
  let opened = false
  let query = ""
  // Undefined once the search changed, true while GitHub loads its answer, false once it is there
  let loading
  let sort

  const hideRepo = (event) => {
    event.stopPropagation()
    const button = event.currentTarget
    const row = button.parentElement
    const kept = hidden()
    const id = idOf(row)
    const section = [...row.parentElement.querySelectorAll(REPO)].filter((other) => !other.hidden && idOf(other) in kept === id in kept)
    const at = section.indexOf(row)
    if (id in kept) delete kept[id]
    else kept[id] = iconOf(row).innerHTML
    try {
      localStorage.setItem(HIDDEN, JSON.stringify(kept))
    } catch {}
    // From the keyboard, the arrow keys go on from the row beside it
    repoMenu(document.activeElement === button ? (section[at + 1] ?? section[at - 1] ?? row) : undefined)
  }

  const repoEye = () => {
    const button = document.createElement("button")
    button.type = "button"
    button.setAttribute("data-ujc-hide", "")
    // GitHub's arrow keys stop at every button in the list but one of this class
    button.className = "sentinel"
    button.addEventListener("click", hideRepo)
    // A click leaves the focus in the search box, and Enter does not reach the row, which would open the repository
    button.addEventListener("mousedown", (event) => event.preventDefault())
    button.addEventListener("keypress", (event) => event.stopPropagation())
    return button
  }

  const hiddenGroup = () => {
    const group = document.createElement("li")
    group.setAttribute("data-ujc-hidden", "")
    group.setAttribute("role", "none")
    const button = document.createElement("button")
    button.type = "button"
    button.append("Hidden ", document.createElement("span"))
    const flip = (event) => {
      event.preventDefault()
      event.stopPropagation()
      opened = !opened
      repoMenu()
      if (opened) group.nextElementSibling?.scrollIntoView({ block: "nearest" })
    }
    button.addEventListener("click", flip)
    // GitHub sends Enter in the search box to where the arrow keys are
    button.addEventListener("keypress", flip)
    group.append(button)
    return group
  }

  const unloadedRepo = (from, id, icon) => {
    const row = from.cloneNode(true)
    for (const name of ["aria-labelledby", "data-first-child", "data-is-active-descendant", "id"]) row.removeAttribute(name)
    row.querySelector("[data-ujc-hide]")?.remove()
    row.setAttribute("data-ujc-unloaded", "")
    row.setAttribute("aria-selected", "false")
    row.setAttribute("data-id", id)
    row.setAttribute("aria-label", nameOf(row))
    labelOf(row).removeAttribute("id")
    labelOf(row).textContent = nameOf(row)
    iconOf(row).innerHTML = icon
    const go = (event) => {
      forgetRepo(id)
      if (event.metaKey || event.ctrlKey) window.open(`/${id}`, "_blank")
      else location.assign(`/${id}`)
    }
    row.addEventListener("click", go)
    row.addEventListener("keypress", go)
    return row
  }

  const repoMenu = (next) => {
    const panel = [...document.querySelectorAll("[data-component='SelectPanel.Title']")].find((title) => title.textContent === "Switch repository")?.closest("[data-component='SelectPanel']")
    if (!panel) {
      opened = false
      query = ""
      return
    }
    const input = panel.querySelector("input")
    if (!input) return
    // Read before the list, which GitHub takes out when a search finds nothing
    const searching = input.value !== ""
    const busy = input.closest("[aria-busy='true']") !== null
    if (input.value !== query) {
      if (searching !== (query !== "")) opened = searching
      query = input.value
      loading = busy || undefined
    } else if (busy || loading) loading = busy
    const list = panel.querySelector("ul[role='listbox']")
    const loaded = [...(list?.children ?? [])].filter((row) => !row.matches("[data-ujc-divider], [data-ujc-hidden], [data-ujc-unloaded]"))
    if (!loaded.length) return
    if (!loaded.every((row) => row.matches(REPO) && iconOf(row) && labelOf(row)?.textContent === nameOf(row))) {
      // A row it does not know may come after it changed the list, so all it added goes and all it hid shows
      for (const node of list.querySelectorAll("[data-ujc-divider], [data-ujc-hidden], [data-ujc-unloaded]")) node.remove()
      for (const eye of list.querySelectorAll("[data-ujc-hide]")) {
        eye.parentElement.hidden = false
        eye.remove()
      }
      delete list.querySelector
      return
    }
    // GitHub also speaks the active row's name, but reads it by position in its own order, which names another repository; the browser speaks the right one by itself
    list.querySelector = (selector) => (selector === "[data-is-active-descendant]" ? null : Element.prototype.querySelector.call(list, selector))
    const kept = hidden()
    const ids = new Set(loaded.map(idOf))
    for (const row of list.querySelectorAll("[data-ujc-unloaded]")) {
      if (searching || ids.has(idOf(row))) row.remove()
      else ids.add(idOf(row))
    }
    const [owner] = idOf(loaded[0]).split("/")
    const isOpen = (row) => row.getAttribute("aria-selected") === "true"
    const open = loaded.find(isOpen)
    // Just after a search is cleared, its rows are still there and may lack the open one, which the header names
    const current = open ? idOf(open) : document.querySelector("[data-ujc-owner] + li a")?.getAttribute("href").slice(1)
    const recents = searching ? [] : recentRepos(owner, current).slice(0, 3)
    const wanted = [...Object.entries(kept).filter(([id]) => id.startsWith(`${owner}/`)), ...recents.map(([id, icon]) => [id, octicon(icon)])]
    if (!searching) for (const [id, icon] of wanted) if (!ids.has(id)) list.append(unloadedRepo(loaded[0], id, icon))
    const rows = [...list.querySelectorAll(REPO)].sort((a, b) => nameOf(a).localeCompare(nameOf(b), "en"))
    const away = rows.filter((row) => idOf(row) in kept)
    // Until GitHub answers a search, its rows are the ones from before, so a hidden one shows only when its name matches
    const found = searching && loading !== false ? away.filter((row) => nameOf(row).toLowerCase().includes(query.trim().toLowerCase())) : away
    const top = recents.map(([id]) => rows.find((row) => idOf(row) === id))
    const rest = rows.filter((row) => !away.includes(row) && !top.includes(row))
    const room = searching ? rest.length : 10 - top.length
    // The open one always has a row, the last when its turn comes later
    const at = rest.findIndex(isOpen)
    const shown = rest.filter((_, i) => i === at || i < (at < room ? room : room - 1))
    const cut = rest.filter((row) => !shown.includes(row))
    const added = rows.some((row) => !row.querySelector("[data-ujc-hide]"))
    // In the order they read, since GitHub's arrow keys take rows in the order they show again
    for (const row of [...top, ...shown, ...cut, ...away]) {
      const isAway = away.includes(row)
      const label = `${isAway ? "Show" : "Hide"} ${nameOf(row)}`
      let button = row.querySelector("[data-ujc-hide]")
      if (!button) row.append((button = repoEye()))
      if (button.getAttribute("aria-label") !== label) {
        button.setAttribute("aria-label", label)
        button.innerHTML = octicon(isAway ? "eye" : "eye-closed")
      }
      row.hidden = isAway ? !(opened && found.includes(row)) : cut.includes(row)
    }
    let group = list.querySelector("[data-ujc-hidden]")
    if (!found.length) group?.remove()
    else {
      if (!group) list.append((group = hiddenGroup()))
      group.firstElementChild.setAttribute("aria-expanded", opened)
      // In a search it is a heading that the arrow keys skip, so Enter opens the repository found
      group.firstElementChild.disabled = searching
      const count = group.querySelector("span")
      if (count.textContent !== `${found.length}`) count.textContent = found.length
    }
    const parted = top.length > 0 && shown.length > 0
    let divider = list.querySelector("[data-ujc-divider]")
    if (!parted) divider?.remove()
    else if (!divider) {
      list.append((divider = document.createElement("li")))
      divider.setAttribute("data-ujc-divider", "")
      divider.setAttribute("aria-hidden", "true")
    }
    const order = [...top, ...(parted ? [divider] : []), ...shown, ...cut, ...(found.length ? [group] : []), ...away]
    if (!next && !added && order.every((row, i) => row === list.children[i])) return
    const waiting = Boolean(sort)
    sort = { order, next: next ?? sort?.next }
    if (waiting) return
    // React adds and removes its rows by node, so they can move inside its list. GitHub's arrow keys take rows that arrive together as one block, placed by its first row, so all are added again, once they have taken in React's own changes; all before the next paint
    queueMicrotask(() => {
      const { order, next } = sort
      sort = undefined
      const focus = next ?? (list.contains(document.activeElement) ? document.activeElement : undefined)
      list.append(...order.filter((row) => row.parentElement === list))
      if (focus) queueMicrotask(() => (focus.isConnected && !focus.hidden ? focus : input).focus())
    })
  }
  document.addEventListener("input", () => repoMenu(), true)
  // Another tab hid, showed or opened a repository
  addEventListener("storage", () => repoMenu())
  // From the row the arrow keys are on, Tab goes to its eye; from an eye, they go on from its row
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Tab" && !event.shiftKey) {
        const eye = event.target.matches?.("[data-component='SelectPanel'] input") && document.querySelector("[data-is-active-descendant] > [data-ujc-hide]")
        if (!eye) return
        event.preventDefault()
        eye.focus()
      } else if (/^Arrow(Up|Down)$/.test(event.key) && event.target.matches?.("[data-ujc-hide]")) {
        event.preventDefault()
        event.target.parentElement.focus()
        document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: event.key, bubbles: true, cancelable: true }))
      }
    },
    true,
  )

  const apply = () => {
    ownerSwitch()
    if (home()) {
      sections()
      dashboard()
    }
    if (/^\/[^/]+\/[^/]+\/pull\/\d+/.test(location.pathname)) {
      emptySidebar()
      squashTitle()
    }
    pending = false
    showTimes()
    recentPushes()
    if (/^\/[^/]+\/[^/]+\/actions\/runs\/\d+/.test(location.pathname)) runCopy()
    if (/^(\/[^/]+\/[^/]+)?\/(commits|pulls?)(\/|$)/.test(location.pathname)) commitTypes()
    prTabs()
    if (/^\/[^/]+\/[^/]+\/pulls(\/|$)/.test(location.pathname)) prRepos()
    drawerSections()
    document.documentElement.toggleAttribute("data-ujc-pending", pending)
    if (pending) schedule()
  }

  let queued = false
  const schedule = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      apply()
    })
  }

  const toDataUrl = (src) =>
    new Promise((resolve) => {
      const img = new Image()
      img.crossOrigin = "anonymous"
      img.onload = () => {
        const canvas = document.createElement("canvas")
        canvas.width = canvas.height = 32
        canvas.getContext("2d").drawImage(img, 0, 0, 32, 32)
        resolve(canvas.toDataURL())
      }
      img.onerror = () => resolve(null)
      img.src = src
    })

  const cacheAvatars = async () => {
    const next = {}
    const owners = [...entries(config.sidebar?.pullRequests).map(([repo]) => repo.split("/")[0]), ...entries(config.sidebar?.allRepositories).map(([owner]) => owner)]
    for (const owner of new Set(owners.filter(Boolean))) {
      const url = (await toDataUrl(avatarUrl(owner))) ?? avatars[owner]
      if (url) next[owner] = url
    }
    localStorage.setItem(AVATARS, JSON.stringify(next))
    const unknown = entries(config.sidebar?.allRepositories).map(([owner]) => owner).filter((owner) => !(owner in orgs))
    for (const owner of unknown) {
      const org = await fetch(`/orgs/${owner}/repositories`, { method: "HEAD" }).then((res) => res.ok, () => undefined)
      if (org !== undefined) orgs[owner] = org
    }
    if (!unknown.length) return
    localStorage.setItem(ORGS, JSON.stringify(orgs))
    if (!unknown.some((owner) => orgs[owner])) return
    for (const node of document.querySelectorAll("[data-ujc-sections]")) node.remove()
    schedule()
  }

  if (home()) addEventListener("load", () => requestIdleCallback(cacheAvatars))
  document.addEventListener("github-enhanced:config", () => {
    config = JSON.parse(localStorage.getItem(CONFIG) ?? "{}")
    repoTabs()
    for (const node of document.querySelectorAll("[data-ujc-sections], [data-ujc-drawer]")) node.remove()
    schedule()
  })
  apply()
  setInterval(showTimes, 6e4)
  new MutationObserver(() => {
    schedule()
    repoMenu()
  }).observe(document.documentElement, { childList: true, subtree: true })
})()

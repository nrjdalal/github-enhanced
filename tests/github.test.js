import { describe, expect, test } from "bun:test"
import { Window } from "happy-dom"

const source = await Bun.file(new URL("../github.js", import.meta.url)).text()
const MINUTE = 6e4
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const STAMP = new Intl.DateTimeFormat("en-AE", { day: "2-digit", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })

// Runs the content script on a page holding this body, as github.com's home page does
const load = (body, { path = "/", storage = {}, idle, user = "octocat" } = {}) => {
  const window = new Window({ url: `https://github.com${path}` })
  for (const [key, value] of Object.entries(storage)) window.localStorage.setItem(key, JSON.stringify(value))
  window.requestIdleCallback = idle ?? (() => {})
  window.document.head.innerHTML = `<meta name="user-login" content="${user}">`
  window.document.body.innerHTML = body
  const ticks = []
  window.setInterval = (tick) => ticks.push(tick)
  new Function(`with (this) {\n${source}\n}`).call(window)
  return { window, document: window.document, tick: () => ticks.forEach((tick) => tick()) }
}
const iso = (age) => new Date(Date.now() - age).toISOString()
const timeOf = (age, wrap = (time) => time) => load(wrap(`<relative-time datetime="${iso(age)}"></relative-time>`)).document.querySelector("relative-time")
const fileList = (time) => `<div class="react-directory-commit-age">${time}</div>`

test.each([
  [30e3, "just now"],
  [MINUTE, "1 minute ago"],
  [5 * MINUTE, "5 minutes ago"],
  [HOUR, "1 hour ago"],
  [3 * HOUR, "3 hours ago"],
  [2 * DAY, "2 days ago"],
  [6 * DAY + 23 * HOUR, "6 days ago"],
  [7 * DAY, "1 week ago"],
  [8 * DAY - MINUTE, "1 week ago"],
])("an age of %i ms reads %s, also in a file list", (age, text) => {
  for (const wrap of [undefined, fileList]) {
    const time = timeOf(age, wrap)
    expect(time.getAttribute("data-ujc-text")).toBe(text)
    expect(time.getAttribute("title")).toBe(STAMP.format(Date.parse(time.getAttribute("datetime"))))
  }
})

test("an age over 8 days shows the date and time", () => {
  const time = timeOf(8 * DAY + MINUTE)
  const stamp = STAMP.format(Date.parse(time.getAttribute("datetime")))
  expect(stamp).not.toContain("ago")
  expect(time.getAttribute("data-ujc-text")).toBe(stamp)
  expect(time.getAttribute("title")).toBe(stamp)
})

test("an element whose time becomes recent goes back to relative text", () => {
  const { document, tick } = load(`<relative-time datetime="${iso(30 * DAY)}"></relative-time>`)
  const time = document.querySelector("relative-time")
  time.setAttribute("datetime", iso(5 * MINUTE))
  tick()
  expect(time.getAttribute("data-ujc-text")).toBe("5 minutes ago")
})

test("a future time is left to GitHub", () => {
  expect(timeOf(-DAY).hasAttribute("data-ujc-text")).toBe(false)
})

const MENU = '<header><button aria-label="Open user menu"><img class="avatar" alt="@octocat"></button></header>'
// The home page's account row as GitHub renders it, cut down to what the script reads
const PANEL =
  '<select-panel id="switch_dashboard_context_left_column"><dialog-helper><button id="switch_dashboard_context_left_column-button"><svg></svg></button><dialog><ul role="listbox"><li role="none"><a href="/" role="option"><img class="context-switcher-avatar avatar" alt=""></a></li></ul></dialog></dialog-helper></select-panel>'
const sidebar = (inner) => `<aside><div class="row">${inner}<div><div><span class="name">octocat</span></div>${PANEL}</div></div><div class="nearby"><img class="avatar" alt="@someone"></div></aside>`
const SHAPES = {
  bare: sidebar('<img class="avatar circle" alt="@some-org">'),
  "in a button": sidebar('<button><img class="avatar" alt="@some-org"></button>'),
  "in a link": sidebar('<a href="/some-org"><img class="avatar" alt="@some-org"></a>'),
  "without the avatar class": sidebar('<img data-component="Avatar" alt="">'),
}

// Clicks the element and reports where the script went and whether GitHub still got the click
const click = (body, selector, keys = {}) => {
  const { window, document } = load(body)
  const result = { went: undefined, reached: false }
  window.location.assign = (url) => (result.went = url)
  document.addEventListener("click", (event) => {
    result.reached = true
    event.preventDefault()
  })
  document.querySelector(selector).dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, ...keys }))
  return result
}

test.each(Object.entries(SHAPES))("a click on the sidebar avatar %s goes to the repositories tab", (_, body) => {
  expect(click(MENU + body, ".row img")).toEqual({ went: "/octocat?tab=repositories", reached: false })
})

test.each([
  ["the account name", "aside .name"],
  ["the switch button", "aside select-panel button svg"],
  ["an account in the switcher's menu", "aside li img"],
  ["the top-right menu", "header img"],
  ["another avatar near the switcher", ".nearby img"],
])("a click on %s is left to GitHub", (_, selector) => {
  expect(click(MENU + SHAPES.bare, selector)).toEqual({ went: undefined, reached: true })
})

test("an avatar re-rendered after load still works", () => {
  const { window, document } = load(SHAPES.bare)
  let went
  window.location.assign = (url) => (went = url)
  document.body.innerHTML = SHAPES["in a button"]
  document.querySelector(".row img").click()
  expect(went).toBe("/octocat?tab=repositories")
})

test.each(["ctrlKey", "metaKey", "shiftKey"])("a click with %s opens the repositories tab in a new tab", (key) => {
  const { window, document } = load(SHAPES.bare)
  let opened
  window.open = (...args) => (opened = args)
  document.querySelector(".row img").dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, [key]: true }))
  expect(opened).toEqual(["/octocat?tab=repositories", "_blank"])
})

test("a click with Alt is left to the browser", () => {
  expect(click(SHAPES.bare, ".row img", { altKey: true })).toEqual({ went: undefined, reached: true })
})

const CONFIG = { "github-enhanced-config": { sidebar: { pullRequests: ["octocat/hello"], allRepositories: ["octocat"] } } }
const partial = (name, inner = "") => `<react-partial partial-name="${name}"><div data-target="react-partial.reactRoot">${inner}</div></react-partial>`

describe.each(["/", "/feed"])("on %s", (path) => {
  test("the Pull Requests and All Repositories sections render", () => {
    const { document } = load(partial("dashboard-repositories"), { path, storage: CONFIG })
    expect([...document.querySelectorAll("[data-ujc-sections] h2")].map((head) => head.textContent)).toEqual(["Pull Requests", "All Repositories"])
  })

  test("the last visit's dashboard shows until GitHub's loads", () => {
    const storage = { "ujc-dashboard-lists": { login: "octocat", savedAt: Date.now(), html: '<ul><li><a href="/x">x</a></li></ul>' } }
    const { document } = load(partial("dashboard-lists"), { path, storage })
    expect(document.querySelector("[data-ujc-cache='lists'] a").getAttribute("href")).toBe("/x")
  })

  test("the dashboard is saved on leaving", () => {
    const { window } = load(partial("dashboard-lists", '<ul><li><a href="/x">x</a></li></ul>'), { path })
    window.dispatchEvent(new window.Event("pagehide"))
    expect(JSON.parse(window.localStorage.getItem("ujc-dashboard-lists")).html).toContain('href="/x"')
  })

  test("the sidebar's avatars are cached after load", () => {
    let queued = 0
    const { window } = load("", { path, idle: () => queued++ })
    window.dispatchEvent(new window.Event("load"))
    expect(queued).toBe(1)
  })
})

describe("the cover of a list title", () => {
  // How far the text starts below the top of its own box, 3px more in a cover; a text with nothing in it has no box
  const marginTop = async (title, { box = 0, text = 3 } = {}) => {
    const { window, document } = load("", { path: "/octocat/hello/commits" })
    const inCover = (node) => (node.closest ? node : node.parentElement)?.closest("[data-ujc-cover]")
    window.Range.prototype.getClientRects = function () {
      return this.toString() ? [{ top: inCover(this.startContainer) ? box + text : 0 }] : []
    }
    window.Element.prototype.getBoundingClientRect = function () {
      return { top: inCover(this) ? box : 0, width: 0 }
    }
    document.body.innerHTML = `<h3><a data-testid="listitem-title-link" href="/octocat/hello/pull/1">${title}</a></h3>`
    await Bun.sleep(40)
    return document.querySelector("[data-ujc-cover]").style.marginTop
  }

  test.each([
    ["plain", "fix: a title"],
    ["with code right after its type", "fix: <code>.ws</code> routes"],
  ])("%s, sits at the title's height", async (_, title) => expect(await marginTop(title)).toBe("-3px"))

  test("not yet placed on the page, sits at the title's height once it is", async () => expect(await marginTop("fix: a title", { box: -1820 })).toBe("-3px"))

  test("whose first word wraps to its second line, is not moved up a line", async () => expect(await marginTop("fix: aVeryLongFirstWord", { text: 27 })).toBe("0px"))
})

describe("the owner menu beside a repo's owner", () => {
  const header = (owner, repo) =>
    `<header class="GlobalNav"><nav aria-label="Breadcrumbs"><ol><li><a href="/${owner}">${owner}</a></li>${repo ? `<li><a href="/${owner}/${repo}">${repo}</a></li>` : ""}</ol></nav></header>`
  const pins = { "github-enhanced-config": { sidebar: { allRepositories: ["octocat", { github: "GitHub" }] } } }
  // React has taken over the header, which it marks on each node
  const open = async ({ body = header("octocat", "hello"), hydrated = true, path = "/octocat/hello", storage, user } = {}) => {
    const { document, window } = load(body, { path, storage, user })
    const li = document.querySelector("li")
    // Any change in the page runs the script's next pass
    const pass = async () => {
      document.body.append(document.createElement("i"))
      await Bun.sleep(40)
    }
    if (li && hydrated) li.__reactFiber$test = {}
    await pass()
    const caret = document.querySelector("[data-ujc-switch]")
    const menu = document.querySelector("[data-ujc-owners]")
    const toggle = (newState) => menu?.dispatchEvent(Object.assign(new window.Event("beforetoggle"), { newState }))
    toggle("open")
    const links = () => [...menu.querySelectorAll("a")].map((row) => row.getAttribute("href"))
    const visited = () => JSON.parse(window.localStorage.getItem("ujc-repositories") ?? "[]")
    return { caret, li, links, menu, pass, recent: () => JSON.parse(window.localStorage.getItem("ujc-owners") ?? "[]"), toggle, visited, window }
  }
  const repos = (...ids) => ids.map((id) => [id, "repo"])
  const rows = (menu) => [...menu.children].map((row) => (row.tagName === "HR" ? "-" : row.textContent))

  test("lists the pinned owners by their labels, then the others visited, and checks the current one", async () => {
    const { menu } = await open({ storage: { ...pins, "ujc-owners": ["shadcn", "github", "vercel"] } })
    expect(rows(menu)).toEqual(["octocat", "GitHub", "-", "shadcn", "vercel"])
    expect([...menu.querySelectorAll("a")].map((row) => row.getAttribute("href"))).toEqual(["/octocat", "/github", "/shadcn", "/vercel"])
    expect([...menu.querySelectorAll("[aria-current]")].map((row) => row.textContent)).toEqual(["octocat"])
  })

  test("with nothing pinned you come first, and with nothing visited there is no line", async () => {
    const { menu } = await open()
    expect(rows(menu)).toEqual(["octocat"])
  })

  test("shows the 7 visited last", async () => {
    const { menu } = await open({ storage: { "ujc-owners": [..."abcdefghi"] } })
    expect(rows(menu)).toEqual(["octocat", "-", ..."abcdefg"])
  })

  test("a visit to a repo moves its owner to the front, once, and a pinned owner is not kept", async () => {
    const visited = await open({ body: header("vercel", "next.js"), path: "/vercel/next.js", storage: { ...pins, "ujc-owners": ["shadcn", "vercel"] } })
    expect(visited.recent()).toEqual(["vercel", "shadcn"])
    expect(rows(visited.menu)).toEqual(["octocat", "GitHub", "-", "vercel", "shadcn"])
    expect(visited.menu.querySelector("[aria-current]").textContent).toBe("vercel")
    expect((await open({ storage: pins })).recent()).toEqual([])
  })

  test("a pin in another case is the same owner", async () => {
    const storage = { "github-enhanced-config": { sidebar: { allRepositories: ["Vercel"] } }, "ujc-owners": ["vercel"] }
    const { menu } = await open({ body: header("vercel", "next.js"), path: "/vercel/next.js", storage })
    expect(rows(menu)).toEqual(["Vercel"])
    expect(menu.querySelector("[aria-current]").textContent).toBe("Vercel")
  })

  test("a pick closes the menu, so Back shows it closed", async () => {
    const { menu } = await open({ storage: pins })
    let closed = 0
    // happy-dom has no popovers
    menu.hidePopover = () => closed++
    menu.querySelector("a").click()
    expect(closed).toBe(1)
  })

  test("a visit to a profile counts, a page that is no owner's does not", async () => {
    const meta = '<meta property="profile:username" content="shadcn">'
    expect((await open({ body: meta, path: "/Shadcn" })).recent()).toEqual(["shadcn"])
    expect((await open({ body: meta, path: "/notifications" })).recent()).toEqual([])
    expect((await open({ body: header("settings"), path: "/settings" })).recent()).toEqual([])
  })

  test("a full storage loses the visit alone, not the page's other parts", async () => {
    const { caret, pass, window } = await open({ body: header("vercel", "next.js"), path: "/vercel/next.js", storage: pins })
    caret.remove()
    const setItem = () => {
      throw new Error("QuotaExceededError")
    }
    Object.defineProperty(window, "localStorage", { value: { getItem: () => null, setItem } })
    await pass()
    expect(window.document.querySelector("[data-ujc-switch]")).not.toBeNull()
  })

  test("each owner opens its repository visited last, an owner with none its page, and a pin in another case the same", async () => {
    const storage = { "github-enhanced-config": { sidebar: { allRepositories: [{ GitHub: "Hub" }, "octocat"] } }, "ujc-owners": ["shadcn", "vercel"], "ujc-repositories": repos("vercel/next.js", "github/docs", "vercel/ai", "github/cli") }
    const { links, menu } = await open({ storage })
    expect(rows(menu)).toEqual(["Hub", "octocat", "-", "shadcn", "vercel"])
    expect(links()).toEqual(["/github/docs", "/octocat", "/shadcn", "/vercel/next.js"])
    expect([...menu.querySelectorAll("a")].map((row) => row.getAttribute("aria-label"))).toEqual(["Hub: docs", null, null, "vercel: next.js"])
  })

  test("the current owner's row opens the repository visited before the open one", async () => {
    expect((await open({ storage: { "ujc-repositories": repos("octocat/hello", "octocat/spoon") } })).links()).toEqual(["/octocat/spoon"])
    expect((await open()).links()).toEqual(["/octocat"])
  })

  test("a hidden repository is skipped for the next one", async () => {
    const { links, toggle, window } = await open({ storage: { "ujc-hidden": { "octocat/spoon": "<svg></svg>" }, "ujc-repositories": repos("octocat/spoon", "octocat/fork") } })
    expect(links()).toEqual(["/octocat/fork"])
    window.localStorage.setItem("ujc-hidden", "{}")
    toggle("open")
    expect(links()).toEqual(["/octocat/spoon"])
  })

  test("a visit in another tab counts", async () => {
    const { links, toggle, window } = await open()
    window.localStorage.setItem("ujc-repositories", JSON.stringify(repos("octocat/spoon")))
    toggle("open")
    expect(links()).toEqual(["/octocat/spoon"])
  })

  test.each([
    ["no icon", "", "repo"],
    ["a lock", '<svg class="octicon octicon-lock"></svg>', "repo-locked"],
    ["a fork's icon", '<svg class="octicon octicon-repo-forked"></svg>', "repo-forked"],
  ])("a visit to a repository with %s in the header comes first, once", async (_, svg, icon) => {
    const body = header("octocat", "hello").replace(">hello<", `>${svg}hello<`)
    const { visited } = await open({ body, storage: { "ujc-repositories": repos("octocat/spoon", "octocat/hello") } })
    expect(visited()).toEqual([["octocat/hello", icon], ["octocat/spoon", "repo"]])
  })

  test("10 repositories of an owner are kept, and 200 in all", async () => {
    const names = Array.from({ length: 199 }, (_, i) => `owner-${i}/x`)
    const { visited } = await open({ storage: { "ujc-repositories": repos(...[..."abcdefghijkl"].map((name) => `octocat/${name}`), ...names) } })
    const ids = visited().map(([id]) => id)
    expect(ids.slice(0, 11)).toEqual(["octocat/hello", ...[..."abcdefghi"].map((name) => `octocat/${name}`), "owner-0/x"])
    expect(ids.length).toBe(200)
  })

  test("a repository GitHub answers with 404 is no longer kept", async () => {
    const storage = { "ujc-owners": ["vercel"], "ujc-repositories": repos("vercel/gone", "vercel/next.js") }
    // The page's first address counts, not one it moved to since
    const { pass, visited, window } = await open({ body: "", path: "/vercel/next.js", storage })
    const answer = (responseStatus) => (window.performance.getEntriesByType = () => [{ name: "https://github.com/vercel/gone?tab=readme", responseStatus }])
    answer(200)
    await pass()
    expect(visited().length).toBe(2)
    answer(404)
    await pass()
    expect(visited()).toEqual(repos("vercel/next.js"))
  })

  test("a pick is kept again only once its page opens, so an old name goes", async () => {
    const { menu, visited } = await open({ storage: { "ujc-owners": ["vercel"], "ujc-repositories": repos("vercel/old", "vercel/next.js") } })
    menu.hidePopover = () => {}
    menu.lastElementChild.click()
    expect(visited()).toEqual(repos("octocat/hello", "vercel/next.js"))
  })

  test("the button waits for React, and only a repo's owner gets one", async () => {
    const waiting = await open({ hydrated: false })
    expect(waiting.li.hasAttribute("data-ujc-owner")).toBe(true)
    expect(waiting.caret).toBeNull()
    const profile = await open({ body: header("octocat") })
    expect(profile.li.hasAttribute("data-ujc-owner")).toBe(false)
    expect(profile.caret).toBeNull()
    const signedOut = await open({ user: "" })
    expect(signedOut.li.hasAttribute("data-ujc-owner")).toBe(false)
    expect(signedOut.caret).toBeNull()
    expect(signedOut.recent()).toEqual([])
    expect(signedOut.visited()).toEqual([])
  })

  test("one button stays right after the owner's link, and goes when the row is no longer a repo's", async () => {
    const { caret, li, pass, window } = await open()
    await pass()
    expect([...li.querySelectorAll("[data-ujc-switch]")]).toEqual([caret])
    li.prepend(caret)
    await pass()
    expect(caret.previousSibling).toBe(li.querySelector("a"))
    li.nextElementSibling.remove()
    await pass()
    expect(window.document.querySelector("[data-ujc-switch]")).toBeNull()
    expect(li.hasAttribute("data-ujc-owner")).toBe(false)
  })

  test("the button says whether its menu is open, which keeps the name and the ▾ lit", async () => {
    const { caret, toggle } = await open()
    expect(caret.getAttribute("aria-expanded")).toBe("true")
    toggle("closed")
    expect(caret.getAttribute("aria-expanded")).toBe("false")
  })
})

describe("GitHub's Switch repository menu", () => {
  // A row as GitHub renders it, cut down to what the script reads
  const row = (id, { selected = false } = {}) =>
    `<li tabindex="-1" role="option" aria-selected="${selected}" data-id="${id}"><div><span data-component="ActionList.LeadingVisual"><svg class="octicon-repo"></svg></span><span data-component="ActionList.Item.Label">${id.split("/")[1]}</span></div></li>`
  const menu = (rows, title = "Switch repository") =>
    `<div role="dialog"><div data-component="SelectPanel"><h1 data-component="SelectPanel.Title">${title}</h1><span><input></span><ul role="listbox">${rows.join("")}</ul></div></div>`
  const FIVE = [row("octo-org/cli", { selected: true }), row("octo-org/website"), row("octo-org/Docs"), row("octo-org/changelog"), row("octo-org/api-server")]
  const settle = () => Bun.sleep(20)
  const open = async (rows = FIVE, { kept, recent = "", title } = {}) => {
    const repos = recent.split(" ").filter(Boolean).map((name) => [`octo-org/${name}`, "repo-forked"])
    const { window, document } = load("", { path: "/octo-org/cli", storage: { "ujc-repositories": repos, ...(kept && { "ujc-hidden": kept }) } })
    // No frame is painted here, so whatever shows is there before the next one
    window.requestAnimationFrame = () => 0
    const errors = []
    window.addEventListener("error", (event) => errors.push(event.message))
    document.body.innerHTML = menu(rows, title)
    await settle()
    const list = document.querySelector("ul")
    const input = document.querySelector("input")
    const act = async (step) => {
      step()
      await settle()
    }
    const type = (value) =>
      act(() => {
        input.value = value
        input.dispatchEvent(new window.Event("input", { bubbles: true }))
        // GitHub marks the box around the input, and puts a spinner in it, until it has the answer
        input.parentElement.setAttribute("aria-busy", "true")
        input.insertAdjacentHTML("afterend", "<svg></svg>")
      })
    const answer = (found) =>
      act(() => {
        input.parentElement.setAttribute("aria-busy", "false")
        input.nextElementSibling.remove()
        // The list goes when nothing is found
        if (!found.length) {
          list.replaceChildren()
          return list.remove()
        }
        if (!list.isConnected) input.parentElement.after(list)
        // React keeps the rows it still has and takes the others out
        for (const li of [...list.querySelectorAll("li[role='option']:not([data-ujc-unloaded])")]) if (!found.includes(li.getAttribute("data-id"))) li.remove()
        for (const id of found) if (!list.querySelector(`[data-id="${id}"]`)) list.insertAdjacentHTML("beforeend", row(id))
      })
    return {
      answer,
      document,
      errors,
      eye: (name) => act(() => document.querySelector(`[aria-label="${name}"]`).click()),
      flip: () => act(() => document.querySelector("[data-ujc-hidden] button").click()),
      input,
      kept: () => Object.keys(JSON.parse(window.localStorage.getItem("ujc-hidden"))),
      list,
      // What the eye sees, top to bottom, the current repository starred
      seen: () => [...list.children].filter((li) => !li.hidden).map((li) => li.hasAttribute("data-ujc-divider") ? "-" : (li.querySelector("[data-component='ActionList.Item.Label']") ?? li).textContent + (li.getAttribute("aria-selected") === "true" ? "*" : "")),
      search: async (value, found) => {
        await type(value)
        await answer(found)
      },
      type,
      window,
    }
  }

  test.each([
    ["1 repository", [row("octo-org/cli", { selected: true })], ["cli*"]],
    ["5", FIVE, ["api-server", "changelog", "cli*", "Docs", "website"]],
  ])("with %s, reads A to Z in any case, the current one checked in its place, an eye on each row and no Hidden", async (_, rows, names) => {
    const { document, seen } = await open(rows)
    expect(seen()).toEqual(names)
    expect([...document.querySelectorAll("li > button")].map((button) => button.getAttribute("aria-label"))).toEqual(names.map((name) => `Hide ${name.replace("*", "")}`))
  })

  // a to k and so on, the current one starred, in an order that is not A to Z
  const letters = (names, current) => [...names].reverse().map((name) => row(`octo-org/${name}`, { selected: name === current }))

  test.each([
    ["1 repository, itself visited", "a", "a", "a", "a*"],
    ["1 loaded, and 1 visited", "a", "a", "z", "z - a*"],
    ["5, none visited", "abcde", "c", "", "a b c* d e"],
    ["5, 1 visited", "abcde", "c", "c d", "d - a b c* e"],
    ["5, all visited", "abcde", "c", "e d b a c", "e d b - a c*"],
    ["11, none visited", "abcdefghijk", "c", "", "a b c* d e f g h i j"],
    ["11, 1 visited", "abcdefghijk", "c", "k", "k - a b c* d e f g h i"],
    ["11, 3 visited", "abcdefghijk", "c", "k a e", "k a e - b c* d f g h i"],
    ["11, 5 visited", "abcdefghijk", "c", "c k a e b", "k a e - b c* d f g h i"],
    ["26, the current one past the cut", "abcdefghijklmnopqrstuvwxyz", "x", "x z b m", "z b m - a c d e f g x*"],
    ["26, none visited, the current one past the cut", "abcdefghijklmnopqrstuvwxyz", "x", "", "a b c d e f g h i x*"],
    ["3 visited that GitHub did not load", "abcdefghijk", "c", "x y z", "x y z - a b c* d e f g"],
  ])("with %s, shows the 3 visited last, then A to Z, 10 at most", async (_, names, current, recent, expected) => {
    const { errors, list, seen } = await open(letters(names, current), { recent })
    expect(seen().join(" ")).toBe(expected)
    // GitHub's rows all stay in its list, for React
    for (const name of names) expect(list.querySelectorAll(`[data-id="octo-org/${name}"]`).length).toBe(1)
    expect(errors).toEqual([])
  })

  test("a hidden repository takes no recent place, and takes it again once shown", async () => {
    const { document, eye, flip, seen } = await open(letters("abcdefghijk", "c"), { recent: "k a e b" })
    expect(document.querySelector("[data-ujc-divider]").getAttribute("aria-hidden")).toBe("true")
    await eye("Hide a")
    expect(seen().join(" ")).toBe("k e b - c* d f g h i j Hidden 1")
    await flip()
    await eye("Show a")
    expect(seen().join(" ")).toBe("k a e - b c* d f g h i")
  })

  test("with all but the recent ones hidden there is no divider", async () => {
    const { document, eye, seen } = await open(letters("abc", "c"), { recent: "a b" })
    await eye("Hide c")
    expect(seen()).toEqual(["a", "b", "Hidden 1"])
    expect(document.querySelector("[data-ujc-divider]")).toBeNull()
  })

  test("a search shows all it finds from A to Z, with no recent part, which is back once it is cleared", async () => {
    const { search, seen } = await open(letters("abcdefghijkl", "l"), { kept: { "octo-org/b": "<svg></svg>" }, recent: "k z" })
    expect(seen().join(" ")).toBe("k z - a c d e f g h l* Hidden 1")
    await search("o", [..."abcdefghijkl"].map((name) => `octo-org/${name}`))
    expect(seen().join(" ")).toBe("a c d e f g h i j k l* Hidden 1 b")
    await search("", [..."abcdefghijkl"].map((name) => `octo-org/${name}`))
    expect(seen().join(" ")).toBe("k z - a c d e f g h l* Hidden 1")
  })

  test("the rows a search shows again come back in the order they read, which GitHub's arrow keys follow", async () => {
    const { list, type, window } = await open(letters("abcdefghijkl", "a"), { kept: { "octo-org/b": "<svg></svg>" } })
    const back = []
    new window.MutationObserver((records) => {
      for (const { target } of records) if (!target.hidden) back.push(target.getAttribute("data-id"))
    }).observe(list, { attributeFilter: ["hidden"], subtree: true })
    await type("b")
    expect(back).toEqual(["octo-org/l", "octo-org/b"])
  })

  test("clearing a search that left the open repository out does not make it a recent one", async () => {
    const { document, search, seen, type } = await open(letters("abcdefghijk", "c"), { recent: "c k a" })
    document.body.insertAdjacentHTML("afterbegin", '<ol><li data-ujc-owner></li><li><a href="/octo-org/c">c</a></li></ol>')
    await search("k", ["octo-org/k"])
    await type("")
    expect(seen()).toEqual(["k", "a"])
  })

  test("a recent repository GitHub did not load has its icon, and its row is GitHub's own once it is there", async () => {
    const { document, list, seen, window } = await open(FIVE, { recent: "old" })
    const old = () => [...document.querySelectorAll("[data-id='octo-org/old']")]
    expect(old()[0].querySelector("svg").getAttribute("class")).toContain("octicon-repo-forked")
    const went = []
    window.location.assign = (url) => went.push(url)
    old()[0].click()
    expect(went).toEqual(["/octo-org/old"])
    // Kept again only once its page opens, so a gone or renamed one goes
    expect(window.localStorage.getItem("ujc-repositories")).toBe("[]")
    window.localStorage.setItem("ujc-repositories", '[["octo-org/old", "repo"]]')
    list.insertAdjacentHTML("beforeend", row("octo-org/old"))
    await settle()
    expect(old().map((li) => li.hasAttribute("data-ujc-unloaded"))).toEqual([false])
    expect(seen()).toEqual(["old", "-", "api-server", "changelog", "cli*", "Docs", "website"])
  })

  test.each([
    ["while GitHub loads the rest", [FIVE[0]], ["cli*"]],
    ["in a list already cut", letters("abcdefghijkl", "a"), [..."abcdefghijkl"].map((name) => (name === "a" ? "a*" : name))],
  ])("a row the script does not know that comes %s takes out all the script added", async (_, rows, names) => {
    const { document, errors, list, seen } = await open(rows, { kept: { "octo-org/old": "<svg></svg>" }, recent: "website Docs" })
    expect(seen()).toContain("-")
    list.insertAdjacentHTML("beforeend", row("octo-org/changelog").replace(">changelog<", ">Change log<") + row("octo-org/website"))
    await settle()
    expect(seen().sort()).toEqual([...names, "Change log", "website"].sort())
    expect(document.querySelector("[data-ujc-divider], [data-ujc-hidden], [data-ujc-hide], [data-ujc-unloaded]")).toBeNull()
    // GitHub's own lookup of the active row works again too
    list.firstElementChild.setAttribute("data-is-active-descendant", "")
    expect(list.querySelector("[data-is-active-descendant]")).toBe(list.firstElementChild)
    expect(errors).toEqual([])
  })

  test("what another tab opens or hides shows here at once", async () => {
    const { seen, window } = await open(FIVE, { recent: "website" })
    window.localStorage.setItem("ujc-repositories", '[["octo-org/Docs", "repo"], ["octo-org/website", "repo"]]')
    window.localStorage.setItem("ujc-hidden", '{ "octo-org/website": "<svg></svg>" }')
    window.dispatchEvent(new window.Event("storage"))
    await settle()
    expect(seen()).toEqual(["Docs", "-", "api-server", "changelog", "cli*", "Hidden 1"])
  })

  test("hiding the last row that shows goes on from the one before it, not from one past the cut", async () => {
    const { document, eye } = await open(letters("abcdefghijkl", "a"))
    document.querySelector("[aria-label='Hide j']").focus()
    await eye("Hide j")
    expect(document.activeElement.getAttribute("data-id")).toBe("octo-org/i")
  })

  test("a hidden repository moves into Hidden, closed until opened, and back when shown", async () => {
    const { eye, flip, kept, seen } = await open()
    await eye("Hide website")
    await eye("Hide cli")
    expect(seen()).toEqual(["api-server", "changelog", "Docs", "Hidden 2"])
    expect(kept()).toEqual(["octo-org/website", "octo-org/cli"])
    await flip()
    expect(seen()).toEqual(["api-server", "changelog", "Docs", "Hidden 2", "cli*", "website"])
    await eye("Show cli")
    expect(seen()).toEqual(["api-server", "changelog", "cli*", "Docs", "Hidden 1", "website"])
    await eye("Show website")
    expect(seen()).toEqual(["api-server", "changelog", "cli*", "Docs", "website"])
  })

  test("the only repository can be hidden and shown", async () => {
    const { eye, flip, seen } = await open([row("octo-org/cli", { selected: true })])
    await eye("Hide cli")
    expect(seen()).toEqual(["Hidden 1"])
    await flip()
    await eye("Show cli")
    expect(seen()).toEqual(["cli*"])
  })

  test("another tab hides the same, for that owner alone", async () => {
    const kept = { "octo-org/cli": "<svg></svg>", "someone/website": "<svg></svg>" }
    expect((await open(FIVE, { kept })).seen()).toEqual(["api-server", "changelog", "Docs", "website", "Hidden 1"])
  })

  test("a hidden repository GitHub did not load is in Hidden too, with its icon, and opens", async () => {
    const { document, eye, flip, seen, window } = await open(FIVE, { kept: { "octo-org/old": '<svg class="octicon-lock"></svg>' } })
    await flip()
    expect(seen()).toEqual(["api-server", "changelog", "cli*", "Docs", "website", "Hidden 1", "old"])
    const old = document.querySelector("[data-id='octo-org/old']")
    expect(old.querySelector("svg").getAttribute("class")).toBe("octicon-lock")
    const went = []
    window.location.assign = (url) => went.push(url)
    await eye("Show old")
    expect(seen()).toEqual(["api-server", "changelog", "cli*", "Docs", "old", "website"])
    expect(went).toEqual([])
    old.click()
    expect(went).toEqual(["/octo-org/old"])
  })

  test("a search shows the hidden ones it finds under Hidden, which closes once it is cleared", async () => {
    const { search, seen } = await open(FIVE, { kept: { "octo-org/old": "<svg></svg>", "octo-org/website": "<svg></svg>" } })
    await search("we", ["octo-org/website"])
    expect(seen()).toEqual(["Hidden 1", "website"])
    await search("e", ["octo-org/website", "octo-org/cli", "octo-org/api-server"])
    expect(seen()).toEqual(["api-server", "cli", "Hidden 1", "website"])
    await search("", ["octo-org/cli", "octo-org/website"])
    expect(seen()).toEqual(["cli", "Hidden 2"])
  })

  test("until GitHub answers a search, a hidden one shows only when its name matches", async () => {
    const { input, seen, type, window } = await open(FIVE, { kept: { "octo-org/Docs": "<svg></svg>", "octo-org/website": "<svg></svg>" } })
    // GitHub marks its loading a few frames after the letter
    input.value = "doc"
    input.dispatchEvent(new window.Event("input", { bubbles: true }))
    expect(seen()).not.toContain("website")
    await type("doc")
    expect(seen()).toEqual(["api-server", "changelog", "cli*", "Hidden 1", "Docs"])
    await type("web site")
    expect(seen()).toEqual(["api-server", "changelog", "cli*"])
  })

  test.each([
    ["other rows before", "e", ["octo-org/website", "octo-org/cli"]],
    ["the same rows before", "web", ["octo-org/website"]],
    ["no rows before", "zzz", []],
  ])("a hidden one GitHub finds by more than its name shows, with %s", async (_, first, rows) => {
    const { search, seen } = await open(FIVE, { kept: { "octo-org/website": "<svg></svg>" } })
    await search(first, rows)
    await search("web site", ["octo-org/website"])
    expect(seen()).toEqual(["Hidden 1", "website"])
  })

  test("in a search Hidden is a heading that GitHub's arrow keys skip, and a button again once it is cleared", async () => {
    const { document, search } = await open(FIVE, { kept: { "octo-org/website": "<svg></svg>" } })
    const button = () => document.querySelector("[data-ujc-hidden] button")
    expect(button().disabled).toBe(false)
    await search("website", ["octo-org/website"])
    expect(button().disabled).toBe(true)
    await search("", ["octo-org/cli", "octo-org/website"])
    expect(button().disabled).toBe(false)
  })

  test("a click on Hidden after another tab has shown them all brings them back, with no error", async () => {
    const { errors, flip, seen, window } = await open(FIVE, { kept: { "octo-org/website": "<svg></svg>" } })
    window.localStorage.setItem("ujc-hidden", "{}")
    await flip()
    expect(seen()).toEqual(["api-server", "changelog", "cli*", "Docs", "website"])
    expect(errors).toEqual([])
  })

  test("rows GitHub adds in their place are all added again, in the order they read, which the arrow keys follow", async () => {
    const { document, list, window } = await open(["alpha", "beta", "gamma"].map((name) => row(`octo-org/${name}`)))
    const added = []
    new window.MutationObserver((records) => {
      for (const { addedNodes, target } of records) if (target === list) added.push(...[...addedNodes].map((node) => node.getAttribute("data-id").split("/")[1]))
    }).observe(list, { childList: true })
    document.querySelector("[data-id='octo-org/gamma']").insertAdjacentHTML("beforebegin", row("octo-org/delta"))
    await settle()
    expect(added).toEqual(["delta", "alpha", "beta", "delta", "gamma"])
  })

  test("Hidden is closed again when the menu opens again", async () => {
    const { document, flip } = await open(FIVE, { kept: { "octo-org/website": "<svg></svg>" } })
    await flip()
    document.body.innerHTML = ""
    await settle()
    document.body.innerHTML = menu(FIVE)
    await settle()
    expect(document.querySelector("[data-ujc-hidden] button").getAttribute("aria-expanded")).toBe("false")
  })

  test("a full storage hides nothing and logs no error", async () => {
    const { errors, eye, seen, window } = await open()
    const setItem = () => {
      throw new Error("QuotaExceededError")
    }
    Object.defineProperty(window, "localStorage", { value: { getItem: () => null, setItem } })
    await eye("Hide website")
    expect(seen()).toEqual(["api-server", "changelog", "cli*", "Docs", "website"])
    expect(errors).toEqual([])
  })

  test("from an eye, an arrow key goes on from its row", async () => {
    const { document, list, window } = await open()
    const got = []
    list.addEventListener("keydown", (event) => got.push([event.key, event.target.getAttribute("data-id")]))
    const eye = document.querySelector("[aria-label='Hide website']")
    eye.focus()
    eye.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }))
    expect(got).toContainEqual(["ArrowUp", "octo-org/website"])
  })

  test("hiding the last row from the keyboard goes on from the one before it", async () => {
    const { document, eye } = await open()
    document.querySelector("[aria-label='Hide website']").focus()
    await eye("Hide website")
    expect(document.activeElement.getAttribute("data-id")).toBe("octo-org/Docs")
  })

  test("neither a click on an eye nor Enter on it reaches GitHub's row", async () => {
    const { document, list, window } = await open()
    const reached = []
    for (const type of ["click", "keypress"]) list.addEventListener(type, () => reached.push(type))
    const eye = document.querySelector("[aria-label='Hide Docs']")
    eye.dispatchEvent(new window.KeyboardEvent("keypress", { key: "Enter", bubbles: true }))
    eye.click()
    expect(reached).toEqual([])
  })

  test("from the row the arrow keys are on, Tab goes to its eye, and hiding it goes on from the next row", async () => {
    const { document, eye, input, seen, window } = await open()
    input.focus()
    document.querySelector("[data-id='octo-org/changelog']").setAttribute("data-is-active-descendant", "")
    input.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }))
    expect(document.activeElement.getAttribute("aria-label")).toBe("Hide changelog")
    await eye("Hide changelog")
    expect(document.activeElement.getAttribute("data-id")).toBe("octo-org/cli")
    expect(seen()).toEqual(["api-server", "cli*", "Docs", "website", "Hidden 1"])
  })

  test("GitHub's own lookup of the active row, which names it by position in its order, finds none", async () => {
    const { document, list } = await open()
    document.querySelector("[data-id='octo-org/cli']").setAttribute("data-is-active-descendant", "")
    expect(list.querySelector("[data-is-active-descendant]")).toBeNull()
    expect(list.querySelector("[data-id='octo-org/cli']")).not.toBeNull()
  })

  test("Enter that GitHub sends to Hidden opens it", async () => {
    const { document, seen, window } = await open(FIVE, { kept: { "octo-org/cli": "<svg></svg>" } })
    document.querySelector("[data-ujc-hidden] button").dispatchEvent(new window.KeyboardEvent("keypress", { key: "Enter" }))
    await settle()
    expect(seen().slice(-2)).toEqual(["Hidden 1", "cli*"])
  })

  test.each([
    ["a row with no owner/name", [...FIVE.slice(1), FIVE[0].replace(' data-id="octo-org/cli"', "")], "Switch repository"],
    ["a row whose label is not its name", [...FIVE.slice(1), row("octo-org/cli").replace(">cli<", ">octo-org / cli<")], "Switch repository"],
    ["a row in a group", [...FIVE.slice(1), `<li><ul>${FIVE[0]}</ul></li>`], "Switch repository"],
    ["another title", FIVE, "Select a repository"],
  ])("a menu with %s stays as GitHub made it", async (_, rows, title) => {
    const { document, errors, seen } = await open()
    expect(seen()[0]).toBe("api-server")
    document.body.innerHTML = menu(rows, title)
    const before = document.body.innerHTML
    await settle()
    expect(document.body.innerHTML).toBe(before)
    expect(errors).toEqual([])
  })
})

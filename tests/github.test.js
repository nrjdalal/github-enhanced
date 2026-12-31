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

describe("the account menu beside a repo's owner", () => {
  const header = (owner, repo) =>
    `<header class="GlobalNav"><nav aria-label="Breadcrumbs"><ol><li><a href="/${owner}">${owner}</a></li>${repo ? `<li><a href="/${owner}/${repo}">${repo}</a></li>` : ""}</ol></nav></header>`
  // GitHub's answers by path; React has taken over the header, which it marks on each node
  const open = async (answers = {}, { storage, hydrated = true, user, body = header("octocat", "hello") } = {}) => {
    const page = load(body, { path: "/octocat/hello", storage, user })
    const calls = []
    page.window.fetch = async (path, init = {}) => {
      calls.push([init.method ?? "GET", path, init.body && Object.fromEntries(init.body)])
      if (!(path in answers)) throw new TypeError("Failed to fetch")
      return { json: async () => answers[path] }
    }
    const went = []
    page.window.location.reload = () => went.push("reload")
    page.window.location.assign = (url) => went.push(url)
    const li = page.document.querySelector("li")
    if (hydrated) li.__reactFiber$test = {}
    li.append(page.document.createTextNode(""))
    await Bun.sleep(40)
    const caret = page.document.querySelector("[data-ujc-switch]")
    const menu = page.document.querySelector("[data-ujc-accounts]")
    if (menu) {
      // happy-dom has no popovers
      menu.hidePopover = () => {}
      const event = new page.window.Event("beforetoggle")
      event.newState = "open"
      menu.dispatchEvent(event)
      await Bun.sleep(0)
    }
    const pick = async (name) => {
      ;[...menu.querySelectorAll("button")].find((row) => row.textContent === name).click()
      await Bun.sleep(5)
    }
    // Any change in the page runs the script's next pass
    const pass = async () => {
      page.document.body.append(page.document.createElement("i"))
      await Bun.sleep(40)
    }
    return { calls, caret, li, menu, pass, pick, went, window: page.window }
  }
  const PANEL = "/_side-panels/user.json"
  const stashed = { [PANEL]: { stashedAccounts: [{ login: "hubot", userSessionId: 7 }, { login: "monalisa", userSessionId: null }] } }
  const names = (menu) => [...menu.children].map((row) => row.textContent)

  test("lists you first, then the other signed-in accounts, then Add account", async () => {
    const { menu } = await open(stashed)
    expect(names(menu)).toEqual(["octocat", "hubot", "monalisa", "Add account"])
    expect(menu.querySelector("[aria-current]").textContent).toBe("octocat")
    expect(new URL(menu.querySelector("a").href, "https://github.com").search).toBe(`?add_account=1&return_to=${encodeURIComponent("https://github.com/octocat/hello")}`)
  })

  test("a pick switches to that account and loads the page again", async () => {
    const { calls, pick, went } = await open({ ...stashed, "/switch_account": { success: true } })
    await pick("hubot")
    expect(calls).toEqual([["GET", PANEL, undefined], ["POST", "/switch_account", { user_session_id: "7", from: "nav_panel" }]])
    expect(went).toEqual(["reload"])
  })

  test("an account whose session ended goes to its sign-in page", async () => {
    const { calls, pick, went } = await open(stashed)
    await pick("monalisa")
    expect(calls).toHaveLength(1)
    expect(went).toEqual([`/login?add_account=1&login=monalisa&return_to=${encodeURIComponent("https://github.com/octocat/hello")}`])
  })

  test("an account behind single sign-on goes where GitHub sends it, over https alone", async () => {
    for (const [redirect_to, to] of [["https://sso.example.com/x", "https://sso.example.com/x"], ["javascript:alert(1)", expect.stringContaining("/login?add_account=1&login=hubot")]]) {
      const { pick, went } = await open({ ...stashed, "/switch_account": { redirect_to } })
      await pick("hubot")
      expect(went).toEqual([to])
    }
  })

  test("with no answer from GitHub, the last known accounts still show and lead to sign-in", async () => {
    const { menu, pick, went } = await open({}, { storage: { "ujc-accounts": ["octocat", "hubot"] } })
    expect(names(menu)).toEqual(["octocat", "hubot", "Add account"])
    await pick("hubot")
    expect(went[0]).toStartWith("/login?add_account=1&login=hubot")
  })

  test("the button waits for React, and only a repo's owner gets one", async () => {
    const waiting = await open(stashed, { hydrated: false })
    expect(waiting.li.hasAttribute("data-ujc-owner")).toBe(true)
    expect(waiting.caret).toBeNull()
    const profile = await open(stashed, { body: header("octocat") })
    expect(profile.li.hasAttribute("data-ujc-owner")).toBe(false)
    expect(profile.caret).toBeNull()
    const signedOut = await open(stashed, { user: "" })
    expect(signedOut.li.hasAttribute("data-ujc-owner")).toBe(false)
    expect(signedOut.caret).toBeNull()
  })

  test("one button stays right after the owner's link, and goes when the row is no longer a repo's", async () => {
    const { caret, li, pass, window } = await open(stashed)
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

  test("the names are kept, yours too, and GitHub is asked once", async () => {
    const { calls, caret, window } = await open(stashed)
    expect(JSON.parse(window.localStorage.getItem("ujc-accounts"))).toEqual(["octocat", "hubot", "monalisa"])
    for (const _ of [1, 2]) caret.dispatchEvent(new window.Event("pointerenter"))
    expect(calls).toHaveLength(1)
  })

  test.each([
    ["fails", {}],
    ["is null", { "/switch_account": null }],
    ["is a plain no", { "/switch_account": {} }],
    ["holds an address that is no text", { "/switch_account": { redirect_to: 7 } }],
  ])("a switch whose answer %s leads to sign-in", async (_, answer) => {
    const { pick, went } = await open({ ...stashed, ...answer })
    await pick("hubot")
    expect(went).toEqual([expect.stringContaining("/login?add_account=1&login=hubot")])
  })

  test("a second pick sends nothing until the menu opens again", async () => {
    const { calls, menu, pick, window } = await open({ ...stashed, "/switch_account": { success: true } })
    await pick("hubot")
    await pick("hubot")
    expect(calls).toHaveLength(2)
    menu.dispatchEvent(Object.assign(new window.Event("beforetoggle"), { newState: "open" }))
    await pick("hubot")
    expect(calls).toHaveLength(3)
  })

  test("the menu closes before the page leaves for sign-in", async () => {
    const { menu, pick, went } = await open(stashed)
    menu.hidePopover = () => went.push("closed")
    await pick("monalisa")
    expect(went).toEqual(["closed", expect.stringContaining("/login?")])
  })

  test("an account with no name is left out", async () => {
    const { menu } = await open({ [PANEL]: { stashedAccounts: [{ userSessionId: 3 }, { login: "hubot", userSessionId: 7 }] } })
    expect(names(menu)).toEqual(["octocat", "hubot", "Add account"])
  })

  test("the focus stays on its row when GitHub's list arrives", async () => {
    const { menu, window } = await open({}, { storage: { "ujc-accounts": ["hubot"] } })
    window.fetch = async () => ({ json: async () => stashed[PANEL] })
    menu.querySelector("a").focus()
    window.document.querySelector("[data-ujc-switch]").dispatchEvent(new window.Event("pointerenter"))
    await Bun.sleep(5)
    expect(names(menu)).toEqual(["octocat", "hubot", "monalisa", "Add account"])
    expect(window.document.activeElement).toBe(menu.querySelector("a"))
  })
})

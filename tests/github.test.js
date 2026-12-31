import { describe, expect, test } from "bun:test"
import { Window } from "happy-dom"

const source = await Bun.file(new URL("../github.js", import.meta.url)).text()
const MINUTE = 6e4
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const STAMP = new Intl.DateTimeFormat("en-AE", { day: "2-digit", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })

// Runs the content script on a page holding this body, as github.com's home page does
const load = (body, { path = "/", storage = {}, idle } = {}) => {
  const window = new Window({ url: `https://github.com${path}` })
  for (const [key, value] of Object.entries(storage)) window.localStorage.setItem(key, JSON.stringify(value))
  window.requestIdleCallback = idle ?? (() => {})
  window.document.head.innerHTML = '<meta name="user-login" content="octocat">'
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

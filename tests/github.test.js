import { expect, test } from "bun:test"
import { Window } from "happy-dom"

const source = await Bun.file(new URL("../github.js", import.meta.url)).text()
const MINUTE = 6e4
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const STAMP = new Intl.DateTimeFormat("en-AE", { day: "2-digit", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })

// Runs the content script on a page holding this body, as github.com's home page does
const load = (body) => {
  const window = new Window({ url: "https://github.com/" })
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
const PANEL = '<select-panel id="switch_dashboard_context_left"><button><svg class="switch"></svg></button><dialog><ul><li><img class="avatar" alt="@some-org"></li></ul></dialog></select-panel>'
const sidebar = (inner) => `<aside><div>${inner}<span class="name">octocat</span>${PANEL}</div></aside>`
const SHAPES = {
  bare: sidebar('<img class="avatar" alt="@some-org">'),
  "in a button": sidebar('<button><img class="avatar" alt="@some-org"></button>'),
  "in a link": sidebar('<a href="/some-org"><img class="avatar" alt="@some-org"></a>'),
  "without the avatar class": sidebar('<img data-component="Avatar" alt="">'),
  "inside the switcher's own button": '<aside><select-panel id="switch_dashboard_context_left"><button><img alt="@some-org"><span class="name">octocat</span></button></select-panel></aside>',
}

// Clicks the element and reports where the script went and whether GitHub still got the click
const click = (body, selector) => {
  const { window, document } = load(body)
  const result = { went: undefined, reached: false }
  window.location.assign = (url) => (result.went = url)
  document.addEventListener("click", (event) => {
    result.reached = true
    event.preventDefault()
  })
  document.querySelector(selector).click()
  return result
}

test.each(Object.entries(SHAPES))("a click on the sidebar avatar %s goes to the repositories tab", (_, body) => {
  expect(click(MENU + body, "aside img")).toEqual({ went: "/octocat?tab=repositories", reached: false })
})

test.each([
  ["the account name", "aside .name"],
  ["the switch button", "aside select-panel button"],
  ["an account in the switcher's menu", "aside li img"],
  ["the top-right menu", "header img"],
])("a click on %s is left to GitHub", (_, selector) => {
  expect(click(MENU + SHAPES.bare, selector)).toEqual({ went: undefined, reached: true })
})

test("an avatar re-rendered after load still works", () => {
  const { window, document } = load(SHAPES.bare)
  let went
  window.location.assign = (url) => (went = url)
  document.body.innerHTML = SHAPES["in a button"]
  document.querySelector("aside img").click()
  expect(went).toBe("/octocat?tab=repositories")
})

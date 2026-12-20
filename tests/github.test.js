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
  return { document: window.document, tick: () => ticks.forEach((tick) => tick()) }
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
const SIDEBAR = '<aside><img class="avatar" alt="@some-org"><select-panel id="switch_dashboard_context_left"></select-panel></aside>'

const click = (document, selector) => {
  let href
  document.addEventListener("click", (event) => {
    href = event.target.closest("a")?.getAttribute("href")
    event.preventDefault()
  })
  document.querySelector(selector).click()
  return href
}

test("the sidebar avatar links to the signed-in account's repositories", () => {
  const { document } = load(MENU + SIDEBAR)
  expect(click(document, "aside img")).toBe("/octocat?tab=repositories")
})

test("the top-right menu is unchanged", () => {
  const { document } = load(MENU + SIDEBAR)
  expect(document.querySelector("header").outerHTML).toBe(MENU)
  expect(click(document, "header img")).toBeUndefined()
})

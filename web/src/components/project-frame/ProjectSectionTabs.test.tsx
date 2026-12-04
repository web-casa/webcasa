// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { afterEach, expect, test } from 'bun:test'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { SidebarProvider, useSidebar } from '@/components/ui/sidebar'
import { projectLocationFor } from '@/lib/project-navigation'
import { installBrowserWindow } from '@/test/dom'
import { ProjectSectionTabs } from './ProjectSectionTabs'

installBrowserWindow()
type HappyDomWindow = { happyDOM?: { setViewport(viewport: { width: number }): void } }
// `window.innerWidth` is happy-dom's accessor on the global every test file
// shares. Resize through happy-dom, as the other viewport tests do; when that
// is unavailable, shadow the accessor and put the original descriptor back
// after each test. Replacing it with a fixed value would stop later files'
// `setViewport` calls from changing the width.
const desktopWidth = window.innerWidth
const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth')
function setWidth(width: number) {
  const happyDOM = (window as unknown as HappyDomWindow).happyDOM
  if (happyDOM) {
    happyDOM.setViewport({ width })
    return
  }
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true, writable: true })
}
function restoreWidth() {
  const happyDOM = (window as unknown as HappyDomWindow).happyDOM
  if (happyDOM) happyDOM.setViewport({ width: desktopWidth })
  if (originalInnerWidth) Object.defineProperty(window, 'innerWidth', originalInnerWidth)
  else Reflect.deleteProperty(window, 'innerWidth')
}
afterEach(() => {
  cleanup()
  restoreWidth()
  window.localStorage.clear()
})

function Drawer() {
  return <p data-testid="drawer">{String(useSidebar().openMobile)}</p>
}

function renderTabs(route: string, sourceType = 'git') {
  const project = { id: 7, slug: 'synthetic-api', source_type: sourceType }
  return render(
    <MemoryRouter initialEntries={[`/projects/synthetic-api/${route}`]}>
      <SidebarProvider>
        <ProjectSectionTabs
          project={project}
          location={projectLocationFor(project, route.split('?')[0])}
        />
        <Drawer />
      </SidebarProvider>
    </MemoryRouter>
  )
}

const titles = (nav: HTMLElement) =>
  [...nav.querySelectorAll('a')].map((a) => a.textContent)

test("a service's page has one row of tabs: the pages of the view shown", () => {
  const view = renderTabs('environments')
  // The views themselves are in the sidebar, not a strip above this one.
  expect(view.getAllByRole('navigation')).toHaveLength(1)
  const pages = view.getByRole('navigation', { name: 'Deployments pages' })
  expect(titles(pages)).toEqual(['Deployments', 'Environments', 'Build'])
  expect(pages.querySelector('[aria-current="page"]')?.textContent).toBe(
    'Environments'
  )
})

test('the Overview holds Schedule, Domains and Databases as its tabs', () => {
  const view = renderTabs('cron-jobs')
  expect(view.getAllByRole('navigation')).toHaveLength(1)
  const pages = view.getByRole('navigation', { name: 'Overview pages' })
  expect(
    [...pages.querySelectorAll('[data-tab]')].map((tab) => tab.textContent)
  ).toEqual(['Overview', 'Schedule', 'Domains', 'Databases'])
  const schedule = view.getByRole('link', { name: 'Schedule' })
  expect(schedule.getAttribute('aria-current')).toBe('page')
  expect(schedule.getAttribute('data-tour')).toBe('uptime')
  expect(schedule.getAttribute('href')).toBe('/projects/synthetic-api/cron-jobs')
  cleanup()
  const domains = renderTabs('domains')
  const link = domains.getByRole('link', { name: 'Domains' })
  expect(link.getAttribute('aria-current')).toBe('page')
  expect(link.getAttribute('href')).toBe('/projects/synthetic-api/domains')
})

test('Logs holds Application and Requests tabs', () => {
  const view = renderTabs('request-logs')
  const pages = view.getByRole('navigation', { name: 'Logs pages' })
  expect(
    [...pages.querySelectorAll('[data-tab]')].map((tab) => tab.textContent)
  ).toEqual(['Application', 'Requests'])
  expect(pages.querySelector('[aria-current="page"]')?.textContent).toBe(
    'Requests'
  )
})

test('security, webhooks and the service settings are the pages of Settings', () => {
  const view = renderTabs('settings/security')
  expect(view.getAllByRole('navigation')).toHaveLength(1)
  const pages = view.getByRole('navigation', { name: 'Settings pages' })
  expect(titles(pages)).toEqual([
    'General',
    'Protection',
    'Access',
    'Integrations',
  ])
  expect(pages.querySelector('[aria-current="page"]')?.textContent).toBe(
    'Protection'
  )
})

test('a webhook detail keeps the Integrations page current', () => {
  const view = renderTabs('settings/webhooks/5')
  const pages = view.getByRole('navigation', { name: 'Settings pages' })
  expect(pages.querySelector('[aria-current="page"]')?.textContent).toBe(
    'Integrations'
  )
})

test('only the active tab carries aria-current', () => {
  const view = renderTabs('settings/general')
  const pages = view.getByRole('navigation', { name: 'Settings pages' })
  const current = [...pages.querySelectorAll('[aria-current]')]
  expect(current.map((el) => el.textContent)).toEqual(['General'])
})

test('a link keeps the environment chosen in the bar', () => {
  const view = renderTabs('deployments?env=staging')
  expect(
    view.getByRole('link', { name: 'Environments' }).getAttribute('href')
  ).toBe('/projects/synthetic-api/environments?env=staging')
})

test('on a desktop the sidebar names the view, so the page adds no button', () => {
  const view = renderTabs('settings/general')
  expect(view.queryByRole('button', { name: /Show all views/ })).toBeNull()
})

test('on a phone a button names the view and opens the sidebar on its views', () => {
  setWidth(390)
  const view = renderTabs('settings/general')
  const button = view.getByRole('button', {
    name: 'Settings. Show all views',
  })
  expect(view.getByTestId('drawer').textContent).toBe('false')
  fireEvent.click(button)
  expect(view.getByTestId('drawer').textContent).toBe('true')
})

test('"Add hosting" belongs to no view: no tabs, and the button says so', () => {
  setWidth(390)
  const view = renderTabs('hosting', 'external')
  expect(view.queryByRole('navigation')).toBeNull()
  expect(
    view.getByRole('button', { name: 'Add hosting. Show all views' })
  ).toBeTruthy()
})

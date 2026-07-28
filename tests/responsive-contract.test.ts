import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

function source(path: string): string {
  return readFileSync(resolve(process.cwd(), path), 'utf8')
}

describe('responsive layout contract', () => {
  it('enables safe-area and virtual-keyboard-aware viewport behavior', () => {
    const html = source('index.html')
    const globalCss = source('src/styles/global.css')

    expect(html).toContain('viewport-fit=cover')
    expect(html).toContain('interactive-widget=resizes-content')
    expect(globalCss).toContain('env(safe-area-inset-top')
    expect(globalCss).toContain('@media (min-resolution: 2dppx)')
    expect(globalCss).toContain('--hairline: 0.5px')
  })

  it('keeps a side-by-side workspace on short landscape screens', () => {
    const app = source('src/App.vue')

    expect(app).toContain('(max-height: 600px) and (orientation: landscape)')
    expect(app).toMatch(/grid-template-columns:\s*56px minmax\(0, 1fr\)/)
  })

  it('refits the terminal when viewport scale or size changes', () => {
    const terminal = source('src/components/LabTerminal.vue')

    expect(terminal).toContain('visualViewport?.addEventListener')
    expect(terminal).toContain('new ResizeObserver')
    expect(terminal).toContain('rescaleOverlappingGlyphs: true')
  })

  it('supports accessible tooltips and a resizable mission panel', () => {
    const app = source('src/App.vue')
    const globalCss = source('src/styles/global.css')
    const topbar = source('src/components/TopBar.vue')

    expect(app).toContain('role="separator"')
    expect(app).toContain('@pointerdown="startPanelResize"')
    expect(app).toContain('handlePanelResizeKeydown')
    expect(app).toContain('--mission-panel-width')
    expect(globalCss).toContain('[data-tooltip]:hover::before')
    expect(topbar).toContain('data-tooltip="操作帮助"')
  })

  it('bounds overlays to the dynamic viewport and safe areas', () => {
    for (const component of [
      'src/components/AboutModal.vue',
      'src/components/LevelCompleteDialog.vue',
      'src/components/LoadingScreen.vue',
      'src/components/OnboardingDialog.vue',
    ]) {
      const contents = source(component)
      expect(contents, component).toContain('height: 100dvh')
      expect(contents, component).toContain('var(--safe-top)')
      expect(contents, component).toContain('max-height: 100%')
    }
  })
})

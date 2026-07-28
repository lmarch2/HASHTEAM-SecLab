<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import TopBar from './components/TopBar.vue'
import LabTerminal from './components/LabTerminal.vue'
import MissionPanel from './components/MissionPanel.vue'
import LevelRail from './components/LevelRail.vue'
import AppIcon from './components/AppIcon.vue'
import LoadingScreen from './components/LoadingScreen.vue'
import CompletionPage from './components/CompletionPage.vue'
import AboutModal from './components/AboutModal.vue'
import OnboardingDialog from './components/OnboardingDialog.vue'
import { useVirtualMachine } from './composables/useVirtualMachine'
import { useLabProgress } from './composables/useLabProgress'
import { useLabPreferences } from './composables/useLabPreferences'
import { createSafeStorage } from './services/progress-store'
import { getLevel, LEVELS, TOTAL_LEVELS } from './data/levels'

const PANEL_WIDTH_STORAGE_KEY = 'hashteam-mission-panel-width-v1'
const PANEL_MIN_WIDTH = 340
const PANEL_MAX_WIDTH = 720
const PANEL_DEFAULT_MIN = 420
const PANEL_DEFAULT_MAX = 520
const layoutStorage = createSafeStorage()

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function defaultPanelWidth(viewportWidth: number): number {
  return Math.round(clamp(viewportWidth * 0.31, PANEL_DEFAULT_MIN, PANEL_DEFAULT_MAX))
}

function loadPanelWidth(viewportWidth: number): number {
  const stored = Number(layoutStorage.getItem(PANEL_WIDTH_STORAGE_KEY))
  return Number.isFinite(stored) && stored > 0 ? stored : defaultPanelWidth(viewportWidth)
}

const vm = useVirtualMachine()
const progress = useLabProgress()
const preferences = useLabPreferences()

const terminalRef = ref<InstanceType<typeof LabTerminal> | null>(null)
const showAbout = ref(false)
const showOnboarding = ref(
  !preferences.state.onboardingComplete ||
    preferences.state.mode === null ||
    progress.progressResetNotice.value,
)
const showCompletion = ref(progress.allCompleted.value)
const viewportWidth = ref(window.innerWidth)
const viewportHeight = ref(window.innerHeight)
const missionPanelWidth = ref(loadPanelWidth(viewportWidth.value))
const isPanelResizing = ref(false)
let resizeStartX = 0
let resizeStartWidth = 0

const currentLevelDef = computed(() => getLevel(progress.state.currentLevel) ?? getLevel(1)!)
const currentCompleted = computed(() => progress.state.completedLevels.includes(progress.state.currentLevel))
const currentHintsUsed = computed(() => progress.hintsUsedFor(progress.state.currentLevel))
const isLastLevel = computed(() => progress.state.currentLevel >= TOTAL_LEVELS)
const currentMode = computed(() => preferences.state.mode ?? 'guided')
const currentGuideStep = computed(() =>
  progress.guideStepFor(
    progress.state.currentLevel,
    currentLevelDef.value.guide?.length ?? 0,
  ),
)
const panelWidthBounds = computed(() => {
  const shortLandscape =
    viewportWidth.value <= 900 &&
    viewportHeight.value <= 600 &&
    viewportWidth.value > viewportHeight.value

  if (shortLandscape) {
    return { min: 280, max: Math.max(280, Math.min(380, viewportWidth.value - 382)) }
  }

  return {
    min: PANEL_MIN_WIDTH,
    max: Math.max(
      PANEL_MIN_WIDTH,
      Math.min(PANEL_MAX_WIDTH, viewportWidth.value - 68 - 420 - 10),
    ),
  }
})
const effectiveMissionPanelWidth = computed(() =>
  clamp(
    missionPanelWidth.value,
    panelWidthBounds.value.min,
    panelWidthBounds.value.max,
  ),
)
const workspaceStyle = computed(() => ({
  '--mission-panel-width': `${effectiveMissionPanelWidth.value}px`,
}))

let unsubscribeDisplay: (() => void) | null = null

onMounted(() => {
  // 显示文本 → 终端；终端输入 → 虚拟机串口
  unsubscribeDisplay = vm.onDisplay((data) => {
    terminalRef.value?.write(data)
  })
  window.addEventListener('resize', handleViewportResize)
  window.visualViewport?.addEventListener('resize', handleViewportResize)
  void vm.boot()
})

onBeforeUnmount(() => {
  unsubscribeDisplay?.()
  unsubscribeDisplay = null
  window.removeEventListener('resize', handleViewportResize)
  window.visualViewport?.removeEventListener('resize', handleViewportResize)
  stopPanelResize()
  void vm.dispose()
})

function handleViewportResize(): void {
  viewportWidth.value = window.innerWidth
  viewportHeight.value = window.innerHeight
}

function persistPanelWidth(): void {
  layoutStorage.setItem(PANEL_WIDTH_STORAGE_KEY, String(Math.round(missionPanelWidth.value)))
}

function startPanelResize(event: PointerEvent): void {
  if (event.button !== 0) return
  const handle = event.currentTarget
  if (!(handle instanceof HTMLElement)) return

  resizeStartX = event.clientX
  resizeStartWidth = effectiveMissionPanelWidth.value
  isPanelResizing.value = true
  handle.setPointerCapture(event.pointerId)
  document.documentElement.classList.add('is-panel-resizing')
  event.preventDefault()
}

function movePanelResize(event: PointerEvent): void {
  if (!isPanelResizing.value) return
  const nextWidth = resizeStartWidth - (event.clientX - resizeStartX)
  missionPanelWidth.value = clamp(
    nextWidth,
    panelWidthBounds.value.min,
    panelWidthBounds.value.max,
  )
}

function stopPanelResize(): void {
  if (!isPanelResizing.value) return
  isPanelResizing.value = false
  document.documentElement.classList.remove('is-panel-resizing')
  persistPanelWidth()
}

function resetPanelWidth(): void {
  missionPanelWidth.value = clamp(
    defaultPanelWidth(viewportWidth.value),
    panelWidthBounds.value.min,
    panelWidthBounds.value.max,
  )
  persistPanelWidth()
}

function handlePanelResizeKeydown(event: KeyboardEvent): void {
  const step = event.shiftKey ? 32 : 12
  let nextWidth = effectiveMissionPanelWidth.value

  if (event.key === 'ArrowLeft') nextWidth += step
  else if (event.key === 'ArrowRight') nextWidth -= step
  else if (event.key === 'Home') nextWidth = panelWidthBounds.value.min
  else if (event.key === 'End') nextWidth = panelWidthBounds.value.max
  else return

  event.preventDefault()
  missionPanelWidth.value = clamp(
    nextWidth,
    panelWidthBounds.value.min,
    panelWidthBounds.value.max,
  )
  persistPanelWidth()
}

function handleTerminalInput(data: string): void {
  vm.sendSerial(data)
}

function handleRunCommand(command: string): void {
  // runCommand 会先清空终端未提交的输入，避免与已有内容拼接
  vm.runCommand(command)
  terminalRef.value?.focus()
}

function handleRunDemo(): void {
  handleRunCommand('echo "hello, HASHTEAM"')
}

function handleNextLevel(): void {
  if (isLastLevel.value) {
    showCompletion.value = true
    return
  }
  vm.gotoLevel(progress.state.currentLevel + 1)
}

function handleSelectLevel(level: number): void {
  if (level === progress.state.currentLevel) {
    terminalRef.value?.focus()
    return
  }
  vm.gotoLevel(level)
  terminalRef.value?.focus()
}

function handleResetLevel(): void {
  progress.resetGuide(progress.state.currentLevel)
  vm.resetCurrentLevel()
}

function handleResetAll(): void {
  // 先同步清空 LocalStorage 中的进度（resetAllProgress 是同步的），
  // 再刷新网页：刷新后 loadProgress 读到全新空进度，VM 也从全新 Linux 环境启动。
  progress.resetAll()
  window.location.reload()
}

function handleCompleteOnboarding(): void {
  preferences.completeOnboarding()
  progress.dismissProgressResetNotice()
  showOnboarding.value = false
  terminalRef.value?.focus()
}
</script>

<template>
  <div class="app-shell">
    <a class="skip-link" href="#lab-workspace">跳到实验工作台</a>
    <TopBar
      :completed-count="progress.state.completedLevels.length"
      :total="TOTAL_LEVELS"
      :mode="currentMode"
      :current-level="progress.state.currentLevel"
      :current-level-name="currentLevelDef.name"
      @reset-level="handleResetLevel"
      @reset-all="handleResetAll"
      @about="showAbout = true"
      @help="showOnboarding = true"
      @change-mode="preferences.setMode"
    />

    <Transition name="workspace-swap" mode="out-in">
      <main
        v-if="!showCompletion"
        id="lab-workspace"
        key="workspace"
        class="workspace"
        :class="{ 'is-resizing': isPanelResizing }"
        :style="workspaceStyle"
      >
        <LevelRail
          :levels="LEVELS"
          :current-level="progress.state.currentLevel"
          :completed-levels="progress.state.completedLevels"
          @select="handleSelectLevel"
        />
        <section class="terminal-pane">
          <header class="terminal-header">
            <div class="terminal-title">
              <AppIcon name="terminal" :size="16" />
              <span>Linux 终端</span>
              <code>guest@hashteam</code>
            </div>
            <div class="vm-status" role="status" aria-label="本地虚拟机已连接">
              <span class="status-dot" aria-hidden="true" />
              <AppIcon name="server" :size="14" />
              <span>本地 VM</span>
            </div>
          </header>
          <div class="terminal-surface">
            <LabTerminal ref="terminalRef" @input="handleTerminalInput" />
          </div>
        </section>
        <div
          class="panel-resizer"
          role="separator"
          tabindex="0"
          aria-label="调整任务栏宽度"
          aria-orientation="vertical"
          :aria-valuemin="panelWidthBounds.min"
          :aria-valuemax="panelWidthBounds.max"
          :aria-valuenow="Math.round(effectiveMissionPanelWidth)"
          :aria-valuetext="`${Math.round(effectiveMissionPanelWidth)} 像素`"
          data-tooltip="拖动调整任务栏"
          data-tooltip-placement="left"
          @pointerdown="startPanelResize"
          @pointermove="movePanelResize"
          @pointerup="stopPanelResize"
          @pointercancel="stopPanelResize"
          @dblclick="resetPanelWidth"
          @keydown="handlePanelResizeKeydown"
        >
          <span class="resizer-grip" aria-hidden="true" />
        </div>
        <MissionPanel
          :level="currentLevelDef"
          :completed="currentCompleted"
          :hints-used="currentHintsUsed"
          :is-last="isLastLevel"
          :mode="currentMode"
          :guide-step="currentGuideStep"
          @next="handleNextLevel"
          @use-hint="progress.useHint"
          @run-command="handleRunCommand"
          @advance-guide="progress.advanceGuide"
          @change-mode="preferences.setMode"
        />
      </main>
      <CompletionPage v-else key="completion" @restart="handleResetAll" />
    </Transition>

    <Transition name="overlay-fade">
      <LoadingScreen
        v-if="vm.stage.value !== 'ready'"
        :stage="vm.stage.value"
        :error-message="vm.errorMessage.value"
        @retry="vm.boot"
      />
    </Transition>
    <Transition name="overlay-fade">
      <AboutModal v-if="showAbout" @close="showAbout = false" />
    </Transition>
    <Transition name="overlay-fade">
      <OnboardingDialog
        v-if="vm.stage.value === 'ready' && showOnboarding"
        :mode="preferences.state.mode"
        :progress-reset-notice="progress.progressResetNotice.value"
        @select-mode="preferences.setMode"
        @run-demo="handleRunDemo"
        @complete="handleCompleteOnboarding"
      />
    </Transition>
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100svh;
  height: 100dvh;
  overflow: hidden;
  background: var(--bg-canvas);
  color: var(--text-secondary);
}

.skip-link {
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 100;
  padding: 8px 12px;
  color: var(--bg-canvas);
  font-size: 13px;
  font-weight: 700;
  background: var(--accent-cyan);
  border-radius: 6px;
  transform: translateY(-140%);
  transition: transform 160ms ease;
}

.skip-link:focus {
  transform: translateY(0);
}

.workspace {
  flex: 1;
  display: grid;
  grid-template-columns: 68px minmax(0, 1fr) 10px var(--mission-panel-width);
  min-height: 0;
  overflow: hidden;
}

.workspace:not(.is-resizing) {
  transition: grid-template-columns var(--duration-normal) var(--ease-out);
}

.terminal-pane {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg-canvas);
}

.panel-resizer {
  position: relative;
  z-index: 4;
  min-width: 10px;
  display: grid;
  place-items: center;
  padding: 0;
  background: var(--surface-0);
  border-right: var(--hairline) solid var(--border-subtle);
  border-left: var(--hairline) solid var(--border-subtle);
  cursor: col-resize;
  touch-action: none;
  transition: background-color var(--duration-normal) ease, border-color var(--duration-normal) ease;
}

.resizer-grip {
  width: 3px;
  height: 44px;
  background: var(--border-strong);
  border-radius: 3px;
  box-shadow: 0 -8px 0 -1px var(--border-strong), 0 8px 0 -1px var(--border-strong);
  transition: height var(--duration-normal) var(--ease-out), background-color var(--duration-normal) ease, box-shadow var(--duration-normal) ease;
}

.panel-resizer:hover,
.panel-resizer:focus-visible,
.panel-resizer:active {
  background: var(--accent-cyan-soft);
  border-color: var(--accent-cyan-border);
}

.panel-resizer:hover .resizer-grip,
.panel-resizer:focus-visible .resizer-grip,
.panel-resizer:active .resizer-grip,
.workspace.is-resizing .resizer-grip {
  height: 56px;
  background: var(--accent-cyan);
  box-shadow: 0 -9px 0 -1px var(--accent-cyan), 0 9px 0 -1px var(--accent-cyan);
}

.terminal-header {
  height: 48px;
  min-height: 48px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 16px;
  background: var(--surface-1);
  border-bottom: var(--hairline) solid var(--border-subtle);
}

.terminal-title,
.vm-status {
  display: flex;
  align-items: center;
}

.terminal-title {
  min-width: 0;
  gap: 9px;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 680;
}

.terminal-title > svg {
  width: 28px;
  height: 28px;
  padding: 6px;
  color: var(--accent-cyan);
  background: var(--accent-cyan-soft);
  border: var(--hairline) solid var(--accent-cyan-border);
  border-radius: 7px;
}

.terminal-title code {
  overflow: hidden;
  color: var(--text-faint);
  font: 500 11px/1 var(--font-mono);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vm-status {
  flex: 0 0 auto;
  gap: 7px;
  padding: 5px 8px;
  color: var(--text-muted);
  font-size: 10px;
  font-weight: 600;
  background: var(--surface-2);
  border: var(--hairline) solid var(--border-subtle);
  border-radius: 7px;
}

.status-dot {
  width: 6px;
  height: 6px;
  background: var(--accent-green);
  border-radius: 50%;
  box-shadow: 0 0 0 3px var(--accent-green-soft);
  animation: status-pulse 2.8s ease-in-out infinite;
}

.terminal-surface {
  flex: 1;
  min-height: 0;
  padding: clamp(10px, 1.15vw, 18px);
  background: var(--bg-canvas);
}

.workspace-swap-enter-active,
.workspace-swap-leave-active {
  transition: opacity var(--duration-normal) ease, transform var(--duration-slow) var(--ease-out);
}

.workspace-swap-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.workspace-swap-leave-to {
  opacity: 0;
  transform: translateY(-5px);
}

.overlay-fade-enter-active,
.overlay-fade-leave-active {
  transition: opacity var(--duration-normal) ease;
}

.overlay-fade-enter-from,
.overlay-fade-leave-to {
  opacity: 0;
}

@keyframes status-pulse {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }

  50% {
    opacity: 0.72;
    transform: scale(0.82);
  }
}

@media (max-width: 900px) {
  .workspace {
    grid-template-columns: 1fr;
    grid-template-rows: 64px minmax(300px, 42vh) minmax(300px, 1fr);
    overflow-y: auto;
  }

  .terminal-pane {
    border-right: none;
    border-bottom: var(--hairline) solid var(--border-subtle);
  }

  .panel-resizer {
    display: none;
  }
}

@media (max-width: 900px) and (max-height: 600px) and (orientation: landscape) {
  .workspace {
    grid-template-columns: 56px minmax(0, 1fr) 8px var(--mission-panel-width);
    grid-template-rows: minmax(0, 1fr);
    overflow: hidden;
  }

  .terminal-pane {
    border-right: 0;
    border-bottom: 0;
  }

  .panel-resizer {
    min-width: 8px;
    display: grid;
  }

  .terminal-header {
    height: 40px;
    min-height: 40px;
    padding-inline: 10px;
  }

  .terminal-title > svg {
    width: 26px;
    height: 26px;
    padding: 5px;
  }

  .terminal-surface {
    padding: 6px;
  }
}

@media (min-width: 901px) and (max-height: 680px) {
  .terminal-header {
    height: 40px;
    min-height: 40px;
  }

  .terminal-surface {
    padding: 8px;
  }
}

@media (max-width: 560px) and (min-height: 601px) {
  .workspace {
    grid-template-rows: 64px minmax(260px, 38vh) minmax(320px, 1fr);
  }

  .terminal-header {
    padding-inline: 12px;
  }

  .terminal-surface {
    padding: 8px;
  }

}

@media (max-width: 560px) {
  .terminal-title {
    gap: 7px;
    white-space: nowrap;
  }

  .terminal-title code,
  .vm-status span:last-child {
    display: none;
  }

  .vm-status {
    padding-inline: 7px;
  }
}
</style>

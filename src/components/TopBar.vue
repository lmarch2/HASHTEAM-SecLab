<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import type { LabMode } from '../types/lab'
import AppIcon from './AppIcon.vue'

const props = defineProps<{
  completedCount: number
  total: number
  mode: LabMode
  currentLevel?: number
  currentLevelName?: string
}>()

const emit = defineEmits<{
  (e: 'reset-level'): void
  (e: 'reset-all'): void
  (e: 'about'): void
  (e: 'help'): void
  (e: 'change-mode', mode: LabMode): void
}>()

/** 「重新开始」需要二次确认：第一次点击后按钮进入确认态 */
const confirming = ref(false)
let confirmTimer: number | null = null
const progressPercent = computed(() =>
  props.total > 0 ? Math.round((props.completedCount / props.total) * 100) : 0,
)

function handleResetAll(): void {
  if (!confirming.value) {
    confirming.value = true
    confirmTimer = window.setTimeout(() => {
      confirming.value = false
      confirmTimer = null
    }, 3000)
    return
  }
  if (confirmTimer !== null) {
    window.clearTimeout(confirmTimer)
    confirmTimer = null
  }
  confirming.value = false
  emit('reset-all')
}

onBeforeUnmount(() => {
  if (confirmTimer !== null) window.clearTimeout(confirmTimer)
})
</script>

<template>
  <header class="topbar">
    <div class="brand">
      <span class="brand-mark" aria-hidden="true">#</span>
      <span class="brand-lockup">
        <strong class="brand-name">HASHTEAM</strong>
        <span class="brand-sub">Security Lab</span>
      </span>
    </div>

    <Transition name="context-shift" mode="out-in">
      <div
        v-if="currentLevel"
        :key="currentLevel"
        class="workspace-context"
        aria-label="当前位置"
      >
        <span>实验工作台</span>
        <i aria-hidden="true" />
        <strong>第 {{ currentLevel }} 关</strong>
        <span v-if="currentLevelName" class="context-name">{{ currentLevelName }}</span>
      </div>
    </Transition>

    <div class="topbar-controls">
      <div
        class="progress"
        title="关卡进度"
        role="progressbar"
        aria-label="已完成关卡"
        aria-valuemin="0"
        :aria-valuemax="total"
        :aria-valuenow="completedCount"
      >
        <span class="progress-copy">
          <span class="progress-label">学习进度</span>
          <strong class="progress-value">{{ completedCount }} / {{ total }}</strong>
        </span>
        <span class="progress-track" aria-hidden="true">
          <i :style="{ width: `${progressPercent}%` }" />
        </span>
      </div>

      <nav class="actions">
        <div class="mode-segment" aria-label="学习模式">
          <span class="mode-indicator" :class="{ challenge: mode === 'challenge' }" aria-hidden="true" />
          <button
            type="button"
            :class="{ active: mode === 'guided' }"
            :aria-pressed="mode === 'guided'"
            aria-label="引导模式"
            title="引导模式"
            @click="emit('change-mode', 'guided')"
          >
            <AppIcon name="book-open" :size="15" />
            <span>引导</span>
          </button>
          <button
            type="button"
            :class="{ active: mode === 'challenge' }"
            :aria-pressed="mode === 'challenge'"
            aria-label="挑战模式"
            title="挑战模式"
            @click="emit('change-mode', 'challenge')"
          >
            <AppIcon name="crosshair" :size="15" />
            <span>挑战</span>
          </button>
        </div>

        <div class="tool-group">
          <button
            type="button"
            class="icon-btn"
            aria-label="操作帮助"
            data-tooltip="操作帮助"
            data-tooltip-placement="bottom"
            @click="emit('help')"
          >
            <AppIcon name="help-circle" />
            <span class="visually-hidden">操作帮助</span>
          </button>
          <button
            type="button"
            class="icon-btn"
            aria-label="重置本关"
            data-tooltip="重置本关"
            data-tooltip-placement="bottom"
            @click="emit('reset-level')"
          >
            <AppIcon name="rotate-ccw" />
            <span class="visually-hidden">重置本关</span>
          </button>
          <button
            type="button"
            class="icon-btn restart-btn"
            :class="{ confirming }"
            :aria-label="confirming ? '再次点击以确认重新开始' : '重新开始全部关卡'"
            :data-tooltip="confirming ? '再次点击确认' : '重新开始'"
            data-tooltip-placement="bottom"
            @click="handleResetAll"
          >
            <AppIcon name="server" />
            <span class="visually-hidden">{{ confirming ? '确认重新开始？' : '重新开始' }}</span>
          </button>
          <button
            type="button"
            class="icon-btn"
            aria-label="关于实验室"
            data-tooltip="关于实验室"
            data-tooltip-placement="bottom-end"
            @click="emit('about')"
          >
            <AppIcon name="info" />
            <span class="visually-hidden">关于实验室</span>
          </button>
        </div>
      </nav>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  position: relative;
  z-index: 10;
  display: grid;
  grid-template-columns: minmax(max-content, 1fr) auto minmax(max-content, 1fr);
  align-items: center;
  column-gap: clamp(20px, 2.4vw, 46px);
  height: calc(64px + var(--safe-top));
  padding: var(--safe-top) calc(20px + var(--safe-right)) 0 calc(20px + var(--safe-left));
  background: rgba(15, 20, 22, 0.96);
  backdrop-filter: blur(16px) saturate(120%);
  border-bottom: var(--hairline) solid var(--border-subtle);
  box-shadow: 0 8px 26px rgba(0, 0, 0, 0.1);
  flex-shrink: 0;
}

.brand {
  justify-self: start;
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
  white-space: nowrap;
}

.brand-mark {
  flex: 0 0 auto;
  color: #61b8ef;
  font-family: var(--font-display);
  font-size: 27px;
  font-weight: 780;
  line-height: 1;
}

.brand-lockup {
  display: flex;
  align-items: baseline;
  gap: 12px;
  min-width: 0;
}

.brand-name {
  color: #e7ecf6;
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 740;
  line-height: 1;
}

.brand-sub {
  color: #868ea3;
  font-size: 14px;
  font-weight: 450;
  line-height: 1;
}

.workspace-context {
  min-width: 0;
  justify-self: center;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-faint);
  font-size: 12px;
  white-space: nowrap;
}

.workspace-context i {
  width: 3px;
  height: 3px;
  flex: 0 0 auto;
  background: var(--text-faint);
  border-radius: 50%;
}

.workspace-context strong {
  color: var(--accent-cyan);
  font-weight: 680;
}

.context-name {
  max-width: 180px;
  overflow: hidden;
  color: var(--text-muted);
  text-overflow: ellipsis;
}

.topbar-controls {
  min-width: 0;
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 12px;
}

.progress {
  width: 132px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.progress-copy {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.progress-label,
.progress-value {
  font-size: 10px;
}

.progress-label {
  color: var(--text-faint);
}

.progress-value {
  color: var(--text-secondary);
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.progress-track {
  width: 100%;
  height: 4px;
  overflow: hidden;
  background: var(--surface-3);
  border-radius: 3px;
}

.progress-track i {
  display: block;
  height: 100%;
  background: var(--accent-green);
  border-radius: inherit;
  box-shadow: 0 0 12px rgba(134, 211, 155, 0.32);
  transition: width var(--duration-slow) var(--ease-out);
}

.actions {
  display: flex;
  align-items: center;
  gap: 9px;
}

.mode-segment {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 2px;
  padding: 3px;
  background: rgba(9, 12, 14, 0.72);
  border: var(--hairline) solid var(--border-subtle);
  border-radius: 8px;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.025);
}

.mode-indicator {
  position: absolute;
  top: 3px;
  bottom: 3px;
  left: 3px;
  width: calc((100% - 8px) / 2);
  background: var(--surface-raised);
  border: var(--hairline) solid var(--border-strong);
  border-radius: 6px;
  box-shadow: var(--shadow-control);
  transition: transform var(--duration-slow) var(--ease-out);
}

.mode-indicator.challenge {
  transform: translateX(calc(100% + 2px));
}

.mode-segment button {
  position: relative;
  z-index: 1;
  width: 62px;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 0 8px;
  color: var(--text-faint);
  font-size: 11px;
  font-weight: 650;
  background: transparent;
  border: 0;
  border-radius: 5px;
  cursor: pointer;
  transition: color 180ms ease, background 180ms ease;
}

.mode-segment button:hover {
  color: var(--text-secondary);
}

.mode-segment button.active {
  color: var(--accent-cyan);
}

.tool-group {
  display: flex;
  gap: 2px;
  padding: 3px;
  background: rgba(9, 12, 14, 0.52);
  border: var(--hairline) solid var(--border-subtle);
  border-radius: 8px;
}

.icon-btn {
  position: relative;
  min-width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 0 9px;
  color: var(--text-faint);
  background: transparent;
  border: var(--hairline) solid transparent;
  border-radius: 6px;
  cursor: pointer;
  transition: color 180ms ease, background 180ms ease, border-color 180ms ease;
}

.icon-btn:hover {
  color: var(--text-primary);
  background: var(--surface-3);
  border-color: var(--border-subtle);
  box-shadow: 0 5px 16px rgba(0, 0, 0, 0.16);
}

.icon-btn:hover svg {
  transform: translateY(-1px);
}

.restart-btn.confirming {
  color: #ffd3d6;
  background: rgba(225, 121, 130, 0.12);
  border-color: rgba(225, 121, 130, 0.34);
}

.restart-btn.confirming::after {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 20;
  width: 76px;
  padding: 5px 7px;
  color: #ffd3d6;
  font-size: 10px;
  text-align: center;
  white-space: nowrap;
  background: #26171a;
  border: 1px solid rgba(225, 121, 130, 0.34);
  border-radius: 5px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28);
  content: '再次点击确认';
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.context-shift-enter-active,
.context-shift-leave-active {
  transition: opacity var(--duration-normal) ease, transform var(--duration-slow) var(--ease-out);
}

.context-shift-enter-from {
  opacity: 0;
  transform: translateX(8px);
}

.context-shift-leave-to {
  opacity: 0;
  transform: translateX(-6px);
}

@media (max-width: 1280px) {
  .topbar {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .workspace-context {
    display: none;
  }
}

@media (max-width: 720px) {
  .topbar {
    height: auto;
    grid-template-areas:
      'brand progress'
      'actions actions';
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 9px 12px;
    padding: calc(9px + var(--safe-top)) calc(12px + var(--safe-right)) 8px calc(12px + var(--safe-left));
  }

  .brand {
    grid-area: brand;
    min-width: 0;
  }

  .topbar-controls {
    display: contents;
  }

  .progress {
    grid-area: progress;
    width: 104px;
  }

  .actions {
    grid-area: actions;
    justify-content: space-between;
  }
}

@media (min-width: 721px) and (max-height: 600px) {
  .topbar {
    height: calc(56px + var(--safe-top));
  }

  .mode-segment button,
  .icon-btn {
    height: 40px;
    min-height: 40px;
  }
}

@media (max-width: 430px) {
  .brand-sub,
  .progress-label {
    display: none;
  }

  .progress-copy {
    justify-content: flex-end;
  }

  .actions {
    justify-content: space-between;
    gap: 4px;
  }

  .mode-segment button {
    padding-inline: 8px;
  }

  .icon-btn {
    min-width: 44px;
    height: 44px;
    padding-inline: 7px;
  }
}

@media (max-width: 360px) {
  .mode-segment button {
    width: 44px;
    padding-inline: 0;
    justify-content: center;
  }

  .mode-segment button span {
    display: none;
  }

  .actions {
    gap: 2px;
  }
}
</style>

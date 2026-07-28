<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import type { BootStage } from '../types/lab'
import { subscribe, type BootLogEntry } from '../services/boot-logger'
import AppIcon from './AppIcon.vue'

const props = defineProps<{
  stage: BootStage
  errorMessage: string | null
}>()

const emit = defineEmits<{
  (e: 'retry'): void
}>()

interface StageItem {
  key: BootStage
  label: string
}

const STAGES: StageItem[] = [
  { key: 'loading-assets', label: '正在加载虚拟机资源' },
  { key: 'starting-linux', label: '正在启动 Linux' },
  { key: 'preparing-env', label: '正在准备实验环境' },
  { key: 'ready', label: '环境已就绪' },
]

const stageOrder: Record<BootStage, number> = {
  idle: -1,
  'loading-assets': 0,
  'starting-linux': 1,
  'preparing-env': 2,
  ready: 3,
  error: -2,
}

const currentOrder = computed(() => stageOrder[props.stage])

function stageState(key: BootStage): 'done' | 'active' | 'pending' {
  const order = stageOrder[key]
  if (order < currentOrder.value) return 'done'
  if (order === currentOrder.value) return 'active'
  return 'pending'
}

// 启动日志：订阅 boot-logger，界面实时显示串口/协议/阶段事件
const logs = ref<BootLogEntry[]>([])
const showLogs = ref(false)
const unsubscribe = subscribe((entries) => {
  logs.value = entries
  // 卡在 preparing-env 时自动展开日志，便于排查
  if (props.stage === 'preparing-env') showLogs.value = true
})
onBeforeUnmount(() => unsubscribe())

const logContainer = ref<HTMLDivElement | null>(null)
function toggleLogs(): void {
  showLogs.value = !showLogs.value
}
</script>

<template>
  <div
    class="loading-overlay"
    :role="stage === 'error' ? 'alert' : 'status'"
    :aria-live="stage === 'error' ? 'assertive' : 'polite'"
    :aria-busy="stage !== 'error'"
    aria-label="Linux 实验环境启动状态"
  >
    <div class="loading-card">
      <div class="loading-brand">
        <span class="mark"><AppIcon name="hash" :size="16" /></span>
        <span>HASHTEAM</span>
        <span class="sub">Security Lab</span>
      </div>

      <template v-if="stage !== 'error'">
        <ul class="stage-list">
          <li v-for="item in STAGES" :key="item.key" class="stage-item" :class="stageState(item.key)">
            <span class="stage-icon">
              <AppIcon v-if="stageState(item.key) === 'done'" name="check" :size="15" />
              <template v-else-if="stageState(item.key) === 'active'"><span class="spinner" aria-hidden="true" /></template>
              <span v-else class="pending-dot" aria-hidden="true" />
            </span>
            <span>{{ item.label }}</span>
          </li>
        </ul>
        <p class="loading-note">Linux 正在你的浏览器里本地启动，首次加载需要一些时间。</p>

        <div class="log-panel">
          <button
            type="button"
            class="log-toggle"
            :aria-expanded="showLogs"
            aria-controls="boot-log-list"
            @click="toggleLogs"
          >
            <AppIcon name="chevron-right" :size="14" :class="{ open: showLogs }" />
            <span>启动日志 ({{ logs.length }})</span>
          </button>
          <div v-if="showLogs" id="boot-log-list" ref="logContainer" class="log-list">
            <p v-if="logs.length === 0" class="log-empty">暂无日志</p>
            <div
              v-for="entry in logs.slice(-80)"
              :key="entry.seq"
              class="log-line"
              :class="`log-${entry.level}`"
            >
              <span class="log-time">+{{ entry.time }}ms</span>
              <span class="log-source">{{ entry.source }}</span>
              <span class="log-text">{{ entry.text }}</span>
            </div>
          </div>
        </div>
      </template>

      <template v-else>
        <div class="error-box">
          <p class="error-title">加载失败</p>
          <p class="error-message">{{ errorMessage ?? '未知错误' }}</p>
          <button type="button" class="btn-retry" @click="emit('retry')">
            <AppIcon name="rotate-ccw" :size="16" />
            <span>重试</span>
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.loading-overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  width: 100%;
  height: 100vh;
  height: 100svh;
  height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(20px + var(--safe-top)) calc(20px + var(--safe-right)) calc(20px + var(--safe-bottom)) calc(20px + var(--safe-left));
  background: rgba(6, 9, 10, 0.95);
  backdrop-filter: blur(10px) saturate(115%);
  box-sizing: border-box;
}

.loading-card {
  width: min(420px, 100%);
  max-height: 100%;
  overflow-y: auto;
  padding: 32px;
  box-sizing: border-box;
  background: var(--surface-1);
  border: var(--hairline) solid var(--border-strong);
  border-radius: 8px;
  box-shadow: var(--shadow-dialog);
  animation: loading-rise var(--duration-slow) var(--ease-out) both;
}

.loading-brand {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  font-family: var(--font-display);
  font-size: 19px;
  font-weight: 740;
  color: var(--text-primary);
  margin-bottom: 24px;
  text-align: center;
}

.loading-brand .mark {
  color: var(--accent-coral);
  line-height: 0;
  filter: drop-shadow(0 5px 12px rgba(225, 123, 89, 0.28));
}

.loading-brand .sub {
  color: var(--text-faint);
  font-size: 14px;
  font-weight: 400;
}

.stage-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.stage-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 4px;
  font-size: 14px;
  color: var(--text-faint);
  transition: color var(--duration-normal) ease, transform var(--duration-normal) var(--ease-out);
}

.stage-item.active {
  color: var(--text-primary);
  transform: translateX(3px);
}

.stage-item.done {
  color: var(--accent-green);
}

.stage-icon {
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
}

.pending-dot {
  width: 5px;
  height: 5px;
  background: var(--border-strong);
  border-radius: 50%;
}

.spinner {
  width: 14px;
  height: 14px;
  border: 2px solid var(--accent-cyan-border);
  border-top-color: var(--accent-cyan);
  border-radius: 50%;
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.loading-note {
  margin: 20px 0 0;
  font-size: 12px;
  color: var(--text-faint);
  text-align: center;
  line-height: 1.6;
}

.error-box {
  text-align: center;
}

.error-title {
  margin: 0 0 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--accent-red);
}

.error-message {
  margin: 0 0 20px;
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.7;
  word-break: break-all;
}

.btn-retry {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 8px 24px;
  font-size: 14px;
  color: #08201f;
  font-weight: 700;
  background: var(--accent-cyan);
  border: none;
  border-radius: 7px;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(101, 212, 206, 0.14), inset 0 1px rgba(255, 255, 255, 0.24);
}

.btn-retry:hover {
  background: var(--accent-cyan-hover);
  transform: translateY(-1px);
}

.log-panel {
  margin-top: 16px;
  text-align: left;
}

.log-toggle {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: none;
  border: none;
  color: var(--text-muted);
  font-size: 12px;
  cursor: pointer;
  padding: 4px 0;
  font-family: inherit;
}

.log-toggle:hover {
  color: var(--text-secondary);
}

.log-toggle svg {
  transition: transform 180ms ease;
}

.log-toggle svg.open {
  transform: rotate(90deg);
}

.log-list {
  margin-top: 8px;
  max-height: 180px;
  overflow-y: auto;
  padding: 8px 10px;
  background: var(--surface-0);
  border: var(--hairline) solid var(--border-subtle);
  border-radius: 7px;
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1.6;
}

.log-empty {
  margin: 0;
  color: var(--text-faint);
}

.log-line {
  display: grid;
  grid-template-columns: 64px 60px 1fr;
  gap: 8px;
  white-space: pre-wrap;
  word-break: break-all;
  color: var(--text-secondary);
}

.log-time {
  color: var(--text-faint);
}

.log-source {
  color: var(--accent-cyan);
}

.log-text {
  color: var(--text-secondary);
}

.log-line.log-warn .log-text {
  color: var(--accent-amber);
}

.log-line.log-error .log-text {
  color: var(--accent-red);
}

@keyframes loading-rise {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.985);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (max-width: 480px) {
  .loading-overlay {
    padding: calc(12px + var(--safe-top)) calc(12px + var(--safe-right)) calc(12px + var(--safe-bottom)) calc(12px + var(--safe-left));
  }

  .loading-card {
    padding: 24px 20px;
  }
}

@media (max-width: 360px) {
  .loading-brand .sub {
    display: none;
  }

  .log-list {
    padding-inline: 7px;
  }

  .log-line {
    grid-template-columns: 52px minmax(44px, 58px) minmax(0, 1fr);
    gap: 6px;
  }
}

@media (max-height: 600px) {
  .loading-overlay {
    align-items: stretch;
    padding-top: calc(8px + var(--safe-top));
    padding-bottom: calc(8px + var(--safe-bottom));
  }

  .loading-card {
    margin: auto;
    padding-top: 16px;
    padding-bottom: 16px;
  }

  .loading-brand {
    margin-bottom: 12px;
  }

  .stage-item {
    padding-block: 6px;
  }

  .loading-note {
    margin-top: 10px;
  }

  .log-panel {
    margin-top: 8px;
  }

  .log-list {
    max-height: min(120px, 24dvh);
  }
}
</style>

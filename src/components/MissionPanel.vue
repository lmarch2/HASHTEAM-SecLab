<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { GuideStep, LabMode, LevelDef } from '../types/lab'
import LevelCompleteDialog from './LevelCompleteDialog.vue'
import AppIcon from './AppIcon.vue'

const props = defineProps<{
  level: LevelDef
  completed: boolean
  hintsUsed: number
  isLast: boolean
  mode: LabMode
  guideStep: number
}>()

const emit = defineEmits<{
  (e: 'next'): void
  (e: 'use-hint', level: number): void
  (e: 'run-command', command: string): void
  (e: 'advance-guide', level: number, totalSteps: number): void
  (e: 'change-mode', mode: LabMode): void
}>()

const visibleHints = computed(() => props.level.hints.slice(0, props.hintsUsed))
const hasMoreHints = computed(() => props.hintsUsed < props.level.hints.length)
const guide = computed(() => props.level.guide ?? [])
const currentGuideIndex = computed(() => {
  if (guide.value.length === 0) return 0
  return Math.min(props.guideStep, guide.value.length - 1)
})
const currentGuide = computed<GuideStep | undefined>(() => guide.value[currentGuideIndex.value])
const viewedGuide = computed(() => guide.value.slice(0, currentGuideIndex.value))
const hasNextGuide = computed(() => currentGuideIndex.value < guide.value.length - 1)
const panelScrollRef = ref<HTMLElement | null>(null)
const showCompletionPrompt = ref(false)
const activeTab = ref<'task' | 'hints' | 'summary'>('task')

watch(
  () => props.completed,
  (completed, wasCompleted) => {
    if (!completed || wasCompleted) return
    showCompletionPrompt.value = true
    activeTab.value = 'summary'
    void nextTick(() => {
      if (panelScrollRef.value !== null) panelScrollRef.value.scrollTop = 0
    })
  },
)

watch(
  () => props.level.id,
  () => {
    showCompletionPrompt.value = false
    activeTab.value = props.completed ? 'summary' : 'task'
  },
)

function isCommandTemplate(command: string): boolean {
  return /<[^<>\n]+>/.test(command)
}

function runGuideCommand(command: string): void {
  if (isCommandTemplate(command)) return
  emit('run-command', command)
}

function enterNextLevel(): void {
  showCompletionPrompt.value = false
  emit('next')
}
</script>

<template>
  <aside class="mission-panel">
    <header class="panel-header">
      <div class="level-meta">
        <span class="level-context">
          <span class="level-index">第 {{ level.id }} 关</span>
          <i aria-hidden="true" />
          <span>{{ level.tagline }}</span>
        </span>
        <span class="level-status">
          <span class="mode-badge">{{ mode === 'guided' ? '引导模式' : '挑战模式' }}</span>
          <span v-if="completed" class="done-badge" role="status" aria-live="polite">
            <AppIcon name="check" :size="12" /> 已完成
          </span>
        </span>
      </div>
      <h2 class="level-name">{{ level.name }}</h2>
    </header>

    <nav class="panel-tabs" aria-label="任务信息">
      <span class="tab-indicator" :class="`is-${activeTab}`" aria-hidden="true" />
      <button type="button" :class="{ active: activeTab === 'task' }" @click="activeTab = 'task'">
        <AppIcon name="list-checks" :size="15" />
        <span>任务</span>
      </button>
      <button type="button" :class="{ active: activeTab === 'hints' }" @click="activeTab = 'hints'">
        <AppIcon name="lightbulb" :size="15" />
        <span>提示</span>
        <i v-if="hintsUsed > 0">{{ hintsUsed }}</i>
      </button>
      <button type="button" :class="{ active: activeTab === 'summary' }" @click="activeTab = 'summary'">
        <AppIcon name="file-text" :size="15" />
        <span>总结</span>
      </button>
    </nav>

    <div ref="panelScrollRef" class="panel-scroll">
      <section v-show="activeTab === 'task'" class="tab-panel task-panel">
        <section class="story-block" aria-label="任务简报">
          <p class="story">{{ level.story }}</p>
        </section>

        <template v-if="!completed && mode === 'guided'">
        <details class="goals-details">
          <summary>查看本关全部目标（{{ level.goals.length }} 项）</summary>
          <ul class="goals">
            <li v-for="goal in level.goals" :key="goal">{{ goal }}</li>
          </ul>
        </details>

        <Transition name="guide-step" mode="out-in">
        <section
          v-if="currentGuide"
          :key="`${level.id}-${currentGuideIndex}`"
          class="current-action"
          aria-live="polite"
        >
          <header class="action-header">
            <div>
              <span class="action-eyebrow">现在只做这一件事</span>
              <h3>第 {{ currentGuideIndex + 1 }} / {{ guide.length }} 步</h3>
            </div>
            <span class="step-progress" aria-hidden="true">
              <i
                v-for="(_, index) in guide"
                :key="index"
                :class="{ active: index <= currentGuideIndex }"
              />
            </span>
          </header>

          <button
            v-if="currentGuide.command && !isCommandTemplate(currentGuide.command)"
            type="button"
            class="command-run"
            :title="`在终端中运行：${currentGuide.command}`"
            @click="runGuideCommand(currentGuide.command)"
          >
            <span>点击运行</span>
            <code>{{ currentGuide.command }}</code>
          </button>
          <div
            v-else-if="currentGuide.command"
            class="command-template"
            aria-label="需要替换内容的命令模板"
          >
            <span>命令模板 · 先替换尖括号内容</span>
            <code>{{ currentGuide.command }}</code>
          </div>

          <p class="guide-note">{{ currentGuide.note }}</p>

          <button
            v-if="hasNextGuide"
            type="button"
            class="btn-advance"
            @click="emit('advance-guide', level.id, guide.length)"
          >
            <span>我已尝试并看到结果，下一步</span>
            <AppIcon name="chevron-right" :size="16" />
          </button>
          <p v-else class="last-step-note">
            这是最后一步。完成操作后，用下方的验证命令检查结果。
          </p>
        </section>
        </Transition>

        <details v-if="viewedGuide.length > 0" class="history-details">
          <summary>已查看步骤（{{ viewedGuide.length }}）</summary>
          <ol class="history-list">
            <li v-for="(step, index) in viewedGuide" :key="index">
              <span class="history-check">✓</span>
              <div>
                <button
                  v-if="step.command && !isCommandTemplate(step.command)"
                  type="button"
                  class="history-command"
                  @click="runGuideCommand(step.command)"
                >
                  {{ step.command }}
                </button>
                <code v-else-if="step.command" class="history-template">{{ step.command }}</code>
                <p>{{ step.note }}</p>
              </div>
            </li>
          </ol>
        </details>

        <section class="verification">
          <h3>最终验证</h3>
          <p>在终端中运行：</p>
          <code>{{ level.checkUsage }}</code>
        </section>
        </template>

        <template v-else-if="!completed">
        <section class="block">
          <h3>当前目标</h3>
          <ul class="goals">
            <li v-for="goal in level.goals" :key="goal">{{ goal }}</li>
          </ul>
        </section>

        <section class="verification">
          <h3>最终验证</h3>
          <p>完成目标后，在终端中运行：</p>
          <code>{{ level.checkUsage }}</code>
        </section>

        <button type="button" class="btn-switch" @click="emit('change-mode', 'guided')">
          需要分步带领？切换到引导模式
        </button>
        </template>

        <section v-else class="task-complete-inline" role="status">
          <AppIcon name="check" :size="17" />
          <div>
            <strong>任务已验证</strong>
            <span>可在“总结”中查看知识回顾并进入下一关。</span>
          </div>
        </section>
      </section>

      <section v-show="activeTab === 'hints'" class="tab-panel hints-panel">
        <div class="tab-intro">
          <span>按需展开，不影响最终判题</span>
          <strong>{{ hintsUsed }} / {{ level.hints.length }} 条已查看</strong>
        </div>

        <details v-if="mode === 'challenge'" class="commands-details">
          <summary>展开命令备忘（可能包含解题方向）</summary>
          <div class="static-commands">
            <code v-for="command in level.suggestedCommands" :key="command">{{ command }}</code>
          </div>
        </details>

        <section class="block compact-block">
          <h3>{{ mode === 'guided' ? '卡住了？' : '提示' }}</h3>
          <ol v-if="visibleHints.length > 0" class="hints">
            <li v-for="hint in visibleHints" :key="hint">{{ hint }}</li>
          </ol>
          <button
            v-if="hasMoreHints"
            type="button"
            class="btn-hint"
            @click="emit('use-hint', level.id)"
          >
            显示一条提示（{{ hintsUsed + 1 }} / {{ level.hints.length }}）
          </button>
          <p v-else class="hint-note">提示已全部展开，也可以在终端输入 hint。</p>
        </section>

        <section class="hint-command-note">
          <code>hint</code>
          <span>也可以在终端中输入该命令获取下一条提示。</span>
        </section>
      </section>

      <section v-show="activeTab === 'summary'" class="tab-panel summary-panel">
        <template v-if="completed">
          <section class="completion-card" role="status">
            <span class="completion-mark"><AppIcon name="check" :size="18" /></span>
            <div>
              <h3>验证通过</h3>
              <p>你完成了本关的真实环境检查。</p>
            </div>
          </section>

          <section class="next-level-callout" aria-label="下一步">
            <span>{{ isLast ? '全部关卡已经完成' : `第 ${level.id + 1} 关已经解锁` }}</span>
            <button type="button" class="btn-next" @click="enterNextLevel">
              {{ isLast ? '查看通关总结 →' : `立即进入第 ${level.id + 1} 关 →` }}
            </button>
            <p>也可以继续向下查看本关知识总结。</p>
          </section>

          <section v-if="level.takeaway" class="takeaway">
            <h3>这一关的意义</h3>
            <p>{{ level.takeaway }}</p>
          </section>

          <section v-if="level.concepts && level.concepts.length > 0" class="block">
            <h3>核心概念</h3>
            <dl class="concepts">
              <div v-for="concept in level.concepts" :key="concept.term" class="concept">
                <dt>{{ concept.term }}</dt>
                <dd>{{ concept.explanation }}</dd>
              </div>
            </dl>
          </section>

          <section class="block">
            <h3>你已经学会</h3>
            <div class="teaches">
              <span v-for="item in level.teaches" :key="item" class="teach-tag">{{ item }}</span>
            </div>
          </section>
        </template>

        <template v-else>
          <div class="summary-lock">
            <span class="summary-lock-icon"><AppIcon name="lock" :size="18" /></span>
            <h3>完成验证后解锁总结</h3>
            <p>通关后，这里会整理本关对应的安全概念与实际意义。</p>
          </div>
          <section class="block learning-preview">
            <h3>本关涉及</h3>
            <div class="teaches">
              <span v-for="item in level.teaches" :key="item" class="teach-tag">{{ item }}</span>
            </div>
          </section>
        </template>
      </section>
    </div>
    <LevelCompleteDialog
      v-if="showCompletionPrompt"
      :level-id="level.id"
      :level-name="level.name"
      :is-last="isLast"
      @next="enterNextLevel"
      @dismiss="showCompletionPrompt = false"
    />
  </aside>
</template>

<style scoped>
.mission-panel {
  height: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--surface-1);
  box-shadow: var(--shadow-panel);
}

.panel-header {
  flex: 0 0 auto;
  padding: 20px 20px 17px;
}

.level-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.level-context {
  min-width: 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 520;
  line-height: 1.5;
}

.level-context i {
  width: 3px;
  height: 3px;
  flex: 0 0 auto;
  background: var(--text-faint);
  border-radius: 50%;
}

.level-index {
  color: var(--accent-cyan);
  font-weight: 680;
}

.level-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.mode-badge,
.done-badge {
  min-height: 22px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  font-size: 10px;
  font-weight: 650;
  line-height: 1;
  border-radius: 5px;
}

.mode-badge {
  color: var(--text-muted);
  background: var(--surface-2);
  border: var(--hairline) solid var(--border-subtle);
}

.done-badge {
  color: var(--accent-green);
  background: var(--accent-green-soft);
  border: var(--hairline) solid var(--accent-green-border);
}

.level-name {
  margin: 9px 0 0;
  color: var(--text-primary);
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 620;
  line-height: 1.4;
}

.panel-tabs {
  position: relative;
  height: 50px;
  min-height: 50px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: 0 12px;
  background: rgba(9, 12, 14, 0.24);
  border-top: var(--hairline) solid var(--border-subtle);
  border-bottom: var(--hairline) solid var(--border-subtle);
}

.panel-tabs button {
  position: relative;
  z-index: 1;
  min-width: 0;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 8px;
  color: var(--text-faint);
  font-size: 12px;
  font-weight: 680;
  background: transparent;
  border: 0;
  cursor: pointer;
  transition: color 180ms ease;
}

.panel-tabs button:hover {
  color: var(--text-secondary);
}

.panel-tabs button.active {
  color: var(--accent-cyan);
}

.tab-indicator {
  position: absolute;
  bottom: -1px;
  left: 12px;
  width: calc((100% - 24px) / 3);
  height: 2px;
  background: var(--accent-cyan);
  border-radius: 2px 2px 0 0;
  box-shadow: 0 -3px 12px rgba(101, 212, 206, 0.28);
  transform: translateX(0);
  transition: transform var(--duration-slow) var(--ease-out);
}

.tab-indicator.is-hints {
  transform: translateX(100%);
}

.tab-indicator.is-summary {
  transform: translateX(200%);
}

.panel-tabs i {
  min-width: 17px;
  height: 17px;
  display: grid;
  place-items: center;
  color: var(--accent-amber);
  font-size: 9px;
  font-style: normal;
  background: var(--accent-amber-soft);
  border-radius: 50%;
}

.panel-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 20px 28px;
  scroll-behavior: smooth;
}

.tab-panel {
  min-height: 100%;
  animation: panel-content-in 260ms var(--ease-out) both;
}

.story-block,
.block {
  margin-top: 17px;
}

.story-block:first-child,
.tab-panel > .block:first-child {
  margin-top: 0;
}

.story-block h3,
.block h3,
.verification h3,
.takeaway h3 {
  margin: 0 0 7px;
  color: var(--text-muted);
  font-size: 13px;
  font-weight: 650;
}

.story-block {
  padding-bottom: 18px;
  border-bottom: var(--hairline) solid var(--border-subtle);
}

.story {
  margin: 0;
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 430;
  line-height: 1.8;
}

.goals-details,
.history-details,
.commands-details {
  margin-top: 14px;
  color: var(--text-muted);
  font-size: 13px;
}

summary {
  cursor: pointer;
  transition: color var(--duration-normal) ease;
}

summary:hover {
  color: var(--text-secondary);
}

.goals {
  margin: 8px 0 0;
  padding-left: 18px;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 1.72;
}

.current-action {
  margin-top: 18px;
  padding: 17px;
  background: var(--surface-2);
  border: var(--hairline) solid var(--accent-cyan-border);
  border-left: 3px solid var(--accent-cyan);
  border-radius: 8px;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.16), inset 0 1px rgba(255, 255, 255, 0.02);
}

.action-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.action-eyebrow {
  display: block;
  margin-bottom: 3px;
  color: var(--accent-cyan);
  font-size: 10px;
  font-weight: 750;
}

.action-header h3 {
  margin: 0;
  color: var(--text-primary);
  font-size: 15px;
}

.step-progress {
  display: flex;
  gap: 3px;
  padding-top: 5px;
}

.step-progress i {
  width: 12px;
  height: 3px;
  background: var(--border-strong);
  border-radius: 2px;
  transform-origin: left center;
  transition: background-color var(--duration-normal) ease, transform var(--duration-normal) var(--ease-out);
}

.step-progress i.active {
  background: var(--accent-cyan);
  transform: scaleY(1.35);
}

.command-run,
.command-template {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin-top: 14px;
  padding: 12px 13px;
  text-align: left;
  background: var(--surface-0);
  border-radius: 7px;
}

.command-run {
  color: var(--accent-green);
  border: var(--hairline) solid var(--accent-green-border);
  cursor: pointer;
}

.command-run:hover {
  background: var(--accent-green-soft);
  border-color: var(--accent-green);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.16);
  transform: translateY(-1px);
}

.command-template {
  color: var(--accent-amber);
  border: var(--hairline) solid var(--accent-amber-border);
}

.command-run span,
.command-template span {
  font-family: inherit;
  font-size: 10px;
  font-weight: 700;
}

.command-run code,
.command-template code {
  max-width: 100%;
  overflow-x: auto;
  font-family: var(--font-mono);
  font-size: 13px;
  white-space: nowrap;
}

.guide-note {
  margin: 12px 0 0;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 1.7;
  white-space: pre-line;
}

.btn-advance {
  width: 100%;
  margin-top: 13px;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 12px;
  color: #08201f;
  font-size: 14px;
  font-weight: 750;
  background: var(--accent-cyan);
  border: none;
  border-radius: 7px;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(101, 212, 206, 0.13), inset 0 1px rgba(255, 255, 255, 0.24);
}

.btn-advance:hover,
.btn-next:hover {
  background: var(--accent-cyan-hover);
  box-shadow: 0 10px 28px rgba(101, 212, 206, 0.2), inset 0 1px rgba(255, 255, 255, 0.28);
  transform: translateY(-1px);
}

.last-step-note {
  margin: 12px 0 0;
  color: var(--accent-green);
  font-size: 13px;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
}

.history-list li {
  display: grid;
  grid-template-columns: 18px 1fr;
  gap: 7px;
}

.history-check {
  color: var(--accent-green);
}

.history-command,
.history-template {
  max-width: 100%;
  overflow-x: auto;
  padding: 0;
  color: var(--accent-cyan);
  font-family: var(--font-mono);
  font-size: 11px;
  text-align: left;
  white-space: nowrap;
  background: none;
  border: none;
}

.history-command {
  cursor: pointer;
}

.history-command:hover {
  color: var(--accent-cyan-hover);
}

.history-list p {
  margin: 4px 0 0;
  color: var(--text-faint);
  font-size: 13px;
  line-height: 1.55;
}

.compact-block {
  margin-top: 18px;
  padding-top: 16px;
  border-top: var(--hairline) solid var(--border-subtle);
}

.hints {
  margin: 0 0 9px;
  padding-left: 18px;
  color: var(--text-secondary);
  font-size: 13px;
  line-height: 1.7;
}

.btn-hint,
.btn-switch {
  min-height: 44px;
  padding: 8px 11px;
  font-size: 13px;
  font-weight: 650;
  border-radius: 7px;
  cursor: pointer;
}

.btn-hint {
  color: var(--accent-amber);
  background: var(--accent-amber-soft);
  border: var(--hairline) solid var(--accent-amber-border);
}

.btn-switch {
  width: 100%;
  margin-top: 14px;
  color: var(--accent-cyan);
  background: var(--accent-cyan-soft);
  border: var(--hairline) solid var(--accent-cyan-border);
}

.hint-note {
  margin: 0;
  color: var(--text-faint);
  font-size: 12px;
}

.verification {
  margin-top: 14px;
  padding: 13px 14px;
  background: var(--accent-green-soft);
  border: var(--hairline) solid var(--accent-green-border);
  border-radius: 8px;
}

.verification p {
  margin: 0 0 7px;
  color: var(--text-muted);
  font-size: 13px;
}

.verification code,
.static-commands code {
  display: block;
  overflow-x: auto;
  color: var(--accent-green);
  font-family: var(--font-mono);
  font-size: 13px;
  white-space: nowrap;
}

.static-commands {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-top: 10px;
  padding: 10px;
  background: var(--surface-0);
  border: var(--hairline) solid var(--border-subtle);
  border-radius: 6px;
}

.tab-intro {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--text-faint);
  font-size: 12px;
}

.tab-intro strong {
  color: var(--text-muted);
  font-weight: 650;
  white-space: nowrap;
}

.hint-command-note,
.task-complete-inline {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 18px;
  padding: 12px;
  color: var(--text-faint);
  font-size: 12px;
  background: var(--surface-2);
  border: 1px solid var(--border-subtle);
  border-radius: 7px;
}

.hint-command-note code {
  color: var(--accent-amber);
  font: 12px/1 var(--font-mono);
}

.task-complete-inline {
  color: var(--accent-green);
  border-color: var(--accent-green-border);
}

.task-complete-inline div {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.task-complete-inline span {
  color: var(--text-faint);
}

.completion-card {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
  padding: 13px;
  background: var(--accent-green-soft);
  border: 1px solid var(--accent-green-border);
  border-radius: 7px;
}

.next-level-callout {
  margin-top: 12px;
  padding: 13px;
  background: var(--accent-cyan-soft);
  border: 1px solid var(--accent-cyan-border);
  border-radius: 7px;
}

.next-level-callout > span {
  display: block;
  margin-bottom: 8px;
  color: var(--accent-cyan);
  font-size: 13px;
  font-weight: 700;
}

.next-level-callout p {
  margin: 7px 0 0;
  color: var(--text-faint);
  font-size: 11px;
  text-align: center;
}

.completion-mark {
  width: 32px;
  height: 32px;
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  color: #0a2113;
  font-weight: 800;
  background: var(--accent-green);
  border-radius: 50%;
}

.completion-card h3,
.completion-card p {
  margin: 0;
}

.completion-card h3 {
  color: var(--accent-green);
  font-size: 14px;
}

.completion-card p {
  margin-top: 3px;
  color: var(--text-muted);
  font-size: 13px;
}

.takeaway {
  margin-top: 15px;
  padding: 14px;
  background: var(--surface-2);
  border: 1px solid var(--border-subtle);
  border-radius: 7px;
}

.takeaway h3 {
  color: var(--accent-green);
}

.takeaway p,
.concept dd {
  margin: 0;
  color: var(--text-secondary);
  font-size: 13px;
  line-height: 1.7;
}

.concepts {
  display: flex;
  flex-direction: column;
  gap: 11px;
  margin: 0;
}

.concept dt {
  margin-bottom: 3px;
  color: var(--accent-cyan);
  font-size: 13px;
  font-weight: 700;
}

.teaches {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.teach-tag {
  padding: 3px 9px;
  color: var(--text-muted);
  font-size: 12px;
  background: var(--surface-2);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
}

.btn-next {
  width: 100%;
  padding: 11px;
  min-height: 44px;
  color: #08201f;
  font-size: 15px;
  font-weight: 800;
  background: var(--accent-cyan);
  border: none;
  border-radius: 6px;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(101, 212, 206, 0.13), inset 0 1px rgba(255, 255, 255, 0.24);
}

.summary-lock {
  max-width: 280px;
  margin: 18px auto 28px;
  text-align: center;
}

.summary-lock-icon {
  width: 42px;
  height: 42px;
  display: grid;
  margin: 0 auto 12px;
  place-items: center;
  color: var(--text-muted);
  background: var(--surface-2);
  border: 1px solid var(--border-subtle);
  border-radius: 50%;
}

.summary-lock h3 {
  margin: 0;
  color: var(--text-secondary);
  font-size: 13px;
}

.summary-lock p {
  margin: 8px 0 0;
  color: var(--text-faint);
  font-size: 13px;
  line-height: 1.65;
}

.learning-preview {
  padding-top: 16px;
  border-top: var(--hairline) solid var(--border-subtle);
}

.guide-step-enter-active,
.guide-step-leave-active {
  transition: opacity var(--duration-normal) ease, transform var(--duration-slow) var(--ease-out);
}

.guide-step-enter-from {
  opacity: 0;
  transform: translateX(10px);
}

.guide-step-leave-to {
  opacity: 0;
  transform: translateX(-7px);
}

@keyframes panel-content-in {
  from {
    opacity: 0;
    transform: translateY(7px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 900px) and (min-height: 601px) {
  .mission-panel {
    min-height: 340px;
  }
}

@media (max-width: 560px) {
  .panel-header,
  .panel-scroll {
    padding-right: 14px;
    padding-left: 14px;
  }
}

@media (max-height: 680px) {
  .panel-header {
    padding: 12px 14px 10px;
  }

  .level-name {
    margin-top: 6px;
    font-size: 17px;
  }

  .panel-scroll {
    padding: 12px 14px max(16px, var(--safe-bottom));
  }
}

@media (max-width: 900px) and (max-height: 600px) and (orientation: landscape) {
  .mission-panel {
    min-height: 0;
  }
}
</style>

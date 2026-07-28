<script setup lang="ts">
import { computed } from 'vue'
import type { LevelDef } from '../types/lab'
import AppIcon from './AppIcon.vue'

const props = defineProps<{
  levels: LevelDef[]
  currentLevel: number
  completedLevels: number[]
}>()

const emit = defineEmits<{
  (e: 'select', level: number): void
}>()

const completed = computed(() => new Set(props.completedLevels))

function isUnlocked(level: number): boolean {
  return level === 1 || completed.value.has(level - 1)
}
</script>

<template>
  <nav class="level-rail" aria-label="关卡导航">
    <span class="rail-label">关卡</span>
    <div class="level-list">
      <button
        v-for="level in levels"
        :key="level.id"
        type="button"
        class="level-button"
        :class="{
          active: level.id === currentLevel,
          completed: completed.has(level.id),
          locked: !isUnlocked(level.id),
        }"
        :disabled="!isUnlocked(level.id)"
        :aria-current="level.id === currentLevel ? 'step' : undefined"
        :aria-label="`第 ${level.id} 关：${level.name}${completed.has(level.id) ? '，已完成' : ''}`"
        :title="`第 ${level.id} 关 · ${level.name}`"
        @click="emit('select', level.id)"
      >
        <AppIcon v-if="completed.has(level.id)" name="check" :size="16" />
        <AppIcon v-else-if="!isUnlocked(level.id)" name="lock" :size="14" />
        <span v-else>{{ level.id }}</span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.level-rail {
  position: relative;
  z-index: 2;
  width: 68px;
  min-width: 68px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 16px 10px max(16px, var(--safe-bottom));
  overflow: hidden;
  background: var(--surface-1);
  border-right: var(--hairline) solid var(--border-subtle);
  box-sizing: border-box;
}

.rail-label {
  color: var(--text-faint);
  font-size: 10px;
  font-weight: 750;
}

.level-list {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: none;
}

.level-list::-webkit-scrollbar {
  display: none;
}

.level-button {
  position: relative;
  width: 44px;
  height: 44px;
  display: grid;
  flex: 0 0 44px;
  place-items: center;
  padding: 0;
  color: var(--text-faint);
  font: 700 12px/1 var(--font-ui);
  background: transparent;
  border: var(--hairline) solid transparent;
  border-radius: 8px;
  cursor: pointer;
  transition: color 180ms ease, background 180ms ease, border-color 180ms ease;
}

.level-button:hover:not(:disabled) {
  color: var(--text-primary);
  background: var(--surface-3);
  border-color: var(--border-strong);
  box-shadow: var(--shadow-control);
  transform: translateY(-1px);
}

.level-button.active {
  color: var(--text-primary);
  background: var(--surface-raised);
  border-color: var(--accent-cyan-border);
  box-shadow: 0 0 0 3px var(--accent-cyan-soft), var(--shadow-control);
}

.level-button.active::before {
  position: absolute;
  left: -11px;
  width: 3px;
  height: 20px;
  background: var(--accent-cyan);
  border-radius: 0 4px 4px 0;
  box-shadow: 0 0 10px rgba(101, 212, 206, 0.36);
  content: '';
}

.level-button.completed:not(.active) {
  color: var(--accent-green);
}

.level-button.locked {
  color: var(--text-disabled);
  cursor: not-allowed;
}

@media (max-width: 900px) {
  .level-rail {
    width: 100%;
    min-width: 0;
    height: 64px;
    min-height: 64px;
    flex-direction: row;
    gap: 8px;
    padding: 10px calc(12px + var(--safe-right)) 10px calc(12px + var(--safe-left));
    border-right: 0;
    border-bottom: var(--hairline) solid var(--border-subtle);
  }

  .rail-label {
    flex: 0 0 auto;
  }

  .level-list {
    flex: 1;
    flex-direction: row;
    justify-content: flex-start;
    overflow-x: auto;
    overflow-y: hidden;
  }

  .level-button.active::before {
    inset: auto 9px -9px;
    width: auto;
    height: 3px;
    border-radius: 3px 3px 0 0;
  }
}

@media (max-width: 900px) and (max-height: 600px) and (orientation: landscape) {
  .level-rail {
    width: 56px;
    min-width: 56px;
    height: 100%;
    min-height: 0;
    flex-direction: column;
    gap: 4px;
    padding: 8px 6px max(8px, var(--safe-bottom)) max(6px, var(--safe-left));
    border-right: var(--hairline) solid var(--border-subtle);
    border-bottom: 0;
  }

  .rail-label {
    display: none;
  }

  .level-list {
    flex: 1;
    flex-direction: column;
    overflow-x: hidden;
    overflow-y: auto;
  }

  .level-button.active::before {
    inset: auto auto auto -7px;
    width: 3px;
    height: 20px;
    border-radius: 0 3px 3px 0;
  }
}

@media (min-width: 901px) and (max-height: 680px) {
  .level-rail {
    gap: 3px;
    padding-top: 8px;
  }

  .rail-label {
    display: none;
  }

  .level-list {
    gap: 2px;
  }
}
</style>

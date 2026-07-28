<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'

defineProps<{
  levelId: number
  levelName: string
  isLast: boolean
}>()

const emit = defineEmits<{
  (e: 'next'): void
  (e: 'dismiss'): void
}>()

const dialogRef = ref<HTMLElement | null>(null)
const nextButtonRef = ref<HTMLButtonElement | null>(null)

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [tabindex]:not([tabindex="-1"])'

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('dismiss')
    return
  }
  if (event.key !== 'Tab' || dialogRef.value === null) return

  const focusable = Array.from(dialogRef.value.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
  if (focusable.length === 0) return
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
  void nextTick(() => nextButtonRef.value?.focus())
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div class="complete-mask">
      <section
        ref="dialogRef"
        class="complete-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="level-complete-title"
        aria-describedby="level-complete-description"
        tabindex="-1"
      >
        <div class="success-icon" aria-hidden="true"><AppIcon name="check" :size="26" /></div>
        <span class="success-eyebrow">验证通过</span>
        <h2 id="level-complete-title">第 {{ levelId }} 关通关！</h2>
        <p id="level-complete-description">
          你完成了“{{ levelName }}”。{{ isLast ? '所有关卡都已完成。' : '下一关已经解锁。' }}
        </p>
        <button ref="nextButtonRef" type="button" class="btn-dialog-next" @click="emit('next')">
          {{ isLast ? '查看通关总结 →' : `立即进入第 ${levelId + 1} 关 →` }}
        </button>
        <button type="button" class="btn-dialog-review" @click="emit('dismiss')">
          先留在本关查看总结
        </button>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.complete-mask {
  position: fixed;
  inset: 0;
  z-index: 65;
  width: 100%;
  height: 100vh;
  height: 100svh;
  height: 100dvh;
  display: grid;
  place-items: center;
  padding: calc(20px + var(--safe-top)) calc(20px + var(--safe-right)) calc(20px + var(--safe-bottom)) calc(20px + var(--safe-left));
  background: rgba(6, 9, 10, 0.82);
  backdrop-filter: blur(10px) saturate(115%);
  box-sizing: border-box;
}

.complete-dialog {
  width: min(440px, 100%);
  max-height: 100%;
  overflow-y: auto;
  padding: 30px;
  color: var(--text-secondary);
  text-align: center;
  background: var(--surface-1);
  border: var(--hairline) solid var(--accent-green-border);
  border-radius: 8px;
  box-shadow: var(--shadow-dialog);
  box-sizing: border-box;
  animation: completion-pop var(--duration-slow) var(--ease-out) both;
}

.success-icon {
  width: 58px;
  height: 58px;
  display: grid;
  margin: 0 auto 14px;
  place-items: center;
  color: #0a2113;
  font-weight: 900;
  background: var(--accent-green);
  border-radius: 50%;
  box-shadow: 0 0 0 8px var(--accent-green-soft);
}

.success-eyebrow {
  color: var(--accent-green);
  font-size: 11px;
  font-weight: 800;
}

h2 {
  margin: 7px 0 0;
  color: var(--text-primary);
  font-family: var(--font-display);
  font-size: 28px;
  font-weight: 740;
}

p {
  margin: 12px 0 22px;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 1.7;
}

.btn-dialog-next,
.btn-dialog-review {
  width: 100%;
  min-height: 44px;
  border-radius: 7px;
  cursor: pointer;
}

.btn-dialog-next {
  padding: 13px 16px;
  color: #08201f;
  font-size: 16px;
  font-weight: 800;
  background: var(--accent-cyan);
  border: none;
  box-shadow: 0 8px 22px rgba(101, 212, 206, 0.14), inset 0 1px rgba(255, 255, 255, 0.24);
}

.btn-dialog-next:hover {
  background: var(--accent-cyan-hover);
  box-shadow: 0 10px 28px rgba(101, 212, 206, 0.2), inset 0 1px rgba(255, 255, 255, 0.28);
  transform: translateY(-1px);
}

.btn-dialog-review {
  margin-top: 9px;
  padding: 9px 12px;
  color: var(--text-muted);
  font-size: 13px;
  background: transparent;
  border: var(--hairline) solid transparent;
}

.btn-dialog-review:hover {
  color: var(--text-secondary);
  background: var(--surface-hover);
  border-color: var(--border-subtle);
}

@keyframes completion-pop {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.96);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (max-width: 480px) {
  .complete-mask {
    padding: calc(12px + var(--safe-top)) calc(12px + var(--safe-right)) calc(12px + var(--safe-bottom)) calc(12px + var(--safe-left));
  }

  .complete-dialog {
    padding: 24px 18px;
  }

  h2 {
    font-size: 23px;
  }
}

@media (max-height: 520px) {
  .complete-mask {
    align-items: stretch;
    padding-top: calc(8px + var(--safe-top));
    padding-bottom: calc(8px + var(--safe-bottom));
  }

  .complete-dialog {
    margin: auto;
    padding-block: 16px;
  }

  .success-icon {
    width: 46px;
    height: 46px;
    margin-bottom: 9px;
    box-shadow: 0 0 0 5px var(--accent-green-soft);
  }

  p {
    margin: 8px 0 12px;
  }
}
</style>

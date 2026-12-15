import { onScopeDispose, ref, watch, type Ref } from 'vue'

/** Angka yang "menghitung naik" menuju `target` (animasi angka di kartu ringkasan). */
export function useCountUp(target: Ref<number>, duration = 900): Ref<number> {
  const display = ref(0)
  let frame = 0

  function animate(from: number, to: number) {
    cancelAnimationFrame(frame)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      display.value = to
      return
    }
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3) // ease-out cubic
      display.value = Math.round(from + (to - from) * eased)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }

  watch(target, (to) => animate(display.value, to), { immediate: true })
  onScopeDispose(() => cancelAnimationFrame(frame))
  return display
}

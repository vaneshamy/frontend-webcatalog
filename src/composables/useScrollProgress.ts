import { onMounted, onScopeDispose, ref, type Ref } from 'vue'

/**
 * Progres scroll 0 → 1 selama `stage` (elemen sticky) tertahan di dalam `track`.
 * Jarak pin = tinggi track - tinggi stage; bila 0 (tidak di-pin, mis. di mobile), progres langsung 1.
 */
export function useScrollProgress(
  track: Ref<HTMLElement | null>,
  stage: Ref<HTMLElement | null>,
): Ref<number> {
  const progress = ref(0)
  let frame = 0

  function update() {
    frame = 0
    if (!track.value || !stage.value) return
    const pinDistance = track.value.offsetHeight - stage.value.offsetHeight
    const scrolled = -track.value.getBoundingClientRect().top
    progress.value = pinDistance <= 0 ? 1 : Math.min(Math.max(scrolled / pinDistance, 0), 1)
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update)
  }

  onMounted(() => {
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
  })
  onScopeDispose(() => {
    cancelAnimationFrame(frame)
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
  })

  return progress
}

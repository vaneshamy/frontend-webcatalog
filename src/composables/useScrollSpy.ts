import {
  nextTick,
  onMounted,
  onScopeDispose,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
} from 'vue'

/**
 * Id section yang sedang dibaca: section pertama yang bagian bawahnya masih terlihat di bawah
 * `offset` (tinggi header + menu sticky). Di dasar halaman, section terakhir yang aktif.
 */
export function useScrollSpy(ids: MaybeRefOrGetter<string[]>, offset: number) {
  const active = ref<string | null>(null)
  let frame = 0

  function update() {
    frame = 0
    const list = toValue(ids)
    let current = list[list.length - 1] ?? null
    for (const id of list) {
      const bottom = document.getElementById(id)?.getBoundingClientRect().bottom
      if (bottom !== undefined && bottom > offset + 1) {
        current = id
        break
      }
    }
    const atBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
    if (atBottom && list.length > 0) current = list[list.length - 1]!
    active.value = current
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
  watch(
    () => toValue(ids).join(),
    () => nextTick(update),
  )

  return active
}

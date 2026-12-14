import { onScopeDispose, ref, watch, type Ref } from 'vue'

/** Salinan `source` yang baru berubah setelah `source` diam selama `delay` ms (untuk input pencarian). */
export function useDebouncedRef<T>(source: Ref<T>, delay = 400): Ref<T> {
  const debounced = ref(source.value) as Ref<T>
  let timer: ReturnType<typeof setTimeout> | undefined

  watch(source, (value) => {
    clearTimeout(timer)
    timer = setTimeout(() => (debounced.value = value), delay)
  })

  onScopeDispose(() => clearTimeout(timer))
  return debounced
}

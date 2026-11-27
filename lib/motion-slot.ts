function makeSlot() {
  let current: string | null = null;
  const listeners = new Set<() => void>();
  return (id: string, onActive: (active: boolean) => void) => {
    const listener = () => onActive(current === id);
    listeners.add(listener);
    current = id;
    for (const item of listeners) item();
    return () => {
      listeners.delete(listener);
      if (current === id) {
        current = null;
        for (const item of listeners) item();
      }
    };
  };
}

/** 训练页三维画布：同时只播放最后打开的一块。 */
export const claimMotionSlot = makeSlot();

/** 动作库分步图：同时只自动播放最后打开的一条。 */
export const claimLibrarySlot = makeSlot();

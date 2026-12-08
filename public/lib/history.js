// Undo and redo for project edits. Changes with the same key inside a short
// window (one slider drag, one typed title) collapse into a single step.
export function createHistory({ limit = 100, mergeMs = 900 } = {}) {
  let past = [], future = [], lastKey = null, lastAt = 0;
  return {
    /** Store the state from before a change. */
    record(state, key = null) {
      const now = Date.now();
      if (key && key === lastKey && now - lastAt < mergeMs) { lastAt = now; return; }
      past.push(state);
      if (past.length > limit) past.shift();
      future = [];
      lastKey = key; lastAt = now;
    },
    undo(current) {
      if (!past.length) return null;
      future.push(current); lastKey = null;
      return past.pop();
    },
    redo(current) {
      if (!future.length) return null;
      past.push(current); lastKey = null;
      return future.pop();
    },
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
  };
}

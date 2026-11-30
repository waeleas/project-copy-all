// Each user gesture owns a fresh native input. No cancelled session is reused.
export function openPhotoPicker(onFile: (file: File) => void, accept?: string): () => void {
  const input = document.createElement("input");
  input.type = "file";
  if (accept) input.accept = accept;
  input.className = "sr-only";
  input.tabIndex = -1;
  document.body.appendChild(input);

  let active = true;
  let returnTimer: ReturnType<typeof setTimeout> | undefined;
  const interval = setInterval(check, 300);

  function cleanup() {
    if (!active) return;
    active = false;
    clearInterval(interval);
    clearTimeout(returnTimer);
    input.removeEventListener("change", changed);
    input.removeEventListener("cancel", changed);
    document.removeEventListener("visibilitychange", returned);
    window.removeEventListener("focus", returned);
    window.removeEventListener("pageshow", returned);
    input.remove();
  }

  function check() {
    if (!active) return;
    const file = input.files?.[0];
    if (!file) return;
    cleanup();
    onFile(file);
  }

  // Some Android WebViews fire cancel or an empty change, then fill files later.
  // Never end the session on those signals; wait the grace window instead.
  function changed() {
    settle();
  }

  function returned() {
    if (!active || document.visibilityState === "hidden") return;
    settle();
  }

  function settle() {
    check();
    if (!active) return;
    clearTimeout(returnTimer);
    // Android WebView may deliver large/cloud photos long after focus returns.
    // Keep listening; reopening the picker supersedes this session anyway.
    returnTimer = setTimeout(() => {
      check();
      cleanup();
    }, 120000);
  }

  input.addEventListener("change", changed);
  input.addEventListener("cancel", changed);
  document.addEventListener("visibilitychange", returned);
  window.addEventListener("focus", returned);
  window.addEventListener("pageshow", returned);
  try {
    input.click();
  } catch (error) {
    cleanup();
    throw error;
  }
  return cleanup;
}
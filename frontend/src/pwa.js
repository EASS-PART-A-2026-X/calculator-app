const DRAFT_KEY = "calculator.expression.v1";
const reloadOnControllerChange = new WeakSet();

export function loadDraft(storage = globalThis.sessionStorage) {
  try {
    return storage.getItem(DRAFT_KEY) || "";
  } catch {
    return "";
  }
}

export function saveDraft(expression, storage = globalThis.sessionStorage) {
  try {
    if (expression) storage.setItem(DRAFT_KEY, expression);
    else storage.removeItem(DRAFT_KEY);
  } catch {
    // A disabled session store must not prevent calculations.
  }
}

export function registerServiceWorker({
  navigatorObject = globalThis.navigator,
  windowObject = globalThis.window,
  onUpdateAvailable = () => {},
} = {}) {
  if (!navigatorObject?.serviceWorker) return Promise.resolve(null);

  return navigatorObject.serviceWorker.register("/sw.js").then((registration) => {
    navigatorObject.serviceWorker.addEventListener("controllerchange", () => {
      if (reloadOnControllerChange.has(registration)) windowObject?.location?.reload();
    });
    const notifyIfWaiting = () => {
      if (registration.waiting) onUpdateAvailable(registration);
    };
    notifyIfWaiting();
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigatorObject.serviceWorker.controller) notifyIfWaiting();
      });
    });
    return registration;
  });
}

export function activateServiceWorker(registration) {
  if (!registration?.waiting) return;
  reloadOnControllerChange.add(registration);
  registration.waiting.postMessage({ type: "SKIP_WAITING" });
}

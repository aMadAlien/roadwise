import { setUserStorageItem } from "./user-storage.js";

(() => {
  const preferenceKey = "roadwise-version-preference";
  const preference = localStorage.getItem(preferenceKey);
  const path = window.location.pathname;

  if (path === "/" || path === "/index.html") {
    // Стара версія відкривається лише після явного перемикання в налаштуваннях.
    if (preference !== "legacy") {
      setUserStorageItem(preferenceKey, "updated");
      window.location.replace("/v3/");
    }
  } else if (path === "/v3/" || path === "/v3" || path === "/v3.html") {
    setUserStorageItem(preferenceKey, "updated");
  }
})();

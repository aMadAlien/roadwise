import { setUserStorageItem } from "./user-storage.js";

(() => {
  const preferenceKey = "roadwise-version-preference";
  const preference = localStorage.getItem(preferenceKey);
  const hasVisited = localStorage.getItem("roadwise-visited") === "1"
    || localStorage.getItem("roadwise_visited") === "1";
  const path = window.location.pathname;

  if (path === "/" || path === "/index.html") {
    if (preference === "updated" || (!preference && !hasVisited)) {
      setUserStorageItem(preferenceKey, "updated");
      window.location.replace("/v3/");
    } else if (!preference) {
      setUserStorageItem(preferenceKey, "legacy");
    }
  } else if (path === "/v3/" || path === "/v3" || path === "/v3.html") {
    setUserStorageItem(preferenceKey, "updated");
  }
})();

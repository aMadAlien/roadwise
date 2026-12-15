(() => {
  const path = window.location.pathname;
  if (path === "/" || path === "/index.html") {
    window.location.replace(`/v3/${window.location.search}${window.location.hash}`);
  }
})();

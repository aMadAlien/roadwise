(() => {
  const path = window.location.pathname;
  if (path === "/index-v1.html") {
    window.location.replace(`/${window.location.search}${window.location.hash}`);
  }
})();

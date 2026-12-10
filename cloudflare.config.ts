export default {
  worker: {
    name: "blog",
    compatibilityDate: "2026-12-10",
    domains: ["warrdoge.dev"],
    workersDev: false,
    assets: {
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "404-page",
    },
  },
};

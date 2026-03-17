/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: "watch",
  icon: "https://github.com/expo.png",
  colors: { $accent: "#34C759" },
  deploymentTarget: "10.0",
  entitlements: {},
});

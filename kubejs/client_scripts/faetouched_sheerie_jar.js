// Ends the light in a Sheerie's jar once the jar is gone (startup_scripts/faetouched_sheerie.js begins it).
ClientEvents.tick(event => {
  if (event.player.tickCount % 5 == 0) global.sheerieJarsSeen(event.player.level)
})
ClientEvents.loggedOut(() => global.sheerieJarsSeen(null))

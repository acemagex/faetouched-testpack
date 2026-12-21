// Spike tier B (B-089; prototypes/suite-spike/tier-b.md): the startup half, behind a gate.
//
// Startup content exists in every world once registered, so nothing here registers unless the gate file
// minecraft/local/spike.json exists (git-ignored; never commit it). A startup script reads it once, at launch: create or
// delete the file, then restart the game. A missing file reads as the text "null" (JsonIO.readString), and an unreadable
// one keeps the gate shut. No top-level return: every registration sits inside if (SPIKE_ON).
//
// What it registers: the recipe type faetouched:spike_run for the Multiblocked2 test machine faetouched:spike_machine
// (mbd2/machines/spike_machine.json; the generator writes no recipe types). Remove this file when the spike ends.

var SPIKE_ON = (function () {
  try {
    var text = String(JsonIO.readString('local/spike.json'))
    return text != 'null' && text.length > 0
  } catch (err) { return false }
})()

if (SPIKE_ON) {
  console.info('[spike] tier B gate open (minecraft/local/spike.json): registering the recipe type faetouched:spike_run')
  if (typeof MBDRegistryEvents === 'undefined') {
    console.error('[spike] MBDRegistryEvents is missing (is Multiblocked2 loaded?): the test machine has no recipe type')
  } else {
    MBDRegistryEvents.recipeType(function (event) {
      event.createRecipeType('faetouched:spike_run')
    })
  }
}

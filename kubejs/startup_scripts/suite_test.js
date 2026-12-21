// Qualia 0.3.0's test world H4 (B-098; suite/qualia/docs/testing.md): the startup half, behind a gate.
//
// Startup content exists in every world once registered, so nothing here registers unless the gate file
// minecraft/local/suite-test.json exists (git-ignored; never commit it, and never create it in the author's instance:
// it is opened only inside a headless run's --overlay). A startup script reads it once, at launch. A missing file reads
// as the text "null" (JsonIO.readString), and an unreadable one keeps the gate shut. No top-level return: every
// registration sits inside if (SUITE_TEST_ON).
//
// What it registers: the recipe type faetouched:h4_run for the Multiblocked2 test machine faetouched:h4_machine
// (mbd2/machines/h4_machine.json; the generator writes no recipe types). With the gate open, EMI shows the new recipe
// type only after /emiacc reload --force (EmiAccelerator caches by the mod list). Remove with the test files before a release.

var SUITE_TEST_ON = (function () {
  try {
    var text = String(JsonIO.readString('local/suite-test.json'))
    return text != 'null' && text.length > 0
  } catch (err) { return false }
})()

if (SUITE_TEST_ON) {
  console.info('[suite-test] gate open (minecraft/local/suite-test.json): registering the recipe type faetouched:h4_run')
  if (typeof MBDRegistryEvents === 'undefined') {
    console.error('[suite-test] MBDRegistryEvents is missing (is Multiblocked2 loaded?): the H4 test machine has no recipe type')
  } else {
    MBDRegistryEvents.recipeType(function (event) {
      event.createRecipeType('faetouched:h4_run')
      // Qualia 0.8.0's H12 (B-108): the test machine faetouched:h12_machine, whose recipe demands graded inputs
      event.createRecipeType('faetouched:h12_run')
    })
  }
}

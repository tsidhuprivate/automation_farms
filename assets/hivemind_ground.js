// The hivemind page's ground: now and then a bee flies across above the dirt, from left
// to right. ground.js draws the dirt and bee-logo.js makes the bee, so load those first.
Promise.all([groundReady, beeReady]).then(([strip, { model, flap }]) => {

// Sizes are in the same units as the dirt, which is about 3 tall. Each pair is
// [least, most], picked at random for every flight.
const BEE = {
  wait: [4, 20],         // seconds between visits
  firstWait: [1, 4],     // seconds before the first one
  speed: [4.8, 8.4],     // how fast it crosses
  height: [2.4, 6.5],    // how high it flies
  size: 0.72,
  bob: 0.44,             // how much it bobs up and down
  flapSpeed: 42,         // wing speed
  flapSize: 0.4,         // how far the wings swing, radians
};
strip.setTop(BEE.height[1] + 2.1);         // the bee's airspace, reaching up over the page

const bee = model.clone();                 // faces +x
bee.scale.setScalar(BEE.size);
bee.traverse((part) => { part.frustumCulled = false; });
bee.visible = false;
strip.scene.add(bee);

const { clamp, randFloat } = strip.THREE.MathUtils;
const MARGIN = 2;                          // how far past the edge it is out of sight
let clock = 0, wait = randFloat(...BEE.firstWait), trip = null;

function takeOff() {
  trip = { speed: randFloat(...BEE.speed), height: randFloat(...BEE.height), phase: randFloat(0, 6), drift: randFloat(-0.35, 0.35) };
  bee.position.set(-strip.halfWidth - MARGIN, trip.height, 0);
  bee.visible = true;
}
function fly(dt) {
  const { speed, height, phase, drift } = trip, t = clock + phase;
  // Speeds up and slows down a little, like a bee looking around
  bee.position.x += speed * (1 + 0.45 * Math.sin(t * 1.3)) * dt;
  const y = height + drift * (bee.position.x / strip.halfWidth) + (Math.sin(t * 3.1) * 0.7 + Math.sin(t * 5.3) * 0.3) * BEE.bob;
  const climb = (y - bee.position.y) / Math.max(dt, 0.001);
  bee.position.y = y;
  bee.rotation.z += (clamp(climb * 0.15, -0.35, 0.35) - bee.rotation.z) * Math.min(1, dt * 8);
  bee.rotation.y = -0.4 + Math.sin(t * 1.7) * 0.18;      // turned slightly toward the viewer
  bee.rotation.x = Math.sin(t * 2.3) * 0.1;
  flap(bee, Math.sin(clock * BEE.flapSpeed) * BEE.flapSize);
  if (bee.position.x > strip.halfWidth + MARGIN) {
    bee.visible = false;
    trip = null;
    wait = randFloat(...BEE.wait);
  }
}

// People who prefer less motion just see the ground
strip.play((dt) => {
  clock += dt;
  if (trip) return fly(dt);
  wait -= dt;
  if (wait <= 0) takeOff();
  return false;                            // nothing has changed, so no redraw
});

});

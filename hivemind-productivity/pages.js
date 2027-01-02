// Moves between hivemind's three pages: left, middle and right. Swiping with a finger is
// the browser's own scrolling, see .pages in style.css. This runs the dots and two-finger
// trackpad swipes, and turns off the pages
// that are out of sight so that they cannot be typed in or reached with the keyboard.
// Each page gets an "arrive" event when it comes into view.
(() => {

const strip = document.querySelector('.pages');
const pages = [...strip.children];
const dots = [...document.querySelectorAll('.dots button')];
const stillness = matchMedia('(prefers-reduced-motion: reduce)');

let current = -1;          // the page in view
let width = strip.clientWidth;
let timer = 0;

const nearest = () => Math.min(pages.length - 1, Math.max(0, Math.round(strip.scrollLeft / width)));
function light(index) {
  dots.forEach((dot, i) => (i === index ? dot.setAttribute('aria-current', 'page') : dot.removeAttribute('aria-current')));
}
function arrive() {
  const index = nearest();
  if (index === current) return;
  current = index;
  pages.forEach((page, i) => {
    if (i !== index && page.contains(document.activeElement)) document.activeElement.blur();
    page.inert = i !== index;
  });
  pages[index].dispatchEvent(new Event('arrive'));
}

strip.addEventListener('scroll', () => {
  if (strip.clientWidth !== width) return;               // the window is changing size
  light(nearest());
  clearTimeout(timer);
  timer = setTimeout(arrive, 120);                       // once it has come to rest
});
function go(index) {
  if (index < 0 || index >= pages.length) return;
  strip.scrollTo({ left: index * width, behavior: stillness.matches ? 'instant' : 'smooth' });
}
dots.forEach((dot, i) => dot.addEventListener('click', () => go(i)));

// Two fingers on a trackpad: one swipe moves one page, however long it keeps gliding
let pulled = 0, swiped = false, rest = 0;
strip.addEventListener('wheel', (e) => {
  if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
  e.preventDefault();
  clearTimeout(rest);
  rest = setTimeout(() => { pulled = 0; swiped = false; }, 120);
  pulled += e.deltaX;
  if (swiped || Math.abs(pulled) < 40) return;
  swiped = true;
  go(nearest() + Math.sign(pulled));
}, { passive: false });

// Stays on the same page when the window changes size or a phone is turned
new ResizeObserver(() => {
  if (strip.clientWidth === width) return;
  width = strip.clientWidth;
  strip.scrollTo({ left: current * width, behavior: 'instant' });
}).observe(strip);

light(nearest());
arrive();

})();

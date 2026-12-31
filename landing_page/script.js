// Runs before the page is drawn. When one of the four pages was peeled away to get here
// (see ../assets/swipe-home.js), style.css swaps this page in without an animation.
try {
  if (window === top && sessionStorage.getItem('peeled-home')) {   // not in the copy under a page
    sessionStorage.removeItem('peeled-home');
    document.documentElement.classList.add('peeled-home');
    addEventListener('load', () => setTimeout(() => document.documentElement.classList.remove('peeled-home'), 1500));
  }
} catch { /* storage is off: no special swap */ }

// Clicking a tile shows its accent color for a moment, then opens the page
addEventListener('click', (e) => {
  const tile = e.target.closest?.('.tile');
  if (!tile || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;   // new tab or window: leave it alone
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  e.preventDefault();
  if (document.querySelector('.opening')) return;
  tile.classList.add('opening');
  setTimeout(() => location.assign(tile.href), 250);
});
// The browser's back button can bring this page back exactly as it was left
addEventListener('pageshow', () => document.querySelector('.opening')?.classList.remove('opening'));

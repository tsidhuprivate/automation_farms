// Runs before the page is drawn. After a swipe home from one of the four pages
// (see ../assets/swipe-home.js), style.css plays the tiles' entrance.
try {
  if (sessionStorage.getItem('swiped-home')) {
    sessionStorage.removeItem('swiped-home');
    document.documentElement.classList.add('swiped-home');
  }
} catch { /* storage is off: no entrance */ }

// Clicking a tile shows its accent border for a moment, then opens the page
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

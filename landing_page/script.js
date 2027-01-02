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

// Runs before the page is drawn. After a swipe home from one of the four pages
// (see ../assets/swipe-home.js), style.css plays the tiles' entrance.
try {
  if (sessionStorage.getItem('swiped-home')) {
    sessionStorage.removeItem('swiped-home');
    document.documentElement.classList.add('swiped-home');
  }
} catch { /* storage is off: no entrance */ }

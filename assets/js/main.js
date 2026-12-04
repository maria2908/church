const menuToggle = document.getElementById('nav-toggle');
const menu = document.getElementById('nav');

function setMenuOpen(open) {
    menuToggle.setAttribute('aria-expanded', String(open));
}

menuToggle.hidden = false;
menuToggle.addEventListener('click', () => {
    setMenuOpen(menuToggle.getAttribute('aria-expanded') === 'false');
});

menu.addEventListener('click', event => {
    if (event.target.closest('a') && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        document.querySelector(event.target.closest('a').hash)?.focus();
    }
});

document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        if (menuToggle.getClientRects().length) menuToggle.focus();
    }
});

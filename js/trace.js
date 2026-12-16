const bar = document.querySelector('.filterbar');
const buttons = document.querySelectorAll('[data-skill]');
function filter(skill) {
  const all = [...document.querySelectorAll('.project')];
  let n = 0;
  all.forEach(p => {
    const hit = !skill || p.dataset.tech.split('|').includes(skill);
    p.classList.toggle('off', !hit);
    if (skill && hit) n++;
  });
  buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.skill === skill));
  bar.hidden = !skill;
  if (skill) {
    bar.firstElementChild.textContent = `${skill}: ${n} project${n === 1 ? '' : 's'}`;
    document.querySelector('.trace').previousElementSibling.scrollIntoView();
  }
}
buttons.forEach(b => b.onclick = () => filter(b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.skill));
bar.querySelector('button').onclick = () => filter(null);

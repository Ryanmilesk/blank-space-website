const brand = document.querySelector('.brand');
const logo = document.querySelector('.logo-mark');
const themeToggle = document.querySelector('.theme-toggle');
const themeIcon = themeToggle.querySelector('span');
const themePreference = window.matchMedia('(prefers-color-scheme: light)');
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const video = document.querySelector('.hero-video');
const motionToggle = document.querySelector('.motion-toggle');

let savedTheme;
try {
  savedTheme = localStorage.getItem('bs-display') ? null : localStorage.getItem('blank-space-theme');
} catch {
  // The theme control also works when browser storage is unavailable.
}

function applyTheme() {
  const theme = savedTheme ?? (document.documentElement.dataset.mode==='light'?'light':'dark');
  document.body.dataset.theme = theme;
  themeToggle.setAttribute('aria-pressed', String(theme === 'light'));
  themeIcon.textContent = theme === 'light' ? '☾' : '☼';
}

themeToggle.addEventListener('click', () => {
  savedTheme = document.body.dataset.theme === 'light' ? 'dark' : 'light';
  window.appearance.save({theme:savedTheme});
  applyTheme();
  try {
    localStorage.setItem('blank-space-theme', savedTheme);
  } catch {
    // Keep the selected theme for this page visit.
  }
});
themePreference.addEventListener('change', applyTheme);
applyTheme();
themeToggle.hidden = false;

const lite=document.documentElement.classList.contains('quiet');
try{
 if(localStorage.getItem('bs-visited')||lite||motionPreference.matches)document.querySelector('.page-loader').hidden=true;
 localStorage.setItem('bs-visited','1');
}catch{}
let pausedByMember=false;
try { pausedByMember=localStorage.getItem('blank-space-low-power')==='true'; } catch {}
let wantsPlayback = !motionPreference.matches && !lite && !pausedByMember;
let onScreen=true;
document.addEventListener('visibilitychange',updatePlayback);
if ('IntersectionObserver' in window)new IntersectionObserver(entries=>{
  onScreen=entries[0].isIntersecting;
  updatePlayback();
}).observe(video);

function showLoader() {
  if (wantsPlayback && onScreen && !document.hidden) motionToggle.classList.add('busy-inline');
}

function hideLoader() {
  motionToggle.classList.remove('busy-inline');
}

function updatePlayback() {
  if (!wantsPlayback || document.hidden || !onScreen) {
    video.pause();
    hideLoader();
    return;
  }

  if (video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) showLoader();
  video.play().catch(hideLoader);
}

function updateMotionLabel() {
  motionToggle.textContent = video.paused ? 'Play animation' : 'Pause animation';
}

video.addEventListener('waiting', showLoader);
video.addEventListener('playing', hideLoader);
video.addEventListener('pause', hideLoader);
video.addEventListener('error', hideLoader);
video.addEventListener('play', updateMotionLabel);
video.addEventListener('pause', updateMotionLabel);
video.querySelector('source').addEventListener('error', () => {
  hideLoader();
  motionToggle.hidden = true;
});
motionToggle.addEventListener('click', () => {
  wantsPlayback = video.paused;
  pausedByMember=!wantsPlayback;
  try { localStorage.setItem('blank-space-low-power',String(pausedByMember)); } catch {}
  updatePlayback();
});
motionPreference.addEventListener('change', () => {
  wantsPlayback = !motionPreference.matches && !lite && !pausedByMember;
  updatePlayback();
});
updateMotionLabel();
motionToggle.hidden = false;
updatePlayback();
if(!lite)setTimeout(() => logo.classList.add('startup'), motionPreference.matches ? 0 : 1800);

const marks = [logo, document.querySelector('.department-mark')];
const markPaths = marks.map(mark => Array.from(mark.querySelectorAll('path')));
const departmentName = document.querySelector('.department-name');
const departmentButtons = document.querySelectorAll('[data-space]');
const shapes = {
  home: markPaths[0].map(path => path.getAttribute('d')),
  coding: [
    'M48 32 0 83 48 134 63 119 29 83 63 47Z',
    'M85 19 105 25 75 151 55 145Z',
    'M112 32 160 83 112 134 97 119 131 83 97 47Z',
  ],
  gaming: [
    'M26 47H134Q147 47 151 62L159 112Q162 134 143 132L104 109H56L17 132Q-2 134 1 112L9 62Q13 47 26 47Z M37 62V74H25V86H37V98H49V86H61V74H49V62Z M116 63A7 7 0 1 0 116 77A7 7 0 1 0 116 63Z M131 78A7 7 0 1 0 131 92A7 7 0 1 0 131 78Z',
    '',
    '',
  ],
  robotics: [
    'M34 47H126L149 70V130H11V70Z M31 75H61V99H31Z M99 75H129V99H99Z',
    'M28 137H132V153H28Z',
    'M74 39V24H65V10H95V24H86V39Z',
  ],
  ai: [
    'M72 31 88 69 127 85 88 101 72 140 56 101 17 85 56 69Z',
    'M128 9 135 27 153 34 135 41 128 59 121 41 103 34 121 27Z',
    'M124 107 131 124 148 131 131 138 124 155 117 138 100 131 117 124Z',
  ],
};

let selectedDepartment = 'home';

function selectDepartment(department, name) {
  if (department === selectedDepartment) return;

  selectedDepartment = department;
  brand.toggleAttribute('data-department', department !== 'home');
  logo.classList.remove('startup');
  markPaths.forEach(paths => {
    paths.forEach((path, index) => path.setAttribute('d', shapes[department][index]));
  });
  departmentName.textContent = name;
  departmentButtons.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.space === department));
  });

  if (!lite && !motionPreference.matches && typeof logo.animate === 'function') {
    marks.forEach(mark => {
      mark.getAnimations().forEach(animation => animation.cancel());
      mark.animate(
        [{ opacity: 0.25, transform: 'scale(.65) rotateY(-55deg)' }, { opacity: 1, transform: 'none' }],
        { duration: 320, easing: 'ease-out' }
      );
    });
  }
}

departmentButtons.forEach(button => {
  const name = button.dataset.spaceLabel || button.closest('.space-card')?.querySelector('h3')?.textContent || 'Blank Space';
  button.addEventListener('click', () => selectDepartment(button.dataset.space, name));
  button.hidden = false;
});
brand.addEventListener('click', () => selectDepartment('home', 'Blank Space'));
document.querySelector('.department-preview').hidden = false;

const navMenu=document.querySelector('.mobile-nav');
const header=document.querySelector('.site-header');
function setOpen(show){
 navMenu.setAttribute('aria-expanded',String(show));
 navMenu.textContent=show?'Close':'Menu';
 header.classList.toggle('open',show);
}
navMenu.hidden=false;
navMenu.onclick=()=>setOpen(!header.classList.contains('open'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&header.classList.contains('open')){setOpen(false);navMenu.focus();}});
document.addEventListener('click',e=>{if(!header.contains(e.target)||e.target.closest('a'))setOpen(false);});

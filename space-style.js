import {label} from './ui.js';
// Visual accents only. Configured Space colours remain the fallback for all others.
export function markSpace(node,space={}){
 node.classList.add('space-mark');node.dataset.space=space.slug||'';
 if(/^#[\da-f]{6}$/i.test(space.accent||''))node.style.setProperty('--space-configured',space.accent);
 return node;
}
export const spaceLabel=space=>markSpace(label(space.name),space);

const paths={
 refill:'<path d="M3 10a9 9 0 0 1 15.6-4.2L21 8m0-5v5h-5M21 14a9 9 0 0 1-15.6 4.2L3 16m0 5v-5h5"/>',
 trophy:'<path d="M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2v2q0 5 5 5m11-7h4v2q0 5-5 5M12 14v4m-5 3h10l-2-3H9z"/>',
 album:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/><path d="M6 9l2 .5M6 13l2 .5m8-4 2-.5m-2 4.5 2-.5" stroke-width="1.8"/>',
 play:'<path fill="currentColor" d="M6 3.8Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z"/>',
 up:'<path d="m6 15 6-6 6 6"/>',
 back:'<path d="M20 12H4M12 4l-8 8 8 8"/>',
 help:'<path stroke-width="3.6" d="M6.5 7.5a5.6 5.6 0 1 1 9.7 3.8C14.3 13 12 13 12 15.1"/><circle cx="12" cy="20.1" r="1.9" stroke="none" fill="currentColor"/>',
 close:'<path d="m5 5 14 14M19 5 5 19"/>',
 sound:'<path fill="currentColor" d="M3 9h4l5-5v16l-5-5H3Z"/><path d="M16 8q4 4 0 8m3-11q6 7 0 14"/>',
 mute:'<path fill="currentColor" d="M3 9h4l5-5v16l-5-5H3Z"/><path d="m16 9 6 6m0-6-6 6"/>',
 bag:'<path d="M5 8h14l2 13H3Zm3 1V6a4 4 0 1 1 8 0v3"/><path d="M9 14q3 4 6 0"/>',
 cam:'<path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="3.7"/>',
 zoom:'<circle cx="10" cy="10" r="7"/><path d="m16 16 6 6M10 7v6m-3-3h6"/>',
 grab:'<path d="M12 2v5M8 7h8M9 7l-6 7 4 7m8-14 6 7-4 7M12 7v9"/>',
 drag:'<path d="m9 8-6 6 6 6M3 14h10q8 0 8-9"/>',
 hit:'<path d="M12 2v13m-6-6 6 6 6-6M4 15l-2-2m18 2 2-2M2 21h20"/>',
 swing:'<path d="M3 17q0-13 18-11m-6-4 6 4-5 6M5 21q3-7 9-7"/>'
}
export function icon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+paths[k]+'</svg>'}
for(let i of document.querySelectorAll('[data-icon]'))i.innerHTML=icon(i.dataset.icon)

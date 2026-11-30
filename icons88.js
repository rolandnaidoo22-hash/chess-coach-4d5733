/* v88: small inline SVG icons for the few symbols some phones draw as empty boxes
   (♞ ♜ ♟ ▦ ↶ ↷ ⟲ ⇅ are missing from many Android and older Windows fonts).
   Use CRIcon.x as HTML. Each icon takes the text colour and is 1.15em tall. */
(function(){ "use strict";
  const S=(body,fill)=>`<svg class="cri" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="${fill?"currentColor":"none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const I={
    book:S('<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>'),
    board:S('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>'),
    pawn:S('<circle cx="12" cy="6.5" r="3"/><path d="M9.5 11h5l1.5 7h-8z"/><path d="M6.5 20.5h11"/>',true),
    cube:S('<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 22V12M21 7l-9 5-9-5"/>'),
    undo:S('<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
    redo:S('<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
    reset:S('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
    flip:S('<path d="M7 3v18M3 7l4-4 4 4"/><path d="M17 21V3M13 17l4 4 4-4"/>')
  };
  const css=document.createElement("style"); css.id="cri88";
  css.textContent=".cri{display:inline-block;width:1.15em;height:1.15em;vertical-align:-.18em;flex-shrink:0}";
  (document.head||document.documentElement).appendChild(css);
  window.CRIcon=I;
})();

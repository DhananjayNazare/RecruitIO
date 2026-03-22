import React, { memo } from "react";

const FontLoader = memo(() => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=DM+Mono:ital,wght@0,400;0,500;1,400&display=swap');
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Outfit',sans-serif;background:#060d17;color:#e2e8f0}
    ::-webkit-scrollbar{width:4px;height:4px}
    ::-webkit-scrollbar-track{background:#0d1b2a}
    ::-webkit-scrollbar-thumb{background:#1e3a5f;border-radius:4px}
    @keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
    @keyframes slideRight{from{opacity:0;transform:translateX(-16px)}to{opacity:1;transform:translateX(0)}}
    @keyframes spin{to{transform:rotate(360deg)}}
    @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
    @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
    @keyframes blink{0%,100%{opacity:1}50%{opacity:0}}
    .fade-in{animation:fadeIn .35s ease forwards}
    .spin{animation:spin 1s linear infinite}
    .tr-hover:hover{background:rgba(255,255,255,.025)!important}
  `}</style>
));

export default FontLoader;

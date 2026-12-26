export const THEME_STORAGE_KEY = "sitanggap-theme";
export const SIDEBAR_STORAGE_KEY = "sitanggap-sidebar";

/**
 * Inline pre-paint script: applies the stored (or OS-preferred) theme and the
 * stored desktop sidebar preference before first paint, so neither flashes.
 */
export const BOOT_SCRIPT = `(function(){try{var d=document.documentElement;var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}d.classList.toggle("dark",t==="dark");if(localStorage.getItem("${SIDEBAR_STORAGE_KEY}")==="collapsed"){d.setAttribute("data-sidebar","collapsed");}}catch(e){}})();`;

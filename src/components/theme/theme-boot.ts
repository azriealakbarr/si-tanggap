export const THEME_STORAGE_KEY = "sitanggap-theme";

/**
 * Inline pre-paint script: applies the stored (or OS-preferred) theme before
 * first paint, so it never flashes.
 */
export const BOOT_SCRIPT = `(function(){try{var d=document.documentElement;var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}d.classList.toggle("dark",t==="dark");}catch(e){}})();`;

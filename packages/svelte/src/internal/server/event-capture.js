export const EVENT_CAPTURE_SCRIPT =
	'{const r=(e)=>{if(e.target)e.target.__e=e};document.addEventListener("load",r,true);document.addEventListener("error",r,true)}';

// precomputed because `render` can add this script synchronously and `sha256` is async
export const EVENT_CAPTURE_SCRIPT_SHA256 = 'sha256-W41IwvrD+LYzNdyPK2Y49YkKzh8OqXPw336D3oaBFKo=';

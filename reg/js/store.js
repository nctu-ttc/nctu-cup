// 參賽者系統的資料存取：網址加 ?demo 是示範模式（資料只存在這個瀏覽器），否則連資料庫（Google 登入）。
// 兩種模式提供一樣的介面，頁面程式不用分開寫。
export const DEMO = new URLSearchParams(location.search).has('demo');
const impl = DEMO ? await import('./store-demo.js') : await import('./store-cloud.js');

export const getState = () => impl.getState();
export const update = fn => impl.update(fn);
export const subscribe = fn => impl.subscribe(fn);
export const resetDemo = () => (impl.resetDemo ? impl.resetDemo() : null);
/** 登入狀態：{ ready, email, admin }；示範模式沒有真的登入 */
export const getUser = () => (impl.getUser ? impl.getUser() : { ready: true, email: '', admin: true });
export const onUser = fn => (impl.onUser ? impl.onUser(fn) : fn(getUser()));
export const signIn = () => impl.signIn && impl.signIn();
export const signOut = () => impl.signOut && impl.signOut();
export const wipeRegs = () => (impl.wipeRegs ? impl.wipeRegs() : Promise.resolve());
/** 比賽日期、名稱、屆數改了，大會台也一起換（示範模式不用） */
export const syncLive = s => (impl.syncLive ? impl.syncLive(s) : Promise.resolve());

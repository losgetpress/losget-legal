// HST-B6: the account-deletion page (website/tools/build_delete_account.py writes this file; do not edit it).
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {initializeAppCheck, ReCaptchaEnterpriseProvider} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app-check.js";
import {getAuth, GoogleAuthProvider, signInWithPopup, reauthenticateWithPopup, signOut, onAuthStateChanged,
  setPersistence, browserSessionPersistence} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {getFunctions, httpsCallable} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";
const T = JSON.parse(document.getElementById("hst-texts").textContent);
const $ = (id) => document.getElementById(id);
const say = (s) => { $("result").textContent = s; };
let W;
try { W = await (await fetch(new URL("firebase-web.json", import.meta.url), {cache: "no-cache"})).json(); }
catch (e) { say(navigator.onLine ? T.server : T.offline); $("signIn").disabled = true; throw e; }
const C = W.client[0];
const app = initializeApp({apiKey: C.api_key[0].current_key, authDomain: C.web.auth_domain,
  projectId: W.project_info.project_id, appId: C.client_info.mobilesdk_app_id,
  messagingSenderId: W.project_info.project_number});
initializeAppCheck(app, {provider: new ReCaptchaEnterpriseProvider(C.web.recaptcha_enterprise_site_key),
  isTokenAutoRefreshEnabled: false});
const auth = getAuth(app);
auth.languageCode = T.hl;
const provider = new GoogleAuthProvider();
provider.setCustomParameters({prompt: "select_account"});
const busy = (on) => { for (const b of document.querySelectorAll("button")) b.disabled = on; };
const quiet = (e) => ["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"].includes(e && e.code);
const failure = (e) => (!navigator.onLine || (e && e.code === "auth/network-request-failed")) ? T.offline : T.server;
await setPersistence(auth, browserSessionPersistence);
onAuthStateChanged(auth, (u) => {
  $("signedOut").hidden = !!u;
  $("signedIn").hidden = !u;
  $("confirmPanel").hidden = true;
  $("who").textContent = u ? T.signedInAs.replace("{email}", u.email || "") : "";
});
$("signIn").addEventListener("click", async () => {
  say("");
  try { await signInWithPopup(auth, provider); }
  catch (e) { if (!quiet(e)) say(navigator.onLine ? T.signInFailed : T.offline); }
});
$("signOut").addEventListener("click", () => { say(""); signOut(auth); });
$("delete").addEventListener("click", () => { say(""); $("confirmPanel").hidden = false; $("confirmDelete").focus(); });
$("cancel").addEventListener("click", () => { $("confirmPanel").hidden = true; });
$("confirmDelete").addEventListener("click", async () => {
  const u = auth.currentUser;
  if (!u) return;
  const email = u.email || "";
  busy(true);
  try {
    try { await reauthenticateWithPopup(u, provider); }
    catch (e) {
      if (quiet(e)) return;
      say(e && e.code === "auth/user-mismatch" ? T.wrongAccount.replace("{email}", email) : failure(e));
      return;
    }
    say(T.working);
    try { await httpsCallable(getFunctions(app, "us-central1"), "deleteAccount")({}); }
    catch (e) { say(failure(e)); return; }
    await signOut(auth);
    say(T.done);
  } finally { busy(false); }
});
document.body.dataset.ready = "1";
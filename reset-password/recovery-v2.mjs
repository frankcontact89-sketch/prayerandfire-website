import { AUTH_ORIGIN, AUTH_PUBLISHABLE_KEY, RECOVERY_ENABLED } from "./recovery-config.mjs";

const official = "https://prayerandfire.org";
const recoveryUrl = official + "/reset-password/";
const expectedAuth = "https://xikmhnulxksadgvzajdk.supabase.co";
const $ = id => document.getElementById(id);
const words = {
  en: ["Password recovery", "Enter the email you use to sign in to Prayer & Fire.", "Sign-in email", "Send recovery link", "Check your inbox and spam folder. If an account matches, we’ll send you a secure link.", "Confirm this link to set a new password.", "Continue securely", "Set new password", "Account: ", "New password", "Confirm new password", "Update password", "The passwords do not match.", "Use at least 8 characters and no more than 72 bytes.", "This link is invalid, expired or already used. Request a new link.", "We couldn’t connect. Try again in a moment.", "We couldn’t update the password. Check the password requirements and try again, or request a new link.", "Your password was updated. Return to Prayer & Fire and sign in with your new password.", "Request a new link", "Recovery is not available here. Open prayerandfire.org directly.", "Please wait before requesting another link."],
  es: ["Recuperar contraseña", "Escribe el correo con el que entras a Prayer & Fire.", "Correo de inicio de sesión", "Enviar enlace de recuperación", "Revisa tu bandeja y el correo no deseado. Si existe una cuenta con ese correo, te enviaremos un enlace seguro.", "Confirma este enlace para establecer una nueva contraseña.", "Continuar de forma segura", "Establecer nueva contraseña", "Cuenta: ", "Nueva contraseña", "Confirmar nueva contraseña", "Actualizar contraseña", "Las contraseñas no coinciden.", "Usa al menos 8 caracteres y no más de 72 bytes.", "El enlace es inválido, venció o ya se usó. Solicita uno nuevo.", "No pudimos conectarnos. Inténtalo de nuevo en un momento.", "No se pudo actualizar la contraseña. Revisa los requisitos e inténtalo de nuevo, o solicita otro enlace.", "Contraseña actualizada. Vuelve a Prayer & Fire e inicia sesión con la nueva contraseña.", "Solicitar otro enlace", "La recuperación no está disponible aquí. Abre prayerandfire.org directamente.", "Espera antes de solicitar otro enlace."],
  pt: ["Recuperar senha", "Digite o e-mail que você usa para entrar no Prayer & Fire.", "E-mail de acesso", "Enviar link de recuperação", "Confira a caixa de entrada e o spam. Se houver uma conta com esse e-mail, enviaremos um link seguro.", "Confirme este link para escolher uma nova senha.", "Continuar com segurança", "Definir nova senha", "Conta: ", "Nova senha", "Confirmar nova senha", "Atualizar senha", "As senhas não coincidem.", "Use pelo menos 8 caracteres e no máximo 72 bytes.", "O link é inválido, expirou ou já foi usado. Solicite um novo.", "Não foi possível conectar. Tente novamente em instantes.", "Não foi possível atualizar a senha. Confira os requisitos e tente novamente ou solicite outro link.", "Senha atualizada. Volte ao Prayer & Fire e entre com sua nova senha.", "Solicitar outro link", "A recuperação não está disponível aqui. Abra prayerandfire.org diretamente.", "Aguarde antes de solicitar outro link."],
};
const fallbackWords = {
  en: ["I have a recovery code", "Enter the email and recovery code from the same email message. This does not send another email.", "Recovery code", "Verify recovery code", "This link was rejected. If your email contains a recovery code, use it below. Otherwise request a new email.", "The code was rejected. Check that it is from your latest recovery email.", "Enter the numeric code from the email."],
  es: ["Tengo un código de recuperación", "Escribe el correo y el código de recuperación del mismo mensaje. Esto no envía otro correo.", "Código de recuperación", "Verificar código", "El enlace fue rechazado. Si tu correo incluye un código de recuperación, úsalo abajo. Si no, solicita un nuevo correo.", "El código fue rechazado. Comprueba que sea del último correo de recuperación.", "Escribe el código numérico del correo."],
  pt: ["Tenho um código de recuperação", "Digite o e-mail e o código de recuperação da mesma mensagem. Isso não envia outro e-mail.", "Código de recuperação", "Verificar código", "O link foi rejeitado. Se o e-mail contém um código de recuperação, use-o abaixo. Caso contrário, solicite outro e-mail.", "O código foi rejeitado. Confira se é do último e-mail de recuperação.", "Digite o código numérico do e-mail."],
};
const lang = navigator.language.split("-")[0];
const t = words[lang] ?? words.en;
const f = fallbackWords[lang] ?? fallbackWords.en;
for (const [id, value] of Object.entries({"use-code":f[0],"code-email-label":t[2],"code-label":f[2],"verify-code":f[3]})) $(id).textContent = value;
document.documentElement.lang = words[lang] ? lang : "en";
for (const [id, i] of Object.entries({heading:0, "email-label":2, send:3, "password-label":9, "confirm-label":10, save:11, again:18})) $(id).textContent = t[i];

let busy = false;
let recoverySession = "";
let verifiedIdentity = null;
const u = lang === "es" ? ["Recuperar usuario", "Usuario: ", "Correo de acceso: ", "No se pudo consultar el nombre de usuario. Puedes iniciar sesión con tu correo."] : lang === "pt" ? ["Recuperar usuário", "Usuário: ", "E-mail de acesso: ", "Não foi possível consultar o nome de usuário. Você pode entrar com seu e-mail."] : ["Recover username", "Username: ", "Sign-in email: ", "Could not retrieve the username. You can sign in using your email."];
$("find-user").textContent = u[0];
let hash = "";
const readLink = () => {
  const hadInput = !!(location.search || location.hash);
  // Recovery email links contain a fragment with token_hash and type=recovery.
  // Accept only that exact security envelope (or the older token_hash-only form).
  const params = new URLSearchParams(location.hash.slice(1));
  const candidate = params.get("token_hash") ?? "";
  const types = params.getAll("type");
  const allowedKeys = [...params].every(([key]) => key === "token_hash" || key === "type");
  const validType = types.length === 0 || (types.length === 1 && types[0] === "recovery");
  const valid = !location.search && params.getAll("token_hash").length === 1 &&
    allowedKeys && validType && /^[A-Za-z0-9_-]{32,256}$/.test(candidate);
  // A valid fragment must survive a browser reload until the user submits their new password.
  // It is never sent in HTTP URLs. Scrub it after verification and on rejection.
  if (hadInput && !valid) history.replaceState(null, "", location.pathname);
  return {hadInput, token:valid ? candidate : ""};
};
const incoming = readLink();
const scrub = () => { if (location.hash || location.search) history.replaceState(null, "", location.pathname); };

const say = i => { $("status").textContent = t[i] ?? ""; };
const show = (stage, description = "") => {
  $("request").hidden = stage !== "request";
  $("reset").hidden = stage !== "reset";
  $("code-form").hidden = stage !== "code";
  $("find-user").hidden = stage !== "reset";
  $("use-code").hidden = true;
  $("again").hidden = stage !== "invalid" && stage !== "reset" && stage !== "code";
  $("description").textContent = description;
  $("heading").textContent = stage === "reset" ? t[7] : t[0];
};
const run = async (button, action) => {
  if (busy) return;
  busy = true;
  button.disabled = true;
  say(-1);
  try { await action(); }
  catch { say(15); }
  finally { busy = false; button.disabled = false; }
};
const api = (path, method, body, token) => fetch(expectedAuth + "/auth/v1/" + path, {
  method, mode:"cors", credentials:"omit", cache:"no-store", redirect:"error",
  referrerPolicy:"no-referrer", signal:AbortSignal.timeout(12000),
  headers: {apikey:AUTH_PUBLISHABLE_KEY, "Content-Type":"application/json", ...(token ? {Authorization:"Bearer " + token} : {})},
  ...(body === undefined ? {} : {body:JSON.stringify(body)}),
});
const release = () => {
  const token = recoverySession;
  recoverySession = "";
  verifiedIdentity = null;
  // Only this temporary recovery session, never a global sign-out.
  if (token) void api("logout?scope=local", "POST", undefined, token).catch(() => {});
};
const invalid = () => { hash = ""; scrub(); release(); $("reset").reset(); show("invalid", t[14]); };
const codeForm = () => {
  hash = ""; scrub(); release(); $("reset").reset(); say(-1);
  $("code-email").value = $("email").value;
  $("recovery-code").value = "";
  show("code", f[1]);
};
const request = () => { hash = ""; scrub(); release(); $("reset").reset(); $("recovery-code").value = ""; show("request", t[1]); };

if (!RECOVERY_ENABLED) {
  hash = "";
  show("hold", lang === "es" ? "La recuperación aún no está habilitada. Si ya tienes una sesión abierta en Prayer & Fire, no la cierres." : lang === "pt" ? "A recuperação ainda não está habilitada. Se estiver conectado ao Prayer & Fire, não encerre a sessão." : "Password recovery is not enabled yet. If you are signed in to Prayer & Fire, stay signed in.");
} else if (location.origin !== official || location.pathname !== "/reset-password/" ||
    window.top !== window.self || AUTH_ORIGIN !== expectedAuth || !AUTH_PUBLISHABLE_KEY) {
  hash = "";
  show("invalid");
  $("again").hidden = true;
  $("use-code").hidden = true;
  say(19);
} else {
  const showLink = ({hadInput, token}) => {
    if (!hadInput) return request();
    if (!token) return invalid();
    release();
    hash = token;
    say(-1);
    $("reset").reset();
    show("reset", lang === "es" ? "Escribe y confirma tu nueva contraseña. Verificaremos el enlace al guardar." : lang === "pt" ? "Digite e confirme sua nova senha. Verificaremos o link ao salvar." : "Enter and confirm your new password. We will verify the link when you save.");
  };
  showLink(incoming);
  window.addEventListener("hashchange", () => {
    const link = readLink();
    if (!busy && link.hadInput) showLink(link);
  });

  $("use-code").onclick = () => { if (!busy) codeForm(); };
  $("again").onclick = () => { if (!busy) { say(-1); request(); } };
  $("request").onsubmit = event => {
    event.preventDefault();
    void run($("send"), async () => {
      const email = $("email").value.trim().toLowerCase();
      const response = await api("recover?redirect_to=" + encodeURIComponent(recoveryUrl), "POST", {email});
      if (response.ok) say(4);
      else say(response.status === 429 ? 20 : 15);
    });
  };
  const acceptRecovery = async response => {
    const data = await response.json();
    const email = data?.user?.email;
    if (typeof data?.access_token !== "string" || typeof email !== "string" || !email.includes("@")) { invalid(); return false; }
    recoverySession = data.access_token;
    verifiedIdentity = {id: data.user.id, email};
    hash = "";
    const at = email.lastIndexOf("@");
    show("reset", t[8] + email.slice(0, 1) + "•••" + email.slice(at));
    return true;
  };
  $("code-form").onsubmit = event => {
    event.preventDefault();
    void run($("verify-code"), async () => {
      const email = $("code-email").value.trim().toLowerCase();
      const token = $("recovery-code").value.trim();
      if (!/^\d{6,10}$/.test(token)) { $("status").textContent=f[6]; return; }
      const response = await api("verify", "POST", {type:"recovery", email, token});
      if (response.status >= 500 || response.status === 429) return say(15);
      if (!response.ok) { $("status").textContent=f[5]; return; }
      $("code-form").reset();
      if (await acceptRecovery(response)) $("password").focus();
    });
  };
  $("find-user").onclick = () => void run($("find-user"), async () => {
    if (!recoverySession) {
      if (!hash) return invalid();
      const verification = await api("verify", "POST", {type:"recovery", token_hash:hash});
      if (verification.status >= 500 || verification.status === 429) return say(15);
      if (!verification.ok) return invalid();
      scrub();
      if (!await acceptRecovery(verification)) return;
    }
    const identity = verifiedIdentity;
    if (!identity || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(identity.id)) {
      $("status").textContent = u[3]; return;
    }
    const url = new URL(expectedAuth + "/rest/v1/profiles");
    url.searchParams.set("select","username");
    url.searchParams.set("id","eq." + identity.id);
    url.searchParams.set("limit","1");
    const response = await fetch(url.href, {method:"GET", mode:"cors", credentials:"omit",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(12000),headers:{apikey:AUTH_PUBLISHABLE_KEY,Authorization:"Bearer " + recoverySession}});
    const profiles = response.ok ? await response.json() : [];
    const username = Array.isArray(profiles) && typeof profiles[0]?.username === "string" ? profiles[0].username : "";
    $("status").textContent = (username ? u[1] + username : u[3]) + " · " + u[2] + identity.email;
  });
  $("reset").onsubmit = event => {
    event.preventDefault();
    void run($("save"), async () => {
      if (!recoverySession && !hash) return invalid();
      const password = $("password").value;
      if (password !== $("confirm").value) return say(12);
      if (password.length < 8 || new TextEncoder().encode(password).length > 72) return say(13);
      if (!recoverySession) {
        const verification = await api("verify", "POST", {type:"recovery",token_hash:hash});
        if (verification.status >= 500 || verification.status === 429) return say(15);
        if (!verification.ok) return invalid();
        scrub();
        if (!await acceptRecovery(verification)) return;
      }
      const response = await api("user", "PUT", {password}, recoverySession);
      if ([401,403,404].includes(response.status)) return invalid();
      if (!response.ok) return say(16);
      $("reset").reset();
      show("done");
      say(17);
      release();
    });
  };
  // Returning to a cached copy must not restore an already used form or password.
  window.addEventListener("pagehide", event => {
    $("reset").reset();
    $("code-form").reset();
    if (event.persisted) invalid();
  });
}


import {key,receiverEnabled} from "./config.js";
function startReceiver(){
const origin="https://xikmhnulxksadgvzajdk.supabase.co";
const strings={
 es:["Invitación a un grupo privado","Un administrador debe aprobar tu cuenta antes de que puedas entrar al grupo.","Correo electrónico","Contraseña","Iniciar sesión","Solicitar ingreso","Cambiar de cuenta","Este enlace no está disponible.","No pude iniciar sesión con esa cuenta.","Sesión iniciada. Solicita el ingreso cuando estés listo.","Solicitud enviada. Un administrador del grupo debe aprobar tu cuenta.","No pude enviar la solicitud. Inténtalo de nuevo."],
 en:["Private group invitation","A group administrator must approve your account before you can join.","Email address","Password","Sign in","Request to join","Switch account","This link is not available.","Couldn't sign in with that account.","Signed in. Request to join when you're ready.","Request sent. A group administrator must approve your account.","Couldn't send the request. Try again."],
 pt:["Convite para um grupo privado","Um administrador precisa aprovar sua conta antes que você possa entrar no grupo.","E-mail","Senha","Entrar","Solicitar entrada","Trocar de conta","Este link não está disponível.","Não foi possível entrar nessa conta.","Sessão iniciada. Solicite a entrada quando estiver pronto.","Solicitação enviada. Um administrador do grupo precisa aprovar sua conta.","Não foi possível enviar a solicitação. Tente novamente."]
};
const lang=navigator.language.split("-")[0], t=strings[lang]??strings.en;
document.documentElement.lang=strings[lang]?lang:"en";
const el=id=>document.getElementById(id);
["title","intro","email-label","password-label","signin-label","claim","switch"].forEach((id,i)=>el(id).textContent=t[i]);
const status=message=>el("status").textContent=message;
let invitation=location.hash.match(/^#group-invite=([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i)?.[1];
if(location.hash){
 try{history.replaceState(null,"",location.pathname+location.search);}
 catch{invitation=undefined;}
}
if(!receiverEnabled || window.top!==window.self){
 status(lang==="es"?"Las invitaciones privadas aún no están disponibles. Vuelve a abrir tu enlace más adelante."
    :lang==="pt"?"Os convites privados ainda não estão disponíveis. Abra seu link novamente mais tarde."
    :"Private invitations are not available yet. Reopen your link later.");
 return;
}
let accessToken, working=false;
window.addEventListener("hashchange",()=>{if(location.hash)location.reload();});
el("signin").hidden=!invitation;
if(!invitation)status(t[7]);
async function call(path,body,token){
 const response=await fetch(origin+path,{method:"POST",headers:{"Content-Type":"application/json", apikey:key,...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body),redirect:"error",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer"});
 if(!response.ok)throw Error("request failed");
 return response.json();
}
el("signin").addEventListener("submit",async event=>{
 event.preventDefault(); if(working||!invitation||accessToken)return;
 working=true; el("signin-label").disabled=true;
 const email=el("email").value.trim(),password=el("password").value;
 el("password").value="";
 try{
  const data=await call("/auth/v1/token?grant_type=password",{email,password});
  if(typeof data.access_token!=="string"||!data.access_token)throw Error("missing session");
  accessToken=data.access_token;el("signin").reset();el("signin").hidden=true;
  el("claim").hidden=false;el("switch").hidden=false;status(t[9]);
 }catch{status(t[8]);}
 finally{working=false;el("signin-label").disabled=false;}
});
el("switch").addEventListener("click",()=>{
 if(working)return;accessToken=undefined;el("claim").hidden=true;el("switch").hidden=true;el("signin").hidden=false;status("");
});
el("claim").addEventListener("click",async ()=>{
 if(working||!invitation||!accessToken)return;
 working=true;el("claim").disabled=true;el("switch").disabled=true;
 try{
  const result=await call("/rest/v1/rpc/community_private_invite_claim",{p_token:invitation},accessToken);
  status(result?.status==="claimed"||result?.status==="already_claimed"?t[10]:t[7]);
  invitation=undefined;accessToken=undefined;el("claim").hidden=true;el("switch").hidden=true;
 }catch{status(t[11]);}
 finally{working=false;el("claim").disabled=false;el("switch").disabled=false;}
});

}
startReceiver();

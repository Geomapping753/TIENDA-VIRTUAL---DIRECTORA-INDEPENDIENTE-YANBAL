"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";

const field = { width: "100%", padding: "13px 14px", border: "1px solid #e2d3c8", background: "#fffaf6", marginTop: 6 } as const;

export default function ActivateAdministrator() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [credential, setCredential] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setSuccess(false);
    try {
      const response = await fetch("/api/setup/administrator", { method: "POST", headers: { "Content-Type": "application/json", "X-Setup-Token": token }, body: JSON.stringify({ email }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo activar la administración.");
      setSuccess(true); setMessage(data.message); setCredential(data.temporaryPassword || ""); setToken("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo completar la solicitud.");
    } finally { setBusy(false); }
  }

  return <main className="container section setup-page"><section className="setup-card"><span className="setup-icon"><ShieldCheck size={23}/></span><span className="eyebrow">ACTIVACIÓN DE PRIMERA ADMINISTRADORA</span><h1 className="serif">Abrir el panel de Jenny</h1><p>Crea una cuenta segura para la administradora. La contraseña temporal se muestra una sola vez y Jenny puede cambiarla al entrar.</p><form onSubmit={submit}><label>Correo de Jenny<input style={field} type="email" value={email} onChange={event=>setEmail(event.target.value)} required autoComplete="email"/></label><label>Clave de activación<input style={field} type="password" value={token} onChange={event=>setToken(event.target.value)} required minLength={32} autoComplete="off"/></label><p className="setup-private"><LockKeyhole size={15}/> La clave de activación se guarda como secreto privado en Netlify.</p><button className="button button-orange" disabled={busy}>{busy?"Creando cuenta…":"Crear cuenta administradora"}<ArrowRight size={15}/></button></form>{message&&<p role="status" className={success?"setup-success":"setup-error"}>{message}</p>}{credential&&<div className="setup-credential"><b>Contraseña temporal de Jenny</b><code>{credential}</code><button type="button" onClick={()=>void navigator.clipboard.writeText(`${email}\n${credential}`)}>Copiar correo y contraseña</button><small>Entrégasela a Jenny de forma privada. No cierres esta página hasta guardarla; no volverá a mostrarse.</small></div>}<Link className="setup-back" href="/cuenta">Ir al acceso</Link></section><style>{`.setup-page{display:grid;place-items:center;min-height:65vh}.setup-card{width:min(100%,540px);padding:34px;background:#fff;border:1px solid #eee5df;border-radius:18px;box-shadow:0 18px 55px #36231812}.setup-icon{display:grid;place-items:center;width:48px;height:48px;border-radius:14px;background:#eef5ef;color:#36714f;margin-bottom:16px}.setup-card h1{font-size:clamp(34px,6vw,46px);margin:8px 0}.setup-card>p{color:#71665e;font-size:12px;line-height:1.7}.setup-card form{display:grid;gap:14px;margin-top:22px}.setup-card label{font-size:11px;color:#554941}.setup-private{display:flex;align-items:flex-start;gap:7px;background:#f7f5f1;padding:12px;border-radius:9px;font-size:10px!important}.setup-private svg{flex:none}.setup-card form button{justify-content:center;width:100%}.setup-success,.setup-error{padding:12px;border-radius:8px;font-size:11px;line-height:1.55}.setup-success{background:#edf6ef;color:#356c49}.setup-error{background:#fff2e9;color:#8e401f}.setup-credential{display:grid;gap:8px;padding:14px;background:#f5f8f4;border:1px solid #dce8dc;border-radius:10px}.setup-credential code{overflow-wrap:anywhere;padding:10px;background:white;border-radius:6px}.setup-credential button{border:0;border-radius:7px;background:#315d43;color:#fff;padding:10px;cursor:pointer}.setup-credential small{font-size:10px;line-height:1.5;color:#655b53}.setup-back{display:block;margin-top:16px;text-align:center;font-size:11px;color:#8c4a2a;text-decoration:underline}@media(max-width:600px){.setup-card{padding:23px}}`}</style></main>;
}

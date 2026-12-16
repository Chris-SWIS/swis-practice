'use client';
import { useState } from 'react';

export default function ShareBox({ link, password, title }: { link: string; password: string; title: string }) {
  const [copied, setCopied] = useState('');
  const message = `${title}\n\nOpen this link, sign in (or create an account the first time), and enter the password.\n\nLink: ${link}\nPassword: ${password}`;
  const copy = async (what: string, text: string) => { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(''), 2000); };
  return (
    <div>
      <div className="small muted">Link</div>
      <div style={{ wordBreak: 'break-all' }}><a href={link}>{link}</a></div>
      <div className="small muted" style={{ marginTop: 8 }}>Password</div>
      <div><code style={{ fontSize: 18 }}>{password}</code></div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="ghost" onClick={() => copy('msg', message)}>{copied === 'msg' ? 'Copied' : 'Copy message for students'}</button>
        <button className="ghost" onClick={() => copy('link', link)}>{copied === 'link' ? 'Copied' : 'Copy link'}</button>
      </div>
    </div>
  );
}

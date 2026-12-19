import { login } from "./actions";

export function Login({ failed, token }: { failed: boolean; token?: string }) {
  return <form action={login} className="mt-8 grid max-w-sm gap-3">
    {token && <input type="hidden" name="token" value={token} />}
    <label htmlFor="pipeline-password" className="font-semibold">Admin password</label>
    <input id="pipeline-password" name="password" type="password" autoComplete="current-password" required
      maxLength={512} className="field !mt-0" />
    <button className="btn">Sign in</button>
    {failed && <p role="alert" className="font-semibold text-orange-text">Sign-in failed.</p>}
  </form>;
}

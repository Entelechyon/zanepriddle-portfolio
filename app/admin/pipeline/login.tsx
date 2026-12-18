import { login } from "./actions";

export function Login({ failed, token }: { failed: boolean; token?: string }) {
  return <form action={login} className="mt-6 grid max-w-sm gap-3">
    {token && <input type="hidden" name="token" value={token} />}
    <label htmlFor="pipeline-password">Admin password</label>
    <input id="pipeline-password" name="password" type="password" autoComplete="current-password" required
      maxLength={512} className="rounded border p-2" />
    <button className="rounded border p-2">Sign in</button>
    {failed && <p role="alert">Sign-in failed.</p>}
  </form>;
}

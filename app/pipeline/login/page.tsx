import { login } from "../actions";
import { authConfigured } from "@/lib/pipeline/auth";
import { button, card, input, label } from "../ui";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ wrong?: string }> }) {
  const { wrong } = await searchParams;
  if (!authConfigured()) {
    return <p className={card}>The pipeline isn&apos;t set up yet: set PIPELINE_PASSWORD and PIPELINE_SECRET in Vercel.</p>;
  }
  return (
    <form action={login} className={`${card} mx-auto max-w-sm space-y-4`}>
      <h1 className="text-xl font-semibold">Sign in</h1>
      <label className={label}>
        Password
        <input name="password" type="password" required autoFocus className={input} />
      </label>
      {wrong && <p className="text-sm text-[#a7482f]">That password didn&apos;t match.</p>}
      <button className={button}>Sign in</button>
    </form>
  );
}

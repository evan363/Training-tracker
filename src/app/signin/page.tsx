import { signIn } from "@/auth";

export default function SignIn() {
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center gap-8 px-6">
      <div className="text-center">
        <h1 className="text-2xl font-semibold">2027 Training</h1>
        <p className="text-sm text-muted mt-1">Private tracker</p>
      </div>
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: "/" });
        }}
      >
        <button className="btn-primary px-6">Sign in with Google</button>
      </form>
      <p className="text-xs text-muted max-w-xs text-center">
        Only one account can sign in. Anyone else gets bounced back here.
      </p>
    </main>
  );
}

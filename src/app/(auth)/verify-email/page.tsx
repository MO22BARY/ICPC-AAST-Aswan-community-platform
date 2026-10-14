"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

export default function VerifyEmailPage() {
  const params = useSearchParams();
  const [message, setMessage] = useState("Verifying your email...");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const token = params.get("token");
    const email = params.get("email");
    if (!token || !email) {
      setMessage("This verification link is invalid.");
      return;
    }
    fetch(`/api/auth/verify-email?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setSuccess(true);
        setMessage("Your email is verified. You can now sign in.");
      })
      .catch((error) => setMessage(error.message || "This verification link is invalid or expired."));
  }, [params]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-950 p-6 text-white">
      <section className="max-w-md rounded-lg border border-slate-800 bg-slate-900 p-8 text-center">
        <h1 className="text-xl font-bold">Email verification</h1>
        <p className="mt-4 text-slate-300">{message}</p>
        {success && <Link className="mt-6 inline-block text-sky-400 hover:underline" href="/login">Go to login</Link>}
      </section>
    </main>
  );
}

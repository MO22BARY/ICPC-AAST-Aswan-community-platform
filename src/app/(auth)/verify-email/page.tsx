"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CfAuthShell } from "@/components/layout/cf-auth-shell";
import { Roundbox } from "@/components/layout/roundbox";
import { Button } from "@/components/ui/button";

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
    <CfAuthShell account="login" mainClassName="max-w-md">
      <Roundbox title="Email verification">
        <div className="space-y-5 text-center">
          <p className="text-sm text-gray-600 dark:text-gray-300">{message}</p>
          {success && (
            <Button asChild variant="primaryBlue" size="sm">
              <Link href="/login">Go to login</Link>
            </Button>
          )}
        </div>
      </Roundbox>
    </CfAuthShell>
  );
}

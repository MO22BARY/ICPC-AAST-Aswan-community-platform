// src/components/dashboard/ChangePasswordForm.tsx
"use client";

import { useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/forms/password-input";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { apiErrorMessage } from "@/lib/api-error";
import { KeyRound } from "lucide-react";

export function ChangePasswordForm() {
  const { data: session } = useSession();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/users/me/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(
          apiErrorMessage(data, "Failed to change password.", {
            currentPassword: "Current password",
            newPassword: "New password",
          })
        );
        return;
      }

      // A new password ends every session opened with the old one, so this device signs in again.
      await signIn("credentials", {
        redirect: false,
        username: session?.user?.username ?? "",
        password: newPassword,
      }).catch(() => null);

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess("Password changed. Your other devices are signed out within a minute.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Form onSubmit={handleSubmit} className="space-y-4">
      {/* Tells a password manager whose password this is. */}
      <input hidden readOnly autoComplete="username" value={session?.user?.username ?? ""} />
      <FormField label="Current password" htmlFor="current-password">
        <PasswordInput
          id="current-password"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
      </FormField>
      <FormField label="New password" htmlFor="new-password">
        <PasswordInput
          id="new-password"
          autoComplete="new-password"
          required
          minLength={8}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
      </FormField>
      <FormField label="Confirm new password" htmlFor="confirm-password">
        <PasswordInput
          id="confirm-password"
          autoComplete="new-password"
          required
          minLength={8}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
      </FormField>
      {(error || success) && (
        <AlertBanner variant={error ? "error" : "success"}>{error ?? success}</AlertBanner>
      )}
      <Button type="submit" variant="primaryBlue" size="sm" disabled={loading}>
        <KeyRound className="h-4 w-4" />
        {loading ? "Changing..." : "Change password"}
      </Button>
    </Form>
  );
}

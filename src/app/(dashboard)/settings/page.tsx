// src/app/(dashboard)/settings/page.tsx
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SettingsHandleManager } from "@/components/dashboard/SettingsHandleManager";
import { ChangePasswordForm } from "@/components/dashboard/ChangePasswordForm";

export const metadata = {
  title: "Settings & Verification | ICPC AAST Aswan",
  description: "Manage your competitive programming profile, Codeforces handle verification, and password.",
};

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const [handle, user] = await Promise.all([
    prisma.platformHandle.findUnique({
      where: { userId_platform: { userId, platform: "CODEFORCES" } },
      select: { handle: true, currentRating: true, maxRating: true, lastSyncedAt: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { isVerified: true, cfHandle: true },
    }),
  ]);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings &amp; Verification</h1>
        <p className="text-muted-foreground">
          Manage your competitive programming profile, verify Codeforces ownership, and update security credentials.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Codeforces Handle &amp; Verification</CardTitle>
          <CardDescription>
            Link your Codeforces handle directly or complete the anti-impersonation verification wizard to earn +20 XP.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SettingsHandleManager
            initialHandle={
              handle
                ? {
                    handle: handle.handle,
                    currentRating: handle.currentRating,
                    maxRating: handle.maxRating,
                    lastSyncedAt: handle.lastSyncedAt ? handle.lastSyncedAt.toISOString() : null,
                  }
                : null
            }
            isVerified={user?.isVerified || false}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Change password</CardTitle>
          <CardDescription>Update the password used to sign in to your account.</CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm />
        </CardContent>
      </Card>
    </div>
  );
}

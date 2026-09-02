// src/app/(dashboard)/settings/page.tsx
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HandleLinkForm } from "@/components/dashboard/HandleLinkForm";
import { ChangePasswordForm } from "@/components/dashboard/ChangePasswordForm";

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const handle = await prisma.platformHandle.findUnique({
    where: { userId_platform: { userId, platform: "CODEFORCES" } },
    select: { handle: true, currentRating: true, maxRating: true, lastSyncedAt: true },
  });

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Manage your competitive programming profile and account security.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Codeforces handle</CardTitle>
          <CardDescription>
            Link your Codeforces account to track ratings and sync solved problems automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <HandleLinkForm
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

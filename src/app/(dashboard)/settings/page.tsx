// src/app/(dashboard)/settings/page.tsx
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SettingsHandleManager } from "@/components/dashboard/SettingsHandleManager";
import { ChangePasswordForm } from "@/components/dashboard/ChangePasswordForm";
import { SettingsAppearanceCard } from "@/components/dashboard/SettingsAppearanceCard";
import { pageTitle } from "@/config/community";

export const metadata = {
  title: pageTitle("Settings"),
  description: "Manage your Codeforces profile and password.",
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
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div className="scenery-heading border-b border-gray-200 pb-4 dark:border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage your profile and account security.</p>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Codeforces profile</CardTitle>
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
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Password</CardTitle>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Appearance &amp; snow</CardTitle>
        </CardHeader>
        <CardContent>
          <SettingsAppearanceCard />
        </CardContent>
      </Card>
    </div>
  );
}
